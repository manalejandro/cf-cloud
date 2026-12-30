# CF Cloud

[English](README.md) · [Español](README.es.md) · [简体中文](README.zh-CN.md)

基于 Cloudflare Workers、D1 和 R2 的私有文件空间。

## 功能


通过邮箱和密码注册、24 小时内使用一次性链接验证邮箱，并等待管理员批准后才能登录。旧账户保留原始数据，可绑定已验证邮箱。使用七天有效的 JWT、安全 HttpOnly Cookie、可撤销会话以及带随机盐的 scrypt 密码哈希。

新账户默认 100 MB（100,000,000 字节）、单文件 20 MiB，并允许上传和删除。管理员可修改默认值和各用户的配额、上传限制及权限，也可批准或暂停账户。管理员没有应用层存储或上传配额，但仍受 Cloudflare/R2 平台限制。响应式界面支持安全预览及 1 小时、1 天、7 天有效的可撤销下载链接。文件默认私有；暂不提供端到端加密或密码找回。

**开发和部署：** Node.js 24，运行 `npm ci`、`npm run typecheck`、`npm test`。测试仅使用隔离 D1/R2 和模拟邮件。启用已验证的邮件发送域，并在发布前配置Worker 密钥 ADMIN_EMAIL、ADMIN_PASSWORD_HASH、JWT_SECRET 和 EMAIL_FROM（参见[完整配置](README.md)）。初次配置可在私有终端运行 `python3 scripts/prepare-secrets.py`。升级前创建 D1 恢复点并备份重要文件。[内置数据库代码](lib/cloud-schema.ts) 在首次 API 请求时自动初始化或升级，只以原子批次应用尚未完成的版本，并拒绝不完整的数据库结构。无需另行执行 SQL 迁移文件。升级后确认旧数据完整。不要公开密钥或用户文件，保持 R2 存储桶私有。


## 管理功能

仅在独立确认邮箱归属后，管理员才可手动验证邮箱，验证与审批相互独立，并保留审计记录。空账户经确认后可删除；含有文件或文件夹的账户及管理员账户受到保护。

## 资源

[在线实例](https://cf-cloud.manalejandro.com) · [Android 下载](https://github.com/manalejandro/cf-cloud/releases) · [Android 文档](cfcloudapp/README-android.md)

## 许可证

[MIT](LICENSE)。
