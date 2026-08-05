# Auth endpoints

PHP + MySQL endpoints served by Apache alongside the static Astro build.

## Endpoints

| File | Method | Purpose |
| --- | --- | --- |
| `register.php` | POST | Create an account (username, email, password). Sends a confirmation email; does **not** log in. |
| `login.php` | POST | Sign in. Rejects accounts whose email is not yet confirmed (403 `unverified`). |
| `logout.php` | POST | Destroy the session. |
| `me.php` | GET | Return the current session's username. |
| `verify.php` | GET | Target of the email confirmation link; marks the email verified and redirects to `/?verified=1|0`. |
| `request-reset.php` | POST | Start a password reset (email). Always 200 — no account-existence leak. |
| `reset.php` | POST | Complete a reset (token + new password). |
| `resend-verification.php` | POST | Resend a confirmation email (email). Always 200. |
| `_common.php` / `mailer.php` | — | Shared helpers; not endpoints. |

## Configuration

Database credentials come from `/home/ataciden/auth_config.php` (outside the
webroot), which must define `$DB_HOST`, `$DB_NAME`, `$DB_USER`, `$DB_PASS`.

Mail is sent over authenticated SMTP. Provide these as **environment secrets**
(readable via `getenv()` in PHP — e.g. Hostpoint panel or `SetEnv` in
`.htaccess`):

| Variable | Required | Notes |
| --- | --- | --- |
| `MAIL_SMTP` | yes | SMTP host, e.g. `asmtp.mail.hostpoint.ch` |
| `MAILUSER` | yes | SMTP login |
| `MAIL_PASS` | yes | SMTP password |
| `MAIL_PORT` | no | Default `587` |
| `MAIL_SECURE` | no | `tls` (STARTTLS) or `ssl`. Defaults to `ssl` on 465, else `tls`. |
| `MAIL_FROM` | no | From address; defaults to `MAILUSER` |
| `MAIL_FROM_NAME` | no | From display name; default `Study Portal` |
| `APP_BASE_URL` | no | Absolute base for links in emails; auto-derived from the request if unset |

## Database migration

New installs: `mysql … < setup.sql`.
Existing databases: apply migrations in order, once each:
- `migrations/001_add_email_auth.sql` — adds `email` + `email_verified` columns
  and the `email_tokens` table, and grandfathers existing accounts as verified.
- `migrations/002_add_admin.sql` — adds the `is_admin` flag plus the
  `login_events` and `answer_events` tables for the `/admin` dashboard, and
  seeds the first admin (edit the username in the file first). See
  `public/admin/README.md`.
