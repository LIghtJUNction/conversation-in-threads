// A single, continuous camera move. Coordinates in the right column are
// the internal age of the two organisms, which slows down in the gaps.
export const DURATION = 56;
const pace = [
  [0, 0],
  [1.65, 1.65],
  [4.8, 4.15],
  [7.35, 5.8],
  [11.75, 8.96],
  [13.3, 10.36],
  [16.6, 11.55],
  [19.3, 13.65],
  [22.4, 16.3],
  [26.5, 20.4],
  [32, 25.9],
  [37.7, 31.7],
  [40.1, 33.6],
  [43.1, 36.6],
  [46.2, 39.36],
  [48.3, 41.38],
  [50.3, 42.6],
  [56, 45.4],
];
export function age(t) {
  let k = 0;
  while (k + 2 < pace.length && t > pace[k + 1][0]) ++k;
  const [a, x] = pace[k],
    [b, y] = pace[k + 1],
    dt = b - a;
  const phase = Math.max(0, Math.min(1, (t - a) / dt)),
    v = 1 - phase;
  const rate = (i) =>
    i === pace.length - 1
      ? 0.3
      : i === 0
        ? 1
        : (pace[i + 1][1] - pace[i - 1][1]) / (pace[i + 1][0] - pace[i - 1][0]);
  return (
    x + phase * phase * (1 + 2 * v) * (y - x) + dt * phase * v * (v * rate(k) - phase * rate(k + 1))
  );
}

// Each hit has an onset, a position on the body and a width. The two
// replies have the same rhythm. Only the second travels within the caller.
export const taps = [
  [0.095, 0, 0],
  [0.58, 0, 1],
  [4.19, 1, 0],
  [4.56, 1, 1],
  [5.085, 1, 2],
  [49.16, 2, 0],
  [49.645, 2, 1],
  [51.87, 3, 0],
  [52.24, 3, 1],
  [52.765, 3, 2],
];
export function knock(t, vec) {
  let k = taps.length - 1;
  while (k > 0 && taps[k][0] > t + 0.022) k--;
  const [at, group, i] = taps[k];
  const delta = t - at;
  const power =
    delta < -0.022
      ? 0
      : Math.max(0, Math.min(1, (delta + 0.022) * 26)) * Math.exp(-Math.max(0, delta) * 5.3);
  vec.set(delta, group, i, power);
}

// Times in seconds, x/y in viewport coordinates, height in 1080p pixels.
// Anchor is the point the loose ends pull toward. The last two values
// specify the line's tilt (degrees), and the index of the large character.
export const lines = [
  [1.75, 5.04, '我敲了两下', 0, 0.417, 0.715, 88, 0.278, 0.53, -4, 3],
  [4.48, 7.91, '黑暗回了三下', 1, 0.634, 0.193, 85, 0.732, 0.51, -3, 4],
  [7.69, 11.34, '我怕它走', 0, 0.209, 0.683, 79, 0.295, 0.51, -7, 1],
  [9.04, 12.03, '把线拉得太紧', 0, 0.343, 0.856, 81, 0.486, 0.54, -5, 5],
  [11.83, 15.0, '疼', 1, 0.574, 0.454, 217, 0.732, 0.42, 4, 0],
  [14.26, 17.57, '对不起', 0, 0.349, 0.514, 96, 0.22, 0.48, 5, 2, 'column'],
  [16.72, 20.05, '别走', 1, 0.527, 0.305, 128, 0.78, 0.39, -7, 1],
  [19.74, 23.19, '分你一根', 1, 0.311, 0.162, 93, 0.532, 0.48, -4, 2],
  [24.36, 27.93, '我的也给你', 0, 0.285, 0.834, 90, 0.448, 0.52, 3, 3],
  [44.33, 47.98, '松手试试', 1, 0.361, 0.158, 89, 0.467, 0.46, 4, 0],
  [48.15, 51.33, '我又敲了两下', 0, 0.372, 0.805, 85, 0.257, 0.525, -3, 4],
  [51.32, 55.57, '那三下', 1, 0.455, 0.343, 98, 0.252, 0.56, -5, 1],
  [52.68, 55.96, '响在我胸口', 2, 0.506, 0.553, 87, 0.261, 0.52, -4, 3],
];
