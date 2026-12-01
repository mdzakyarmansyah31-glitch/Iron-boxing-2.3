import test from 'node:test';
import assert from 'node:assert/strict';
import { HairStyle } from '../types/game';
import {
  computeCraniumRadiusAt,
  generateMicroHairPlacements,
  isCurlyMicroHairStyle,
  sampleScalpPoint,
} from './hairStrandHelpers';

const ALL_STYLES: HairStyle[] = [
  'bald',
  'buzz',
  'fade',
  'slick',
  'mohawk',
  'high_top',
  'dreadlocks',
  'cornrows',
  'afro',
  'pompadour',
  'curly_top',
  'spiky',
  'side_part',
  'undercut',
  'mullet',
  'man_bun',
  'long_wavy',
  'faux_hawk',
  'flattop',
  'shaggy',
  'wolf_cut',
];

test('bald generates zero strands and every non-bald style generates hundreds of fine micro-strands', () => {
  assert.equal(generateMicroHairPlacements('bald').length, 0);

  for (const style of ALL_STYLES) {
    if (style === 'bald') continue;
    const placements = generateMicroHairPlacements(style);
    assert.ok(
      placements.length >= 700,
      `Expected >= 700 micro-strands for ${style}, got ${placements.length}`,
    );
    for (const s of placements) {
      assert.ok(
        Number.isFinite(s.x) &&
          Number.isFinite(s.y) &&
          Number.isFinite(s.z) &&
          Number.isFinite(s.rx) &&
          Number.isFinite(s.ry) &&
          Number.isFinite(s.rz),
        `Non-finite transform in ${style}`,
      );
      assert.ok(s.sx > 0.5 && s.sx <= 1.2, `Micro-strand width scale out of range in ${style}: ${s.sx}`);
      assert.ok(s.tint >= 0.6 && s.tint <= 1.15, `Tint out of range in ${style}: ${s.tint}`);
    }
  }
});

test('scalp sampler anchors hair roots cleanly outside skull surface and covers back occiput for long styles', () => {
  const sample = sampleScalpPoint(Math.PI, 0.35, { outwardOffset: 0.008, upOffset: 0.005 });
  const rSkull = computeCraniumRadiusAt(Math.PI, 0.35);
  assert.ok(Math.hypot(sample.x, sample.z) >= rSkull - 0.001);

  for (const style of ['wolf_cut', 'mullet', 'long_wavy', 'shaggy', 'curly_top'] as HairStyle[]) {
    const placements = generateMicroHairPlacements(style);
    const backStrands = placements.filter((s) => Math.cos(s.radialAngleY) < -0.25);
    assert.ok(
      backStrands.length >= 45,
      `Expected >= 45 occipital/back micro-strands for ${style}, got ${backStrands.length}`,
    );
  }
});

test('curly micro-strand classification matches coiled styles', () => {
  assert.equal(isCurlyMicroHairStyle('curly_top'), true);
  assert.equal(isCurlyMicroHairStyle('afro'), true);
  assert.equal(isCurlyMicroHairStyle('high_top'), true);
  assert.equal(isCurlyMicroHairStyle('wolf_cut'), false);
});
