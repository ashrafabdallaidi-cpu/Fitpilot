#!/usr/bin/env python3
"""Adds FITPILOT's Kotlin layer to the Capacitor-generated android/ project. Safe to run repeatedly.
Local use: npx cap add android && python3 scripts/apply-native.py && npx cap sync android"""
import pathlib
import re
import shutil
import sys


def die(msg):
    sys.exit('apply-native: ' + msg)


android = pathlib.Path('android')
if not android.is_dir():
    die('android/ not found. Run "npx cap add android" first.')

config = pathlib.Path('capacitor.config.ts').read_text()
app_id = re.search(r"appId:\s*['\"]([^'\"]+)['\"]", config).group(1)

# 1. Kotlin sources, and drop the Java MainActivity they replace
java_dir = android / 'app/src/main/java' / app_id.replace('.', '/')
java_dir.mkdir(parents=True, exist_ok=True)
for src in pathlib.Path('native/android').glob('*.kt'):
    (java_dir / src.name).write_text(src.read_text().replace('__PACKAGE__', app_id))
(java_dir / 'MainActivity.java').unlink(missing_ok=True)


def patch(path, marker, pattern, repl, what):
    text = path.read_text()
    if marker in text:
        return
    new, n = re.subn(pattern, repl, text, count=1)
    if n != 1:
        die(f'could not find {what} in {path}')
    path.write_text(new)


# 2. Enable Kotlin in Gradle
patch(android / 'build.gradle', 'kotlin-gradle-plugin',
      r"(classpath\s+['\"]com\.android\.tools\.build:gradle:[^'\"]+['\"])",
      r"\1\n        classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:2.1.20'",
      'the Android Gradle plugin line')
patch(android / 'app/build.gradle', 'kotlin-android',
      r"(apply plugin:\s*['\"]com\.android\.application['\"])",
      r"\1\napply plugin: 'kotlin-android'",
      'the application plugin line')

# 3. Permissions, receivers and the tracking service. Only adds what is missing.
manifest = android / 'app/src/main/AndroidManifest.xml'
text = manifest.read_text()
if '<application' not in text or '</application>' not in text:
    die('unexpected AndroidManifest.xml')
perms = ['POST_NOTIFICATIONS', 'SCHEDULE_EXACT_ALARM', 'RECEIVE_BOOT_COMPLETED', 'VIBRATE', 'WAKE_LOCK',
         'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION', 'CAMERA']
uses = ''.join(f'    <uses-permission android:name="android.permission.{p}" />\n'
               for p in perms if f'android.permission.{p}"' not in text)
parts = ''
if '.AlarmReceiver' not in text:
    parts += '''        <receiver android:name=".AlarmReceiver" android:exported="false" />
        <receiver android:name=".BootReceiver" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
            </intent-filter>
        </receiver>
'''
if '.RunService' not in text:
    parts += '        <service android:name=".RunService" android:exported="false" android:foregroundServiceType="location" />\n'
if 'android.hardware.camera' not in text:
    uses += '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n'
if 'android:host="auth"' not in text:
    if '</activity>' not in text:
        die('no <activity> in AndroidManifest.xml')
    text = text.replace('</activity>', f'''            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="{app_id}" android:host="auth" />
            </intent-filter>
        </activity>''', 1)
if uses:
    text = text.replace('<application', uses + '    <application', 1)
if parts:
    text = text.replace('</application>', parts + '    </application>', 1)
manifest.write_text(text)

# 4. FITPILOT launcher icon (adaptive and legacy)
res_src = pathlib.Path('native/res')
if res_src.is_dir():
    shutil.copytree(res_src, android / 'app/src/main/res', dirs_exist_ok=True)

print('apply-native: done for', app_id)
