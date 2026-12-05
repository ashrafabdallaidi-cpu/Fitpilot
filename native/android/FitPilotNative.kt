package __PACKAGE__

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.LocationManager
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.StatFs
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.PermissionState
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Android TextToSpeech wrapper. Create it on the main thread. Works offline when the voice data is installed.
 * The coach is a firm British male voice: it picks the best en-GB male voice the phone has and lowers the pitch a little.
 * [done] runs when the sentence has been spoken, was cut off by the next one, or could not be spoken.
 */
class Voice(ctx: Context, private val usage: Int) {
    private companion object {
        // Google text-to-speech voice ids. The `-local` and `-network` variants of an id are the same voice.
        val MALE_GB = listOf("en-gb-x-rjs", "en-gb-x-gbd", "en-gb-x-gbb")
        val FEMALE_GB = listOf("en-gb-x-gba", "en-gb-x-gbc", "en-gb-x-gbg", "en-gb-x-fis")
    }

    private lateinit var tts: TextToSpeech
    private val chosen: String? = ctx.applicationContext.getSharedPreferences("fitpilot_voice", Context.MODE_PRIVATE).getString("name", null)
    private var ready = false
    private var failed = false
    private var queued: (() -> Unit)? = null
    private val callbacks = java.util.concurrent.ConcurrentHashMap<String, () -> Unit>()
    private var best: android.speech.tts.Voice? = null
    private var bestChecked = false

    // Music is paused while the coach speaks and resumes on its own afterwards. Focus is held a moment past the last
    // word, so a rep count (one number every couple of seconds) pauses the music once instead of on every number.
    private val audio = ctx.applicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val handler = Handler(Looper.getMainLooper())
    private val active = java.util.concurrent.ConcurrentHashMap.newKeySet<String>()
    private var focusRequest: AudioFocusRequest? = null
    private var hasFocus = false
    private val focusListener = AudioManager.OnAudioFocusChangeListener { }
    private val releaseFocus = Runnable { abandonFocus() }

    init {
        tts = TextToSpeech(ctx.applicationContext) { status ->
            ready = status == TextToSpeech.SUCCESS
            failed = !ready
            if (ready) {
                tts.setAudioAttributes(
                    AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
                )
                tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {}
                    override fun onDone(utteranceId: String?) { finished(utteranceId) }
                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) { finished(utteranceId) }
                    override fun onStop(utteranceId: String?, interrupted: Boolean) { finished(utteranceId) }
                })
                queued?.invoke()
            }
            queued = null
        }
    }

    private fun finished(id: String?) {
        if (id == null) return
        active.remove(id)
        if (active.isEmpty()) releaseFocusSoon()
        callbacks.remove(id)?.invoke()
    }

    private fun takeFocus() {
        handler.removeCallbacks(releaseFocus)
        if (hasFocus) return
        val result = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                .setAudioAttributes(AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                .setOnAudioFocusChangeListener(focusListener)
                .build()
            focusRequest = request
            audio.requestAudioFocus(request)
        } else {
            @Suppress("DEPRECATION")
            audio.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
        }
        hasFocus = result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    }

    private fun releaseFocusSoon() {
        handler.removeCallbacks(releaseFocus)
        handler.postDelayed(releaseFocus, 2_500)
    }

    private fun abandonFocus() {
        if (!hasFocus) return
        hasFocus = false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            focusRequest?.let { audio.abandonAudioFocusRequest(it) }
        } else {
            @Suppress("DEPRECATION")
            audio.abandonAudioFocus(focusListener)
        }
    }

    private fun isMale(name: String): Boolean = MALE_GB.any { name.lowercase().startsWith(it) }

    /** The best British male voice installed, or null when the phone has no British voice at all. */
    private fun bestVoice(): android.speech.tts.Voice? {
        if (bestChecked) return best
        bestChecked = true
        val all = try { tts.voices } catch (e: Exception) { null } ?: return null
        val british = all.filter {
            it.locale.language == "en" && it.locale.country == "GB" &&
                !it.features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)
        }
        fun rank(v: android.speech.tts.Voice): Int {
            val n = v.name.lowercase()
            var s = v.quality
            val idx = MALE_GB.indexOfFirst { n.startsWith(it) }
            if (idx >= 0) s += 10_000 - idx * 100
            if (FEMALE_GB.any { n.startsWith(it) } || n.contains("female")) s -= 10_000
            if (v.isNetworkConnectionRequired) s -= 50 // works offline, which matters on a run
            return s
        }
        best = british.maxByOrNull { rank(it) }
        return best
    }

    fun say(text: String, rate: Float, volume: Float, lang: String?, done: (() -> Unit)? = null) {
        if (failed) { done?.invoke(); return }
        val run: () -> Unit = {
            val picked = chosen?.let { name -> tts.voices?.firstOrNull { it.name == name } } ?: bestVoice()
            if (picked != null) tts.setVoice(picked)
            else tts.setLanguage(Locale.forLanguageTag(lang ?: "en-GB"))
            tts.setSpeechRate(rate)
            // A firm, lower voice. A voice that is not a known male one gets pushed lower still.
            tts.setPitch(if (picked != null && isMale(picked.name)) 0.92f else 0.8f)
            val id = UUID.randomUUID().toString()
            if (done != null) callbacks[id] = done
            takeFocus() // pauses any music
            active.add(id)
            val params = Bundle().apply { putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, volume) }
            if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, id) != TextToSpeech.SUCCESS) finished(id)
        }
        if (ready) run() else queued = run
    }

    fun stop() { if (ready) tts.stop() }

    fun shutdown() {
        val waiting = callbacks.values.toList()
        callbacks.clear()
        handler.removeCallbacks(releaseFocus)
        abandonFocus()
        if (ready) tts.shutdown()
        waiting.forEach { it() }
    }
}

