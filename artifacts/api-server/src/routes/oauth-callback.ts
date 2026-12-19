import { Router, type IRouter } from "express";

const router: IRouter = Router();
const MOBILE_DEEP_LINK_BASE = "macro-tracker://oauth-native-callback";

router.get("/auth/oauth-callback", (req, res) => {
  const queryStart = req.originalUrl.indexOf("?");
  const queryString = queryStart >= 0 ? req.originalUrl.slice(queryStart) : "";
  res.redirect(302, `${MOBILE_DEEP_LINK_BASE}${queryString}`);
});

export default router;
