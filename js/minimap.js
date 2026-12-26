// Kis felülnézeti térkép egy térképkódhoz, az új játék ablakába.
import { N, HALF, LAND, map, setMap, startSites, height, waterField, roadMask, bridgeHeight, WATER_Y, hash, clamp } from './map.js';
import { DIFF, BUILDINGS } from './data.js';

const INK = { tyuk: '#c9a06a', silo: '#e8ebef', szelkut: '#dfe6ea', mehes: '#e2b53c' };

export function drawMap(cv, seed, land, diff = 'kozepes') {
  const back = [map.seed, map.land], S = cv.width, x = cv.getContext('2d'), im = x.createImageData(S, S); setMap(seed, land); const T = LAND[map.land], off = map.off, at = v => (v / S - 0.5) * 2 * HALF;
  for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) {
    const X = at(a + 0.5), Z = at(b + 0.5), h = height(X, Z), e = 0.2, sh = (height(X + e, Z) - height(X - e, Z) + height(X, Z + e) - height(X, Z - e)) * 38;
    let c = bridgeHeight(X, Z) !== null ? [150, 100, 60] : h < WATER_Y ? [63, 151, 163] : roadMask(X, Z) < 0 ? [205, 172, 124] : waterField(X, Z).w < 0.25 ? [186, 164, 118] : [112 * T.tint[0] + h * 16 + sh, 168 * T.tint[1] + h * 10 + sh, 62 * T.tint[2] + h * 14 + sh];
    im.data.set([...c.map(v => clamp(v, 0, 255)), 255], (b * S + a) * 4);
  }
  x.putImageData(im, 0, 0); const u = S / N, box = (r, w, d, c) => { x.fillStyle = c; x.fillRect(r[0] * u, r[1] * u, (r[2] || w) * u, (r[3] || d) * u); }, M = map.start;
  box(M.ripe, 1, 1, '#d9b23a'); box(M.bare, 1, 1, '#6d4426'); box([11, 11], 3, 2, '#d3382b'); box([16, 12], 5, 2, '#c4562f'); for (const [k, p] of startSites(DIFF[diff].start)) if (INK[k]) box(p, BUILDINGS[k].w, BUILDINGS[k].d, INK[k]); box([3, 2], 2, 2, '#f7f3ea');
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {       // ugyanaz a szabály, mint a fák telepítésénél, csak közelítőleg
    const X = i - HALF + 0.5, Z = j - HALF + 0.5, h = height(X, Z), edge = Math.min(i, j, N - 1 - i, N - 1 - j); if (waterField(X, Z).w < 0.6 || roadMask(X, Z) < 0.5) continue;
    let p = h > 0.06 ? 0.34 : edge < 1 ? 0.24 : edge < 2 ? 0.1 : (i < 13 && j < 10) || (i > 21 && j < 10) ? 0.09 : j < 10 ? 0.03 : 0; if (j < 11 || edge < 2) p *= T.trees; if (hash(i * 3.1 + 1 + off, j * 2.7 + 5) >= p) continue;
    x.fillStyle = '#2c6b35'; x.beginPath(); x.arc((i + 0.5) * u, (j + 0.5) * u, u * 0.55, 0, 7); x.fill();
  }
  const out = [map.seed, map.land]; setMap(...back); return out;
}
