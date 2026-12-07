// Generated: side-view stick-figure diagrams. Joints in order: head, shoulder, hip, knee, ankle, elbow, wrist, then optionally knee2, ankle2.
import { EXTRA_DIAGRAM, EXTRA_POSES } from './posesExtra';
export type Line = [number, number, number, number];
export interface Template {
  a: number[]; b?: number[]; key?: number; hl: number; muscle: string; start: string; end: string; cue: string;
  rects?: [number, number, number, number][];
  lines?: Line[]; // fixed equipment drawn in both poses: bench, pad, bar
  la?: Line[]; lb?: Line[]; // equipment that differs between the start and the finish: cables, plates
  lab?: [number, number]; // where the muscle label goes, when the default spot is crowded
}
export interface DiagramSpec { t: string; weight?: boolean; bag?: 'torso' | 'hip'; approx?: string; front?: boolean } // front: drawn from the front, not the side

export const POSES: Record<string, Template> = {
 "pushup": {
  "a": [
   188,
   74,
   170,
   80,
   112,
   101,
   76,
   115,
   40,
   128,
   170,
   104,
   170,
   128
  ],
  "b": [
   188,
   113,
   170,
   116,
   112,
   121,
   76,
   125,
   40,
   128,
   147,
   122,
   170,
   128
  ],
  "key": 1,
  "hl": 1,
  "muscle": "Chest",
  "start": "Arms straight",
  "end": "Chest near floor",
  "cue": "Keep one straight line from head to heels."
 },
 "knee": {
  "a": [
   184,
   69,
   170,
   80,
   140,
   104,
   110,
   128,
   82,
   112,
   170,
   104,
   170,
   128
  ],
  "b": [
   188,
   113,
   170,
   116,
   140,
   122,
   110,
   128,
   82,
   112,
   147,
   122,
   170,
   128
  ],
  "key": 1,
  "hl": 1,
  "muscle": "Chest",
  "start": "Arms straight",
  "end": "Chest near floor",
  "cue": "Keep a straight line from head to knees."
 },
 "incline": {
  "a": [
   176,
   38,
   160,
   44,
   100,
   86,
   70,
   107,
   40,
   128,
   160,
   68,
   160,
   92
  ],
  "b": [
   176,
   70,
   160,
   76,
   100,
   102,
   70,
   115,
   40,
   128,
   138,
   84,
   160,
   92
  ],
  "key": 1,
  "hl": 1,
  "muscle": "Chest",
  "start": "Arms straight",
  "end": "Chest to the chair",
  "cue": "Keep your body straight and the chair braced.",
  "rects": [
   [
    150,
    92,
    50,
    6
   ],
   [
    152,
    98,
    4,
    34
   ],
   [
    194,
    98,
    4,
    34
   ]
  ]
 },
 "squat": {
  "a": [
   114,
   10,
   112,
   22,
   110,
   60,
   110,
   94,
   110,
   128,
   136,
   26,
   158,
   26
  ],
  "b": [
   121,
   52,
   111,
   67,
   92,
   100,
   126,
   100,
   112,
   128,
   135,
   71,
   157,
   71
  ],
  "key": 2,
  "hl": 2,
  "muscle": "Glutes and legs",
  "start": "Standing tall",
  "end": "Thighs near parallel",
  "cue": "Knees track over toes; chest up."
 },
 "lunge": {
  "a": [
   114,
   10,
   112,
   22,
   110,
   60,
   110,
   94,
   110,
   128,
   108,
   42,
   106,
   62,
   104,
   94,
   104,
   128
  ],
  "b": [
   113,
   34,
   112,
   50,
   112,
   86,
   142,
   90,
   142,
   126,
   110,
   70,
   110,
   88,
   96,
   118,
   70,
   128
  ],
  "key": 2,
  "hl": 2,
  "muscle": "Glutes",
  "start": "Standing tall",
  "end": "Both knees about 90 degrees",
  "cue": "Front knee stays over the ankle."
 },
 "bridge": {
  "a": [
   46,
   122,
   62,
   126,
   100,
   126,
   128,
   96,
   150,
   126,
   82,
   126,
   104,
   126
  ],
  "b": [
   46,
   122,
   62,
   126,
   96,
   104,
   130,
   92,
   150,
   126,
   82,
   126,
   104,
   126
  ],
  "key": 2,
  "hl": 2,
  "muscle": "Glutes",
  "start": "Hips down",
  "end": "Hips up, squeeze",
  "cue": "Squeeze the glutes; do not over-arch."
 },
 "donkey": {
  "a": [
   174,
   88,
   156,
   92,
   118,
   92,
   118,
   128,
   88,
   128,
   156,
   110,
   156,
   128
  ],
  "b": [
   174,
   88,
   156,
   92,
   118,
   92,
   90,
   100,
   92,
   66,
   156,
   110,
   156,
   128
  ],
  "key": 3,
  "hl": 2,
  "muscle": "Glutes",
  "start": "Hands and knees",
  "end": "Heel to the ceiling",
  "cue": "Hips stay level; core tight."
 },
 "plank": {
  "a": [
   156,
   94,
   140,
   100,
   85,
   114,
   58,
   121,
   30,
   128,
   140,
   128,
   170,
   128
  ],
  "hl": 2,
  "muscle": "Core",
  "start": "Hold",
  "end": "",
  "cue": "One straight line from head to heels; keep breathing."
 },
 "deadbug": {
  "a": [
   46,
   122,
   62,
   126,
   100,
   126,
   100,
   92,
   134,
   92,
   62,
   102,
   62,
   78
  ],
  "b": [
   46,
   122,
   62,
   126,
   100,
   126,
   100,
   92,
   134,
   92,
   44,
   124,
   26,
   124,
   136,
   122,
   170,
   126
  ],
  "key": 6,
  "hl": 2,
  "muscle": "Core",
  "start": "Arms up, knees over hips",
  "end": "Opposite arm and leg lower",
  "cue": "Lower back stays on the floor."
 },
 "revcrunch": {
  "a": [
   46,
   122,
   62,
   126,
   100,
   126,
   100,
   92,
   134,
   92,
   80,
   126,
   104,
   126
  ],
  "b": [
   46,
   122,
   62,
   126,
   104,
   112,
   96,
   80,
   126,
   76,
   80,
   126,
   104,
   126
  ],
  "key": 2,
  "hl": 2,
  "muscle": "Core",
  "start": "Knees over hips",
  "end": "Hips curl up",
  "cue": "Go slowly; no swinging."
 },
 "legraise": {
  "a": [
   46,
   122,
   62,
   126,
   100,
   126,
   134,
   126,
   168,
   126,
   80,
   126,
   104,
   126
  ],
  "b": [
   46,
   122,
   62,
   126,
   100,
   126,
   100,
   92,
   100,
   58,
   80,
   126,
   104,
   126
  ],
  "key": 4,
  "hl": 2,
  "muscle": "Core",
  "start": "Legs low",
  "end": "Legs vertical",
  "cue": "Lower slowly; your back stays down."
 },
 "curl": {
  "a": [
   112,
   8,
   112,
   22,
   110,
   60,
   110,
   94,
   110,
   128,
   112,
   50,
   112,
   76
  ],
  "b": [
   112,
   8,
   112,
   22,
   110,
   60,
   110,
   94,
   110,
   128,
   114,
   50,
   134,
   32
  ],
  "key": 6,
  "hl": 5,
  "muscle": "Biceps",
  "start": "Arm down",
  "end": "Curl up",
  "cue": "Your elbow stays at your side."
 },
 "press": {
  "a": [
   112,
   6,
   112,
   22,
   110,
   60,
   110,
   94,
   110,
   128,
   126,
   38,
   120,
   14
  ],
  "b": [
   112,
   6,
   112,
   22,
   110,
   60,
   110,
   94,
   110,
   128,
   116,
   -4,
   114,
   -30
  ],
  "key": 6,
  "hl": 1,
  "muscle": "Shoulders",
  "start": "Hands at shoulders",
  "end": "Press overhead",
  "cue": "Ribs down; core tight."
 },
 "raise": {
  "a": [
   112,
   8,
   112,
   22,
   110,
   60,
   110,
   94,
   110,
   128,
   112,
   46,
   112,
   70
  ],
  "b": [
   112,
   8,
   112,
   22,
   110,
   60,
   110,
   94,
   110,
   128,
   136,
   24,
   160,
   24
  ],
  "key": 6,
  "hl": 1,
  "muscle": "Shoulders",
  "start": "Arms down",
  "end": "Shoulder height",
  "cue": "Soft elbows; no swinging."
 },
 "wrist": {
  "a": [
   90,
   46,
   90,
   62,
   90,
   100,
   130,
   100,
   130,
   128,
   100,
   86,
   130,
   98
  ],
  "b": [
   90,
   46,
   90,
   62,
   90,
   100,
   130,
   100,
   130,
   128,
   100,
   86,
   132,
   84
  ],
  "key": 6,
  "hl": 5,
  "muscle": "Forearms",
  "start": "Hand lowered",
  "end": "Wrist curled up",
  "cue": "Your forearm stays on your thigh."
 },
 "dip": {
  "a": [
   66,
   36,
   62,
   50,
   80,
   88,
   114,
   96,
   140,
   124,
   62,
   75,
   62,
   100
  ],
  "b": [
   66,
   64,
   62,
   78,
   80,
   116,
   114,
   110,
   140,
   126,
   46,
   92,
   62,
   100
  ],
  "key": 1,
  "hl": 5,
  "muscle": "Triceps",
  "start": "Arms straight",
  "end": "Elbows about 90 degrees",
  "cue": "Shoulders down; do not go too deep.",
  "rects": [
   [
    14,
    100,
    48,
    6
   ],
   [
    16,
    106,
    4,
    26
   ],
   [
    56,
    106,
    4,
    26
   ]
  ]
 },
 "carry": {
  "a": [
   112,
   8,
   112,
   22,
   110,
   60,
   110,
   94,
   110,
   128,
   112,
   46,
   112,
   72,
   118,
   94,
   96,
   126
  ],
  "hl": 5,
  "muscle": "Forearms and grip",
  "start": "Hold",
  "end": "",
  "cue": "Stand tall and walk steadily."
 },
 "chintuck": {
  "a": [
   118,
   10,
   112,
   26,
   110,
   60,
   110,
   94,
   110,
   128,
   108,
   46,
   108,
   70
  ],
  "b": [
   111,
   10,
   112,
   26,
   110,
   60,
   110,
   94,
   110,
   128,
   108,
   46,
   108,
   70
  ],
  "key": 0,
  "hl": 0,
  "muscle": "Neck",
  "start": "Head forward",
  "end": "Chin tucked back",
  "cue": "A small, gentle movement."
 },
 "neckpress": {
  "a": [
   112,
   10,
   112,
   26,
   110,
   60,
   110,
   94,
   110,
   128,
   136,
   32,
   122,
   10
  ],
  "hl": 0,
  "muscle": "Neck",
  "start": "Hold",
  "end": "",
  "cue": "Press gently; your head does not move."
 }
};

