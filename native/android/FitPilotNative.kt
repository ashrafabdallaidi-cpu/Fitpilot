package __PACKAGE__

import android.Manifest
import android.content.Context
import android.content.Intent
import android.location.LocationManager
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.core.content.ContextCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import java.util.Locale
import java.util.UUID

/**
 * Picks the coach's voice. For British English it prefers an installed British male voice. Google's British voices
 * carry a code in their name: gbb, gbd and rjs are male; gba, gbc, gbg and fis are female.
 */
object VoicePick {
    private val MALE_CODE = Regex("(?:^|[-_.])(?:gbb|gbd|rjs)(?:[-_.]|$)", RegexOption.IGNORE_CASE)
    private val FEMALE = Regex("(?:^|[-_.])(?:gba|gbc|gbg|fis)(?:[-_.]|$)|female", RegexOption.IGNORE_CASE)
    private val MALE_WORD = Regex("\\b(?:male|daniel|arthur|oliver|george|ryan)\\b", RegexOption.IGNORE_CASE)

    fun isMale(v: android.speech.tts.Voice): Boolean =
        !FEMALE.containsMatchIn(v.name) && (MALE_CODE.containsMatchIn(v.name) || MALE_WORD.containsMatchIn(v.name))

    fun isBritish(v: android.speech.tts.Voice): Boolean = v.locale.language == "en" && v.locale.country == "GB"

    private fun installed(v: android.speech.tts.Voice): Boolean =
        v.features?.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) != true

    private fun score(v: android.speech.tts.Voice): Int {
        var s = v.quality
        if (isMale(v)) s += 1000
        if (FEMALE.containsMatchIn(v.name)) s -= 1000
        if (!v.isNetworkConnectionRequired) s += 200 // works with no signal, which is how most runs go
        return s
    }

    /** The best installed British English voice, or null when none is installed. */
    fun best(all: Collection<android.speech.tts.Voice>): android.speech.tts.Voice? =
        all.filter { isBritish(it) && installed(it) }.maxByOrNull { score(it) }
}

/**
 * Quiets other apps' audio (a music player, say) while the coach speaks and hands it back afterwards. It asks Android
 * for transient audio focus: the music app pauses, or gets quieter when `lower` is set, and carries on by itself when
 * the focus is given back. Take it on the main thread. Giving it back can be asked for from any thread.
 */
class MusicPause(ctx: Context, private val usage: Int) {
    private val am = ctx.applicationContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val main = Handler(Looper.getMainLooper())
    private val ignore = AudioManager.OnAudioFocusChangeListener { }
    private var request: AudioFocusRequest? = null
    private var held = false
    private val giveBack = Runnable { release() }

    fun take(lower: Boolean) {
        main.removeCallbacks(giveBack) // more speech is coming, so keep the music quiet
        if (held) return
        val gain = if (lower) AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK else AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
        held = try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val r = AudioFocusRequest.Builder(gain)
                    .setAudioAttributes(AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                    .setOnAudioFocusChangeListener(ignore)
                    .build()
                request = r
                am.requestAudioFocus(r) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
            } else {
                @Suppress("DEPRECATION")
                val code = am.requestAudioFocus(ignore, AudioManager.STREAM_MUSIC, gain)
                code == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
            }
        } catch (e: Exception) { false } // the coach still speaks if Android refuses
    }

    /** Hands the music back after `ms`, unless more speech arrives first. A short wait stops the music stuttering between two phrases. */
    fun giveBackIn(ms: Long) {
        main.removeCallbacks(giveBack)
        main.postDelayed(giveBack, ms)
    }

    fun release() {
        main.removeCallbacks(giveBack)
        if (!held) return
        held = false
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                request?.let { am.abandonAudioFocusRequest(it) }
            } else {
                @Suppress("DEPRECATION")
                am.abandonAudioFocus(ignore)
            }
        } catch (e: Exception) { /* nothing to give back */ }
    }
}

/** Android TextToSpeech wrapper. Create it on the main thread. Works offline when the voice data is installed. */
class Voice(ctx: Context, private val usage: Int) {
    private lateinit var tts: TextToSpeech
    private val music = MusicPause(ctx, usage)
    private val chosen: String? = ctx.applicationContext.getSharedPreferences("fitpilot_voice", Context.MODE_PRIVATE).getString("name", null)
    private var ready = false
    private var failed = false
    private var queued: (() -> Unit)? = null