/** Alarm storage and scheduling. Alarms live in SharedPreferences so they can be restored after a reboot. */
object Alarms {
    private const val PREFS = "fitpilot_alarms"
    const val CHANNEL = "fitpilot_alarm"
    const val ACTION_SNOOZE = "fitpilot.SNOOZE"
    const val SNOOZE_ID = 99

    fun save(ctx: Context, json: String) =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("alarms", json).apply()

    fun load(ctx: Context): JSONArray =
        JSONArray(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("alarms", "[]"))

    fun find(ctx: Context, id: Int): JSONObject? {
        val a = load(ctx)
        for (i in 0 until a.length()) if (a.getJSONObject(i).getInt("id") == id) return a.getJSONObject(i)
        return null
    }

    fun days(o: JSONObject): Set<Int> {
        val d = o.getJSONArray("days")
        return (0 until d.length()).map { d.getInt(it) }.toSet()
    }

    /** Next time after now that falls on one of [days] (1 = Sunday ... 7 = Saturday). */
    fun nextTrigger(hour: Int, minute: Int, days: Set<Int>, now: Long = System.currentTimeMillis()): Long? {
        if (days.isEmpty()) return null
        for (offset in 0..7) {
            val c = Calendar.getInstance().apply {
                timeInMillis = now
                add(Calendar.DAY_OF_YEAR, offset)
                set(Calendar.HOUR_OF_DAY, hour); set(Calendar.MINUTE, minute)
                set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
            }
            if (c.timeInMillis > now && c.get(Calendar.DAY_OF_WEEK) in days) return c.timeInMillis
        }
        return null
    }

    private fun firePI(ctx: Context, id: Int, extras: Intent.() -> Unit = {}): PendingIntent =
        PendingIntent.getBroadcast(
            ctx, id, Intent(ctx, AlarmReceiver::class.java).putExtra("id", id).apply(extras),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

    /** Schedules one alarm. Returns false when Android only allowed an inexact alarm. */
    fun schedule(ctx: Context, id: Int, at: Long, extras: Intent.() -> Unit = {}): Boolean {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pi = firePI(ctx, id, extras)
        val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
        if (exact) {
            val show = PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
            am.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), pi)
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        }
        return exact
    }

    fun scheduleAll(ctx: Context): Boolean {
        val a = load(ctx)
        var exact = true
        for (i in 0 until a.length()) {
            val o = a.getJSONObject(i)
            val at = nextTrigger(o.getInt("hour"), o.getInt("minute"), days(o)) ?: continue
            exact = schedule(ctx, o.getInt("id"), at) && exact
        }
        return exact
    }

    fun cancelAll(ctx: Context) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val a = load(ctx)
        for (i in 0 until a.length()) am.cancel(firePI(ctx, a.getJSONObject(i).getInt("id")))
        am.cancel(firePI(ctx, SNOOZE_ID))
        save(ctx, "[]")
    }
}

