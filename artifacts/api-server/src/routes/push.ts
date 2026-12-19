import { and, eq, isNull, or } from "drizzle-orm";
import { getAuth } from "@clerk/express";
import { Router, type IRouter } from "express";
import {
  RegisterPushDeviceBody,
  RegisterPushDeviceResponse,
  UnregisterPushDeviceBody,
  UnregisterPushDeviceResponse,
} from "@workspace/api-zod";
import { db, pushDevicesTable } from "@workspace/db";
import { localizeJsonResponses } from "../lib/request-language";

const router: IRouter = Router();
localizeJsonResponses(router);
const pushTokenPattern = /^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$/;

router.post("/push/register", async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "يجب تسجيل الدخول لتفعيل إشعارات هذا الجهاز." });
    return;
  }
  const parsed = RegisterPushDeviceBody.safeParse(req.body);
  if (!parsed.success || !pushTokenPattern.test(parsed.data.token)) {
    res.status(400).json({ error: "تعذر تسجيل هذا الجهاز للإشعارات." });
    return;
  }

  await db
    .insert(pushDevicesTable)
    .values({ ...parsed.data, userId })
    .onConflictDoUpdate({
      target: pushDevicesTable.token,
      set: {
        platform: parsed.data.platform,
        userId,
        lastSeenAt: new Date(),
      },
    });

  res.json(RegisterPushDeviceResponse.parse({ registered: true }));
});

router.delete("/push/register", async (req, res): Promise<void> => {
  const userId = getAuth(req).userId;
  if (!userId) {
    res.status(401).json({ error: "يجب تسجيل الدخول لإيقاف إشعارات هذا الجهاز." });
    return;
  }
  const parsed = UnregisterPushDeviceBody.safeParse(req.body);
  if (!parsed.success || !pushTokenPattern.test(parsed.data.token)) {
    res.status(400).json({ error: "رمز الجهاز غير صالح." });
    return;
  }

  await db
    .delete(pushDevicesTable)
    .where(and(
      eq(pushDevicesTable.token, parsed.data.token),
      or(eq(pushDevicesTable.userId, userId), isNull(pushDevicesTable.userId)),
    ));

  res.json(UnregisterPushDeviceResponse.parse({ registered: false }));
});

export default router;
