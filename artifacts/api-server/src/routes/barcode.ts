import { DecodeBarcodeImageBody } from "@workspace/api-zod";
import { readBarcodes } from "zxing-wasm/reader";
import { Router, type IRouter } from "express";

const router: IRouter = Router();
const maxImageBytes = 5 * 1024 * 1024;
const maxBase64Characters = 7_000_000;
const rateWindowMs = 5 * 60 * 1000;
const rateLimit = 12;
const requestsByAddress = new Map<string, { startedAt: number; count: number }>();

function isRateLimited(address: string) {
  const now = Date.now();
  if (requestsByAddress.size > 1000) {
    for (const [key, bucket] of requestsByAddress) {
      if (now - bucket.startedAt >= rateWindowMs) requestsByAddress.delete(key);
    }
  }
  const bucket = requestsByAddress.get(address);
  if (!bucket || now - bucket.startedAt >= rateWindowMs) {
    requestsByAddress.set(address, { startedAt: now, count: 1 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > rateLimit;
}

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
  if (isRateLimited(clientAddress)) {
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
