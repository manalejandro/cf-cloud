# cf-cloud

Private multilingual file workspace for [Cloudflare Workers](https://developers.cloudflare.com/workers/), [R2](https://developers.cloudflare.com/r2/) and [D1](https://developers.cloudflare.com/d1/), built with vinext, React and TypeScript. [English](README.md) · [Español](README.es.md) · [简体中文](README.zh-CN.md)


[Live instance](https://cf-cloud.manalejandro.com) · [Android releases](https://github.com/manalejandro/cf-cloud/releases) · [Android documentation](cfcloudapp/README-android.md)


## Features

Register with an email and password, confirm the single-use 24-hour email link, then wait for the instance administrator to approve access. Existing legacy accounts retain their data and can attach a verified email. Administrators may verify an email manually only after independently establishing ownership; verification and approval remain separate. Empty accounts can be deleted after confirmation; accounts with files or folders and the administrator account are protected. Signed seven-day JWT sessions use secure HttpOnly cookies and server-side revocation. Passwords use salted scrypt. The administrator identity is configured exclusively with Worker secrets.

New accounts receive 100 MB (100,000,000 bytes), a 20 MiB per-file limit and permission to upload/delete by default. Administrators can adjust the defaults and individual users' quota, maximum upload, upload permission and deletion permission, or suspend access. The administrator has no application-level upload or storage quota; Cloudflare request-body and R2 platform limits still apply. Legacy quotas are preserved.

Files are private by default. Supported image, audio, video, PDF and plain-text previews are served under restricted policies. Temporary download links can be generated for one hour, one day or seven days, revoked by their owner and used without an account until expiry; recipients can save or forward downloaded files. No end-to-end encryption or password recovery is provided. Authorized operators can access storage; keep an independent backup.

## Development and deployment

- Node.js 24 and npm: `npm ci`, `npm run typecheck`, `npm test`. Tests use isolated D1/R2 and simulated email, never production data.
- Use an exclusive D1 database named `cf-cloud-db` and private R2 bucket `cf-cloud-files`. Keep public bucket URLs disabled. Configure a verified [Email Sending domain](https://developers.cloudflare.com/email-service/configuration/send-bindings/) and the Workers plan needed to send to arbitrary recipients.
- Configure these **Worker secrets** before activating this release: `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` (hex 16-byte salt, colon, hex 32-byte scrypt digest), `JWT_SECRET` (at least 32 cryptographically random bytes encoded in hex), `EMAIL_FROM` (verified sender). Never put values in Git or chat.
- For a first installation only, run `python3 scripts/prepare-secrets.py` in your own terminal. It prompts for the email addresses and creates a private permission-0600 JSON input for `cf deploy --prebuilt --secrets-file <private-file>`. Use the same JWT secret on subsequent deploys; rotation invalidates all existing sessions. Do not copy the password into command arguments.
- Back up D1 and verify the intended Worker and private R2 resources before upgrading. The server initializes and upgrades the database through [lib/cloud-schema.ts](lib/cloud-schema.ts) on the first database-backed API request. Only pending versions are applied atomically; partial schemas are rejected. No separate SQL migration files are required. Verify accounts and file metadata afterward; do not revert to v1 after accepting files above 20 MiB.
- Run `npm run build` then deploy the verified build using your configured secret strategy. Confirm HTTPS, email delivery, registration approval, file access and previews. The domain in the checked-in config is `cf-cloud.manalejandro.com`; customize for other instances. Logs enabled, traces and query-string logging disabled.

## License

MIT. See [LICENSE](LICENSE).
