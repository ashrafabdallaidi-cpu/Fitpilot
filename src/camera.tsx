import { useEffect, useRef, useState } from 'react';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { RepCounter, measure, type Kind } from './pose';

/** On-device pose detection (MediaPipe). Frames stay in memory on the phone: nothing is recorded or uploaded. */
export function CameraCounter({ kind, onRep }: { kind: Kind; onRep: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const repCallback = useRef(onRep);
  repCallback.current = onRep;
  const [status, setStatus] = useState('Starting the camera…');
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    let stop = false;
    let raf = 0;
    let stream: MediaStream | null = null;
    let landmarker: PoseLandmarker | null = null;
    (async () => {
      try {
        const { FilesetResolver, PoseLandmarker: Pose } = await import('@mediapipe/tasks-vision');
        const files = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
        landmarker = await Pose.createFromOptions(files, {
          baseOptions: { modelAssetPath: '/mediapipe/pose_landmarker_lite.task', delegate: 'CPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
        const v = video.current;
        if (stop || !v) return;
        v.srcObject = stream;
        await v.play();
        setStatus('Place the phone so your whole body is in view, side on.');
        const counter = new RepCounter(kind);
        let last = -1;
        const loop = () => {
          if (stop) return;
          if (v.currentTime !== last && v.videoWidth > 0) {
            last = v.currentTime;
            const lm = landmarker!.detectForVideo(v, performance.now()).landmarks[0];
            const a = lm ? measure(kind, lm, v.videoWidth / v.videoHeight) : null;
            setSeen(a !== null);
            if (counter.update(a)) repCallback.current();
          }
          raf = requestAnimationFrame(loop);
        };
        loop();
      } catch (e) {
        setStatus(`Camera counting is unavailable: ${e instanceof Error ? e.message : 'unknown error'}. Count by tap instead.`);
      }
    })();
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      landmarker?.close();
    };
  }, [kind]);

  return (
    <div className="cam">
      <video ref={video} playsInline muted aria-label="Camera preview" />
      <p className={`msg ${seen ? 'ok' : 'err'}`} role="status">{seen ? 'Body detected. Counting.' : status}</p>
      <p className="dim">Frames are processed on this phone and are never recorded or sent anywhere. A rep counts only after a full down and up. You can correct the count before saving.</p>
    </div>
  );
}
