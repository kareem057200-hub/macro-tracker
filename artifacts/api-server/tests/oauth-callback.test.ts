import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import express from "express";
import router from "../src/routes/oauth-callback";

async function withServer(run: (baseUrl: string) => Promise<void>) {
  const app = express();
  app.use("/api", router);
  const server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

test("OAuth callback redirects to the app deep link and preserves the query", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(
      `${baseUrl}/api/auth/oauth-callback?code=sample-code&state=sample-state`,
      { redirect: "manual" },
    );

    assert.equal(response.status, 302);
    assert.equal(
      response.headers.get("location"),
      "macro-tracker://oauth-native-callback?code=sample-code&state=sample-state",
    );
  });
});

test("OAuth callback redirects without adding an empty query string", async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/oauth-callback`, {
      redirect: "manual",
    });

    assert.equal(response.status, 302);
    assert.equal(
      response.headers.get("location"),
      "macro-tracker://oauth-native-callback",
    );
  });
});
