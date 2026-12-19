import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { test, type TestContext } from "node:test";
import router from "../src/routes/account-delete";
import { deleteEvents, failAccountDeleteTransaction, resetAccountDeleteDb } from "./fixtures/account-delete-db";
import { deleteUserCalls, failNextClerkDeletion, resetAccountDeleteAuth } from "./fixtures/account-delete-auth";

async function startServer(t: TestContext) {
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
  return `http://127.0.0.1:${address.port}/account`;
}

test("account deletion requires authentication", async (t) => {
  resetAccountDeleteDb();
  resetAccountDeleteAuth();
  const url = await startServer(t);
  const response = await fetch(url, { method: "DELETE" });
  assert.equal(response.status, 401);
  assert.deepEqual(deleteEvents, []);
  assert.deepEqual(deleteUserCalls, []);
});

test("account deletion removes only the authenticated user's records before deleting Clerk user", async (t) => {
  resetAccountDeleteDb();
  resetAccountDeleteAuth();
  const url = await startServer(t);
  const response = await fetch(url, {
    method: "DELETE",
    headers: { "x-test-user": "user_current_only" },
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { deleted: true });
  assert.deepEqual(deleteEvents.map(({ table }) => table), [
    "macro_account_sync",
    "macro_account_favorites",
    "macro_push_devices",
    "recipe_collections",
    "macro_access_grants",
    "macro_ai_usage_events",
  ]);
  assert.ok(deleteEvents.every((event) => event.value === "user_current_only"));
  assert.deepEqual(deleteEvents.map(({ column }) => column), [
    "user_id", "user_id", "user_id", "owner_id", "user_id", "user_id",
  ]);
  assert.deepEqual(deleteUserCalls, ["user_current_only"]);
});

test("account data remains when its database transaction fails", async (t) => {
  resetAccountDeleteDb();
  resetAccountDeleteAuth();
  failAccountDeleteTransaction();
  const url = await startServer(t);
  const response = await fetch(url, {
    method: "DELETE",
    headers: { "x-test-user": "user_current_only" },
  });

  assert.equal(response.status, 503);
  assert.deepEqual(deleteEvents, []);
  assert.deepEqual(deleteUserCalls, []);
});

test("Clerk deletion failure reports a retryable partial deletion", async (t) => {
  resetAccountDeleteDb();
  resetAccountDeleteAuth();
  failNextClerkDeletion();
  const url = await startServer(t);
  const response = await fetch(url, {
    method: "DELETE",
    headers: { "x-test-user": "user_current_only" },
  });

  assert.equal(response.status, 503);
  assert.equal(deleteEvents.length, 6);
  assert.deepEqual(deleteUserCalls, []);
});
