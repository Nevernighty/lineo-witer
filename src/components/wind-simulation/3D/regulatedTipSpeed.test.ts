import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { regulatedTipSpeed } from './BladePresetTurbine3D';

describe('regulated rotor tip speed', () => {
  test('stays inside the material limit in every operating wind up to cut-out', () => {
    for (const v of [3, 9, 11, 16, 25]) {
      assert.ok(regulatedTipSpeed(v, 7, 59.5).tipSpeed <= 59.5 * 0.8 + 1e-9);
    }
  });
  test('overspeeds past the limit only in storm winds beyond cut-out', () => {
    assert.ok(regulatedTipSpeed(32, 7, 59.5).tipSpeed > 59.5);
  });
});
