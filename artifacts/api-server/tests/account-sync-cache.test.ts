import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { after, test } from "node:test";
import { preventAccountSyncCaching } from "../src/lib/account-sync-cache";

const app = express();

test("account sync reads ignore conditional validators and are never cacheable", async (t) => {
  app.get("/account/sync", preventAccountSyncCaching, (_req, res) => {
    res.json({ snapshot: null, updatedAt: null });
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server did not bind");

  const response = await fetch(`http://127.0.0.1:${address.port}/account/sync`, {
    headers: {
      "If-None-Match": 'W/"previous-account-snapshot"',
      "If-Modified-Since": "Fri, 30 Oct 2026 01:00:00 GMT",
    },
  });

  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", /private/);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  assert.deepEqual(await response.json(), { snapshot: null, updatedAt: null });
});
