// Keep optical events, music and frame ranges on the same clock.
// The instrument score is in organism time; taps are in camera time.
import { writeFileSync } from 'node:fs';
import { taps, lines, age, DURATION } from '../src/story.js';
const cues = Array.from(
  { length: DURATION * 100 + 1 },
  (_, i) => Math.round(1e5 * age(i / 100)) / 1e5,
);
writeFileSync(
  'cinema/clock.json',
  JSON.stringify({
    duration: DURATION,
    taps,
    cues,
    writing: lines.map(([a, b, text, v]) => [a, b, text, v]),
  }),
);
const action = [
  [
    'knock',
    0,
    7.7,
    'Establish a rhythm made of two knocks and three answers.',
    'The amber crossing, then a cold answering shudder.',
    'Back away until the two pulse sources are legible.',
  ],
  [
    'strain',
    7.7,
    12,
    'Turn curiosity into a painful tug.',
    'Ripples which become a taut bright line.',
    'Close in until neither body fits the frame.',
  ],
  [
    'break',
    12,
    17,
    'Give the hurt one beat without a response.',
    'The retreating ends and the air in between.',
    'Reverse the approach, then hold the empty space.',
  ],
  [
    'offer',
    17,
    24,
    'Let the injured body lead the next approach.',
    'A blue tip and an answering copper loop.',
    'Cross the axis in a low macro move.',
  ],
  [
    'exchange',
    24,
    32,
    'The gift of one thread turns into thousands.',
    'Tracing a new colour through each mass.',
    'Pull out to take in both shapes, then follow the shared band.',
  ],
  [
    'knot',
    32,
    43.5,
    'Hear the two voices synchronise without words.',
    'The vanishing separation, three lobes and a single hollow.',
    'Arc through the layered coil to its luminous face.',
  ],
  [
    'release',
    43.5,
    48.1,
    'Both let go voluntarily.',
    'The thin last ligature.',
    'Ease back on the original side of the pair.',
  ],
  [
    'inside',
    48.1,
    56,
    'Locate the three returning notes inside the first speaker.',
    'An amber pair and a blue triple travelling in the same body.',
    'Let the two silhouettes separate and hold on the left pulse.',
  ],
];
const events = taps.map(([at, group, i], j) => ({
  id: 'strike' + j,
  at,
  kind: ['Left call', 'Right reply', 'Second left call', 'Reply inside left'][group] + ' ' + (i + 1),
}));
const extra = [
  ['breakaway', 11.96, 'The cord releases'],
  ['lift', 18.76, 'The blue ends reach out first'],
  ['exchange', 26.64, 'Blue strands are visible in the copper coil'],
  ['union', 38.7, 'The crest opens'],
  ['free', 48.07, 'No link remains'],
];
const scene = {
  schema_version: 1,
  video: {
    width: 1920,
    height: 1080,
    duration: DURATION,
    fps: 60,
    audio: 'required',
    codec: 'h264',
    pixel_format: 'yuv420p',
  },
  shots: action.map(([id, start, end, purpose, focal_subject, camera_reason]) => ({
    id,
    start,
    end,
    purpose,
    focal_subject,
    camera_reason,
  })),
  events: [...events, ...extra.map(([id, at, kind]) => ({ id, at, kind }))].sort(
    (a, b) => a.at - b.at,
  ),
  sound_cues: events.map(({ id }, i) => ({ id: 'tone' + i, event: id, duration: 1.35 })),
  text: lines.map(([a, b, text, v, x, y, em, px, py, angle, hero, axis], i) => {
    const w = Math.ceil(em * (axis ? 2.1 : 1.06 * text.length + 1.1));
    const h = Math.ceil(em * (axis ? 4.38 : 1.9 + text.length * Math.abs(angle) * 0.018));
    return {
      id: 'thread' + i,
      text,
      ...(i === 2 || i === 3 ? { overlap_group: 'one-sentence' } : {}),
      enter: a,
      readable_from: +(a + 0.83).toFixed(2),
      readable_until: +(b - 0.54).toFixed(2),
      exit: b,
      min_hold: text.length > 4 ? 1.52 : 1.25,
      bounds: {
        x: Math.round(x * 1920 - w / 2),
        y: Math.round(y * 1080 - h / 2),
        width: w,
        height: h,
      },
    };
  }),
};
writeFileSync('cinema/plan.json', JSON.stringify(scene, null, 2) + '\n');
const cut = scene.shots.map(({ id, start, end }) =>
  ['cut', id, 'take', Math.round(start * 60), Math.round(end * 60)].join(' '),
);
writeFileSync(
  'cinema/edit.vsh',
  [
    '# A Conversation in Threads / 暗号',
    'read take silk.mkv 0 ' + DURATION * 60,
    ...cut,
    'join picture ' + action.map((s) => s[0]).join(' '),
    'audio picture conversation.wav',
    'stats',
    'write picture Threads-Secret-Knock.mp4',
    '',
  ].join('\n'),
);
