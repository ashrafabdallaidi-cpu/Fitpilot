# FITPILOT

Personal fitness coach for Android. React + TypeScript + Vite inside Capacitor 8, Supabase backend. Home workouts only: bodyweight, a loaded backpack, water jugs, a chair and a towel.

## What works in this version

- Five-tab app: Home, Run, Workouts, Progress, Profile, in matte black, electric crimson and soft silver, with Barlow Condensed headings, red glows and a floating pill navigation bar.
- **Your details are yours.** The app ships with no personal data. On first sign-up each person enters their username, password, name, date of birth, sex, height, weight, goal and activity level. All of it is stored on their Supabase account (`user_metadata`, plus the basic columns copied to the `profiles` table), so it follows them to any phone, and the phone keeps only an offline copy, kept apart per account. Age is never typed: it is worked out from the date of birth, so it changes by itself on the birthday. Health conditions are only sent to the coach if you switch that on in the coach card.
- **Daily calorie limit:** worked out from your profile with the Mifflin-St Jeor formula and your activity level. Goals are Lose fat slowly (a 10, 15 or 20 percent deficit depending on BMI, never more than 500 kcal), Stay the same weight, or Build muscle (small surplus). It never goes below the lowest limit for your size, sets no deficit if you are under 18 or your BMI is under 18.5, and shows protein guidance in grams. You can type your own number instead and switch back. Home shows eaten, left and over-limit warnings, including a warning before an added food would take you over.
- **Calories burnt (estimates):** strength workouts use (MET - 1) x body weight x hours, with the MET chosen from your average difficulty score (3.5, 4.5 or 6.0). Runs and walks use distance and body weight. They are estimates, not measurements.
- **Nothing counts until you check it.** A strength session is held as unfinished until you review it (sets, reps, minutes, calories) and press Confirm. Closing the app does not lose it: it is offered for review next time. A GPS run or walk ends as a draft: you check or correct the distance and minutes and confirm, or discard it. Progress shows the distance covered, time, pace, calories and all-time totals from confirmed sessions only.
- 12-week programme data: three phases, your weekly schedule, 40 home-only exercises, run/walk interval progression.
- **Accounts: username and password.** Sign up and sign in with a username and a password. No Google sign-in, no email needed. Behind the scenes the username becomes an address on `VITE_USERNAME_EMAIL_DOMAIN` that is never emailed, so **Confirm email must be off in Supabase**. A build without the Supabase values shows a "Not connected" screen instead of quietly saving to the phone.
- **Guided strength sessions:** the coach runs each set by voice. It names the exercise and the number to do ("Knee push-up, three sets of twelve"), counts in three, two, one, then counts every rep aloud up to the target with calls like "halfway" and "two more", says "switch sides" for per-side exercises, and counts down holds second by second. When the count ends the set is saved by itself, the rest countdown starts, and the next set begins on its own. After the last set it says "Done for today" and the workout is saved and synced automatically. Tap counting and camera counting are still available, and Stop this set ends a set early. The coach is a firm British male voice chosen automatically (no setting).
- **Exercise library:** all 40 home exercises with written instructions, common mistakes and safety notes. Every card has a **Mark as done** checkbox: ticking it logs the prescribed sets for today (at the low end of the rep range or the shortest hold) and a short workout with an estimated time, so it shows in Progress and syncs. Unticking undoes it, including in Supabase. **Coach me through it** starts a guided session for that one exercise. Exercises finished inside a coached workout show as done too.
- **Water and food tracker** on Home with Kenyan staples (eggs, beans, ndengu, sukuma wiki, cabbage, ugali, rice, sweet potato, milk, fish, bananas, avocado, groundnuts). Values are estimates for typical portions and are labelled that way. Food counts against your daily calorie limit.
- **Progress:** daily report, 7-day summary, strength charts for chest, arms, forearms, shoulders, neck, glutes and core, and body measurements with trend charts. Changes are only shown when two or more entries exist.
- **GPS run and walk tracker (native Kotlin foreground service):** keeps tracking with the screen locked or the app minimised. Live time, distance, pace, speed, average pace, estimated calories, GPS quality and route. Pause, resume and stop. Distance goal (1, 2, 3 or 5 km, or none): the coach says when the run is almost over, then finishes it by itself at the goal and, once you confirm the run, suggests today's muscle group and lets you pick biceps, triceps, thighs, stomach or any other group for your next workout. Spoken pace coaching against your target (slow down, speed up, on target) with filtering for weak GPS and spacing between messages, kilometre calls, guided warm-up, jog, recovery and cool-down phases with 3-2-1 countdowns, and the spoken finish message. Walk mode covers the evening walk. If location is denied you can log a session by hand.
- **Camera rep counting (on-device MediaPipe pose detection):** push-up variations, squats and reverse lunges. Place the phone so your whole body is in view, side on. A rep counts only after a full down and up, each rep is announced, and you confirm or correct the count before saving. Frames are processed on the phone and never recorded or uploaded. The pose model and WASM files are copied into the app at build time by `scripts/prepare-camera.mjs`.
- **Backup and sync to Supabase:** workouts, runs and walks with routes, food, water, measurements and daily totals upload automatically when you are online (at start, every 5 minutes, when the app returns to view, and when the phone reconnects) or with "Sync now" on Profile. Everything still works offline. Uploads are safe to repeat: every record has a fixed id. Route point times in Supabase are evenly spaced estimates because the phone stores positions only.
- **Web dashboard for Render (optional):** run history, workout history, progress charts, body measurements and account settings, read from Supabase. The Android app never needs it.
- **Ask the coach:** a Supabase Edge Function calls Google's Gemini with a key that lives only in Supabase. The app shows what is sent.
- **Personal records:** best reps, heaviest weight and longest hold for each exercise, plus your longest run and fastest pace (runs of 1 km or more), shown on Progress. A set that beats an earlier one is flagged at the end of your session. Records upload to Supabase (`personal_records`) and show on the dashboard.
- **Labelled diagrams:** 27 of the 40 exercises show side-view start and finish diagrams with the muscle worked and a movement arrow, in the library and before each set. They are simple stick figures, not photos or video. Diagrams that only approximate an exercise say so; the other 13 show a note to follow the written steps.
- **Logo and launcher icon:** your red F-and-arrow logo (`assets/logo-source.jpg`) is used exactly as supplied, only resized: the app icon (adaptive, legacy and round, on its own black), the splash screen, the favicon, the large cover on the sign-in screen and the small mark on Home (the same picture with its black made transparent). `native/res/` holds the Android icon and splash images, which `scripts/apply-native.py` copies into the generated `android/` project. Android keeps the old icon cached, so uninstall the earlier build before installing this one.
- **Workouts screen in the style of your references:** tabs for Muscle library, 12-week plan and Arms and upper. The library has a chip for each muscle group and cards with the diagram, numbered steps, common mistakes, safety notes, a done checkbox and a coach button. A Diagrams chip turns the diagrams on or off. Arms and upper shows strength, personal records and arm, forearm, shoulder and neck measurements.
- Unit tests for the programme, coach counting, account, per-account storage, checkbox, session, nutrition, calorie plan, profile, workout confirmation, measurement, run, camera-counting and sync logic. A separate `Checks` workflow runs lint, type checks and tests. Debug and signed release APK workflows.

