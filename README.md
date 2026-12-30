# cf-cloud

Private multilingual file workspace for [Cloudflare Workers](https://developers.cloudflare.com/workers/), [R2](https://developers.cloudflare.com/r2/) and [D1](https://developers.cloudflare.com/d1/), built with vinext, React and TypeScript. English · Español · 简体中文.

## English

Register with an email and password, confirm the single-use 24-hour email link, then wait for the instance administrator to approve access. Existing legacy accounts retain their data and can attach a verified email. Signed seven-day JWT sessions use secure HttpOnly cookies and server-side revocation. Passwords use salted scrypt. The administrator identity is configured exclusively with Worker secrets.

New accounts receive 100 MB (100,000,000 bytes), a 20 MiB per-file limit and permission to upload/delete by default. Administrators can adjust the defaults and individual users' quota, maximum upload, upload permission and deletion permission, or suspend access. The administrator has no application-level upload or storage quota; Cloudflare request-body and R2 platform limits still apply. Legacy quotas are preserved.

Files are private by default. Supported image, audio, video, PDF and plain-text previews are served under restricted policies. Temporary download links can be generated for one hour, one day or seven days, revoked by their owner and used without an account until expiry; recipients can save or forward downloaded files. No end-to-end encryption or password recovery is provided. Authorized operators can access storage; keep an independent backup.

## Deployment and development

- Node.js 24 and npm: `npm ci`, `npm run typecheck`, `npm test`. Tests use isolated D1/R2 and simulated email, never production data.
- Use an exclusive D1 database named `cf-cloud-db` and private R2 bucket `cf-cloud-files`. Keep public bucket URLs disabled. Configure a verified [Email Sending domain](https://developers.cloudflare.com/email-service/configuration/send-bindings/) and the Workers plan needed to send to arbitrary recipients.
- Configure these **Worker secrets** before activating this release: `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` (hex 16-byte salt, colon, hex 32-byte scrypt digest), `JWT_SECRET` (at least 32 cryptographically random bytes encoded in hex), `EMAIL_FROM` (verified sender). Never put values in Git or chat.
- For a first installation only, run `python3 scripts/prepare-secrets.py` in your own terminal. It prompts for the email addresses and creates a private permission-0600 JSON input for `cf deploy --prebuilt --secrets-file <private-file>`. Use the same JWT secret on subsequent deploys; rotation invalidates all existing sessions. Do not copy the password into command arguments.
- For upgrades from v1, back up D1, verify the intended Worker and resources, apply pending migrations in numeric order before activating the new bundle, and verify migration preserves existing users and file metadata. Existing users must sign in again after JWT migration. Do not revert to v1 after accepting files above 20 MiB, because the old reader cannot interpret the new size field.
- Run `npm run build` then deploy the verified build using your configured secret strategy. Confirm HTTPS, email delivery, registration approval, file access and previews. The domain in the checked-in config is `cf-cloud.manalejandro.com`; customize for other instances. Logs enabled, traces and query-string logging disabled.

## Español

Registro con correo y contraseña, enlace de verificación de un solo uso (24 h) y aprobación del administrador antes de acceder. Las cuentas antiguas conservan los datos y pueden asociar un correo verificado. JWT de siete días en cookies seguras y sesiones revocables; contraseñas con scrypt y sal aleatoria.

Cuota inicial de 100 MB (100.000.000 bytes), máximo 20 MiB por archivo y permisos de subida y borrado. El administrador puede cambiar valores predeterminados y límites/permisos por usuario, aprobar y suspender cuentas. No tiene cuota ni límite de subida impuesto por la aplicación; se mantienen los límites técnicos de Cloudflare/R2. Interfaz adaptable, vistas previas seguras y enlaces temporales de descarga de 1 hora, 1 día o 7 días, revocables por su propietario. Los archivos son privados por defecto. No hay cifrado de extremo a extremo ni recuperación de contraseña.

**Desarrollo y despliegue:** Node.js 24, `npm ci`, `npm run typecheck`, `npm test`. D1/R2 aislados y correo simulado. Configurar el dominio de envío verificado y los cuatro secretos del apartado anterior antes de activar la versión. Para la primera configuración, ejecutar `python3 scripts/prepare-secrets.py` desde una terminal privada. Migrar D1 en orden numérico con copia de seguridad; comprobar los datos existentes. No compartir secretos ni datos privados. Mantener el bucket privado.

## 简体中文

通过邮箱和密码注册、24 小时内使用一次性链接验证邮箱，并等待管理员批准后才能登录。旧账户保留原始数据，可绑定已验证邮箱。使用七天有效的 JWT、安全 HttpOnly Cookie、可撤销会话以及带随机盐的 scrypt 密码哈希。

新账户默认 100 MB（100,000,000 字节）、单文件 20 MiB，并允许上传和删除。管理员可修改默认值和各用户的配额、上传限制及权限，也可批准或暂停账户。管理员没有应用层存储或上传配额，但仍受 Cloudflare/R2 平台限制。响应式界面支持安全预览及 1 小时、1 天、7 天有效的可撤销下载链接。文件默认私有；暂不提供端到端加密或密码找回。

**开发和部署：** Node.js 24，运行 `npm ci`、`npm run typecheck`、`npm test`。测试仅使用隔离 D1/R2 和模拟邮件。启用已验证的邮件发送域，并在发布前配置上述四个 Worker 密钥。初次配置可在私有终端运行 `python3 scripts/prepare-secrets.py`。备份 D1 并按顺序迁移，确认旧数据完整。不要公开密钥或用户文件，保持 R2 存储桶私有。

## License

MIT. See [LICENSE](LICENSE).
