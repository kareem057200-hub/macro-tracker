import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { desc, eq, inArray, sql } from "drizzle-orm";
import {
  Router,
  type IRouter,
  type Request,
  type Response,
  type NextFunction,
} from "express";
import {
  CreateAdminSessionBody,
  CreateAdminSessionResponse,
  GetAdminOverviewResponse,
  GetAdminSessionResponse,
  SendAdminBroadcastBody,
  SendAdminBroadcastResponse,
} from "@workspace/api-zod";
import { localizeJsonResponses } from "../lib/request-language";
import {
  db,
  notificationCampaignsTable,
  pushDevicesTable,
  adminSessionsTable,
} from "@workspace/db";

const router: IRouter = Router();
localizeJsonResponses(router);
const cookieName = "macro_admin";
const sessionDurationSeconds = 12 * 60 * 60;
const loginWindowMs = 15 * 60 * 1000;
const loginAttemptLimit = 6;
const loginAttempts = new Map<string, { startedAt: number; count: number }>();
const broadcastCooldownMs = 30 * 1000;
const lastBroadcastByIp = new Map<string, number>();

type ExpoTicket = {
  status?: string;
  details?: { error?: string };
};

function constantTimeStringEqual(left: string, right: string): boolean {
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

function signSession(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function createSessionToken(secret: string): { token: string; sessionId: string; expiresAt: Date } {
  const sessionId = randomUUID();
  const expiresAt = new Date(Date.now() + sessionDurationSeconds * 1000);
  const payload = Buffer.from(
    JSON.stringify({
      role: "admin",
      sid: sessionId,
      exp: Math.floor(expiresAt.getTime() / 1000),
    }),
  ).toString("base64url");
  return { token: `${payload}.${signSession(payload, secret)}`, sessionId, expiresAt };
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    if (key !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function signedSession(request: Request): { sessionId: string; expiresAt: number } | null {
  const secret = process.env.SESSION_SECRET;
  const token = readCookie(request, cookieName);
  if (!secret || !token) return null;

  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const payload = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  if (!constantTimeStringEqual(signature, signSession(payload, secret))) {
    return null;
  }

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return session.role === "admin"
      && typeof session.sid === "string"
      && session.sid.length > 0
      && typeof session.exp === "number"
      ? { sessionId: session.sid, expiresAt: session.exp * 1000 }
      : null;
  } catch {
    return null;
  }
}

async function hasValidSession(request: Request): Promise<{ sessionId: string } | null> {
  const signed = signedSession(request);
  if (!signed || signed.expiresAt <= Date.now()) return null;
  const [stored] = await db.select({
    sessionId: adminSessionsTable.sessionId,
    expiresAt: adminSessionsTable.expiresAt,
    revokedAt: adminSessionsTable.revokedAt,
  }).from(adminSessionsTable)
    .where(eq(adminSessionsTable.sessionId, signed.sessionId))
    .limit(1);
  if (!stored || stored.revokedAt || stored.expiresAt.getTime() <= Date.now()) return null;
  if (Math.floor(stored.expiresAt.getTime() / 1000) !== Math.floor(signed.expiresAt / 1000)) return null;
  return { sessionId: signed.sessionId };
}

function setSessionCookie(request: Request, response: Response, token: string): void {
  const secure = request.secure || process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `${cookieName}=${encodeURIComponent(token)}; Max-Age=${sessionDurationSeconds}; Path=/api/admin; HttpOnly; SameSite=Strict${secure}`,
  );
}

function clearSessionCookie(request: Request, response: Response): void {
  const secure = request.secure || process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `${cookieName}=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/api/admin; HttpOnly; SameSite=Strict${secure}`,
  );
}

export async function requireAdmin(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const session = await hasValidSession(request);
    if (!session) {
      response.status(401).json({ error: "سجّل دخول المشرف للمتابعة." });
      return;
    }
    request.log = request.log.child({ adminSessionId: session.sessionId });
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.once("finish", () => {
        request.log.info({
          method: request.method,
          path: request.path,
          statusCode: response.statusCode,
        }, "Admin session action completed");
      });
    }
    next();
  } catch (error) {
    request.log.error({ errorType: error instanceof Error ? error.name : "unknown" }, "Admin session validation failed");
    response.status(503).json({ error: "تعذر التحقق من جلسة الإدارة الآن. حاول مجددًا." });
  }
}

