package __PACKAGE__

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.media.AudioAttributes
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/** Live state of the current run or walk. Lives in the service process, so the UI can reconnect after being closed. */
object RunState {
    @Volatile var active = false
    @Volatile var paused = false
    @Volatile var finished = false
    @Volatile var mode = "run"
    @Volatile var startedWall = 0L
    @Volatile var activeMs = 0L
    @Volatile var lastTickRt = 0L
    @Volatile var distanceM = 0.0
    @Volatile var speedMs = 0.0
    @Volatile var accuracy = -1f
    @Volatile var fixCount = 0
    @Volatile var lastFixRt = 0L
    @Volatile var skipNext = false
    @Volatile var phaseLabel = ""
    @Volatile var phaseKind = ""
    @Volatile var phaseRemaining = 0
    @Volatile var goalM = 0.0 // distance goal in metres, 0 for none
    @Volatile var goalNear = false
    @Volatile var goalReached = false
    val points = ArrayList<DoubleArray>()

    fun reset(newMode: String) {
        synchronized(points) { points.clear() }
        active = true; paused = false; finished = false; mode = newMode
        startedWall = System.currentTimeMillis(); activeMs = 0L; lastTickRt = SystemClock.elapsedRealtime()
        distanceM = 0.0; speedMs = 0.0; accuracy = -1f; fixCount = 0; lastFixRt = 0L; skipNext = false
        phaseLabel = ""; phaseKind = ""; phaseRemaining = 0
        goalM = 0.0; goalNear = false; goalReached = false
    }

    fun snapshot(since: Int): JSObject {
        val pts = JSArray()
        var count: Int
        synchronized(points) {
            count = points.size
            for (i in since until count) pts.put(JSArray().put(points[i][0]).put(points[i][1]))
        }
        return JSObject().apply {
            put("active", active); put("paused", paused); put("finished", finished); put("mode", mode)
            put("startedAt", startedWall); put("activeSec", activeMs / 1000); put("distanceM", distanceM)
            put("speedMs", speedMs); put("accuracy", accuracy.toDouble()); put("fixes", fixCount)
            put("phaseLabel", phaseLabel); put("phaseKind", phaseKind); put("phaseRemaining", phaseRemaining)
            put("pointCount", count); put("points", pts)
            put("goalM", goalM); put("goalNear", goalNear); put("goalReached", goalReached)
        }
    }
}

/** Foreground location service: keeps tracking and coaching with the screen locked or the app minimised. */
class RunService : Service(), LocationListener {
    companion object {
        const val ACTION_START = "fitpilot.RUN_START"
        const val ACTION_PAUSE = "fitpilot.RUN_PAUSE"
        const val ACTION_RESUME = "fitpilot.RUN_RESUME"
        const val ACTION_STOP = "fitpilot.RUN_STOP"
        private const val CHANNEL = "fitpilot_run"
        private const val NID = 4242
    }

