import { createHash } from "node:crypto";
import { desc } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  CreateAppFeedbackBody,
  CreateAppFeedbackResponse,
  GetAdminAppFeedbackResponse,
} from "@workspace/api-zod";
import { appFeedbackTable, db } from "@workspace/db";
import { requireAdmin } from "./admin";

const router: IRouter = Router();
const requestWindowMs = 15 * 60 * 1000;
const requestLimit = 4;
const recentRequests = new Map<string, { startedAt: number; count: number }>();

function isSubmissionLimited(address: string): boolean {
  const now = Date.now();
  const fingerprint = createHash("sha256").update(address).digest("hex");
  const current = recentRequests.get(fingerprint);
  if (!current || now - current.startedAt >= requestWindowMs) {
    recentRequests.set(fingerprint, { startedAt: now, count: 1 });
    if (recentRequests.size > 5000) {
      for (const [key, value] of recentRequests) {
        if (now - value.startedAt >= requestWindowMs) recentRequests.delete(key);
      }
    }
    return false;
  }
  current.count += 1;
  return current.count > requestLimit;
}

router.post("/app-feedback", async (req, res): Promise<void> => {
  const parsed = CreateAppFeedbackBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "اكتب ملاحظة صحيحة، وحدد Android أو iOS ونسخة التطبيق." });
    return;
  }
  const message = parsed.data.message.trim();
  const appVersion = parsed.data.appVersion.trim();
  if (!message || !/^[0-9A-Za-z][0-9A-Za-z.+_-]{0,39}$/.test(appVersion)) {
    res.status(400).json({ error: "نص الملاحظة أو رقم النسخة غير صالح." });
    return;
  }
  if (isSubmissionLimited(req.ip || "unknown")) {
    res.status(429).json({ error: "وصلت إلى حد إرسال الملاحظات مؤقتًا. حاول بعد قليل." });
    return;
  }

  const [row] = await db.insert(appFeedbackTable).values({
    message,
    platform: parsed.data.platform,
    appVersion,
  }).returning({
    id: appFeedbackTable.id,
    createdAt: appFeedbackTable.createdAt,
  });
  res.status(201).json(CreateAppFeedbackResponse.parse({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
  }));
});

router.get("/admin/app-feedback", requireAdmin, async (_req, res): Promise<void> => {
  res.set("Cache-Control", "no-store");
  const rows = await db.select().from(appFeedbackTable)
    .orderBy(desc(appFeedbackTable.createdAt))
    .limit(100);
  res.json(GetAdminAppFeedbackResponse.parse(rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }))));
});

export default router;
