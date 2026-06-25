import { Router } from "express";

import { query } from "../db.js";
import { asyncHandler } from "../middleware/errorHandler.js";

const router = Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    await query("SELECT 1");
    res.json({
      status: "ok",
      service: "QuantForge Score API",
      database: "connected"
    });
  })
);

export default router;
