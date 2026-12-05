import { Capacitor, registerPlugin } from '@capacitor/core';

export interface AlarmSpec {
  id: number;
  kind: 'wake' | 'prepare' | 'session';
  hour: number;
  minute: number;
  days: number[]; // 1 = Sunday ... 7 = Saturday
  message: string;
  vibrate: boolean;
  volume: number; // 0-100
  rate: number;
  language: string;
  snoozeMinutes: number;
}

export interface DeviceInfo {
  sdk: number; release: string; manufacturer: string; model: string;
  exactAlarms: boolean; batteryUnrestricted: boolean; freeStorageMb: number; batteryPercent: number;
  hasCamera: boolean; hasGps: boolean; hasStepCounter: boolean; hasAccelerometer: boolean;
}

export interface RunConfig {
  mode: 'run' | 'walk'; targetPaceSec: number; targetKm: number; coach: boolean;
  phases: { name: string; kind: 'walk' | 'jog'; seconds: number }[];
  rate: number; volume: number; language: string;
}
export interface RunSnapshot {
  active: boolean; paused: boolean; finished: boolean; mode: 'run' | 'walk'; startedAt: number;
  activeSec: number; distanceM: number; speedMs: number; accuracy: number; fixes: number; gpsOn: boolean;
  phaseLabel: string; phaseKind: string; phaseRemaining: number; pointCount: number; points: [number, number][];
}

interface FitPilotApi {
  deviceInfo(): Promise<DeviceInfo>;
  scheduleAlarms(o: { alarms: AlarmSpec[] }): Promise<{ exact: boolean; count: number }>;
  cancelAlarms(): Promise<void>;
  speak(o: { text: string; rate?: number; volume?: number; language?: string }): Promise<void>;
  stopSpeaking(): Promise<void>;
  openExactAlarmSettings(): Promise<void>;
  openBatterySettings(): Promise<void>;
  openAppSettings(): Promise<void>;
  listVoices(): Promise<{ voices: { name: string; language: string }[] }>;
  setVoice(o: { name: string | null }): Promise<void>;
  startRun(o: RunConfig): Promise<void>;
  pauseRun(): Promise<void>;
  resumeRun(): Promise<void>;
  stopRun(): Promise<void>;
  getRunState(o: { sinceIndex: number }): Promise<RunSnapshot>;
  requestPermissions(o?: { permissions: string[] }): Promise<Record<string, string>>;
  checkPermissions(): Promise<Record<string, string>>;
}

export const FitPilot = registerPlugin<FitPilotApi>('FitPilot');
export const isNative = Capacitor.isNativePlatform();

/**
 * Native Android TextToSpeech in the app; the browser's voice while developing on a computer.
 * Resolves when the sentence has been spoken (or was cut off by the next one), so callers can pace by it.
 */
export async function speak(text: string, rate = 1, volume = 1, language = 'en-GB'): Promise<void> {
  if (isNative) return FitPilot.speak({ text, rate, volume, language });
  if (typeof speechSynthesis !== 'undefined') {
    return new Promise<void>((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = rate; u.volume = volume; u.lang = language; u.pitch = 0.9;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    });
  }
}

export async function stopSpeaking(): Promise<void> {
  if (isNative) return FitPilot.stopSpeaking();
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}
