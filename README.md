# FITPILOT

Personal fitness coach for Android. React + TypeScript + Vite inside Capacitor 8, Supabase backend. Home workouts only: bodyweight, a loaded backpack, water jugs, a chair and a towel.

## What works in this version

- Five-tab app: Home, Run, Workouts, Progress, Profile, in matte black, electric crimson and soft silver, with Barlow Condensed headings, red glows and a floating pill navigation bar.
- **Your details are yours.** The app ships with no personal data, so you can share the APK with friends. Everyone creates their own account: username and password, then name, date of birth, sex, height, weight, goal, activity level, experience and (optionally) running ability and health notes, asked once at sign-up. They are saved to Supabase: the basic details in the `profiles` table, the full set on the account itself (no new SQL is needed), plus a copy on the phone so the app opens instantly and works offline. Age is worked out from the date of birth every time it is shown, so it goes up on the birthday by itself. If a different person signs in on a phone, the previous person's data is cleared from that phone first. The coach only sees health notes if you switch that on in the coach card.
- **Daily calorie limit:** worked out from your profile with the Mifflin-St Jeor formula and your activity level. Goals are Lose fat slowly (a 10, 15 or 20 percent deficit depending on BMI, never more than 500 kcal), Stay the same weight, or Build muscle (small surplus). It never goes below the lowest limit for your size, sets no deficit if you are under 18 or your BMI is under 18.5, and shows protein guidance in grams. You can type your own number instead and switch back. Home shows eaten, left and over-limit warnings, including a warning before an added food would take you over.
- **Calories burnt (estimates):** strength workouts use (MET - 1) x body weight x hours, with the MET chosen from your average difficulty score (3.5, 4.5 or 6.0). Runs and walks use distance and body weight. They are estimates, not measurements.
- **Nothing counts until it is finished.** A coached workout saves itself when the last set is done (or when you tap Finish for today) and uploads straight away. If the app is closed in the middle, the unfinished workout is offered back next time. A GPS run or walk ends as a draft: you check or correct the distance and minutes and confirm, or discard it. Progress shows the distance covered, time, pace, calories and all-time totals from finished sessions only.
- 12-week programme data: three phases, your weekly schedule, 57 exercises with diagrams (home and gym: dumbbells, bench, cables, machines, pull-up bar), a search bar on the Workouts screen, run/walk interval progression.
- Supabase accounts: sign up with a username and password (see "Username sign-in" below), sign in, sign out. There is no local-only mode. "Forgot password" works for accounts created with an email address.
- **Coach-led strength sessions:** the coach names the exercise and the number of reps, counts you in (three, two, one, go), then counts every rep aloud (the number is also spelled out on screen) with a nudge on the last three. Holds are counted down in seconds, one-sided exercises are counted on each side, rest countdowns and the next exercise are announced, and the next set starts by itself. Tap Done to finish a set early, or choose to count the reps yourself by tapping or with the camera. The coach does not read out instructions. When the last set is done it says "Done for today", saves the workout and uploads it. The summary says whether the upload has finished, or that it will upload by itself when you are online.
- **Measurements on the Profile:** weight, chest, waist, hip, arm, forearm, shoulders, neck and thigh. The boxes are empty until you fill them in; after the big Submit button saves them ("Your measurements were saved successfully.") the numbers are shown instead, and a small Edit button reopens them. They appear in the Progress charts, a saved weight also updates your profile weight and calorie limit, and they upload to Supabase right away.
- **Days covered:** the ring on Home counts the days you have actually covered (a coached workout, a ticked exercise, a run or a walk, confirmed), out of 84. Today is shown as "Day N today": after three covered days it says Day 4, and it says Day 3 if today is one of them. The programme moves on when a day is covered, not when the calendar does, so the week, the phase (sets per exercise, movement level) and the run intervals follow the same count.
- **Editable weekly plan:** Workouts, 12-week plan, Edit plan. For each day pick a run and any muscle groups, or make it a rest day, and optionally name it (empty = named for you). Putting one muscle group on two days in a row shows a warning but can still be saved. Reset brings the original plan back. The plan is saved on your account, so it follows you to a new phone. The three phases themselves are fixed.
- **Exercise library:** all 45 home exercises (and 12 gym ones) with written instructions, common mistakes and safety notes. Each card has a Mark as done checkbox that counts the exercise in today's stats (it can be taken back until it has uploaded) and a Coach me through it button.
- **Water and food tracker** on Home with Kenyan staples (eggs, beans, ndengu, sukuma wiki, cabbage, ugali, rice, sweet potato, milk, fish, bananas, avocado, groundnuts). Values are estimates for typical portions and are labelled that way. Food counts against your daily calorie limit.
- **Progress:** daily report, 7-day summary, strength charts for chest, arms, forearms, shoulders, neck, glutes and core, and body measurements with trend charts. Changes are only shown when two or more entries exist.
- **GPS run and walk tracker (native Kotlin foreground service):** keeps tracking with the screen locked or the app minimised. Live time, distance, pace, speed, average pace, estimated calories, GPS quality and route. Pause, resume and stop. A distance goal (default 2 km): the coach says when the run is almost over and when the goal is reached, then offers the next workout. The distance goal is chosen from 1, 2, 3 or 5 km chips, or No goal. After you save a run the coach suggests a muscle group (today's planned one, or the one trained least this week) and shows all nine as big tiles with the suggested one in red: chest, back, stomach and core, thighs and glutes, biceps, triceps, shoulders, forearms, neck. Spoken pace coaching against your target: silent while you are on pace, one call when you drift too fast or too slow (and one when you are back on target), with filtering for weak GPS and spacing between messages; kilometre calls; optional guided warm-up, jog, recovery and cool-down phases with 3-2-1 countdowns, and the spoken finish message. Walk mode covers the evening walk. If location is denied you can log a session by hand.
- **Camera rep counting (on-device MediaPipe pose detection):** push-up variations, squats and reverse lunges. Place the phone so your whole body is in view, side on. A rep counts only after a full down and up, each rep is announced, and you confirm or correct the count before saving. Frames are processed on the phone and never recorded or uploaded. The pose model and WASM files are copied into the app at build time by `scripts/prepare-camera.mjs`.
- **Password reset inside the app:** for accounts created with an email address, the email link opens FITPILOT, which asks for a new password.
- **One coach voice:** a firm British male voice. Nothing to choose: the app picks the best British male voice installed on the phone (Google's en-GB voices) and lowers the pitch a little. For the best sound install the voice data: Settings, Text-to-speech output, Google, Install voice data, English (United Kingdom). Whenever the coach speaks, any music or podcast you are playing is paused and resumes on its own a moment after the last word (Android audio focus). A rep count pauses it once for the whole set rather than on every number. Players that ignore Android's pause request may keep playing.
- **Coach counting and permissions (Profile):** a Coach counting card sets the time between counted reps (2, 2.5, 3, 4 or 5 seconds; 2.5 by default). A Permissions card shows whether location (precise), camera and notifications are allowed, has an Allow button for any that are off, and an Open all app permissions link to Android's page for the app. Phones before Android 13 have no notification permission, so it shows as allowed there.
- **Works offline, like downloaded music:** the app, its fonts and its food table are inside the APK, so it opens and runs with no internet. The sign-in is remembered on the phone, even after its hour-long token has run out while offline, and the app renews it by itself when the phone is online again. Workouts, runs, food (including your own Kenyan foods), water and measurements are saved on the phone and wait quietly, with no error messages, until a connection is back; then they upload by themselves. Needs internet: the very first sign-in or sign-up on a phone, and the coach's AI answers. Backup and sync on Profile shows Online or Offline and how many records are waiting.
- **Backup and sync to Supabase:** workouts, runs and walks with routes, food, water, measurements and daily totals upload automatically when you are online (at start, every 5 minutes, when the app returns to view, and when the phone reconnects) or with "Sync now" on Profile. Everything still works offline. Uploads are safe to repeat: every record has a fixed id. Route point times in Supabase are evenly spaced estimates because the phone stores positions only.
- **Web dashboard for Render (optional):** run history, workout history, progress charts, body measurements and account settings, read from Supabase. The Android app never needs it.
- **Ask the coach:** a Supabase Edge Function calls Google's Gemini with a key that lives only in Supabase. The app shows what is sent. If it fails, the card says why instead of a general error: no connection, function not deployed, Gemini key missing, key rejected by Google, or the free allowance used up. After updating, run `supabase functions deploy coach` again so the function reports Google's status too.
- **Personal records:** best reps, heaviest weight and longest hold for each exercise, plus your longest run and fastest pace (runs of 1 km or more), shown on Progress. A set that beats an earlier one is flagged at the end of your session. Records upload to Supabase (`personal_records`) and show on the dashboard.
- **Labelled diagrams:** 45 of the 57 exercises show start and finish diagrams (side view, or front view for the side plank) with the muscle worked and a movement arrow, in the library and before each set. Wall push-up shows the wall, the side plank shows the lift from lying on your side into the hold, and the plank is a single held position. They are simple stick figures, not photos or video. Diagrams that only approximate an exercise say so; the other 12 show a note to follow the written steps.
- **Logo and launcher icon:** your red F-and-arrow logo (`assets/logo-source.jpg`) is the app icon (adaptive, legacy and round, on black), the splash screen, the favicon and the mark on Home and the sign-in screen. `native/res/` holds the Android icon and splash images, which `scripts/apply-native.py` copies into the generated `android/` project. Android keeps the old icon cached, so uninstall the earlier build before installing this one.
- **Workouts screen in the style of your references:** tabs for Muscle library, 12-week plan and Arms and upper. The library has a chip for each muscle group and cards with the diagram, numbered steps, common mistakes, safety notes, a Done checkbox and a coach button. A Diagrams chip turns the diagrams on or off. Arms and upper shows strength, personal records and arm, forearm, shoulder and neck measurements.
- Unit tests for the programme, sign-in names, coach wording, done ticks, session, nutrition, calorie plan, profile, workout confirmation, measurement, run, camera-counting and sync logic. A separate `Checks` workflow runs lint, type checks and tests. Debug and signed release APK workflows.

## Not built yet

Left out on purpose: camera counting beyond push-ups, squats and lunges, restoring workout and run history onto a new phone (sign-in restores your details, but sync only uploads history). Photos or video demonstrations, and diagrams for 12 exercises, are not included. Tracking uses the phone's GPS only, with no background-location permission: if Android or you kill the app, the run ends and is not restarted. None of the native Kotlin code or the camera counting has been tested on a device yet; the first workflow run is its first compile.

## How the native layer is added

Capacitor generates the `android/` folder, so the Kotlin sources live in `native/android/`. `scripts/apply-native.py` copies them in, enables Kotlin in Gradle, adds the permissions and receivers to the manifest and replaces `MainActivity.java`. Both workflows run it. Locally: `npx cap add android && python3 scripts/apply-native.py && npx cap sync android`.

## Setup you do

1. **Supabase.** Run `fitpilot-supabase.sql` in the SQL Editor. Authentication > Providers: Email on. Authentication > URL Configuration: set Site URL. Turn "Confirm email" on or off as you prefer.
2. **GitHub.** Push this folder. Settings > Secrets and variables > Actions:

| Kind | Name | Needed for |
|------|------|-----------|
| Variable | `VITE_SUPABASE_URL` | both workflows |
| Secret | `VITE_SUPABASE_ANON_KEY` | both workflows |
| Secret | `ANDROID_KEYSTORE_BASE64` | release only |
| Secret | `ANDROID_KEYSTORE_PASSWORD` | release only |
| Secret | `ANDROID_KEY_ALIAS` | release only |
| Secret | `ANDROID_KEY_PASSWORD` | release only |

Use the anon (publishable) key only. Never the service-role key.
3. **Debug APK.** Actions > Android debug APK > Run workflow. Download the artifact, install on your phone.
4. **Release keystore (once).**
   ```
   keytool -genkeypair -v -keystore fitpilot.jks -alias fitpilot -keyalg RSA -keysize 2048 -validity 10000
   base64 -w0 fitpilot.jks     # paste into ANDROID_KEYSTORE_BASE64
   ```
   Keep `fitpilot.jks` safe. If you lose it you cannot update an installed release app. Then run Actions > Android signed release APK.
5. **Password reset link.** In Supabase, Authentication > URL Configuration > Redirect URLs, add `com.ashraf.fitpilot://auth`.
6. **Local `.env`** (only for `npm run dev`): copy `.env.example` to `.env` and fill both values.

Run `npm install` once locally and commit `package-lock.json`. Needs Node 22+. The `android/` folder is created by the workflow; commit it before adding Kotlin code.

## Architecture decisions

- Critical data (GPS, workout timing) will be written by Kotlin services into native SQLite, so it survives a locked screen. The UI reads it through a Capacitor plugin, and sync to Supabase runs from there.
- Camera rep counting will be native (CameraX + MediaPipe Pose Landmarker). Frames stay on the phone.
- No secrets in the APK. Any AI coaching (Google AI Studio, OpenRouter, Grok) goes through a Supabase Edge Function that holds the key.
- Android 16 is edge-to-edge, so the UI respects safe-area insets.
- The calorie limit is general guidance computed from what you type, not medical advice. Under 18 the app sets no weight-loss target, and a doctor or dietitian should guide any cut.

Palette: matte black `#090909`, cards `#151517`, electric crimson `#E6082C`, soft silver `#ECECEC`. Fonts: Archivo (body) and Barlow Condensed (headings), both bundled for offline use through `@fontsource`.

## Supabase and Render setup (after the steps above)

1. **Second SQL file.** Run `fitpilot-supabase-2.sql` in the SQL Editor (one added column). Sync needs it.
2. **Ask the coach.** Install the Supabase CLI, then `supabase login`, `supabase link --project-ref YOUR-REF`, `supabase secrets set GEMINI_API_KEY=your-google-ai-studio-key` and `supabase functions deploy coach`. Optional: `supabase secrets set GEMINI_MODEL=model-name` to change the model. The function requires a signed-in user. It has no per-user rate limit, so keep the key private and watch your quota.
3. **Render dashboard.** Render > New > Blueprint > pick this repository. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. After it deploys, add the Render address to Supabase Authentication > URL Configuration (Site URL and Redirect URLs) so sign-in and password-reset emails return to it.

## About the workflows

- **Android debug APK:** type-check and test failures are reported but do not stop the build, so you can always get an APK to try. Build and Gradle errors still stop it.
- **Android signed release APK:** type-check and tests must pass.
- **Checks:** lint, type-check and tests on every push.

## Username sign-in (Supabase settings)

People sign in with a username and password, not an email. Supabase Auth needs an email address, so FITPILOT turns `ashraf` into `ashraf@fitpilot.invalid` behind the scenes. Nobody can receive mail at that address, so two settings matter:

1. In the Supabase dashboard open Authentication, Providers, Email and switch **Confirm email** off. With it on, a username account could never be confirmed.
2. If sign-up says Supabase did not accept a username, your project is checking that the email domain can receive mail. Either set `VITE_LOGIN_DOMAIN` to a domain you own when you build, or sign up with a real email address in the username box (it works the same way).

There is no email to recover a username account. If someone forgets their password, set a new one for them under Authentication, Users in the dashboard.

Used in the app: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (required) and `VITE_LOGIN_DOMAIN` (optional).

## Icons

`python3 scripts/make-icons.py` rebuilds every launcher icon, the favicon and the splash screen from `assets/logo-source.jpg` without redrawing the logo (needs Pillow).
