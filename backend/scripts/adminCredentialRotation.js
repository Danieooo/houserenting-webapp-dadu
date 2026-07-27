const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseCredentialPayload(buffer) {
  const fields = buffer.toString('utf8').split('\0');
  if (fields.length !== 4 || fields[3] !== '') {
    throw new Error('Credential payload must contain exactly three NUL-delimited fields');
  }

  const [currentEmail, newEmail, newPassword] = fields;
  return { currentEmail, newEmail, newPassword };
}

function validateCredentialRotation(input) {
  const currentEmail = input.currentEmail?.trim().toLowerCase();
  const newEmail = input.newEmail?.trim().toLowerCase();
  const newPassword = input.newPassword;

  if (!EMAIL_PATTERN.test(currentEmail || '')) {
    throw new Error('Current email is invalid');
  }
  if (!EMAIL_PATTERN.test(newEmail || '')) {
    throw new Error('New email is invalid');
  }
  if (currentEmail === newEmail) {
    throw new Error('New email must differ from the current email');
  }
  if (typeof newPassword !== 'string' || newPassword.length < 14) {
    throw new Error('New password must contain at least 14 characters');
  }
  if (!/[A-Z]/.test(newPassword)) {
    throw new Error('New password must contain an uppercase letter');
  }
  if (!/[a-z]/.test(newPassword)) {
    throw new Error('New password must contain a lowercase letter');
  }
  if (!/\d/.test(newPassword)) {
    throw new Error('New password must contain a digit');
  }
  if (!/[^A-Za-z0-9]/.test(newPassword)) {
    throw new Error('New password must contain a symbol');
  }

  return { currentEmail, newEmail, newPassword };
}

async function prepareRotationArtifact(input, options = {}) {
  const normalized = validateCredentialRotation(input);
  const bcrypt = options.bcrypt || require('bcryptjs');
  const outputPath = options.outputPath
    || path.join(os.tmpdir(), 'houserenting-admin-rotation.json');
  const passwordHash = await bcrypt.hash(normalized.newPassword, 12);
  const artifact = {
    currentEmail: normalized.currentEmail,
    newEmail: normalized.newEmail,
    passwordHash,
    createdAt: new Date().toISOString(),
  };

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(artifact)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.chmodSync(outputPath, 0o600);

  return {
    outputPath,
    currentEmail: normalized.currentEmail,
    newEmail: normalized.newEmail,
  };
}

module.exports = {
  parseCredentialPayload,
  validateCredentialRotation,
  prepareRotationArtifact,
};