## Removed in 0.6.0

The morning alarm, the "This phone" device card, the voice picker and "forgot password" (usernames have no inbox) are gone. On start the app cancels any alarm an older version scheduled. Android keeps the old icon cached, so restart the launcher or reinstall to see the new one.

## Not built yet

Left out on purpose: camera counting beyond push-ups, squats and lunges, restoring cloud data onto a new phone (sync only uploads). Photos or video demonstrations, and diagrams for 13 exercises, are not included. Tracking uses the phone's GPS only, with no background-location permission: if Android or you kill the app, the run ends and is not restarted. None of the native Kotlin code or the camera counting has been tested on a device yet; the first workflow run is its first compile.

## How the native layer is added

Capacitor generates the `android/` folder, so the Kotlin sources live in `native/android/`. `scripts/apply-native.py` copies them in, enables Kotlin in Gradle, adds the permissions and receivers to the manifest and replaces `MainActivity.java`. Both workflows run it. Locally: `npx cap add android && python3 scripts/apply-native.py && npx cap sync android`.

## Setup you do

1. **Supabase.** Run `fitpilot-supabase.sql` in the SQL Editor. Authentication > Providers > Email: on, and **turn "Confirm email" off** (usernames are not real inboxes, so nobody could confirm them).
2. **GitHub.** Push this folder. Settings > Secrets and variables > Actions:

| Kind | Name | Needed for |
|------|------|-----------|
| Variable or secret | `VITE_SUPABASE_URL` | both workflows (either kind works) |
| Secret or variable | `VITE_SUPABASE_ANON_KEY` | both workflows (either kind works) |
| Variable (optional) | `VITE_USERNAME_EMAIL_DOMAIN` | a domain you own, for the hidden usernames; default `fitpilot-accounts.com` |
| Secret | `ANDROID_KEYSTORE_BASE64` | release only |
| Secret | `ANDROID_KEYSTORE_PASSWORD` | release only |
| Secret | `ANDROID_KEY_ALIAS` | release only |
| Secret | `ANDROID_KEY_PASSWORD` | release only |

Use the anon (publishable) key only. Never the service-role key. The build stops with a clear message if the URL or key is empty.
3. **Debug APK.** Actions > Android debug APK > Run workflow. Download the artifact, install on your phone.
4. **Release keystore (once).**
   ```
   keytool -genkeypair -v -keystore fitpilot.jks -alias fitpilot -keyalg RSA -keysize 2048 -validity 10000
   base64 -w0 fitpilot.jks     # paste into ANDROID_KEYSTORE_BASE64
   ```
   Keep `fitpilot.jks` safe. If you lose it you cannot update an installed release app. Then run Actions > Android signed release APK.
5. **Local `.env`** (only for `npm run dev`): copy `.env.example` to `.env` and fill both values.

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
