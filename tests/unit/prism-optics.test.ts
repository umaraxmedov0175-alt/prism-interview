import { describe, expect, it } from 'vitest';
import { rotation } from '@/lib/marketing/prism-gl';
import {
  castLight,
  meetSurface,
  refractiveIndex,
  traceRay,
  type Beam,
  type Vec3,
} from '@/lib/marketing/prism-optics';

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const slope = ([x, y]: ArrayLike<number> & Iterable<number>) => (Math.atan2(y, x) * 180) / Math.PI;
const UPRIGHT = rotation(0, 0, 0);

describe('light in the hero prism', () => {
  it("bends by Snell's law and never loses light at a surface", () => {
    const into = meetSurface([Math.sin(rad(40)), -Math.cos(rad(40)), 0], [0, 1, 0], 1 / 1.5);
    expect(into.bent![0]).toBeCloseTo(Math.sin(rad(40)) / 1.5, 10);
    expect(Math.hypot(...into.bent!)).toBeCloseTo(1, 10);
    // Glass reflects 4% of the light that meets it head on.
    expect(meetSurface([0, -1, 0], [0, 1, 0], 1 / 1.5).reflected).toBeCloseTo(0.04, 10);
  });

  it('reflects all of the light past the critical angle', () => {
    const critical = (Math.asin(1 / 1.5) * 180) / Math.PI;
    const hit = (degrees: number) =>
      meetSurface([Math.sin(rad(degrees)), -Math.cos(rad(degrees)), 0], [0, 1, 0], 1.5);
    expect(hit(critical - 0.1).bent).not.toBeNull();
    expect(hit(critical + 0.1)).toMatchObject({ bent: null, reflected: 1 });
  });

  it('turns light by the textbook angle of a 60 degree prism', () => {
    // At minimum deviation: sin((60 + D) / 2) = n sin(30).
    const n = 1.5;
    const deviation = (2 * Math.asin(n / 2) * 180) / Math.PI - 60;
    const heading = deviation / 2;
    const d: Vec3 = [Math.cos(rad(heading)), Math.sin(rad(heading)), 0];
    const out = traceRay(UPRIGHT, [-0.29 - 3 * d[0], 0.168 - 3 * d[1], 0], d, n).find(
      (l) => !l.to
    )!;
    expect(slope(out.direction)).toBeCloseTo(-deviation / 2, 6);
  });

  const heading: [number, number] = [Math.cos(rad(36)), Math.sin(rad(36))];
  const leaving = (beams: Beam[], colour: number) =>
    beams
      .filter((b) => b.colour === colour && b.layer !== 'inside')
      .sort((a, b) => b.light - a.light)[0];

  it('bends violet more than red', () => {
    expect(refractiveIndex(0.4)).toBeGreaterThan(refractiveIndex(0.7));
    const beams = castLight(rotation(0.2, -0.4, -0.02), [-0.25, 0.14], heading, [1, 1, 1, 1, 1]);
    const angles = [0, 1, 2, 3, 4].map((c) => slope(leaving(beams, c).direction));
    expect(angles).toEqual([...angles].sort((a, b) => b - a));
    expect(angles[0] - angles[4]).toBeGreaterThan(20);
  });

  it('never sends out more light than came in, whichever way the prism is turned', () => {
    for (let i = 0; i < 60; i++) {
      const turned = rotation(i * 0.7, i * 1.3, i * 0.4);
      const beams = castLight(turned, [-0.25, 0.14], heading, [1, 0.5, 0, 1, 0.2]);
      for (let colour = 0; colour < 5; colour++) {
        const out = beams.filter((b) => b.colour === colour && b.layer !== 'inside');
        expect(out.reduce((sum, b) => sum + b.light, 0)).toBeLessThanOrEqual(1);
      }
      expect(beams.every((b) => b.outline.flat().every(Number.isFinite))).toBe(true);
    }
  });
});
