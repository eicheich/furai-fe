import test from 'node:test';
import assert from 'node:assert/strict';
import { resources } from '../src/i18n.js';

function keys(value, prefix = '') {
  return Object.entries(value).flatMap(([key, item]) => typeof item === 'object'
    ? keys(item, `${prefix}${key}.`)
    : [`${prefix}${key}`]);
}

test('English and Indonesian catalogs cover the same UI strings', () => {
  const english = keys(resources.en.translation).sort();
  const indonesian = keys(resources.id.translation).sort();
  assert.deepEqual(english, indonesian);
  assert.ok(english.length > 100);
});
