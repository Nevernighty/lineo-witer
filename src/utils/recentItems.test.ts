import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { dedupeRecent, presetDisplayName } from './recentItems';

describe('recent ribbon', () => {
  test("never shows the legacy 'Користувацька' placeholder as a name", () => {
    assert.equal(
      presetDisplayName({ name: 'Користувацька', rotor_type: 'hawt', geometry: { nBlades: 3, tipRadius: 1.5 } }, 'ua'),
      'Горизонтальний · 3 лоп. · R 1.5 м',
    );
  });
  test('drops repeated and placeholder history entries', () => {
    const r = dedupeRecent(
      [{ id: 'p1', name: 'Дах S809' }],
      [{ id: 'h1', label: 'Користувацька' }, { id: 'h2', label: 'Користувацька' }, { id: 'h3', label: 'Дах S809' }, { id: 'h4', label: 'Поле' }, { id: 'h5', label: 'Поле' }],
      'ua',
    );
    assert.deepEqual(r.presets.map((p) => p.id), ['p1']);
    assert.deepEqual(r.history.map((h) => h.id), ['h4']);
  });
});
