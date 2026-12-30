# CF Cloud

[English](README.md) · [Español](README.es.md) · [简体中文](README.zh-CN.md)

Espacio de archivos privado en Cloudflare Workers, D1 y R2.

## Funciones


Registro con correo y contraseña, enlace de verificación de un solo uso (24 h) y aprobación del administrador antes de acceder. Las cuentas antiguas conservan los datos y pueden asociar un correo verificado. JWT de siete días en cookies seguras y sesiones revocables; contraseñas con scrypt y sal aleatoria.

Cuota inicial de 100 MB (100.000.000 bytes), máximo 20 MiB por archivo y permisos de subida y borrado. El administrador puede cambiar valores predeterminados y límites/permisos por usuario, aprobar y suspender cuentas. No tiene cuota ni límite de subida impuesto por la aplicación; se mantienen los límites técnicos de Cloudflare/R2. Interfaz adaptable, vistas previas seguras y enlaces temporales de descarga de 1 hora, 1 día o 7 días, revocables por su propietario. Los archivos son privados por defecto. No hay cifrado de extremo a extremo ni recuperación de contraseña.

**Desarrollo y despliegue:** Node.js 24, `npm ci`, `npm run typecheck`, `npm test`. D1/R2 aislados y correo simulado. Configurar el dominio de envío verificado y los secretos ADMIN_EMAIL, ADMIN_PASSWORD_HASH, JWT_SECRET y EMAIL_FROM (véase la [configuración completa](README.md)) antes de activar la versión. Para la primera configuración, ejecutar `python3 scripts/prepare-secrets.py` desde una terminal privada. Antes de desplegar, crea un punto de recuperación de D1. [El esquema nativo](lib/cloud-schema.ts) inicializa y actualiza D1 automáticamente, aplica solo versiones pendientes en lotes atómicos y rechaza esquemas incompletos. No requiere archivos SQL. Comprueba los datos existentes. No compartir secretos ni datos privados. Mantener el bucket privado.


## Administración

El administrador puede verificar manualmente un correo tras comprobar su titularidad por otra vía; aprobación y verificación son independientes y queda registro de auditoría. Puede borrar cuentas vacías previa confirmación. Las cuentas con archivos o carpetas y el administrador están protegidos.

## Recursos

[Instancia](https://cf-cloud.manalejandro.com) · [Android](https://github.com/manalejandro/cf-cloud/releases) · [Documentación Android](cfcloudapp/README-android.md)

## Licencia

[MIT](LICENSE).
