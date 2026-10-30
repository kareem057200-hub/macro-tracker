import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { test } from "node:test";
import router from "../src/routes/account-sync";

test("account sync returns complete conditional reads and newly saved changes", async (t) => {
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
  const url = `http://127.0.0.1:${address.port}/account/sync`;
  const headers = {
    "Content-Type": "application/json",
    "x-test-user": "isolated-account-sync-test",
  };
  const firstSnapshot = {
    entries: [],
    customFoods: [],
    weightLogs: [],
    bodyLogs: [],
    waterLogs: {},
    waterGoal: 2000,
    mealCountGoal: 3,
    goals: { calories: 2000, protein: 100, carbs: 200, fat: 70 },
    personalProfile: null,
    workoutPlans: [],
    workoutSessions: [],
    activeWorkout: null,
  };

  const firstWrite = await fetch(url, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      protocol: 2,
      expectedUpdatedAt: null,
      snapshot: firstSnapshot,
    }),
  });
  assert.equal(firstWrite.status, 200);
  const saved = await firstWrite.json();
  assert.equal(saved.snapshot.waterGoal, 2000);

  const conditionalRead = await fetch(url, {
    headers: {
      "x-test-user": headers["x-test-user"],
      "If-None-Match": firstWrite.headers.get("etag") ?? "",
      "If-Modified-Since": firstWrite.headers.get("last-modified") ?? "Fri, 30 Oct 2026 01:00:00 GMT",
    },
  });
  assert.equal(conditionalRead.status, 200);
  assert.match(conditionalRead.headers.get("cache-control") ?? "", /private/);
  assert.match(conditionalRead.headers.get("cache-control") ?? "", /no-store/);
  assert.deepEqual(await conditionalRead.json(), saved);

  const updatedSnapshot = { ...firstSnapshot, waterGoal: 2300 };
  const secondWrite = await fetch(url, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      protocol: 2,
      expectedUpdatedAt: saved.updatedAt,
      snapshot: updatedSnapshot,
    }),
  });
  assert.equal(secondWrite.status, 200);

  const afterUpdate = await fetch(url, {
    headers: {
      "x-test-user": headers["x-test-user"],
      "If-None-Match": conditionalRead.headers.get("etag") ?? "",
    },
  });
  assert.equal(afterUpdate.status, 200);
  assert.equal((await afterUpdate.json()).snapshot.waterGoal, 2300);
});