    private val main = Handler(Looper.getMainLooper())
    private var voice: Voice? = null
    private var cfg = JSONObject()
    private var phases = JSONArray()
    private var lastAnnounceRt = 0L
    private var lastState = ""
    private var streak = 0
    private var lastCoachSec = 0L
    private var lastPhase = -1
    private var lastCountSec = -1
    private var nextKm = 1
    private val ticker = object : Runnable {
        override fun run() { tick(); main.postDelayed(this, 1000) }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> start(JSONObject(intent.getStringExtra("cfg") ?: "{}"))
            ACTION_PAUSE -> pause(true)
            ACTION_RESUME -> pause(false)
            ACTION_STOP -> stopRun()
        }
        return START_NOT_STICKY // if Android kills the service the run ends; it is not silently restarted
    }

    private fun notification(text: String): Notification {
        val nm = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(NotificationChannel(CHANNEL, "FITPILOT tracking", NotificationManager.IMPORTANCE_LOW))
        }
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        return NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentTitle("FITPILOT")
            .setContentText(text).setOngoing(true).setContentIntent(open).build()
    }

    @SuppressLint("MissingPermission")
    private fun start(c: JSONObject) {
        if (RunState.active) return
        cfg = c
        phases = c.optJSONArray("phases") ?: JSONArray()
        RunState.reset(c.optString("mode", "run"))
        RunState.goalM = c.optDouble("goalKm", 0.0).coerceIn(0.0, 100.0) * 1000
        lastAnnounceRt = 0L; lastState = ""; streak = 0; lastCoachSec = 0L; lastPhase = -1; lastCountSec = -1; nextKm = 1
        voice = Voice(this, AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
        val n = notification("Starting")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(NID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION)
        else startForeground(NID, n)
        try {
            (getSystemService(LOCATION_SERVICE) as LocationManager)
                .requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, this, Looper.getMainLooper())
        } catch (e: SecurityException) {
            RunState.active = false
            finishService()
            return
        }
        main.post(ticker)
        say(if (RunState.mode == "walk") "Walk started." else "Run started. Let's go.")
    }

    private fun pause(on: Boolean) {
        if (!RunState.active) return
        RunState.paused = on
        RunState.lastTickRt = SystemClock.elapsedRealtime()
        if (!on) RunState.skipNext = true // do not count the gap while paused
        else RunState.speedMs = 0.0
        say(if (on) "Paused." else "Resuming.")
    }

    override fun onLocationChanged(location: Location) {
        if (!RunState.active || RunState.paused) return
        RunState.accuracy = location.accuracy
        RunState.lastFixRt = SystemClock.elapsedRealtime()
        RunState.fixCount++
        if (location.accuracy > 25f) return // too inaccurate to trust
        val pt = doubleArrayOf(location.latitude, location.longitude, location.time.toDouble())
        val last = synchronized(RunState.points) { RunState.points.lastOrNull() }
        if (last == null || RunState.skipNext) {
            RunState.skipNext = false
            synchronized(RunState.points) { RunState.points.add(pt) }
            return
        }
        val d = FloatArray(1)
        Location.distanceBetween(last[0], last[1], location.latitude, location.longitude, d)
        val dt = (location.time - last[2].toLong()) / 1000.0
        if (dt <= 0.0) return
        if (d[0] / dt > 12.0) return // faster than about 43 km/h: a GPS jump, not a runner
        val raw = if (location.hasSpeed()) location.speed.toDouble() else d[0] / dt
        RunState.speedMs = 0.7 * RunState.speedMs + 0.3 * raw
        if (d[0] < 2f) return // jitter while standing still
        RunState.distanceM += d[0]
        synchronized(RunState.points) { RunState.points.add(pt) }
    }

    override fun onProviderEnabled(provider: String) {}
    override fun onProviderDisabled(provider: String) {}
    @Deprecated("Deprecated in Java")
    override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}

    private fun tick() {
        val now = SystemClock.elapsedRealtime()
        if (RunState.active && !RunState.paused) RunState.activeMs += now - RunState.lastTickRt
        RunState.lastTickRt = now
        if (!RunState.active || RunState.paused) return
        if (now - RunState.lastFixRt > 8000) RunState.speedMs = 0.0 // signal lost
        guide()
        if (!RunState.active) return
        coach(now)
        val goalSpoke = goal()
        if (RunState.distanceM >= nextKm * 1000) {
            if (!goalSpoke) say("$nextKm kilometre${if (nextKm > 1) "s" else ""} done.")
            nextKm++
        }
        val sec = RunState.activeMs / 1000
        if (sec % 5 == 0L) {
            val text = String.format(Locale.US, "%.2f km  %d:%02d", RunState.distanceM / 1000, sec / 60, sec % 60)
            @SuppressLint("MissingPermission")
            val unused = NotificationManagerCompat.from(this).notify(NID, notification(text))
        }
    }

    /**
     * Distance goal: warns when the run is nearly complete and asks for the next muscle group, then marks the goal reached.
     * The run is not stopped for the user. Returns true when it spoke, so the kilometre call does not talk over it.
     */
    private fun goal(): Boolean {
        val g = RunState.goalM
        if (g <= 0.0) return false
        val left = g - RunState.distanceM
        if (!RunState.goalReached && left <= 0.0) {
            RunState.goalReached = true
            RunState.goalNear = true
            say("Distance goal reached. Well done. Press stop when you are ready, then choose your next target on the screen.")
            return true
        }
        if (!RunState.goalNear && left <= minOf(200.0, g * 0.1)) {
            RunState.goalNear = true
            val metres = (Math.round(left / 10.0) * 10).toInt()
            say("Almost there. About $metres metres to go. Think about your next target: biceps, triceps, thighs, or core.")
            return true
        }
        return false
    }

    /** Spoken warm-up, jog, walk and cool-down phases with a 3-2-1 before each change. */
    private fun guide() {
        if (phases.length() == 0) return
        val sec = (RunState.activeMs / 1000).toInt()
        var start = 0
        var idx = -1
        for (i in 0 until phases.length()) {
            val len = phases.getJSONObject(i).getInt("seconds")
            if (sec < start + len) { idx = i; break }
            start += len
        }
        if (idx == -1) { stopRun(); return }
        val p = phases.getJSONObject(idx)
        val len = p.getInt("seconds")
        val remaining = start + len - sec
        RunState.phaseLabel = p.getString("name")
        RunState.phaseKind = p.getString("kind")
        RunState.phaseRemaining = remaining
        if (idx != lastPhase) {
            lastPhase = idx
            say("${p.getString("name")}. ${spoken(len)}.")
        } else if (remaining in 1..3 && len > 10 && sec != lastCountSec) {
            lastCountSec = sec
            say(arrayOf("", "one", "two", "three")[remaining])
        }
    }

    /** Pace feedback: needs good GPS, real running speed, two checks in a row, and spacing between messages. */
    private fun coach(now: Long) {
        if (RunState.mode != "run" || !cfg.optBoolean("coach", true)) return
        val target = cfg.optInt("targetPaceSec", 0)
        if (target <= 0) return
        if (phases.length() > 0 && RunState.phaseKind != "jog") { streak = 0; return }
        val sec = RunState.activeMs / 1000
        if (sec < 60 || sec - lastCoachSec < 15) return
        lastCoachSec = sec
        if (RunState.accuracy < 0f || RunState.accuracy > 25f || RunState.speedMs < 0.8) return
        val pace = 1000.0 / RunState.speedMs
        val state = if (pace < target * 0.90) "fast" else if (pace > target * 1.10) "slow" else "ok"
        streak = if (state == lastState) streak + 1 else 1
        lastState = state
        if (streak < 2) return
        val gap = now - lastAnnounceRt
        val msg = when (state) {
            "fast" -> if (gap > 60_000) "You're speeding up. Reduce your speed slightly." else null
            "slow" -> if (gap > 60_000) "Your pace has dropped. Increase your speed gently if comfortable." else null
            else -> if (gap > 120_000) "Excellent! You're maintaining your target pace." else null
        } ?: return
        say(msg)
    }

    private fun stopRun() {
        if (!RunState.active) { finishService(); return }
        main.removeCallbacks(ticker)
        (getSystemService(LOCATION_SERVICE) as LocationManager).removeUpdates(this)
        RunState.active = false
        RunState.finished = true
        val km = String.format(Locale.US, "%.1f", RunState.distanceM / 1000)
        val text = if (RunState.mode == "run")
            "Your running session is complete. You have covered $km kilometres. Start walking back to your training area. Your strength workout is coming up."
        else "Your walk is complete. You have covered $km kilometres. Well done."
        lastAnnounceRt = SystemClock.elapsedRealtime()
        voice?.say(text, cfg.optDouble("rate", 1.0).toFloat(), cfg.optInt("volume", 100) / 100f,
            cfg.optString("language").ifBlank { null }, done = { main.post { finishService() } }, lower = cfg.optString("music") == "lower")
        main.postDelayed({ finishService() }, 20_000)
    }

    private fun finishService() {
        voice?.shutdown()
        voice = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun say(text: String) {
        lastAnnounceRt = SystemClock.elapsedRealtime()
        voice?.say(text, cfg.optDouble("rate", 1.0).toFloat(), cfg.optInt("volume", 100) / 100f, cfg.optString("language").ifBlank { null },
            lower = cfg.optString("music") == "lower")
    }

    private fun spoken(s: Int): String {
        val m = s / 60
        val r = s % 60
        val mp = if (m == 0) "" else if (m == 1) "1 minute" else "$m minutes"
        val rp = if (r == 0) "" else "$r seconds"
        return listOf(mp, rp).filter { it.isNotEmpty() }.joinToString(" ")
    }

    override fun onDestroy() {
        main.removeCallbacks(ticker)
        try { (getSystemService(LOCATION_SERVICE) as LocationManager).removeUpdates(this) } catch (_: Exception) {}
        super.onDestroy()
    }
}
