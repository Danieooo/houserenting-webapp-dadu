# Admin Credential Rotation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Provide a tested hidden-Terminal workflow that prepares a bcrypt password hash for a transactional Neon admin credential rotation.

**Architecture:** A Bash prompt owns secret entry and sends values to a Node preparation tool through stdin. The Node module validates inputs, hashes with real bcrypt, and writes a mode-`0600` temporary artifact; Codex later applies that artifact through the connected Neon transaction tool.

**Tech Stack:** Bash, Node.js 22, bcryptjs, Node test runner, Prisma schema conventions, Neon Postgres connector.

## Global Constraints

- Never print or persist the plaintext password.
- Never pass the plaintext password as a command-line argument.
- Require at least 14 characters with uppercase, lowercase, digit, and symbol.
- Use bcrypt cost `12`.
- Do not write to Neon until the user completes the hidden Terminal step.
- Preserve all in-progress `1.5.3` credential-removal changes.

---

### Task 1: Validate and prepare rotation artifacts

**Files:**
- Create: `backend/scripts/adminCredentialRotation.js`
- Create: `backend/scripts/adminCredentialRotation.test.js`
- Create: `backend/scripts/prepare-admin-rotation.js`
- Create: `scripts/prepare-admin-rotation.sh`
- Modify: `backend/package.json`

**Interfaces:**
- `parseCredentialPayload(buffer) -> { currentEmail, newEmail, newPassword }`
- `validateCredentialRotation(input) -> normalized input`
- `prepareRotationArtifact(input, options) -> Promise<{ outputPath, currentEmail, newEmail }>`

- [ ] **Step 1: Write failing policy and artifact tests**

Cover valid input, invalid email, identical emails, short password, missing uppercase, missing lowercase, missing digit, missing symbol, malformed stdin payload, bcrypt verification, plaintext absence, and file mode `0600`.

- [ ] **Step 2: Run tests and verify RED**

Run: `node --test backend/scripts/adminCredentialRotation.test.js`

Expected: FAIL because `adminCredentialRotation.js` does not exist.

- [ ] **Step 3: Implement minimal Node modules**

Implement the three exported interfaces, real bcrypt hashing at cost `12`, and fixed mode-`0600` artifact writing. The CLI reads one NUL-delimited payload from stdin and prints only the artifact path.

- [ ] **Step 4: Implement hidden Bash prompt**

Require an interactive TTY, use silent reads for password and confirmation, reject mismatches, pipe a NUL-delimited payload to the Node CLI, and clear shell variables on exit.

- [ ] **Step 5: Run tests and syntax checks**

Run: `node --test backend/scripts/adminCredentialRotation.test.js`

Run: `node --check backend/scripts/prepare-admin-rotation.js`

Run: `bash -n scripts/prepare-admin-rotation.sh`

Expected: all commands exit `0`.

### Task 2: Prepare and apply the production rotation

**Files:**
- Temporary artifact: `${TMPDIR}/houserenting-admin-rotation.json`
- Modify production data: connected Neon project `houserenting`

**Interfaces:**
- Consumes: temporary JSON with `currentEmail`, `newEmail`, `passwordHash`, and `createdAt`.
- Produces: updated admin credential and zero refresh tokens for the admin user.

- [ ] **Step 1: Ask the user to run the hidden prompt**

Run in a private Terminal:

```bash
cd /Users/danieo/AI_Projects/houserenting-webapp-dadu
./scripts/prepare-admin-rotation.sh
```

- [ ] **Step 2: Validate the prepared artifact**

Check owner-only permissions, expected email formats, bcrypt hash format, and a recent creation timestamp without printing the hash.

- [ ] **Step 3: Apply one Neon transaction**

Resolve the current user, reject a conflicting target email, update email/hash, and delete all refresh tokens atomically.

- [ ] **Step 4: Verify production state**

Query counts for the old email, masked new email, and refresh tokens. Never return the hash.

- [ ] **Step 5: Remove the temporary artifact**

Delete only the exact prepared artifact after successful verification and report that it contained a hash, not plaintext.

### Task 3: Governance and full verification

**Files:**
- Modify: `.kiro/specs/architecture-refactoring/requirements.md`
- Modify: `.kiro/specs/architecture-refactoring/design.md`
- Modify: `.kiro/specs/architecture-refactoring/tasks.md`
- Modify: `AGENTS.md`
- Modify: `CHANGELOG.md`
- Modify: `task.md`

**Interfaces:**
- Consumes: verified implementation and Neon result.
- Produces: synchronized project governance without credential values.

- [ ] **Step 1: Update governance**

Document only the rotation mechanism, masked verification result, and test evidence.

- [ ] **Step 2: Run complete verification**

Run backend tests, frontend build, login security E2E, source/bundle credential scans, `git diff --check`, and final diff review.

Expected: all applicable gates exit `0`; the known ESLint configuration blocker remains documented separately.
