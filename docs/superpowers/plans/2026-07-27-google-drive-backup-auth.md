# Google Drive Backup Authentication Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore reliable daily backup uploads to the owner's personal Google Drive by selecting OAuth2 before Service Account credentials.

**Architecture:** Move authentication selection into a dependency-free helper that maps the available credential set to one method. The backup script consumes that result to construct exactly one Google Drive client, while the workflow runs the selector regression test before accessing the database.

**Tech Stack:** Node.js 20, CommonJS, built-in `node:test` and `node:assert`, `googleapis`, `pg`, GitHub Actions

## Global Constraints

- Keep the daily schedule at `19:00 UTC`.
- Keep the existing Neon table list and JSON backup format.
- Prefer OAuth2 when `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REFRESH_TOKEN` are all present.
- Use Service Account only when OAuth2 is incomplete and `GOOGLE_SERVICE_ACCOUNT_KEY` is present.
- Do not add runtime or test dependencies.
- Execute inline on `main`; do not create a worktree.
- Update `.kiro` Task 15, `AGENTS.md`, and `CHANGELOG.md` before completion.

---

## File Map

- Create: `scripts/backup-auth.js` — pure credential-selection policy.
- Create: `scripts/backup-auth.test.js` — regression tests for selection precedence.
- Modify: `scripts/backup-to-gdrive.js` — consume the selected method and simplify authentication branches.
- Modify: `.github/workflows/daily-backup.yml` — run the regression test before backup.
- Modify: `.kiro/specs/house-renting-management/tasks.md` — mark the regression task complete.
- Modify: `AGENTS.md` — record patch `1.5.2` system status.
- Modify: `CHANGELOG.md` — document the fix and verification.
- Create: `task.md` — track inline execution.

---

### Task 1: Authentication Selection Policy

**Files:**
- Create: `scripts/backup-auth.test.js`
- Create: `scripts/backup-auth.js`

**Interfaces:**
- Consumes: raw optional strings `clientId`, `clientSecret`, `refreshToken`, and `serviceAccountKey`.
- Produces: `selectAuthMethod(credentials): 'oauth2' | 'service-account' | null`.

- [ ] **Step 1: Write the failing selector test**

```js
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
```

- [ ] **Step 2: Run the test and verify RED**

Run:

```bash
node --test scripts/backup-auth.test.js
```

Expected: FAIL because `./backup-auth` does not exist.

- [ ] **Step 3: Implement the minimal selector**

```js
function selectAuthMethod({
  clientId,
  clientSecret,
  refreshToken,
  serviceAccountKey,
}) {
  if (clientId && clientSecret && refreshToken) {
    return 'oauth2';
  }

  if (serviceAccountKey) {
    return 'service-account';
  }

  return null;
}

module.exports = { selectAuthMethod };
```

- [ ] **Step 4: Run the test and verify GREEN**

Run:

```bash
node --test scripts/backup-auth.test.js
```

Expected: three passing tests and exit code `0`.

---

### Task 2: Backup Script Integration

**Files:**
- Modify: `scripts/backup-to-gdrive.js`
- Modify: `.github/workflows/daily-backup.yml`

**Interfaces:**
- Consumes: `selectAuthMethod()` from Task 1.
- Produces: one authenticated Drive client selected according to the tested policy.

- [ ] **Step 1: Import and apply the selector**

Add:

```js
const { selectAuthMethod } = require('./backup-auth');
```

Replace `isOAuth2` and the old credential check with:

```js
const authMethod = selectAuthMethod({
  clientId,
  clientSecret,
  refreshToken,
  serviceAccountKey,
});

if (!authMethod) {
  console.error('[GDrive Backup] Error: Configure either complete OAuth2 credentials or GOOGLE_SERVICE_ACCOUNT_KEY for a Shared Drive.');
  process.exit(1);
}
```

Parse the Service Account JSON only when:

```js
if (authMethod === 'service-account') {
```

