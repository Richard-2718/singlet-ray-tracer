// All optical coordinates use millimetres. Light travels along positive z.
const Singlet = (() => {
  'use strict';
  const geometry = Object.freeze({
    objectZ: -144, stopZ: -3, frontZ: 0, rearZ: 6, r1: 48, r2: -48, radius: 12.5
  });
  const { objectZ, stopZ, frontZ, rearZ, r1, r2, radius } = geometry;

  // SCHOTT N-BK7, relative to air. Sellmeier coefficients use micrometres.
  // https://media.schott.com/api/public/content/41e799d0bf874807a0bb8e702fbb75b5
  function indexAt(wavelength) {
    const q = (wavelength / 1000) ** 2;
    return Math.sqrt(1 + 1.03961212 * q / (q - 0.00600069867)
      + 0.231792344 * q / (q - 0.0200179144)
      + 1.01046945 * q / (q - 103.560653));
  }

  function firstOrder(n) {
    const p = (n - 1) / r1, q = (1 - n) / r2, t = (rearZ - frontZ) / n;
    // Start with unit reduced slope at the on-axis object point.
    const y1 = frontZ - objectZ, u1 = 1 - p * y1;
    const y2 = y1 + t * u1, u2 = u1 - q * y2;
    return { efl: 1 / (p + q - t * p * q), paraxialZ: rearZ - y2 / u2 };
  }
  const referenceZ = firstOrder(indexAt(546.1)).paraxialZ;

  function unit(x, y, z) {
    const scale = 1 / Math.sqrt(x * x + y * y + z * z);
    return [scale * x, scale * y, scale * z];
  }

  function surface(point, direction, vertex, R, ratio) {
    const [x, y, z] = point, [u, v, w] = direction;
    const center = vertex + R, dz = z - center;
    const b = x * u + y * v + dz * w;
    const disc = b * b - (x * x + y * y + dz * dz - R * R);
    if (disc < 0) throw new RangeError('Ray misses the sphere');
    // The signed radius selects the cap containing the vertex.
    const step = -b - Math.sign(R) * Math.sqrt(disc);
    const X = x + step * u, Y = y + step * v, Z = z + step * w;
    if (step <= 0 || X * X + Y * Y > radius * radius) {
      throw new RangeError('Ray misses the clear aperture');
    }
    // Dividing by signed R orients the normal toward the incident medium.
    const nx = X / R, ny = Y / R, nz = (Z - center) / R;
    const cosI = -(nx * u + ny * v + nz * w);
    const cosT2 = 1 - ratio * ratio * (1 - cosI * cosI);
    if (cosT2 < 0) throw new RangeError('Total internal reflection');
    const k = ratio * cosI - Math.sqrt(cosT2);
    return {
      hit: [X, Y, Z],
      direction: unit(ratio * u + k * nx, ratio * v + k * ny, ratio * w + k * nz)
    };
  }

  function trace(x, y, height, index) {
    const input = unit(x, y - height, stopZ - objectZ);
    const front = surface([x, y, stopZ], input, frontZ, r1, 1 / index);
    const rear = surface(front.hit, front.direction, rearZ, r2, index);
    const [X, Y, Z] = rear.hit, [u, v, w] = rear.direction;
    const a = u / w, b = v / w;
    return { x: X + (referenceZ - Z) * a, y: Y + (referenceZ - Z) * b,
      a, b, front: front.hit, rear: rear.hit };
  }

  function samplePupil(height, diameter, index, count) {
    // Each annulus has equal area. Stagger the 16 azimuths between rings.
    const rings = count / 16, pupil = [];
    for (let i = 0; i < rings; i++) {
      const r = 0.5 * diameter * Math.sqrt((i + 0.5) / rings);
      const phase = i * Math.PI * (3 - Math.sqrt(5));
      for (let j = 0; j < 16; j++) {
        const angle = phase + j * Math.PI / 8;
        pupil.push(trace(r * Math.cos(angle), r * Math.sin(angle), height, index));
      }
    }
    return pupil;
  }

  function focus(pupil, offset) {
    // In free space every hit point is affine in the sensor displacement.
    const count = pupil.length;
    let cx0 = 0, cy0 = 0, ca = 0, cb = 0;
    for (const p of pupil) {
      cx0 += p.x;
      cy0 += p.y;
      ca += p.a;
      cb += p.b;
    }
    cx0 /= count;
    cy0 /= count;
    ca /= count;
    cb /= count;

    let cross = 0, slope2 = 0;
    for (const p of pupil) {
      p.x -= cx0;
      p.y -= cy0;
      p.a -= ca;
      p.b -= cb;
      cross += p.x * p.a + p.y * p.b;
      slope2 += p.a ** 2 + p.b ** 2;
    }
    const bestOffset = -cross / slope2;
    let minSum = 0;
    const spots = pupil.map(p => {
      minSum += (p.x + bestOffset * p.a) ** 2 + (p.y + bestOffset * p.b) ** 2;
      return [1000 * (p.x + offset * p.a), 1000 * (p.y + offset * p.b)];
    });
    const rmsAt = d => 1000 * Math.sqrt((minSum + slope2 * (d - bestOffset) ** 2) / count);
    const curve = Array.from({ length: 241 }, (_, i) => {
      const d = (i - 160) / 20;
      return [d, rmsAt(d)];
    });
    return {
      cx: cx0 + offset * ca, cy: cy0 + offset * cb, spots, curve,
      rms: rmsAt(offset), bestOffset, bestRms: rmsAt(bestOffset)
    };
  }

  function solve({ height = 12, diameter = 18, wavelength = 546.1,
    offset = 0, count = 1024 } = {}) {
    const check = (value, low, high, label) => {
      if (!Number.isFinite(value) || value < low || value > high) {
        throw new RangeError(label + ' must be between ' + low + ' and ' + high);
      }
    };
    check(height, 0, 20, 'Object height (mm)');
    check(diameter, 4, 20, 'Stop diameter (mm)');
    check(wavelength, 450, 680, 'Wavelength (nm)');
    check(offset, -8, 4, 'Sensor offset (mm)');
    if (!Number.isInteger(count) || count % 16 || count < 256 || count > 4096) {
      throw new RangeError('Sample count must be a multiple of 16 from 256 to 4096');
    }
    const index = indexAt(wavelength), imageZ = referenceZ + offset;
    const pupil = samplePupil(height, diameter, index, count);
    const rays = Array.from({ length: 11 }, (_, i) => {
      const y = diameter * (i - 5) / 10;
      const p = trace(0, y, height, index);
      return [[objectZ, height], [stopZ, y], [p.front[2], p.front[1]],
        [p.rear[2], p.rear[1]], [imageZ, p.y + offset * p.b]];
    });
    return { rays, imageZ, referenceZ, index, ...firstOrder(index), ...focus(pupil, offset) };
  }
  return Object.freeze({ geometry, solve });
})();

if (typeof module !== 'undefined') module.exports = Singlet;
