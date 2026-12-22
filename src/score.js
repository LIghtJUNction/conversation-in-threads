// Choreography in seconds. Spatial units are independent of viewport size.
export { DURATION } from './story.js';
export const ease = (lo, hi, t) => {
  const x = Math.min(1, Math.max(0, (t - lo) / (hi - lo)));
  return x * x * (3 - 2 * x);
};
export const bell = (t, at, width) => Math.exp(-(((t - at) / width) ** 2));
export function beats(t) {
  const e = (a, b) => ease(a, b, t);
  const recoil = e(8.85, 9.85) - e(10.2, 13.9);
  const fold = e(24.4, 29.3) - e(35.1, 39.8);
  const birth = e(34.85, 39.5);
  const apart =
    1.71 +
    0.42 * e(0.4, 3.7) -
    0.55 * e(4.1, 8.5) +
    0.81 * recoil +
    0.33 * e(9.6, 11.2) -
    0.22 * e(13.6, 17.7) -
    0.2 * e(21.5, 25.9) -
    1.1 * fold +
    0.43 * birth +
    0.14 * e(40, 44) +
    0.47 * e(41.5, 43.75);
  return [apart, recoil, fold, birth];
}
// Keys are time, vertical gate at focus, azimuth, elevation, roll (degrees),
// aim x/y/z, focal offset and diameter of the defocus at one unit from focus.
// Cubic interpolation with bounded slopes prevents overshoot in the dives.
const keys = [
  [0, 0.86, -8, 11, -14, 0.016, 0.024, 0.04, 0.01, 16],
  [0.85, 1.33, -5, 8, -10, 0.004, 0.01, 0.02, 0, 12],
  [2.1, 2.88, -1, -2, -7, -0.07, 0.03, 0.03, 0.02, 6],
  [4.3, 4.95, 10, -10, 1, -0.05, -0.04, 0, 0, 1.4],
  [6, 4.78, 13, -4, 3, -0.04, 0.02, 0.08, 0, 1.9],
  [7.7, 2.98, 12, 9, 14, 0.07, 0.08, 0.08, 0, 3.6],
  [8.9, 2.16, 5, 8, 5, 0, 0.03, 0, 0, 5.5],
  [10.4, 5.33, 6, 8, 0, 0, 0.02, 0, 0, 1.1],
  [11.7, 5.08, -10, 0, -5, 0, 0.06, 0, 0, 1.5],
  [13.7, 2.65, -32, -18, -12, 0.23, 0.02, 0, 0, 4],
  [15.3, 1.19, -29, -12, -23, 0.025, 0.17, 0, 0, 14],
  [16.3, 0.95, -22, -3, -22, -0.025, 0.17, 0, 0, 16],
  [17.7, 1.7, -14, 8, -8, -0.04, 0.04, 0, 0.05, 7],
  [19.6, 4.26, 1, 14, 2, 0, 0, 0, 0, 1.6],
  [21.6, 4.34, 14, 23, 7, 0.05, 0.0, 0, 0, 1.8],
  [23.8, 1.87, 43, 17, 21, -0.2, 0.02, 0.18, -0.06, 6],
  [25.4, 1.48, 69, 6, 36, 0.02, 0.1, 0.13, 0, 9],
  [27.2, 2.98, 96, -12, 58, 0, 0, 0, 0, 3],
  [29.6, 5.25, 159, -21, 24, 0, 0, 0, 0, 1.7],
  [31.7, 5.12, 185, -3, 4, 0, 0, 0, 0, 1.5],
  [33.6, 4.9, 206, 15, -11, 0.04, 0.03, 0, -0.12, 2.2],
  [35.4, 2.72, 240, 22, -26, 0.09, 0.07, 0.06, -0.26, 8],
  [36.65, 2.53, 287, 13, -20, 0, 0.01, 0, -0.13, 5],
  [38.85, 4.05, 339, -5, -7, 0, 0, 0, 0, 2],
  [41.6, 5.01, 362, -12, 1, 0.11, -0.09, 0, 0, 1.3],
  [42.8, 5.54, 371, -6, 5, 0.13, -0.085, 0, 0, 1.5],
  [43.55, 5.68, 371, -4, 5, 0.055, -0.07, 0, 0, 1.75],
  [44.19, 5.64, 372, -3, 3, 0.081, -0.04, 0, 0, 1.9],
  [45.4, 5.9, 380, 2, -1, 0.12, -0.04, 0, 0, 1.45],
];
export function lens(t) {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
  const a = keys[Math.max(i - 1, 0)],
    b = keys[i],
    c = keys[i + 1],
    d = keys[Math.min(i + 2, keys.length - 1)];
  const dt = c[0] - b[0],
    u = Math.min(1, Math.max(0, (t - b[0]) / dt)),
    v = 1 - u;
  function slope(l, m, r, j) {
    if (l === m || m === r) return 0;
    const x = (m[j] - l[j]) / (m[0] - l[0]),
      y = (r[j] - m[j]) / (r[0] - m[0]);
    return x * y <= 0 ? 0 : (2 * x * y) / (x + y);
  }
  return b.slice(1).map((p, j) => {
    j++;
    return (
      v * v * (1 + 2 * u) * p +
      u * u * (1 + 2 * v) * c[j] +
      u * v * dt * (v * slope(a, b, c, j) - u * slope(b, c, d, j))
    );
  });
}
