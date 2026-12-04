import { Capacitor, registerPlugin } from '@capacitor/core';

export interface RunConfig {
  mode: 'run' | 'walk'; targetPaceSec: number; coach: boolean;
  phases: { name: string; kind: 'walk' | 'jog'; seconds: number }[];
  rate: number; volume: number; language: string;
  targetDistanceM: number; // 0 means no distance goal
}
export interface RunSnapshot {
  active: boolean; paused: boolean; finished: boolean; mode: 'run' | 'walk'; startedAt: number;
  activeSec: number; distanceM: number; speedMs: number; accuracy: number; fixes: number; gpsOn: boolean;
  phaseLabel: string; phaseKind: string; phaseRemaining: number; pointCount: number; points: [number, number][];
}

interface FitPilotApi {
  cancelAlarms(): Promise<void>;
  speak(o: { text: string; rate?: number; volume?: number; language?: string }): Promise<void>;
  stopSpeaking(): Promise<void>;
  openAppSettings(): Promise<void>;
  startRun(o: RunConfig): Promise<void>;
  pauseRun(): Promise<void>;
  resumeRun(): Promise<void>;
  stopRun(): Promise<void>;
  getRunState(o: { sinceIndex: number }): Promise<RunSnapshot>;
  requestPermissions(o?: { permissions: string[] }): Promise<Record<string, string>>;
}

export const FitPilot = registerPlugin<FitPilotApi>('FitPilot');
export const isNative = Capacitor.isNativePlatform();

/** A British male voice when the browser has one. Used only while developing on a computer. */
function britishMale(): SpeechSynthesisVoice | undefined {
  const uk = speechSynthesis.getVoices().filter((v) => /^en[-_]GB/i.test(v.lang));
  return uk.find((v) => /daniel|arthur|oliver|george|male/i.test(v.name) && !/female/i.test(v.name)) ?? uk[0];
}

/** Native Android TextToSpeech in the app (it picks the British male voice itself); the browser's voice on a computer. */
export async function speak(text: string, rate = 1, volume = 1, language = 'en-GB'): Promise<void> {
  if (isNative) return FitPilot.speak({ text, rate, volume, language });
  if (typeof speechSynthesis !== 'undefined') {
    const u = new SpeechSynthesisUtterance(text);
    u.rate = rate; u.volume = volume; u.lang = language; u.pitch = 0.9;
    const v = britishMale();
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
}
