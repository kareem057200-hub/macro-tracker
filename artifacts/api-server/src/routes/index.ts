import { Router, type IRouter } from "express";
import healthRouter from "./health";
import barcodeRouter from "./barcode";
import coachRouter from "./coach";
import bodyProgressRouter from "./body-progress";
import foodNutritionRouter from "./food-nutrition";
import workoutLiveCoachRouter from "./workout-live-coach";
import pushRouter from "./push";
import adminRouter from "./admin";
import accountSyncRouter from "./account-sync";
import subscriptionRouter from "./subscription";
import adminAccessAdjustmentsRouter from "./admin-access-adjustments";
import appContentRouter from "./app-content";
import adminUsersRouter from "./admin-users";
import accessCouponRouter from "./access-coupon";
import exerciseMediaRouter from "./exercise-media";
import exerciseAssistantRouter from "./exercise-assistant";

const router: IRouter = Router();

router.use(healthRouter);
router.use(exerciseMediaRouter);
router.use(exerciseAssistantRouter);
router.use(subscriptionRouter);
router.use(adminAccessAdjustmentsRouter);
router.use(barcodeRouter);
router.use(coachRouter);
router.use(bodyProgressRouter);
router.use(foodNutritionRouter);
router.use(workoutLiveCoachRouter);
router.use(pushRouter);
router.use(adminRouter);
router.use(adminUsersRouter);
router.use(accessCouponRouter);
router.use(appContentRouter);
router.use(accountSyncRouter);

export default router;
