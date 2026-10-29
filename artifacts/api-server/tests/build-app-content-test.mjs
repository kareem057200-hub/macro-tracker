import { build } from "esbuild";
import { fileURLToPath } from "node:url";

await build({
  entryPoints: [fileURLToPath(new URL("./app-content-http.test.ts", import.meta.url))],
  outfile: "/tmp/macro-app-content-http-test.cjs",
  bundle: true,
  platform: "node",
  format: "cjs",
  plugins: [{
    name: "isolated-content-storage-and-auth",
    setup(b) {
      b.onResolve({ filter: /^@workspace\/db$/ }, () => ({
        path: fileURLToPath(new URL("./fixtures/app-content-db.ts", import.meta.url)),
      }));
      b.onResolve({ filter: /^\.\/admin$/ }, args => args.importer.endsWith("/routes/app-content.ts") ? ({
        path: fileURLToPath(new URL("./fixtures/app-content-auth.ts", import.meta.url)),
      }) : undefined);
    },
  }],
});
