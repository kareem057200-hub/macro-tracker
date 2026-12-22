import { Router, type IRouter } from "express";
import healthRouter from "./health";
import barcodeRouter from "./barcode";
import pushRouter from "./push";
import adminRouter from "./admin";
import accountSyncRouter from "./account-sync";
import subscriptionRouter from "./subscription";
import adminAccessAdjustmentsRouter from "./admin-access-adjustments";
import appContentRouter from "./app-content";
import adminUsersRouter from "./admin-users";
import accessCouponRouter from "./access-coupon";
import exerciseMediaRouter from "./exercise-media";
import recipeCollectionsRouter from "./recipe-collections";
import { localizeJsonResponses, requestLanguage } from "../lib/request-language";
import oauthCallbackRouter from "./oauth-callback";
import accountDeleteRouter from "./account-delete";
import appFeedbackRouter from "./app-feedback";
import foodCorrectionsRouter from "./food-corrections";

const router: IRouter = Router();
localizeJsonResponses(router);
router.use(recipeCollectionsRouter);

type ExpressRouterInstance = ReturnType<typeof Router>;
let aiRouterPromise: Promise<ExpressRouterInstance> | null = null;

function aiIntegrationConfigured(): boolean {
  return Boolean(
    process.env.AI_INTEGRATIONS_OPENAI_BASE_URL?.trim()
    && process.env.AI_INTEGRATIONS_OPENAI_API_KEY?.trim(),
  );
}

function loadAiRouter(): Promise<ExpressRouterInstance> {
  if (!aiRouterPromise) {
    aiRouterPromise = Promise.all([
      import("./exercise-assistant"),
      import("./workout-planner"),
      import("./meal-recommendations"),
      import("./ai-recipe"),
      import("./coach"),
      import("./body-progress"),
      import("./food-nutrition"),
      import("./food-transcription"),
      import("./workout-live-coach"),
    ]).then((modules) => {
      const aiRouter = Router();
      for (const module of modules) aiRouter.use(module.default);
      return aiRouter;
    });
  }
  return aiRouterPromise;
}

router.use((req, res, next) => {
  if (!req.path.startsWith("/openai/")) {
    next();
    return;
  }
  if (!aiIntegrationConfigured()) {
    res.status(503).json({
      error: requestLanguage(req) === "en"
        ? "AI features are temporarily unavailable. Try again later."
        : "خدمات الذكاء الاصطناعي غير متاحة الآن. حاول لاحقًا.",
    });
    return;
  }
  void loadAiRouter()
    .then((aiRouter) => {
      if (!res.destroyed) aiRouter(req, res, next);
    })
    .catch((error: unknown) => {
      req.log.error(
        { errorType: error instanceof Error ? error.name : "unknown" },
        "AI route modules could not be initialized",
      );
      if (!res.headersSent && !res.destroyed) {
        res.status(503).json({
          error: requestLanguage(req) === "en"
            ? "AI features are temporarily unavailable. Try again later."
            : "خدمات الذكاء الاصطناعي غير متاحة الآن. حاول لاحقًا.",
        });
      }
    });
});

router.use(healthRouter);
router.use(oauthCallbackRouter);
router.use(exerciseMediaRouter);
router.use(subscriptionRouter);
router.use(adminAccessAdjustmentsRouter);
router.use(barcodeRouter);
router.use(pushRouter);
router.use(adminRouter);
router.use(adminUsersRouter);
router.use(accessCouponRouter);
router.use(appContentRouter);
router.use(accountSyncRouter);
router.use(accountDeleteRouter);
router.use(appFeedbackRouter);
router.use(foodCorrectionsRouter);

export default router;
