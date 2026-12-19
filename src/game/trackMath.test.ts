import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from './data/tracks';
import { buildTrackSpline, computeGridSlot, projectOntoTrack, updateLapProgress } from './trackMath';

test('all 8 tracks build valid closed splines with positive length', () => {
  assert.equal(TRACKS.length, 8);
  for (const track of TRACKS) {
    const built = buildTrackSpline(track);
    assert.ok(built.totalLength > 3000, `${track.name} totalLength should be > 3000`);
    assert.ok(built.samples.length > 200, `${track.name} should have > 200 spline samples`);
    assert.equal(built.samples[0].t, 0);
  }
});

test('grid slots place all 6 racers on open road behind start line', () => {
  for (const track of TRACKS) {
    const built = buildTrackSpline(track);
    for (let i = 0; i < 6; i++) {
      const slot = computeGridSlot(built, i, 6);
      const proj = projectOntoTrack(built, slot.x, slot.y, slot.sampleIndex);
      assert.ok(
        proj.distFromCenter < track.roadWidth * 0.45,
        `Slot ${i} on ${track.name} should sit inside road width`
      );
    }
  }
});

test('lap counter increments only after passing forward checkpoints', () => {
  // Reversing across start line from t=0.05 to t=0.95 must NOT increment lap
  const rev = updateLapProgress(0.05, 0.95, 1, 0);
  assert.equal(rev.lap, 1);
  assert.equal(rev.crossedFinish, false);

  // Advancing through gates 0 -> 1 -> 2 -> 3 -> wrap to 0.05 increments lap
  let state = { lap: 1, furthestGate: 0, crossedFinish: false };
  state = updateLapProgress(0.1, 0.3, state.lap, state.furthestGate);
  assert.equal(state.furthestGate, 1);
  state = updateLapProgress(0.3, 0.55, state.lap, state.furthestGate);
  assert.equal(state.furthestGate, 2);
  state = updateLapProgress(0.55, 0.85, state.lap, state.furthestGate);
  assert.equal(state.furthestGate, 3);
  state = updateLapProgress(0.92, 0.04, state.lap, state.furthestGate);
  assert.equal(state.lap, 2);
  assert.equal(state.crossedFinish, true);
  assert.equal(state.furthestGate, 0);
});