- [ ] **Step 2: Replace the authentication flow**

Use exactly one branch:

```js
let auth;
let drive;

if (authMethod === 'oauth2') {
  console.log('[GDrive Backup] Authenticating with Google Drive API via OAuth2 (User Account)...');
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  await oauth2Client.getAccessToken();
  auth = oauth2Client;
  drive = google.drive({ version: 'v3', auth });
  await drive.about.get({ fields: 'user' });
  console.log('[GDrive Backup] OAuth2 authentication verified successfully!');
} else {
  console.log('[GDrive Backup] Authenticating with Google Drive API via Service Account (Shared Drive only)...');
  const privateKey = credentials.private_key.replace(/\\n/g, '\n');
  auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: credentials.client_email,
      private_key: privateKey,
    },
    scopes: [
      'https://www.googleapis.com/auth/drive.file',
      'https://www.googleapis.com/auth/drive',
    ],
  });
  drive = google.drive({ version: 'v3', auth });
  await drive.about.get({ fields: 'user' });
  console.log('[GDrive Backup] Service Account authentication verified successfully!');
}
```

Retain the `invalid_grant` guidance, but remove the recommendation to replace OAuth2 with a Service Account for personal My Drive. When the selected method is Service Account and the upload fails with the storage quota error, print:

```text
Service Account uploads require a Google Shared Drive. Configure OAuth2 for personal My Drive.
```

- [ ] **Step 3: Run the selector tests and syntax check**

Run:

```bash
node --test scripts/backup-auth.test.js
node --check scripts/backup-to-gdrive.js
```

Expected: tests pass, syntax check exits `0`.

- [ ] **Step 4: Add the test gate to GitHub Actions**

Insert before the backup step:

```yaml
      - name: Test Google Drive authentication selection
        run: node --test scripts/backup-auth.test.js
```

- [ ] **Step 5: Validate workflow structure**

Run a YAML parse using the bundled Python runtime:

```bash
python3 -c "import yaml; yaml.safe_load(open('.github/workflows/daily-backup.yml')); print('workflow yaml: valid')"
```

Expected: `workflow yaml: valid`.

---

### Task 3: Governance and Final Verification

**Files:**
- Modify: `.kiro/specs/house-renting-management/tasks.md`
- Modify: `AGENTS.md`
- Modify: `CHANGELOG.md`
- Modify: `task.md`

**Interfaces:**
- Consumes: verified Task 1 and Task 2 results.
- Produces: patch `1.5.2` governance record and completed task checklist.

- [ ] **Step 1: Mark Task 15 regression work complete**

Change the new Task 15 regression checkbox to `[x]`.

- [ ] **Step 2: Add patch `1.5.2` to governance**

Record:

- OAuth2 is preferred for personal My Drive.
- Service Account remains available only for Shared Drive when OAuth2 is absent.
- The authentication selector is covered by built-in Node tests.
- The workflow runs the selector test before database extraction/upload.
- The Service Account quota and OAuth2 `invalid_grant` messages now give destination-appropriate recovery steps.

- [ ] **Step 3: Run focused and repository tests**

Run:

```bash
node --test scripts/backup-auth.test.js
node --check scripts/backup-to-gdrive.js
cd backend && npm test
```

Expected: all commands exit `0`.

- [ ] **Step 4: Check formatting, scope, and repository state**

Run:

```bash
git diff --check
git status --short
git diff --stat
```

Expected: no whitespace errors; only planned files are changed.

- [ ] **Step 5: Commit the implementation**

```bash
git add scripts/backup-auth.js scripts/backup-auth.test.js scripts/backup-to-gdrive.js .github/workflows/daily-backup.yml .kiro/specs/house-renting-management/tasks.md docs/superpowers/plans/2026-07-27-google-drive-backup-auth.md task.md AGENTS.md CHANGELOG.md
git commit -m "fix: prefer OAuth2 for personal Drive backups"
```
