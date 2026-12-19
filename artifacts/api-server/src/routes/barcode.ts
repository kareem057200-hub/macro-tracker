import { DecodeBarcodeImageBody } from "@workspace/api-zod";
import { lt, sql } from "drizzle-orm";
import { readBarcodes } from "zxing-wasm/reader";
import { Router, type IRouter } from "express";
import { barcodeRateLimitsTable, db } from "@workspace/db";
import { BARCODE_RATE_LIMIT, isBarcodeRateLimited } from "../lib/barcode-rate-limit";

const router: IRouter = Router();
const maxImageBytes = 5 * 1024 * 1024;
const maxBase64Characters = 7_000_000;

router.post("/barcode/decode", async (req, res) => {
  const rawImage = req.body?.imageBase64;
  if (typeof rawImage !== "string") {
    res.status(400).json({ error: "اختر صورة واضحة للباركود ثم حاول مرة أخرى." });
    return;
  }

  const imageBase64 = rawImage
    .replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "")
    .trim();
  if (imageBase64.length > maxBase64Characters) {
    res.status(413).json({ error: "حجم الصورة كبير. اختر صورة أصغر." });
    return;
  }

  const parsed = DecodeBarcodeImageBody.safeParse({ imageBase64 });
  if (
    !parsed.success ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64) ||
    imageBase64.length % 4 === 1
  ) {
    res.status(400).json({ error: "تعذر قراءة الصورة. اختر صورة باركود واضحة." });
    return;
  }

  const clientAddress = req.ip ?? req.socket.remoteAddress ?? "unknown";
  let rateLimited: boolean;
  try {
    rateLimited = await isBarcodeRateLimited({
      increment: async (clientKey, windowStart) => {
        const [record] = await db.insert(barcodeRateLimitsTable)
          .values({ clientKey, windowStart, hits: 1 })
          .onConflictDoUpdate({
            target: [barcodeRateLimitsTable.clientKey, barcodeRateLimitsTable.windowStart],
            set: { hits: sql`LEAST(${barcodeRateLimitsTable.hits} + 1, ${BARCODE_RATE_LIMIT + 1})` },
          })
          .returning({ hits: barcodeRateLimitsTable.hits });
        if (!record) throw new Error("Barcode rate-limit counter was not returned");
        return record.hits;
      },
      prune: async (olderThan) => {
        await db.delete(barcodeRateLimitsTable)
          .where(lt(barcodeRateLimitsTable.windowStart, olderThan));
      },
    }, clientAddress);
  } catch (error) {
    req.log.error({ err: error }, "Barcode rate-limit storage failed");
    res.status(503).json({ error: "تعذر التحقق من حد المحاولات. حاول مرة أخرى بعد قليل." });
    return;
  }
  if (rateLimited) {
    res.status(429).json({ error: "حاولت قراءة صور كثيرة. انتظر قليلًا ثم حاول مرة أخرى." });
    return;
  }

  const imageBytes = Buffer.from(imageBase64, "base64");
  if (imageBytes.byteLength === 0 || imageBytes.byteLength > maxImageBytes) {
    res.status(413).json({ error: "حجم الصورة كبير. اختر صورة أصغر." });
    return;
  }

  try {
    const results = await readBarcodes(imageBytes, {
      formats: ["EAN13", "EAN8", "UPCA", "UPCE"],
      tryHarder: true,
      maxNumberOfSymbols: 1,
    });
    const barcode = results.find(
      (result) => result.isValid && /^\d{8,14}$/.test(result.text),
    )?.text;

    if (!barcode) {
      res.status(404).json({ error: "لم نعثر على باركود واضح في الصورة. جرّب صورة أقرب وأوضح." });
      return;
    }

    res.json({ barcode });
  } catch (error) {
    req.log.error({ err: error }, "Barcode image decoding failed");
    res.status(422).json({ error: "تعذر قراءة هذه الصورة. جرّب صورة بصيغة أخرى أو أدخل الرقم يدويًا." });
  }
});

export default router;
