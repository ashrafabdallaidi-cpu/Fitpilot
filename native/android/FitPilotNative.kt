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
 * It picks a British male voice by itself (no setting): the best offline en-GB voice that is not a known female one.
 */
class Voice(ctx: Context, private val usage: Int) {
    private lateinit var tts: TextToSpeech
    private var ready = false
    private var failed = false
    private var queued: (() -> Unit)? = null
    private var maleVoice = false

    companion object {
        // Google's UK voices: rjs is male and fis is female (documented); gbb and gbd are the other male ones, gba and gbc female.
        private val MALE = listOf("-rjs" to 200, "-gbb" to 150, "-gbd" to 150)
        private val FEMALE = listOf("-fis", "-gba", "-gbc", "-srv")

        fun score(v: android.speech.tts.Voice): Int {
            val n = v.name.lowercase(Locale.ROOT)
            var s = 0
            if (n.contains("female") || FEMALE.any { n.contains(it) }) s -= 1000
            if (n.contains("male") && !n.contains("female")) s += 200
            MALE.forEach { (code, pts) -> if (n.contains(code)) s += pts }
            if (!v.isNetworkConnectionRequired) s += 50 // works without a connection, which a run needs
            return s + v.quality / 10
        }
    }

    init {
        tts = TextToSpeech(ctx.applicationContext) { status ->
            ready = status == TextToSpeech.SUCCESS
            failed = !ready
            if (ready) {
                tts.setAudioAttributes(
                    AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
                )
                chooseVoice()
                queued?.invoke()
            }
            queued = null
        }
    }

    private fun chooseVoice() {
        val british = try { tts.voices?.filter { it.locale.language == "en" && it.locale.country == "GB" } } catch (e: Exception) { null }
        val best = british?.maxByOrNull { score(it) }
        if (best != null && score(best) > -500) {
            tts.setVoice(best)
            maleVoice = true
        } else {
            // No male British voice is installed: use any British voice, lowered to sound deeper
            if (best != null) tts.setVoice(best) else tts.setLanguage(Locale.UK)
            maleVoice = false
        }
        tts.setPitch(if (maleVoice) 0.92f else 0.8f)
    }

    fun say(text: String, rate: Float, volume: Float, lang: String?, done: (() -> Unit)? = null) {
        if (failed) { done?.invoke(); return }
        val run: () -> Unit = {
            tts.setSpeechRate(rate)
            val id = UUID.randomUUID().toString()
            tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) { if (utteranceId == id) done?.invoke() }
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) { if (utteranceId == id) done?.invoke() }
            })
            val params = Bundle().apply { putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, volume) }
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, id)
        }
        if (ready) run() else queued = run
    }

    fun stop() { if (ready) tts.stop() }
    fun shutdown() { if (ready) tts.shutdown() }
}

/** Alarms were removed from FITPILOT. This only cancels any alarm that an older build scheduled. */
object Alarms {
    fun cancelLegacy(ctx: Context) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        for (id in intArrayOf(1, 2, 3, 99)) {
            am.cancel(
                PendingIntent.getBroadcast(
                    ctx, id, Intent(ctx, AlarmReceiver::class.java).putExtra("id", id),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
            )
        }
        ctx.getSharedPreferences("fitpilot_alarms", Context.MODE_PRIVATE).edit().clear().apply()
    }
}

// Kept as empty receivers so an Android manifest from an earlier build that still names them keeps working.
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {}
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) { Alarms.cancelLegacy(ctx) }
}

@CapacitorPlugin(
    name = "FitPilot",
    permissions = [
        Permission(strings = [Manifest.permission.POST_NOTIFICATIONS], alias = "notifications"),
        Permission(strings = [Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION], alias = "location")
    ]
)
class FitPilotPlugin : Plugin() {
    private var voice: Voice? = null

    @PluginMethod
    fun cancelAlarms(call: PluginCall) {
        Alarms.cancelLegacy(context)
        call.resolve()
    }

    @PluginMethod
    fun speak(call: PluginCall) {
        val text = call.getString("text") ?: return call.reject("text is required")
        val rate = call.getFloat("rate") ?: 1f
        val volume = call.getFloat("volume") ?: 1f
        val lang = call.getString("language")
        Handler(Looper.getMainLooper()).post {
            val v = voice ?: Voice(context, AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).also { voice = it }
            v.say(text, rate, volume, lang)
        }
        call.resolve()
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
    fun openAppSettings(call: PluginCall) {
        launch(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}")), call)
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