export const DIAGRAM: Record<string, DiagramSpec> = {
 "pushup": {
  "t": "pushup"
 },
 "close-pushup": {
  "t": "pushup",
  "approx": "Your hands are closer together than shown."
 },
 "loaded-pushup": {
  "t": "pushup",
  "bag": "torso",
  "approx": "A packed backpack sits on your upper back."
 },
 "knee-pushup": {
  "t": "knee"
 },
 "incline-pushup": {
  "t": "incline"
 },
 "squat": {
  "t": "squat"
 },
 "goblet-squat": {
  "t": "squat",
  "weight": true,
  "approx": "Hold the backpack against your chest."
 },
 "reverse-lunge": {
  "t": "lunge",
  "approx": "Step back into the lunge. The diagram shows the bottom position."
 },
 "glute-bridge": {
  "t": "bridge"
 },
 "hip-thrust": {
  "t": "bridge",
  "bag": "hip",
  "approx": "Your upper back rests on a sofa edge."
 },
 "donkey-kick": {
  "t": "donkey"
 },
 "plank": {
  "t": "plank"
 },
 "dead-bug": {
  "t": "deadbug"
 },
 "reverse-crunch": {
  "t": "revcrunch"
 },
 "leg-raise": {
  "t": "legraise"
 },
 "backpack-curl": {
  "t": "curl",
  "weight": true
 },
 "hammer-curl": {
  "t": "curl",
  "weight": true
 },
 "concentration-curl": {
  "t": "curl",
  "weight": true,
  "approx": "Do this seated with your elbow on your inner thigh."
 },
 "backpack-press": {
  "t": "press",
  "weight": true
 },
 "front-raise": {
  "t": "raise",
  "weight": true
 },
 "lateral-raise": {
  "t": "raise",
  "weight": true,
  "approx": "Raise your arms out to the sides, not forward."
 },
 "wrist-curl": {
  "t": "wrist",
  "weight": true
 },
 "reverse-wrist-curl": {
  "t": "wrist",
  "weight": true,
  "approx": "Your palm faces down."
 },
 "chair-dip": {
  "t": "dip"
 },
 "farmer-carry": {
  "t": "carry",
  "weight": true
 },
 "chin-tuck": {
  "t": "chintuck"
 },
 "neck-flexion": {
  "t": "neckpress",
  "approx": "Your palm is on your forehead."
 }
};

// Gym and extra exercises live in their own file.
Object.assign(POSES, EXTRA_POSES);
Object.assign(DIAGRAM, EXTRA_DIAGRAM);