    init {
        tts = TextToSpeech(ctx.applicationContext) { status ->
            ready = status == TextToSpeech.SUCCESS
            failed = !ready
            if (ready) {
                tts.setAudioAttributes(
                    AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
                )
                queued?.invoke()
            }
            queued = null
        }
    }

    /** `keepMs` is how long the music stays quiet after this phrase, so a run of phrases (rep counts) is not interrupted by music. */
    fun say(text: String, rate: Float, volume: Float, lang: String?, done: (() -> Unit)? = null, keepMs: Long = 700, lower: Boolean = false) {
        if (failed) { done?.invoke(); return }
        val run: () -> Unit = {
            val all: Collection<android.speech.tts.Voice> = try { tts.voices ?: emptySet() } catch (e: Exception) { emptySet() }
            val own = chosen?.let { name -> all.firstOrNull { it.name == name } }
            val british = lang == null || lang.equals("en-GB", ignoreCase = true) || lang.equals("en_GB", ignoreCase = true)
            val picked = own ?: if (british) VoicePick.best(all) else null
            var pitch = 1f
            if (picked != null) {
                tts.setVoice(picked)
                // A voice the user chose is left as it is. A British voice we chose is lowered a little for a firmer delivery.
                if (own == null) pitch = if (VoicePick.isMale(picked)) 0.95f else 0.85f
            } else if (lang != null) {
                tts.setLanguage(Locale.forLanguageTag(lang.replace('_', '-')))
                if (british) pitch = 0.85f // no British voice installed: a lower pitch is the closest to a male coach
            }
            tts.setPitch(pitch)
            tts.setSpeechRate(rate)
            val id = UUID.randomUUID().toString()
            tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {}
                override fun onDone(utteranceId: String?) { if (utteranceId == id) { music.giveBackIn(keepMs); done?.invoke() } }
                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) { if (utteranceId == id) { music.giveBackIn(0); done?.invoke() } }
                override fun onStop(utteranceId: String?, interrupted: Boolean) { if (utteranceId == id) music.giveBackIn(0) }
            })
            val params = Bundle().apply { putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, volume) }
            music.take(lower)
            if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, id) != TextToSpeech.SUCCESS) music.giveBackIn(0)
        }
        if (ready) run() else queued = run
    }

    fun stop() { if (ready) tts.stop(); music.giveBackIn(0) }
    fun shutdown() { music.release(); if (ready) tts.shutdown() }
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
    fun speak(call: PluginCall) {
        val text = call.getString("text") ?: return call.reject("text is required")
        val rate = call.getFloat("rate") ?: 1f
        val volume = call.getFloat("volume") ?: 1f
        val lang = call.getString("language")
        val keepMs = (call.getInt("keepMs") ?: 700).toLong().coerceIn(0L, 10_000L)
        val lower = call.getString("music") == "lower"
        Handler(Looper.getMainLooper()).post {
            val v = voice ?: Voice(context, AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).also { voice = it }
            v.say(text, rate, volume, lang, null, keepMs, lower)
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

    /** Opens Android's text-to-speech settings, where a British English voice can be installed. */
    @PluginMethod
    fun openVoiceSettings(call: PluginCall) {
        try {
            context.startActivity(Intent("com.android.settings.TTS_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            call.resolve()
        } catch (e: Exception) {
            launch(Intent(Settings.ACTION_SETTINGS), call)
        }
    }

    @PluginMethod
    fun listVoices(call: PluginCall) {
        Handler(Looper.getMainLooper()).post {
            var engine: TextToSpeech? = null
            engine = TextToSpeech(context.applicationContext) { status ->
                if (status == TextToSpeech.SUCCESS) {
                    val all: Collection<android.speech.tts.Voice> = try { engine?.voices ?: emptySet() } catch (e: Exception) { emptySet() }
                    val best = VoicePick.best(all)
                    val arr = JSArray()
                    all.filter { !it.isNetworkConnectionRequired }
                        .sortedWith(compareBy<android.speech.tts.Voice>({ it.name != best?.name }, { !VoicePick.isBritish(it) }, { it.name }))
                        .forEach {
                            arr.put(JSObject().put("name", it.name).put("language", it.locale.toLanguageTag()).put("recommended", it.name == best?.name))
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
