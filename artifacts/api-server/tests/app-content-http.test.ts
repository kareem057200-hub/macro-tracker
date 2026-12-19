import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import router from "../src/routes/app-content";

test("content API supports publish, edit, conflict protection, disable and clear", async () => {
  const app = express();
  app.use(express.json());
  app.use(router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const address = server.address() as { port: number };
  const url = `http://127.0.0.1:${address.port}`;
  const write = (data: unknown, admin = true) => fetch(`${url}/admin/app-content`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...(admin ? { "x-test-admin": "yes" } : {}) },
    body: JSON.stringify(data),
  });
  const read = async () => (await fetch(`${url}/app-content`)).json();
  try {
    assert.equal((await fetch(`${url}/admin/app-content`)).status, 401);
    assert.equal((await write({}, false)).status, 401);
    const initial = await read();
    assert.equal(initial.enabled, false);
    assert.equal((await write({ ...initial, enabled: true })).status, 400);
    assert.equal((await write({ ...initial, playPromoCode: "https://bad.example" })).status, 400);
    const draft = { ...initial, title: "  عنوان  ", message: "نص", playPromoCode: "PLAY-123" };
    const saved = await (await write(draft)).json();
    assert.equal(saved.revision, 1);
    assert.equal(saved.title, "عنوان");
    assert.equal((await read()).playPromoCode, "");
    const published = await (await write({ ...saved, enabled: true })).json();
    assert.equal(published.revision, 2);
    assert.equal((await read()).playPromoCode, "PLAY-123");
    assert.equal((await write({ ...saved, title: "stale overwrite" })).status, 409);
    assert.equal((await read()).title, "عنوان");
    const disabled = await (await write({ ...published, enabled: false })).json();
    assert.equal((await read()).title, "");
    const cleared = await (await write({ ...disabled, title: "", message: "", playPromoCode: "" })).json();
    assert.equal(cleared.revision, 4);
    assert.equal(cleared.message, "");
    assert.equal(cleared.playPromoCode, "");
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
