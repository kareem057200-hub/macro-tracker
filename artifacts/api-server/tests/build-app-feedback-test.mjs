import { build } from "esbuild";
import { fileURLToPath } from "node:url";

await build({
  entryPoints: [fileURLToPath(new URL("./app-feedback-http.test.ts", import.meta.url))],
  outfile: "/tmp/macro-app-feedback-http-test.cjs",
  bundle: true,
  platform: "node",
  format: "cjs",
  plugins: [{
    name: "isolated-feedback-storage-and-auth",
    setup(b) {
      b.onResolve({ filter: /^@workspace\/db$/ }, () => ({
        path: fileURLToPath(new URL("./fixtures/app-feedback-db.ts", import.meta.url)),
      }));
      b.onResolve({ filter: /^\.\/admin$/ }, (args) => args.importer.endsWith("/routes/app-feedback.ts") ? ({
        path: fileURLToPath(new URL("./fixtures/app-feedback-auth.ts", import.meta.url)),
      }) : undefined);
      b.onResolve({ filter: /^drizzle-orm$/ }, () => ({
        path: fileURLToPath(new URL("./fixtures/app-feedback-drizzle.ts", import.meta.url)),
      }));
    },
  }],
});
