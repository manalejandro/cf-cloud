import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "cf-cloud",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-28",
    compatibilityFlags: ["nodejs_compat"],
    domains: ["cf-cloud.manalejandro.com"],
    workersDev: false,
    previewUrls: false,
    observability: { enabled: true, logs: { enabled: true }, traces: { enabled: false }, redactQueryString: true },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*", "!/cfcloud-logo.svg", "!/pdfjs-assets/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      IMAGES: bindings.images(),
      DB: bindings.d1({ name: "cf-cloud-db" }),
      FILES: bindings.r2({ name: "cf-cloud-files" }),
 EMAIL: bindings.sendEmail({}),
 JWT_SECRET: bindings.secret(),
 ADMIN_EMAIL: bindings.secret(),
 ADMIN_PASSWORD_HASH: bindings.secret(),
 EMAIL_FROM: bindings.secret(),
    },
  }),
});
