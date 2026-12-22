import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import { clerkMiddleware } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import router from "./routes";
import { logger } from "./lib/logger";
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from "./middlewares/clerkProxyMiddleware";

const app: Express = express();
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
if (process.env.NODE_ENV === "production" && allowedOrigins.length === 0) {
  logger.warn("ALLOWED_ORIGINS is empty in production; API CORS is open to all origins.");
}
app.use(
  cors(
    process.env.NODE_ENV === "production" && allowedOrigins.length > 0
      ? { origin: allowedOrigins, credentials: true }
      : undefined,
  ),
);
app.use("/api/barcode/decode", express.json({ limit: "8mb" }));
app.use("/api/openai/body-progress", express.json({ limit: "10mb" }));
app.use("/api/openai/food-nutrition", express.json({ limit: "12mb" }));
app.use("/api/openai/food-transcription", express.json({ limit: "10mb" }));
app.use("/api/openai/workout-frame", express.json({ limit: "4mb" }));
app.use("/api/openai/workout-voice", express.json({ limit: "10mb" }));
app.use("/api/account/sync", express.json({ limit: "8mb" }));
app.use("/api/account/recipe-collection", express.json({ limit: "2mb" }));
// A migration uploads up to 300 complete product records, not just IDs.
app.use("/api/account/favorites", express.json({ limit: "16mb" }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  clerkMiddleware((req) => ({
    publishableKey: publishableKeyFromHost(
      getClerkProxyHost(req) ?? "",
      process.env.CLERK_PUBLISHABLE_KEY,
    ),
  })),
);

app.use("/api", router);

export default app;
