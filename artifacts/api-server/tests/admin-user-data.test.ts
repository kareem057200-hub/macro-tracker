import assert from "node:assert/strict";
import test from "node:test";
import { getAdminUserEmail, toIsoTimestamp } from "../src/lib/admin-user-data";

test("selects the primary email address", () => {
  assert.equal(getAdminUserEmail({
    primaryEmailAddressId: "primary",
    emailAddresses: [
      { id: "other", emailAddress: "other@example.com" },
      { id: "primary", emailAddress: "primary@example.com" },
    ],
  }), "primary@example.com");
});

test("falls back safely when email addresses are absent or malformed", () => {
  assert.equal(getAdminUserEmail({ emailAddresses: undefined }), "");
  assert.equal(getAdminUserEmail({ emailAddresses: [null, {}, { emailAddress: "backup@example.com" }] }), "backup@example.com");
});

test("normalizes database timestamps without assuming they are Date objects", () => {
  assert.equal(toIsoTimestamp(new Date("2026-11-11T00:00:00.000Z")), "2026-11-11T00:00:00.000Z");
  assert.equal(toIsoTimestamp("2026-11-11T00:00:00.000Z"), "2026-11-11T00:00:00.000Z");
  assert.equal(toIsoTimestamp("not-a-date"), null);
  assert.equal(toIsoTimestamp(undefined), null);
});
