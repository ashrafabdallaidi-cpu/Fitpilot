# FITPILOT

Personal fitness coach for Android. React + TypeScript + Vite inside Capacitor 8, Supabase backend. Home workouts only: bodyweight, a loaded backpack, water jugs, a chair and a towel.

## What works in this version

- Five-tab app: Home, Run, Workouts, Progress, Profile, in matte black, electric crimson and soft silver, with Barlow Condensed headings, red glows and a floating pill navigation bar.
- **Accounts, and nobody is built in.** The app ships with no name, age, height or weight. You sign up with an email and a password (no Google sign-in). First time in, a set-up screen asks for your name, date of birth, sex, height, weight and fitness goal (health conditions are optional). Everything is saved to your Supabase account: name, date of birth, sex, height, weight, experience, running ability and units go in the `profiles` row, and goal, activity level, health conditions and the "set-up done" flag go in the account's own metadata (`fp_goal`, `fp_activity`, `fp_conditions`, `fp_onboarded`), so no new SQL is needed. Your exact date of birth is stored and your age is worked out from it every time it is shown, so it goes up by itself on your birthday. Friends can each make their own account on the same app, and one phone can hold several accounts without mixing them up.
- **Daily calorie limit:** worked out from your profile with the Mifflin-St Jeor formula and your activity level. Goals are Lose fat slowly (a 10, 15 or 20 percent deficit depending on BMI, never more than 500 kcal), Stay the same weight, or Build muscle (small surplus). It never goes below the lowest limit for your size, sets no deficit if you are under 18 or your BMI is under 18.5, and shows protein guidance in grams. You can type your own number instead and switch back. Home shows eaten, left and over-limit warnings, including a warning before an added food would take you over.
- **Calories burnt (estimates):** strength workouts use (MET - 1) x body weight x hours, with the MET chosen from your average difficulty score (3.5, 4.5 or 6.0). Runs and walks use distance and body weight. They are estimates, not measurements.
- **Nothing counts until you check it.** A strength session is held as unfinished until you review it (sets, reps, minutes, calories) and press Confirm. Closing the app does not lose it: it is offered for review next time. A GPS run or walk ends as a draft: you check or correct the distance and minutes and confirm, or discard it. Progress shows the distance covered, time, pace, calories and all-time totals from confirmed sessions only.
- 12-week programme data: three phases, your weekly schedule, 40 home-only exercises, run/walk interval progression.
- **Supabase is the source of truth.** Profile, set-up answers and logs live in your account. The phone keeps a working copy per account so a run or workout recorded without signal waits and uploads when you are back online. There is no local-only mode. If a build has no `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, the app says it is not connected instead of running.
- **My measurements (Profile):** weight, chest, waist, hip, arm, forearm, shoulders, neck and thigh. Until you have saved some it is a form with a big **Save measurements** button. After you save, the boxes are replaced by your saved numbers, with a very small **Edit** button, and the card says "Your measurements were saved successfully." once they are on your account (if you are offline it says they will finish saving when you are back online). Only the numbers you changed are saved, so an unchanged number does not add a point to its chart. They upload to `body_measurements`, and signing in on a new phone brings them back. Weight saved here also updates your calorie limit.
- **Music while the coach speaks:** if music is playing, the coach asks Android for audio focus, so the music app mutes (or gets quieter, your choice in Coach voice) while it speaks and carries on by itself afterwards. During a rep count the music stays quiet from the first number to "Well done" instead of stuttering between numbers. It works with any music app that follows Android's audio focus rules, which includes the common ones.
- **Profile is for you and your permissions.** It shows your details and age, a Permissions section where you allow precise Location, Camera and Notifications (and open Android's app settings if one was blocked), the coach voice, sync status and sign out. It shows no phone model or other device information, and there are no alarms.
- **Guided strength sessions:** today's exercises set by set. The coach does not read instructions aloud. It says "Let us now do wall push-up. Starting in three, two, one.", then counts each rep out loud ("one, two, three...") up to the target, with the pace you choose (2, 2.5, 3 or 4 seconds a rep). Holds have a spoken countdown, and rest is timed. Every exercise has a **checkbox**; **Done / Next workout** moves on to the next exercise, and **Done for Today** (after you check the minutes) counts the workout and uploads the sets, session, calories and personal records to Supabase straight away. Weight used, difficulty score and personal-record detection are included. You can still tap to count or use the camera.
- **Exercise library:** all 40 home exercises with written instructions, common mistakes and safety notes.
- **Water and food tracker** on Home with Kenyan staples (eggs, beans, ndengu, sukuma wiki, cabbage, ugali, rice, sweet potato, milk, fish, bananas, avocado, groundnuts). Values are estimates for typical portions and are labelled that way. Food counts against your daily calorie limit.
- **Progress:** daily report, 7-day summary, strength charts for chest, arms, forearms, shoulders, neck, glutes and core, and trend charts for your body measurements. Changes are only shown when two or more entries exist. You enter the measurements themselves in Profile.
- **GPS run and walk tracker (native Kotlin foreground service):** keeps tracking with the screen locked or the app minimised. Live time, distance, pace, speed, average pace, estimated calories, GPS quality and route. Pause, resume and stop. Spoken pace coaching against your target (slow down, speed up, on target) with filtering for weak GPS and spacing between messages, kilometre calls, guided warm-up, jog, recovery and cool-down phases with 3-2-1 countdowns, and the spoken finish message. Walk mode covers the evening walk. If location is denied you can log a session by hand. **Distance goals:** pick 2, 3 or 5 km (or type your own) before starting. The coach watches the GPS distance, tells you when you are nearly there, calls the finish when you reach it, and asks which muscle group to train next (biceps, triceps, thighs or stomach and core). A tap on a choice opens the Workouts library on that muscle.
- **Camera rep counting (on-device MediaPipe pose detection):** push-up variations, squats and reverse lunges. Place the phone so your whole body is in view, side on. A rep counts only after a full down and up, each rep is announced, and you confirm or correct the count before saving. Frames are processed on the phone and never recorded or uploaded. The pose model and WASM files are copied into the app at build time by `scripts/prepare-camera.mjs`.
- **Password reset inside the app:** the email link opens FITPILOT, which asks for a new password.
- **Coach voice:** a firm British male voice. On Android the app picks the best installed British English male voice (Google's `en-gb` voices with the codes gbb, gbd and rjs are male; gba, gbc and gbg are female), prefers offline voices, and lowers the pitch slightly. If none is installed, Profile says so and opens Android's voice settings so you can install one; you can also choose any installed voice yourself. The voice is only as natural as the voice data on the phone.
- **Sync to Supabase:** workouts, runs and walks with routes, food, water, measurements and daily totals upload automatically when you are online (at start, every 5 minutes, when the app returns to view, and when the phone reconnects) or with "Sync now" on Profile. Everything still works offline. Uploads are safe to repeat: every record has a fixed id. Route point times in Supabase are evenly spaced estimates because the phone stores positions only.
- **Web dashboard for Render (optional):** run history, workout history, progress charts, body measurements and account settings, read from Supabase. The Android app never needs it.
- **Ask the coach:** a Supabase Edge Function calls Google's Gemini with a key that lives only in Supabase. The app shows what is sent.
- **Personal records:** best reps, heaviest weight and longest hold for each exercise, plus your longest run and fastest pace (runs of 1 km or more), shown on Progress. A set that beats an earlier one is flagged at the end of your session. Records upload to Supabase (`personal_records`) and show on the dashboard.
- **Labelled diagrams:** 27 of the 40 exercises show side-view start and finish diagrams with the muscle worked and a movement arrow, in the library and before each set. They are simple stick figures, not photos or video. Diagrams that only approximate an exercise say so; the other 13 show a note to follow the written steps.
- **Logo and launcher icon:** your red F-and-arrow logo, used exactly as supplied (`assets/logo-source.jpg`, only resized, never redrawn), is the app icon (adaptive, legacy and round, on black), the splash screen, the favicon and the mark on Home and the sign-in screen. `native/res/` holds the Android icon and splash images, which `scripts/apply-native.py` copies into the generated `android/` project. Android keeps the old icon cached, so uninstall the earlier build before installing this one.
- **Workouts screen in the style of your references:** tabs for Muscle library, 12-week plan and Arms and upper. The library has a chip for each muscle group and cards with the diagram, numbered steps, common mistakes and safety notes. A Diagrams chip turns the diagrams on or off. Arms and upper shows strength, personal records and arm, forearm, shoulder and neck measurements.
- Unit tests for the programme, session, nutrition, calorie plan, profile and account, voice choice, workout confirmation, measurement, run, camera-counting and sync logic. A separate `Checks` workflow runs lint, type checks and tests. Debug and signed release APK workflows.

## Not built yet

Left out on purpose: camera counting beyond push-ups, squats and lunges, and restoring workout, run and food history onto a new phone (your profile comes back when you sign in, but sync only uploads logs). Photos or video demonstrations, and diagrams for 13 exercises, are not included. Tracking uses the phone's GPS only, with no background-location permission: if Android or you kill the app, the run ends and is not restarted. None of the native Kotlin code or the camera counting has been tested on a device yet; the first workflow run is its first compile.

## How the native layer is added

Capacitor generates the `android/` folder, so the Kotlin sources live in `native/android/`. `scripts/apply-native.py` copies them in, enables Kotlin in Gradle, adds the location, camera and notification permissions and the tracking service to the manifest (and removes the alarm receiver and permissions that older builds added) and replaces `MainActivity.java`. Both workflows run it. Locally: `npx cap add android && python3 scripts/apply-native.py && npx cap sync android`.

## Setup you do

1. **Supabase.** Run `fitpilot-supabase.sql` in the SQL Editor. Authentication > Providers: Email on (the app uses email and password only; Google is not needed). The `profiles` table needs the columns full_name, date_of_birth, gender, height_cm, weight_kg, experience, running_ability and units, which your existing setup has. Sign-up creates the account, and the app fills the profile in during set-up. Authentication > URL Configuration: set Site URL. Turn "Confirm email" on or off as you prefer.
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
