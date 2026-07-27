const test = require('node:test');
const assert = require('node:assert/strict');
const { selectAuthMethod } = require('./backup-auth');

test('prefers OAuth2 when both credential methods are configured', () => {
  assert.equal(selectAuthMethod({
    clientId: 'client-id',
    clientSecret: 'client-secret',
    refreshToken: 'refresh-token',
    serviceAccountKey: '{"type":"service_account"}',
  }), 'oauth2');
});

test('uses Service Account when OAuth2 credentials are incomplete', () => {
  assert.equal(selectAuthMethod({
    clientId: 'client-id',
    clientSecret: '',
    refreshToken: 'refresh-token',
    serviceAccountKey: '{"type":"service_account"}',
  }), 'service-account');
});

test('returns no method when no complete credential method exists', () => {
  assert.equal(selectAuthMethod({
    clientId: '',
    clientSecret: '',
    refreshToken: '',
    serviceAccountKey: '',
  }), null);
});
