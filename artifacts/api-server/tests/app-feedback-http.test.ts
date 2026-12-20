import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import router from "../src/routes/app-feedback";

test("app feedback validates, stores anonymous device metadata, and keeps owner review private", async () => {
  const app = express();
  app.use(express.json());
  app.use(router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address() as { port: number };
  const url = `http://127.0.0.1:${address.port}`;
  const send = (data: unknown) => fetch(`${url}/app-feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  try {
    assert.equal((await fetch(`${url}/admin/app-feedback`)).status, 401);
    assert.equal((await send({ message: "", platform: "android", appVersion: "1.0.9" })).status, 400);
    assert.equal((await send({ message: "hello", platform: "windows", appVersion: "1.0.9" })).status, 400);
    assert.equal((await send({ message: "hello", platform: "ios", appVersion: "bad version" })).status, 400);

    const firstResponse = await send({ message: "  اقتراح لطيف  ", platform: "android", appVersion: "1.0.9" });
    assert.equal(firstResponse.status, 201);
    const created = await firstResponse.json();
    assert.equal(created.id, 1);
    assert.ok(Number.isFinite(Date.parse(created.createdAt)));
    assert.deepEqual(Object.keys(created).sort(), ["createdAt", "id"]);

    for (const message of ["ملاحظة ٢", "ملاحظة ٣", "ملاحظة ٤"]) {
      assert.equal((await send({ message, platform: "ios", appVersion: "1.0.9" })).status, 201);
    }
    assert.equal((await send({ message: "تجاوز الحد", platform: "ios", appVersion: "1.0.9" })).status, 429);

    const list = await fetch(`${url}/admin/app-feedback`, { headers: { "x-test-admin": "yes" } });
    assert.equal(list.status, 200);
    assert.equal(list.headers.get("cache-control"), "no-store");
    const items = await list.json();
    assert.equal(items.length, 4);
    assert.equal(items[0].message, "ملاحظة ٤");
    assert.equal(items[3].message, "اقتراح لطيف");
    assert.equal(items[3].platform, "android");
    assert.equal(items[3].appVersion, "1.0.9");
    assert.ok(items.every((item: Record<string, unknown>) => !("userId" in item) && !("email" in item)));
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
