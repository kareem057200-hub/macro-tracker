import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { db, appContentTable } from "@workspace/db";
import { GetAppContentResponse, UpdateAdminAppContentBody } from "@workspace/api-zod";
import { requireAdmin } from "./admin";
import { contentValidationError, emptyAppContent, publicAppContent } from "../lib/app-content";

const router = Router();
async function readContent() {
  const [row] = await db.select().from(appContentTable).where(eq(appContentTable.id, 1));
  return GetAppContentResponse.parse(row ?? emptyAppContent);
}

router.get("/app-content", async (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(publicAppContent(await readContent()));
});

router.get("/admin/app-content", requireAdmin, async (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(await readContent());
});

router.put("/admin/app-content", requireAdmin, async (req, res) => {
  res.set("Cache-Control", "no-store");
  const parsed = UpdateAdminAppContentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات المحتوى غير صالحة. تحقق من طول النصوص ورقم النسخة." });
    return;
  }
  const input = {
    ...parsed.data,
    title: parsed.data.title.trim(),
    message: parsed.data.message.trim(),
    playPromoCode: parsed.data.playPromoCode.trim(),
  };
  const error = contentValidationError(input);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  const values = { ...input, revision: input.revision + 1 };
  // Compare-and-swap prevents one admin tab from silently replacing another edit.
  const rows = input.revision === 0
    ? await db.insert(appContentTable).values({ id: 1, ...values }).onConflictDoNothing().returning()
    : await db.update(appContentTable).set(values)
      .where(and(eq(appContentTable.id, 1), eq(appContentTable.revision, input.revision))).returning();
  if (!rows.length) {
    res.status(409).json({ error: "تم تعديل المحتوى من جلسة أخرى. حدّث البيانات ثم راجع تعديلاتك قبل الحفظ." });
    return;
  }
  res.json(GetAppContentResponse.parse(rows[0]));
});

export default router;
