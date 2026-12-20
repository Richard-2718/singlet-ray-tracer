'use strict';

const assert = require('node:assert/strict');
const { solve, geometry } = require('./docs/optics.js');

function near(x, y, eps = 1e-8) {
  assert.ok(Math.abs(x - y) <= eps, [x, y, eps].join(' / '));
}

function direction(a, b) {
  const dz = b[0] - a[0], dy = b[1] - a[1];
  const d = Math.hypot(dz, dy);
  return [dz / d, dy / d];
}

// Independent 2D check of signed tangential optical momentum at both faces.
function snell(before, hit, after, vertex, r, n1, n2) {
  const dz = hit[0] - vertex - r;
  near(Math.hypot(dz, hit[1]), Math.abs(r));
  assert.ok(dz * r < 0 && Math.abs(hit[1]) <= geometry.radius);
  const tangent = ([z, y]) => (y * dz - z * hit[1]) / r;
  near(n1 * tangent(direction(before, hit)), n2 * tangent(direction(hit, after)));
}

// Check the glass against the precision of the manufacturer's index table.
for (const [wavelength, index] of [[486.1, 1.52238], [546.1, 1.51872],
  [587.6, 1.51680], [656.3, 1.51432]]) {
  near(solve({ wavelength }).index, index, 5e-6);
}

const nominal = solve();
near(nominal.efl, 47.276896, 1e-6);
near(nominal.referenceZ, 73.894376, 1e-6);
near(nominal.paraxialZ, nominal.referenceZ);
near(nominal.bestOffset, -3.835716, 1e-6);
near(nominal.bestRms, 111.079396, 1e-6);
near(nominal.rms, 397.990138, 1e-6);
near(nominal.bestRms, solve({ count: 4096 }).bestRms, 0.01);
near(nominal.bestOffset, solve({ count: 4096 }).bestOffset, 0.0002);
const blue = solve({ wavelength: 486.1 }), red = solve({ wavelength: 656.3 });
assert.ok(blue.paraxialZ < nominal.paraxialZ && red.paraxialZ > nominal.paraxialZ);
near(blue.referenceZ, red.referenceZ);

const onAxis = solve({ height: 0 });
near(onAxis.cx, 0);
near(onAxis.cy, 0);
onAxis.rays[5].forEach(([, y]) => near(y, 0));
assert.ok(solve({ diameter: 4, height: 0 }).bestRms < onAxis.bestRms);

let cases = 0;
for (const height of [0, 10, 20]) {
  for (const diameter of [4, 12, 20]) {
    for (const wavelength of [450, 546.1, 680]) {
      for (const offset of [-8, 0, 4]) {
        const input = { height, diameter, wavelength, offset, count: 256 };
        const s = solve(input);
        assert.equal(s.rays.length, 11);
        assert.equal(s.curve.length, 241);
        assert.equal(s.spots.length, input.count);
        let x = 0, y = 0, rr = 0;
        for (const [u, v] of s.spots) {
          x += u;
          y += v;
          rr += u * u + v * v;
        }
        near(x / input.count, 0);
        near(y / input.count, 0);
        near(Math.sqrt(rr / input.count), s.rms);
        for (const [obj, stop, a, b, sensor] of s.rays) {
          near(obj[1], height);
          assert.ok(Math.abs(stop[1]) <= diameter / 2);
          near(sensor[0], nominal.referenceZ + offset);
          snell(stop, a, b, geometry.frontZ, geometry.r1, 1, s.index);
          snell(a, b, sensor, geometry.rearZ, geometry.r2, s.index, 1);
        }
        assert.ok(s.bestOffset >= -8 && s.bestOffset <= 4);
        near(solve({ ...input, offset: s.bestOffset }).rms, s.bestRms);
        for (let i = 0; i < s.curve.length; i++) {
          const [d, rms] = s.curve[i];
          near(d, i * 0.05 - 8);
          assert.ok(rms >= s.bestRms);
          if (d === offset) near(rms, s.rms);
        }
        cases++;
      }
    }
  }
}
for (const input of [{ height: -1 }, { height: 21 }, { diameter: 3 }, { diameter: 21 },
  { offset: -8.01 }, { offset: 4.01 }, { wavelength: 681 }, { wavelength: NaN },
  { count: 0 }, { count: 1023 }, { count: 8192 }]) {
  assert.throws(() => solve(input), RangeError);
}
console.log('Passed dispersion, focus, convergence and input checks and', cases, 'optical configurations.');
