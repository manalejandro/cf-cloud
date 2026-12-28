# cf-cloud

A private, multilingual file workspace built on [Cloudflare Workers](https://developers.cloudflare.com/workers/), [R2](https://developers.cloudflare.com/r2/) and [D1](https://developers.cloudflare.com/d1/), with vinext, React and TypeScript.

**English · Español · 简体中文**

## English

cf-cloud supports account registration and sign-in, private directories, uploads (including drag and drop), downloads, renaming, empty-folder deletion, search and sorting. The interface adapts to mobile screens and remembers the selected language. R2 stores the private file bytes; D1 stores accounts, sessions, file metadata and quotas.

The initial release limits individual files to 20 MiB, each account to 256 MiB and 1,000 items, and the entire installation to 10 GiB, 100,000 items and 500 accounts. It uses secure session cookies, salted PBKDF2-HMAC-SHA256 password hashes, bounded uploads, owner-scoped operations and same-origin checks. Downloaded files are attachments, not executable web previews. No public links, password recovery, synchronization clients, or end-to-end encryption are included yet. A service operator with appropriate account permissions can access storage; keep an independent backup of important data.

### Development

Requires Node.js 24 and npm. Install with `npm ci`, start the local development server with `npm run dev`, and see deployment instructions below. Run `npm run typecheck` and `npm test` before deployment. Tests use disposable, isolated local D1/R2 and the production bundle, never production data.

### Deployment

1. Authenticate with the Cloudflare CLI and verify the intended account owns the custom domain.
2. Provision an exclusive D1 database named `cf-cloud-db` and a private R2 bucket named `cf-cloud-files`. Do not enable a public R2 URL or domain.
3. Apply the migration in `migrations/0001_cloud.sql` to that database before deployment, using the D1 migrations command and its database ID. Verify the migration before exposing the service.
4. Run `npm run deploy`. The programmatic configuration specifies `cf-cloud.manalejandro.com`, enables observability and logs, disables traces and query-string logging, and disables public workers.dev and preview URLs.
5. Verify the deployment version, HTTPS, static assets and basic application behavior. Keep storage private and review resource usage. Do not commit credentials, local state, database files or user uploads.

## Español

cf-cloud permite registrarse, iniciar sesión, crear carpetas privadas, subir archivos arrastrándolos, descargarlos, renombrarlos, eliminar archivos y carpetas vacías, buscar y ordenar. La interfaz se adapta al móvil y recuerda el idioma. R2 almacena los archivos privados y D1 las cuentas, sesiones, metadatos y cuotas.

La primera versión admite archivos de hasta 20 MiB, 256 MiB y 1.000 elementos por cuenta; el límite global es 10 GiB, 100.000 elementos y 500 cuentas. Usa cookies seguras, contraseñas con hash PBKDF2-HMAC-SHA256 y sal aleatoria, control de propietario, límites de carga y comprobaciones de origen. Las descargas se entregan como adjuntos. Aún no incluye enlaces públicos, recuperación de contraseñas, clientes de sincronización ni cifrado de extremo a extremo. El operador autorizado puede acceder al almacenamiento; conserva una copia independiente de los datos importantes.

**Desarrollo y despliegue:** instala Node.js 24, ejecuta `npm ci`, `npm run dev`, `npm run typecheck` y `npm test`. Las pruebas utilizan D1 y R2 locales aislados. Crea una base D1 exclusiva `cf-cloud-db` y un bucket R2 privado `cf-cloud-files`, aplica la migración `migrations/0001_cloud.sql` antes de `npm run deploy` y verifica el dominio HTTPS. Los logs están activados, las trazas y las cadenas de consulta desactivadas. No publiques credenciales ni datos de usuarios.

## 简体中文

cf-cloud 支持注册、登录、私有文件夹、拖放上传、下载、重命名、删除文件及空文件夹、搜索和排序。界面适配移动设备并记住语言设置。R2 保存私有文件内容，D1 保存账户、会话、文件元数据与配额。

初始版本单文件上限为 20 MiB，每个账户为 256 MiB 和 1,000 个项目，全站上限为 10 GiB、100,000 个项目及 500 个账户。使用安全会话 Cookie、随机盐与 PBKDF2-HMAC-SHA256 密码哈希、所有者权限检查、上传大小限制及同源验证。下载以附件形式提供。目前不支持公开共享链接、密码恢复、同步客户端或端到端加密。具有相应权限的服务运营者仍可访问存储；请独立备份重要数据。

**开发与部署：** 安装 Node.js 24，运行 `npm ci`、`npm run dev`、`npm run typecheck` 和 `npm test`。测试只使用隔离的本地 D1/R2。创建专用 D1 数据库 `cf-cloud-db` 与私有 R2 存储桶 `cf-cloud-files`，先执行 `migrations/0001_cloud.sql`，再运行 `npm run deploy`，并验证 HTTPS 域名。启用日志，禁用追踪和查询字符串记录。不要提交凭据、用户文件或本地数据。

## License

MIT. See [LICENSE](LICENSE).