function isLoginRateLimited(address: string): boolean {
  const now = Date.now();
  const bucket = loginAttempts.get(address);
  if (!bucket || now - bucket.startedAt >= loginWindowMs) {
    loginAttempts.set(address, { startedAt: now, count: 1 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > loginAttemptLimit;
}

function isBroadcastCoolingDown(address: string): boolean {
  const now = Date.now();
  const previous = lastBroadcastByIp.get(address) ?? 0;
  if (now - previous < broadcastCooldownMs) return true;
  lastBroadcastByIp.set(address, now);
  return false;
}

async function sendExpoPushMessages(
  tokens: string[],
  title: string,
  message: string,
  request: Request,
): Promise<{ acceptedCount: number; failedCount: number; invalidTokens: string[] }> {
  let acceptedCount = 0;
  let failedCount = 0;
  const invalidTokens: string[] = [];

  for (let start = 0; start < tokens.length; start += 100) {
    const chunk = tokens.slice(start, start + 100);
    const payload = chunk.map((token) => ({
      to: token,
      title,
      body: message,
      sound: "default",
      priority: "high",
      data: { kind: "admin_broadcast" },
    }));

    try {
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        failedCount += chunk.length;
        request.log.warn({ status: response.status, batchSize: chunk.length }, "Expo push batch was rejected");
        continue;
      }

      const result = (await response.json()) as { data?: ExpoTicket[] };
      const tickets = Array.isArray(result.data) ? result.data : [];
      for (let index = 0; index < chunk.length; index += 1) {
        const ticket = tickets[index];
        if (ticket?.status === "ok") {
          acceptedCount += 1;
        } else {
          failedCount += 1;
          if (ticket?.details?.error === "DeviceNotRegistered") {
            invalidTokens.push(chunk[index]);
          }
        }
      }
    } catch (error) {
      failedCount += chunk.length;
      request.log.error({ err: error, batchSize: chunk.length }, "Expo push batch failed");
    }
  }

  return { acceptedCount, failedCount, invalidTokens };
}

router.get("/admin/session", async (req, res): Promise<void> => {
  try {
    res.json(GetAdminSessionResponse.parse({ authenticated: Boolean(await hasValidSession(req)) }));
  } catch (error) {
    req.log.error({ errorType: error instanceof Error ? error.name : "unknown" }, "Admin session status could not be read");
    res.status(503).json({ error: "تعذر التحقق من جلسة الإدارة الآن. حاول مجددًا." });
  }
});

router.post("/admin/session", async (req, res): Promise<void> => {
  const parsed = CreateAdminSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "أدخل كلمة مرور المشرف." });
    return;
  }

  const address = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (isLoginRateLimited(address)) {
    res.status(429).json({ error: "محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا." });
    return;
  }

  const configuredPassword = process.env.ADMIN_DASHBOARD_PASSWORD;
  const sessionSecret = process.env.SESSION_SECRET;
  if (!configuredPassword || !sessionSecret) {
    res.status(503).json({ error: "إعداد دخول لوحة الإدارة غير مكتمل في أسرار المشروع." });
    return;
  }

  if (!constantTimeStringEqual(parsed.data.password, configuredPassword)) {
    res.status(401).json({ error: "كلمة المرور غير صحيحة." });
    return;
  }

  loginAttempts.delete(address);
  const session = createSessionToken(sessionSecret);
  try {
    await db.insert(adminSessionsTable).values({
      sessionId: session.sessionId,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    req.log.error({ errorType: error instanceof Error ? error.name : "unknown" }, "Admin session could not be stored");
    res.status(503).json({ error: "تعذر إنشاء جلسة الإدارة الآن. حاول مجددًا." });
    return;
  }
  req.log.info({ adminSessionId: session.sessionId }, "Admin session created");
  setSessionCookie(req, res, session.token);
  res.json(CreateAdminSessionResponse.parse({ authenticated: true }));
});

router.delete("/admin/session", async (req, res): Promise<void> => {
  const session = signedSession(req);
  if (session) {
    try {
      await db.update(adminSessionsTable)
        .set({ revokedAt: new Date() })
        .where(eq(adminSessionsTable.sessionId, session.sessionId));
    } catch (error) {
      req.log.error({ errorType: error instanceof Error ? error.name : "unknown" }, "Admin session could not be revoked");
      res.status(503).json({ error: "تعذر إنهاء جلسة الإدارة. أعد المحاولة قبل إغلاق الصفحة." });
      return;
    }
  }
  clearSessionCookie(req, res);
  res.sendStatus(204);
});

router.get("/admin/overview", requireAdmin, async (_req, res): Promise<void> => {
  const [deviceCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(pushDevicesTable);
  const campaigns = await db
    .select()
    .from(notificationCampaignsTable)
    .orderBy(desc(notificationCampaignsTable.createdAt))
    .limit(20);

  res.json(
    GetAdminOverviewResponse.parse({
      optedInDevices: Number(deviceCount?.count ?? 0),
      recentCampaigns: campaigns.map((campaign) => ({
        ...campaign,
        createdAt: campaign.createdAt.toISOString(),
      })),
    }),
  );
});

router.post("/admin/broadcast", requireAdmin, async (req, res): Promise<void> => {
  const parsed = SendAdminBroadcastBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "راجع عنوان الرسالة ونصها ثم حاول مجددًا." });
    return;
  }

  const address = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (isBroadcastCoolingDown(address)) {
    res.status(429).json({ error: "انتظر قليلًا قبل إرسال حملة أخرى." });
    return;
  }

  const devices = await db.select({ token: pushDevicesTable.token }).from(pushDevicesTable);
  if (devices.length === 0) {
    res.status(400).json({ error: "لا توجد أجهزة وافقت على الإشعارات بعد." });
    return;
  }

  const { acceptedCount, failedCount, invalidTokens } = await sendExpoPushMessages(
    devices.map((device) => device.token),
    parsed.data.title.trim(),
    parsed.data.message.trim(),
    req,
  );

  if (invalidTokens.length > 0) {
    await db
      .delete(pushDevicesTable)
      .where(inArray(pushDevicesTable.token, invalidTokens));
  }

  const [campaign] = await db
    .insert(notificationCampaignsTable)
    .values({
      title: parsed.data.title.trim(),
      message: parsed.data.message.trim(),
      totalRecipients: devices.length,
      acceptedCount,
      failedCount,
    })
    .returning();

  if (!campaign) {
    res.status(500).json({ error: "تعذر حفظ سجل الرسالة." });
    return;
  }

  res.json(
    SendAdminBroadcastResponse.parse({
      ...campaign,
      createdAt: campaign.createdAt.toISOString(),
    }),
  );
});

export default router;
