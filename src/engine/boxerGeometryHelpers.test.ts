import test from 'node:test';
import assert from 'node:assert/strict';
import { computeShortsSkinWeights, smoothRange } from './boxerGeometryHelpers';

test('smoothRange works properly for both ascending and descending intervals', () => {
  // Ascending
  assert.equal(smoothRange(-1, 0, 1), 0);
  assert.equal(smoothRange(0, 0, 1), 0);
  assert.equal(smoothRange(0.5, 0, 1), 0.5);
  assert.equal(smoothRange(1, 0, 1), 1);
  assert.equal(smoothRange(2, 0, 1), 1);

  // Descending (e.g. y = +0.02 down to -0.068)
  assert.equal(smoothRange(0.12, 0.02, -0.068), 0);
  assert.equal(smoothRange(0.02, 0.02, -0.068), 0);
  assert.ok(smoothRange(-0.024, 0.02, -0.068) > 0.45 && smoothRange(-0.024, 0.02, -0.068) < 0.55);
  assert.equal(smoothRange(-0.068, 0.02, -0.068), 1);
  assert.equal(smoothRange(-0.3, 0.02, -0.068), 1);
});

test('waistband vertices stay 100% locked to pelvisBone (zero thigh twist)', () => {
  const wbRight = computeShortsSkinWeights(0.14, 0.14, 0, false, 0);
  assert.equal(wbRight.pelvisW, 1);
  assert.equal(wbRight.hipW, 0);
  assert.equal(wbRight.clothW, 0);

  const wbFront = computeShortsSkinWeights(0.09, -0.05, 0, false, 0);
  assert.equal(wbFront.pelvisW, 1);
  assert.equal(wbFront.hipW, 0);
});

test('thigh sleeve vertices track hipBone and clothBone 100% below transition', () => {
  const sleeveMid = computeShortsSkinWeights(-0.22, 0.13, 1, false, 0.65);
  assert.equal(sleeveMid.pelvisW, 0);
  assert.equal(sleeveMid.hipW, 1);
  assert.ok(Math.abs(sleeveMid.rigidHipW + sleeveMid.clothW - 1) < 1e-6);
  assert.ok(sleeveMid.clothW > 0.5 && sleeveMid.rigidHipW > 0.25);

  const saddleCenter = computeShortsSkinWeights(-0.075, 0.002, 1, true, 0);
  assert.equal(saddleCenter.pelvisW, 1);
  assert.equal(saddleCenter.hipW, 0);
});
