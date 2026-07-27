# Admin Credential Rotation Design

## Goal

Rotate the single production admin user's email and password without sending the plaintext password through chat, storing it in Git, or placing it in command-line arguments.

## Confirmed Context

- The connected Neon project is `houserenting`.
- The default database contains one admin user with ID `1`.
- The local checkout does not contain `backend/.env` with `DATABASE_URL`.
- The user selected hidden Terminal entry instead of generated password storage.

## Design

1. A Bash wrapper prompts for the current email, new email, new password, and confirmation.
2. Password prompts use silent input. The wrapper passes all fields to Node through stdin using NUL delimiters, not command-line arguments.
3. A Node preparation tool validates both emails and enforces a password policy:
   - at least 14 characters;
   - at least one uppercase letter;
   - at least one lowercase letter;
   - at least one digit;
   - at least one symbol.
4. The tool hashes the password with bcrypt cost `12` and writes only the current email, new email, bcrypt hash, and creation timestamp to a fixed temporary artifact with file mode `0600`.
5. After the user confirms preparation, Codex reads the artifact and uses the connected Neon transaction tool to:
   - confirm the current user exists;
   - reject a conflicting new email;
   - update the email and password hash;
   - delete every refresh token belonging to that user.
6. Verification checks that the old email no longer exists, the new masked email exists, and zero refresh tokens remain. The temporary artifact is then removed.

## Failure Handling

- Missing TTY, mismatched confirmation, weak password, invalid email, or missing fields stop before hashing.
- A missing current user or conflicting new email aborts the Neon transaction.
- No database write occurs until the user has completed the hidden Terminal step.
- Existing access tokens may remain usable for their remaining lifetime of at most 15 minutes; deleted refresh tokens cannot mint new access tokens.

## Testing

- Unit tests cover payload parsing and every password-policy branch.
- An integration-style filesystem test uses real bcrypt, confirms the artifact contains a verifiable hash rather than plaintext, and confirms mode `0600`.
- Existing backend tests, frontend production build, login security E2E, credential scan, and diff checks remain required.
