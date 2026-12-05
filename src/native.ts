import { Capacitor, registerPlugin } from '@capacitor/core';
import { pickCoachVoice } from './voiceRank';

export interface RunConfig {
  mode: 'run' | 'walk'; targetPaceSec: number; coach: boolean; goalKm: number; // 0 means no distance goal
  phases: { name: string; kind: 'walk' | 'jog'; seconds: number }[];
  rate: number; volume: number; language: string; music: MusicMode;
}
export interface RunSnapshot {
  active: boolean; paused: boolean; finished: boolean; mode: 'run' | 'walk'; startedAt: number;
  activeSec: number; distanceM: number; speedMs: number; accuracy: number; fixes: number; gpsOn: boolean;
  phaseLabel: string; phaseKind: string; phaseRemaining: number; pointCount: number; points: [number, number][];
  goalM: number; goalNear: boolean; goalReached: boolean;
}

/** What other apps' audio does while the coach speaks: pause (mute) and resume, or get quieter and return. */
export type MusicMode = 'pause' | 'lower';
export type PermissionName = 'location' | 'camera' | 'notifications';
export type PermissionState = 'granted' | 'denied' | 'prompt' | 'prompt-with-rationale';
export interface InstalledVoice { name: string; language: string; recommended: boolean }

interface FitPilotApi {
  speak(o: { text: string; rate?: number; volume?: number; language?: string; keepMs?: number; music?: MusicMode }): Promise<void>;
  stopSpeaking(): Promise<void>;
  openAppSettings(): Promise<void>;
  openVoiceSettings(): Promise<void>;
  listVoices(): Promise<{ voices: InstalledVoice[] }>;
  setVoice(o: { name: string | null }): Promise<void>;
  startRun(o: RunConfig): Promise<void>;
  pauseRun(): Promise<void>;
  resumeRun(): Promise<void>;
  stopRun(): Promise<void>;
  getRunState(o: { sinceIndex: number }): Promise<RunSnapshot>;
  checkPermissions(): Promise<Record<PermissionName, PermissionState>>;
  requestPermissions(o?: { permissions: PermissionName[] }): Promise<Record<PermissionName, PermissionState>>;
}

export const FitPilot = registerPlugin<FitPilotApi>('FitPilot');
export const isNative = Capacitor.isNativePlatform();

/** Native Android TextToSpeech in the app; the browser's voice while developing on a computer. */
export async function speak(text: string, rate = 1, volume = 1, language = 'en-GB', keepMs?: number, music: MusicMode = 'pause'): Promise<void> {
  if (isNative) return FitPilot.speak({ text, rate, volume, language, keepMs, music });
  if (typeof speechSynthesis !== 'undefined') {
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices().map((v) => ({ name: v.name, language: v.lang, v }));
    const best = language === 'en-GB' ? pickCoachVoice(voices) : null;
    if (best) u.voice = best.v;
    u.rate = rate; u.volume = volume; u.lang = language;
    speechSynthesis.speak(u);
  }
}
