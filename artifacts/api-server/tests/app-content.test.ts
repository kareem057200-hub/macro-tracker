import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyAppContent, contentValidationError, publicAppContent } from "../src/lib/app-content";

test("unpublished drafts and coupons never reach public clients", () => {
  const draft = { ...emptyAppContent, revision: 3, title: "draft", message: "private", playPromoCode: "DRAFT" };
  assert.deepEqual(publicAppContent(draft), { ...emptyAppContent, revision: 3 });
  assert.deepEqual(publicAppContent({ ...draft, enabled: true }), { ...draft, enabled: true });
});
test("publication requires content and coupons reject URL/script payloads", () => {
  assert.ok(contentValidationError({ ...emptyAppContent, enabled: true }));
  for (const playPromoCode of ["https://bad.example", "<script>", "A B"]) {
    assert.ok(contentValidationError({ ...emptyAppContent, playPromoCode }));
  }
  assert.equal(contentValidationError({ ...emptyAppContent, title: "عنوان", message: "نص", enabled: true, playPromoCode: "PLAY-123" }), null);
  assert.equal(contentValidationError(emptyAppContent), null);
});
