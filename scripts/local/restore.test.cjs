const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('pg');
const { snapshot, restoreLocal } = require('../snapshot');
const { assertLocal } = require('../../backend/src/config/localDb');
const source = process.env.DADU_TEST_DATABASE_URL;
const target = process.env.DADU_RESTORE_URL;

test('refuse remote, development and non-dedicated restore targets', async () => {
  const local = 'postgresql://dev@127.0.0.1:5432/dadu_dev';
  assertLocal(local);
  for (const invalid of ['postgresql://host.invalid/db',local+'?host=example.invalid',local.replace('dadu_dev','production')]) {
    assert.throws(() => assertLocal(invalid));
  }
  await assert.rejects(restoreLocal(local, {}), /dadu_restore/);
});
test('restore a non-empty local snapshot once, keep exact balances and reject tampering', async () => {
  assertLocal(source);
  assertLocal(target);
  assert.match(source, /\/dadu_test\d*$/);
  const client = new Client({ connectionString: source });
  await client.connect();
  let copy;
  try { copy = JSON.parse(JSON.stringify(await snapshot(client))); } finally { await client.end(); }
  assert.ok(copy.tables.Payment.length > 0);
  assert.equal(copy.tables.RefreshToken, undefined);
  const corrupt = structuredClone(copy);
  corrupt.tables.Payment[0].amount++;
  await assert.rejects(restoreLocal(target, corrupt), /checksum/);
  await restoreLocal(target, copy);
  await assert.rejects(restoreLocal(target, copy), /không trống/);
  const restored = new Client({ connectionString: target });
  await restored.connect();
  try {
    const second = await snapshot(restored);
    assert.deepEqual(second.tables, copy.tables);
    assert.equal(second.sha256, copy.sha256);
    console.log('Restored:',Object.entries(copy.tables).map(([k,v])=>`${k}:${v.length}`).join(' '));
  } finally { await restored.end(); }
});
