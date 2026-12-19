import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { test } from "node:test";
import { pushDeletes, pushWrites } from "@workspace/db";
import router from "../src/routes/push";

test("push registration and removal require sign-in and registration stores its account owner", async (t) => {
  pushWrites.length = 0;
  pushDeletes.length = 0;
  const app = express();
  app.use(express.json());
  app.use(router);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server did not bind");
  const url = `http://127.0.0.1:${address.port}/push/register`;
  const token = "ExpoPushToken[abcdef0123456789]";
  const payload = { token, platform: "android" };

  const anonymousRegister = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  assert.equal(anonymousRegister.status, 401);
  assert.equal(pushWrites.length, 0);

  const registered = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-test-user": "push-owner-a" },
    body: JSON.stringify(payload),
  });
  assert.equal(registered.status, 200);
  assert.equal(pushWrites[0].userId, "push-owner-a");

  const anonymousDelete = await fetch(url, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  assert.equal(anonymousDelete.status, 401);
  assert.equal(pushDeletes.length, 0);

  const signedInDelete = await fetch(url, {
    method: "DELETE",
    headers: { "Content-Type": "application/json", "x-test-user": "push-owner-a" },
    body: JSON.stringify({ token }),
  });
  assert.equal(signedInDelete.status, 200);
  assert.equal(pushDeletes.length, 1);
});
