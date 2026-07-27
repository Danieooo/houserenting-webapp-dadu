# Remove Public Login Credentials Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove production login credentials from the current public UI, source, tests, seed defaults, and documentation without changing the existing Neon user password.

**Architecture:** Login UI exposes no credential hints. Playwright and Prisma seed obtain credentials from explicit environment variables through small helpers; the seed keeps an empty `upsert.update` branch so existing database users are not modified.

**Tech Stack:** React 18, Vite 6, Playwright, Node.js test runner, Prisma 5.

## Global Constraints

- Keep the existing production account and password unchanged in the database.
- Do not store production credential values in tracked source or documentation.
- Execute inline on `main` as required by `AGENTS.md`; do not create a worktree.
- Preserve the previously approved README live-site-link changes.

---

### Task 1: Protect the login page

**Files:**
- Create: `frontend/e2e/login-security.spec.js`
- Modify: `frontend/src/pages/LoginPage.jsx`

**Interfaces:**
- Consumes: Existing `data-testid="login-email"` and `data-testid="login-password"` selectors.
- Produces: An initially empty form with standard autocomplete attributes and no demo-account panel.

- [ ] **Step 1: Write the failing browser test**

```js
import { test, expect } from '@playwright/test';

test('does not expose login credentials on the entry page', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByTestId('login-email')).toHaveValue('');
  await expect(page.getByTestId('login-email')).not.toHaveAttribute('placeholder');
  await expect(page.getByTestId('login-password')).toHaveValue('');
  await expect(page.getByText('Tài khoản trải nghiệm')).toHaveCount(0);
});
```

- [ ] **Step 2: Run the test and verify RED**

Run: `cd frontend && npx playwright test e2e/login-security.spec.js`

Expected: FAIL because the email field has an account-specific placeholder and the trial-account panel exists.

- [ ] **Step 3: Implement the minimal UI fix**

Remove the email `placeholder`, remove the entire trial-account panel, add `autoComplete="username"` to email, and add `autoComplete="current-password"` to password.

- [ ] **Step 4: Run the test and verify GREEN**

Run: `cd frontend && npx playwright test e2e/login-security.spec.js`

Expected: `1 passed`.

### Task 2: Externalize test and seed credentials

**Files:**
- Create: `frontend/e2e/support/auth.js`
- Create: `backend/prisma/seed-config.js`
- Create: `backend/prisma/seed-config.test.js`
- Modify: `frontend/e2e/*.spec.js`
- Modify: `backend/prisma/seed.js`
- Modify: `backend/package.json`

**Interfaces:**
- `getE2ECredentials(env = process.env) -> { email, password }`
- `login(page) -> Promise<void>`
- `getSeedAdminCredentials(env = process.env) -> { email, password }`

- [ ] **Step 1: Add seed-config tests**

Test successful environment parsing and clear errors for each missing variable using non-production sample values.

- [ ] **Step 2: Run seed-config tests and verify RED**

Run: `node --test backend/prisma/seed-config.test.js`

Expected: FAIL because `seed-config.js` does not exist.

- [ ] **Step 3: Implement environment helpers and update consumers**

Require `E2E_EMAIL`/`E2E_PASSWORD` in the Playwright helper and `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` in the Prisma helper. Replace hardcoded login steps in all existing E2E specs and use the seed helper before hashing or upserting.

- [ ] **Step 4: Run focused helper tests**

Run: `node --test backend/prisma/seed-config.test.js`

Expected: all tests pass.

### Task 3: Sanitize current documentation and verify artifacts

**Files:**
- Modify: `README.md`
- Modify: `ARCHITECTURE_REVIEW.md`
- Modify: `docs/superpowers/plans/2026-06-08-tenant-contact-zalo.md`
- Modify: `.kiro/specs/house-renting-management/tasks.md`
- Modify: `AGENTS.md`
- Modify: `CHANGELOG.md`
- Modify: `task.md`

**Interfaces:**
- Consumes: Environment-variable names from Task 2.
- Produces: Current tracked files and frontend bundle without production credential values.

- [ ] **Step 1: Replace credential values in current documentation**

Document only the required variable names and remove literal production login values.

- [ ] **Step 2: Build and run regression checks**

Run: `cd frontend && npm run build`

Run: `cd frontend && npx playwright test e2e/login-security.spec.js`

Run: `npm --prefix backend test`

Expected: every command exits `0`.

- [ ] **Step 3: Scan source and build output**

Run exact fixed-string scans for the previously exposed email and password across tracked current files and `frontend/dist`.

Expected: zero matches.

- [ ] **Step 4: Inspect final diff**

Run: `git diff --check && git status --short --branch && git diff`

Expected: no whitespace errors and only scoped changes plus the preserved README live-link work.
