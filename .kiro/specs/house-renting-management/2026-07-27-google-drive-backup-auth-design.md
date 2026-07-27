# Google Drive Backup Authentication Regression Design

## Problem

The daily GitHub Actions backup successfully reads all required Neon PostgreSQL tables but fails while creating the backup file in Google Drive with:

```text
Service Accounts do not have storage quota.
```

The regression was introduced when the script changed from OAuth2-first authentication to Service-Account-first authentication. A successful `drive.about.get()` call proves that the Service Account credentials are valid, but it does not prove that the account can own a new file in a personal My Drive folder. The script currently marks authentication as successful at that point and therefore skips its OAuth2 branch.

## Scope

This change is limited to authentication selection and regression coverage for `scripts/backup-to-gdrive.js`. It does not change:

- the scheduled time of the workflow;
- the database tables included in the backup;
- the JSON backup format;
- the destination folder secret;
- the application backend or frontend.

## Considered Approaches

### 1. Prefer OAuth2 when all OAuth2 secrets exist

Select OAuth2 before parsing or using the Service Account key. Use Service Account only when the OAuth2 credential set is incomplete.

**Advantages:** Matches the personal My Drive deployment documented by the project, is the smallest correction, and avoids an upload attempt that is known to be impossible for a Service Account in My Drive.

**Trade-off:** An expired or revoked refresh token stops the backup until the token is renewed. The script must retain a clear `invalid_grant` recovery message.

### 2. Add an explicit `GOOGLE_DRIVE_AUTH_MODE`

Require the workflow owner to set `oauth2` or `service-account`.

**Advantages:** Destination intent is explicit.

**Trade-off:** Adds another secret/configuration value and creates a new way for the scheduled workflow to be misconfigured. It is unnecessary for this single-user repository.

### 3. Attempt Service Account upload, then retry with OAuth2

Keep Service Account first and retry the complete upload when Google returns a storage quota error.

**Advantages:** Can discover destination incompatibility dynamically.

**Trade-off:** The upload media stream must be recreated for every attempt, failure handling becomes more complex, and the first request is guaranteed to fail for personal My Drive.

## Selected Design

Use approach 1.

Create a small pure function `selectAuthMethod({ hasOAuth2, hasServiceAccount })` that returns:

- `oauth2` when the complete OAuth2 credential set exists;
- `service-account` when OAuth2 is unavailable and a Service Account key exists;
- `null` when neither method is configured.

`runBackup()` will call this function before parsing Service Account JSON. The upload flow will construct exactly one Drive client from the selected method:

1. OAuth2: set the stored refresh token, request an access token, and verify the Drive identity.
2. Service Account: parse the JSON key, construct `GoogleAuth`, and verify the Drive identity.
3. Upload the JSON file once with the selected Drive client.

Service Account remains supported for Shared Drive deployments, but the logs and error guidance will explicitly state that it requires a Shared Drive. The `invalid_grant` message will direct the owner to refresh `GOOGLE_REFRESH_TOKEN`; it will no longer recommend Service Account as a replacement for personal My Drive.

## Test Design

Use Node's built-in `node:test` and `assert` modules so the regression test has no new dependency.

The test imports `selectAuthMethod` without starting a real backup and verifies:

1. OAuth2 is selected when both OAuth2 and Service Account are available.
2. Service Account is selected when OAuth2 is unavailable.
3. No method is selected when neither credential set is available.

To keep imports side-effect free, `runBackup()` executes only when `scripts/backup-to-gdrive.js` is run directly.

## Acceptance Criteria

- With all current GitHub OAuth2 secrets and the Service Account key present, logs show OAuth2 authentication and never attempt Service Account authentication.
- With only a Service Account key present, the script continues to support upload to an authorized Shared Drive.
- With neither credential set present, the script exits with a configuration error.
- The regression test fails against the current Service-Account-first implementation and passes after the fix.
- JavaScript syntax checks and all repository backend tests pass.
- `AGENTS.md`, `CHANGELOG.md`, and Task 15 reflect the corrected behavior.