class AlarmReceiver : BroadcastReceiver() {
    @SuppressLint("MissingPermission")
    @Suppress("DEPRECATION")
    override fun onReceive(ctx: Context, intent: Intent) {
        val id = intent.getIntExtra("id", -1)
        val spec = intent.getStringExtra("spec")?.let { JSONObject(it) } ?: Alarms.find(ctx, id) ?: return
        val nid = spec.optInt("id", id)
        val nm = NotificationManagerCompat.from(ctx)

        if (intent.action == Alarms.ACTION_SNOOZE) {
            nm.cancel(nid)
            val at = System.currentTimeMillis() + spec.optInt("snoozeMinutes", 5) * 60_000L
            Alarms.schedule(ctx, Alarms.SNOOZE_ID, at) { putExtra("spec", spec.toString()) }
            return
        }

        // Alarms.schedule uses one-shot alarms, so queue the next occurrence first
        if (id != Alarms.SNOOZE_ID) {
            Alarms.nextTrigger(spec.getInt("hour"), spec.getInt("minute"), Alarms.days(spec))
                ?.let { Alarms.schedule(ctx, id, it) }
        }

        val msg = spec.optString("message")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(NotificationChannel(Alarms.CHANNEL, "FITPILOT reminders", NotificationManager.IMPORTANCE_HIGH))
        }
        val open = PendingIntent.getActivity(ctx, 0, Intent(ctx, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val snooze = PendingIntent.getBroadcast(
            ctx, 1000 + nid,
            Intent(ctx, AlarmReceiver::class.java).setAction(Alarms.ACTION_SNOOZE).putExtra("id", id).putExtra("spec", spec.toString()),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        nm.notify(
            nid,
            NotificationCompat.Builder(ctx, Alarms.CHANNEL)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("FITPILOT").setContentText(msg)
                .setStyle(NotificationCompat.BigTextStyle().bigText(msg))
                .setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_ALARM)
                .setContentIntent(open).setAutoCancel(true).addAction(0, "Snooze", snooze).build()
        )

        if (spec.optBoolean("vibrate", true)) {
            val v = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
                (ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
            else ctx.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
            val pattern = longArrayOf(0, 400, 200, 400)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) v.vibrate(VibrationEffect.createWaveform(pattern, -1))
            else v.vibrate(pattern, -1)
        }

        // Speak, and keep the receiver alive only until speech ends (or 9 s at most)
        val pending = goAsync()
        val voice = Voice(ctx, AudioAttributes.USAGE_ALARM)
        val finished = AtomicBoolean(false)
        val finish: () -> Unit = {
            if (finished.compareAndSet(false, true)) { voice.shutdown(); pending.finish() }
        }
        Handler(Looper.getMainLooper()).postDelayed({ finish() }, 9_000)
        voice.say(
            msg, spec.optDouble("rate", 1.0).toFloat(), spec.optInt("volume", 100) / 100f,
            spec.optString("language").ifBlank { null }, done = { finish() }
        )
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) { Alarms.scheduleAll(ctx) }
}

@CapacitorPlugin(
    name = "FitPilot",
    permissions = [
        Permission(strings = [Manifest.permission.POST_NOTIFICATIONS], alias = "notifications"),
        Permission(strings = [Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION], alias = "location"),
        Permission(strings = [Manifest.permission.CAMERA], alias = "camera")
    ]
)
class FitPilotPlugin : Plugin() {
    private var voice: Voice? = null

    @PluginMethod
    fun deviceInfo(call: PluginCall) {
        val ctx = context
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
        val bm = ctx.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val has = { f: String -> ctx.packageManager.hasSystemFeature(f) }
        call.resolve(JSObject().apply {
            put("sdk", Build.VERSION.SDK_INT)
            put("release", Build.VERSION.RELEASE)
            put("manufacturer", Build.MANUFACTURER)
            put("model", Build.MODEL)
            put("exactAlarms", Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms())
            put("batteryUnrestricted", pm.isIgnoringBatteryOptimizations(ctx.packageName))
            put("freeStorageMb", StatFs(Environment.getDataDirectory().path).availableBytes / 1_048_576L)
            put("batteryPercent", bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY))
            put("hasCamera", has(PackageManager.FEATURE_CAMERA_ANY))
            put("hasGps", has(PackageManager.FEATURE_LOCATION_GPS))
            put("hasStepCounter", has(PackageManager.FEATURE_SENSOR_STEP_COUNTER))
            put("hasAccelerometer", has(PackageManager.FEATURE_SENSOR_ACCELEROMETER))
        })
    }

