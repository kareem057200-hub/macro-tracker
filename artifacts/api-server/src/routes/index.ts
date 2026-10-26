import { Router, type IRouter } from "express";
import healthRouter from "./health";
import barcodeRouter from "./barcode";
import coachRouter from "./coach";
import bodyProgressRouter from "./body-progress";
import workoutLiveCoachRouter from "./workout-live-coach";
import pushRouter from "./push";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(barcodeRouter);
router.use(coachRouter);
router.use(bodyProgressRouter);
router.use(workoutLiveCoachRouter);
router.use(pushRouter);
router.use(adminRouter);

export default router;
