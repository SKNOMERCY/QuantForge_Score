import { Router } from "express";

import { asyncHandler } from "../middleware/errorHandler.js";
import { getRegionalRisk } from "../services/regionalRisk.js";

const router = Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(getRegionalRisk({ state: req.query.state, district: req.query.district }));
  })
);

export default router;
