const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const {
  parseCredentialPayload,
  validateCredentialRotation,
  prepareRotationArtifact,
} = require('./adminCredentialRotation');

const validInput = {
  currentEmail: 'current@example.invalid',
  newEmail: 'next@example.invalid',
  newPassword: 'Strong-Local-7!Secret',
};

test('parses a NUL-delimited credential payload', () => {
  const payload = Buffer.from(
    `${validInput.currentEmail}\0${validInput.newEmail}\0${validInput.newPassword}\0`,
  );

  assert.deepEqual(parseCredentialPayload(payload), validInput);
});

test('rejects malformed credential payloads', () => {
  assert.throws(
    () => parseCredentialPayload(Buffer.from('only-one-field')),
    /exactly three NUL-delimited fields/,
  );
});

test('normalizes valid email addresses without changing the password', () => {
  assert.deepEqual(
    validateCredentialRotation({
      currentEmail: '  current@example.invalid ',
      newEmail: ' next@example.invalid  ',
      newPassword: validInput.newPassword,
    }),
    validInput,
  );
});

test('rejects an invalid current email', () => {
  assert.throws(
    () => validateCredentialRotation({ ...validInput, currentEmail: 'not-an-email' }),
    /Current email is invalid/,
  );
});

test('rejects an invalid new email', () => {
  assert.throws(
    () => validateCredentialRotation({ ...validInput, newEmail: 'not-an-email' }),
    /New email is invalid/,
  );
});

test('rejects identical current and new emails', () => {
  assert.throws(
    () => validateCredentialRotation({ ...validInput, newEmail: validInput.currentEmail }),
    /New email must differ/,
  );
});

const weakPasswordCases = [
  ['fewer than 14 characters', 'Short-7!', /at least 14 characters/],
  ['no uppercase letter', 'lowercase-only-7!', /uppercase letter/],
  ['no lowercase letter', 'UPPERCASE-ONLY-7!', /lowercase letter/],
  ['no digit', 'No-Digit-Password!', /digit/],
  ['no symbol', 'NoSymbolPassword7', /symbol/],
];

for (const [name, password, expectedError] of weakPasswordCases) {
  test(`rejects a password with ${name}`, () => {
    assert.throws(
      () => validateCredentialRotation({ ...validInput, newPassword: password }),
      expectedError,
    );
  });
}

test('writes only a bcrypt hash to an owner-only rotation artifact', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'admin-rotation-test-'));
  const outputPath = path.join(tempDir, 'rotation.json');

  try {
    const result = await prepareRotationArtifact(validInput, { outputPath, bcrypt });
    const artifactText = fs.readFileSync(outputPath, 'utf8');
    const artifact = JSON.parse(artifactText);
    const mode = fs.statSync(outputPath).mode & 0o777;

    assert.equal(result.outputPath, outputPath);
    assert.equal(artifact.currentEmail, validInput.currentEmail);
    assert.equal(artifact.newEmail, validInput.newEmail);
    assert.equal(artifactText.includes(validInput.newPassword), false);
    assert.equal(await bcrypt.compare(validInput.newPassword, artifact.passwordHash), true);
    assert.equal(mode, 0o600);
    assert.match(artifact.createdAt, /^\d{4}-\d{2}-\d{2}T/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