    @PluginMethod
    fun scheduleAlarms(call: PluginCall) {
        val arr = call.getArray("alarms") ?: return call.reject("alarms is required")
        Alarms.cancelAll(context)
        Alarms.save(context, arr.toString())
        val exact = Alarms.scheduleAll(context)
        call.resolve(JSObject().put("exact", exact).put("count", arr.length()))
    }

    @PluginMethod
    fun cancelAlarms(call: PluginCall) {
        Alarms.cancelAll(context)
        call.resolve()
    }

    @PluginMethod
    fun speak(call: PluginCall) {
        val text = call.getString("text") ?: return call.reject("text is required")
        val rate = call.getFloat("rate") ?: 1f
        val volume = call.getFloat("volume") ?: 1f
        val lang = call.getString("language")
        // Resolves when the sentence has been spoken, so the app can pace a countdown or a rep count by it
        Handler(Looper.getMainLooper()).post {
            val v = voice ?: Voice(context, AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).also { voice = it }
            v.say(text, rate, volume, lang, done = { call.resolve() })
        }
    }

    @PluginMethod
    fun stopSpeaking(call: PluginCall) {
        Handler(Looper.getMainLooper()).post { voice?.stop() }
        call.resolve()
    }

    private fun launch(intent: Intent, call: PluginCall) {
        try {
            context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            call.resolve()
        } catch (e: Exception) {
            call.reject(e.message ?: "Could not open settings")
        }
    }

    @PluginMethod
    fun openExactAlarmSettings(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            launch(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}")), call)
        } else call.resolve()
    }

    @PluginMethod
    fun openBatterySettings(call: PluginCall) {
        launch(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS), call)
    }

    @PluginMethod
    fun openAppSettings(call: PluginCall) {
        launch(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}")), call)
    }

    @PluginMethod
    fun listVoices(call: PluginCall) {
        Handler(Looper.getMainLooper()).post {
            var engine: TextToSpeech? = null
            engine = TextToSpeech(context.applicationContext) { status ->
                if (status == TextToSpeech.SUCCESS) {
                    val arr = JSArray()
                    engine?.voices?.filter { !it.isNetworkConnectionRequired }?.sortedBy { it.name }?.forEach {
                        arr.put(JSObject().put("name", it.name).put("language", it.locale.toLanguageTag()))
                    }
                    call.resolve(JSObject().put("voices", arr))
                } else call.reject("Text to speech is not available")
                engine?.shutdown()
            }
        }
    }

    @PluginMethod
    fun setVoice(call: PluginCall) {
        context.getSharedPreferences("fitpilot_voice", Context.MODE_PRIVATE).edit().putString("name", call.getString("name")).apply()
        voice?.shutdown()
        voice = null
        call.resolve()
    }

    private fun gpsOn(): Boolean =
        (context.getSystemService(Context.LOCATION_SERVICE) as LocationManager).isProviderEnabled(LocationManager.GPS_PROVIDER)

    @PluginMethod
    fun startRun(call: PluginCall) {
        if (getPermissionState("location") != PermissionState.GRANTED) return call.reject("Location permission is needed to track a run.")
        if (!gpsOn()) return call.reject("GPS is off. Turn on Location in quick settings and try again.")
        try {
            val i = Intent(context, RunService::class.java).setAction(RunService.ACTION_START).putExtra("cfg", call.data.toString())
            ContextCompat.startForegroundService(context, i)
            call.resolve()
        } catch (e: Exception) {
            call.reject(e.message ?: "Could not start tracking")
        }
    }

    private fun runAction(call: PluginCall, action: String) {
        try {
            context.startService(Intent(context, RunService::class.java).setAction(action))
            call.resolve()
        } catch (e: Exception) {
            call.reject(e.message ?: "Could not reach the tracker")
        }
    }

    @PluginMethod
    fun pauseRun(call: PluginCall) { runAction(call, RunService.ACTION_PAUSE) }

    @PluginMethod
    fun resumeRun(call: PluginCall) { runAction(call, RunService.ACTION_RESUME) }

    @PluginMethod
    fun stopRun(call: PluginCall) { runAction(call, RunService.ACTION_STOP) }

    @PluginMethod
    fun getRunState(call: PluginCall) {
        call.resolve(RunState.snapshot(call.getInt("sinceIndex") ?: 0).put("gpsOn", gpsOn()))
    }

    override fun handleOnDestroy() { voice?.shutdown() }
}
