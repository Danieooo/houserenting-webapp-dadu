const test = require('node:test');
const assert = require('node:assert/strict');
const { getSeedAdminCredentials } = require('./seed-config');

test('reads seed admin credentials from the environment', () => {
  assert.deepEqual(
    getSeedAdminCredentials({
      SEED_ADMIN_EMAIL: 'owner@example.invalid',
      SEED_ADMIN_PASSWORD: 'local-seed-secret',
    }),
    {
      email: 'owner@example.invalid',
      password: 'local-seed-secret',
    },
  );
});

test('rejects a missing seed admin email', () => {
  assert.throws(
    () => getSeedAdminCredentials({ SEED_ADMIN_PASSWORD: 'local-seed-secret' }),
    /SEED_ADMIN_EMAIL is required/,
  );
});

test('rejects a missing seed admin password', () => {
  assert.throws(
    () => getSeedAdminCredentials({ SEED_ADMIN_EMAIL: 'owner@example.invalid' }),
    /SEED_ADMIN_PASSWORD is required/,
  );
});
