# Admin endpoints

PHP + MySQL endpoints for the `/admin` dashboard, served by Apache alongside the
static Astro build. Every endpoint requires a signed-in session whose user has
`users.is_admin = 1`; otherwise it returns `401` (no session) or `403` (not an
admin).

## Endpoints

| File | Method | Purpose |
| --- | --- | --- |
| `users.php` | GET | List all users with rolled-up stats (role, logins, answers, accuracy). |
| `user.php?id=<id>` | GET | One user's detail: login history, learning curve, per-exam breakdown, most-failed questions. |
| `set-role.php` | POST | Promote/demote a user. Body `{ "userId": <int>, "isAdmin": <bool> }`. An admin cannot demote themselves. |
| `_bootstrap.php` | — | Shared DB + `requireAdmin()` guard; not an endpoint. |

## Data sources

- **`is_admin`** flag on `users` — the role gate.
- **`login_events`** — one row per successful login (written by `auth/login.php`),
  powering login history/counts.
- **`answer_events`** — one row per graded answer (written by `progress/set.php`),
  powering the learning curve and per-question failure counts. The `progress`
  table only keeps the latest state per question; this table keeps the history.

## Setup

Apply `migrations/002_add_admin.sql` once (adds `is_admin`, `login_events`,
`answer_events`, and seeds the first admin — edit the username in that file
first). Config comes from the same `/home/ataciden/auth_config.php` as the auth
endpoints.
