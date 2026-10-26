import { eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  RegisterPushDeviceBody,
  RegisterPushDeviceResponse,
  UnregisterPushDeviceBody,
  UnregisterPushDeviceResponse,
} from "@workspace/api-zod";
import { db, pushDevicesTable } from "@workspace/db";

const router: IRouter = Router();
const pushTokenPattern = /^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$/;

router.post("/push/register", async (req, res): Promise<void> => {
  const parsed = RegisterPushDeviceBody.safeParse(req.body);
  if (!parsed.success || !pushTokenPattern.test(parsed.data.token)) {
    res.status(400).json({ error: "تعذر تسجيل هذا الجهاز للإشعارات." });
    return;
  }

  await db
    .insert(pushDevicesTable)
    .values(parsed.data)
    .onConflictDoUpdate({
      target: pushDevicesTable.token,
      set: {
        platform: parsed.data.platform,
        lastSeenAt: new Date(),
      },
    });

  res.json(RegisterPushDeviceResponse.parse({ registered: true }));
});

router.delete("/push/register", async (req, res): Promise<void> => {
  const parsed = UnregisterPushDeviceBody.safeParse(req.body);
  if (!parsed.success || !pushTokenPattern.test(parsed.data.token)) {
    res.status(400).json({ error: "رمز الجهاز غير صالح." });
    return;
  }

  await db
    .delete(pushDevicesTable)
    .where(eq(pushDevicesTable.token, parsed.data.token));

  res.json(UnregisterPushDeviceResponse.parse({ registered: false }));
});

export default router;
