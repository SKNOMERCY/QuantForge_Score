import compression from "compression";
import cors from "cors";
import express from "express";
import helmet from "helmet";

import { config } from "./config.js";
import { logRequest, getLogger } from "./lib/logger.js";
import authRoutes from "./routes/auth.js";
import assessmentRoutes from "./routes/assessments.js";
import borrowerRoutes from "./routes/borrower.js";
import healthRoutes from "./routes/health.js";
import lenderRoutes from "./routes/lender.js";
import regionalRiskRoutes from "./routes/regionalRisk.js";
import simulatorRoutes from "./routes/simulator.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

const logger = getLogger("server");
const app = express();

// ============================================================================
// SECURITY MIDDLEWARE
// ============================================================================

app.use(helmet());
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://192.168.0.112:5173"
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(compression());
app.use(express.json({ limit: "1mb" }));

// ============================================================================
// REQUEST LOGGING
// ============================================================================

app.use(logRequest);

// ============================================================================
// INFO ENDPOINTS
// ============================================================================

app.get("/", (req, res) => {
  res.json({
    name: "QuantForge Score API",
    version: "1.0.0",
    tagline: "Unlocking Credit for the Underserved Through Explainable AI",
    documentation: "http://localhost:4000/api/docs",
    status: "online",
  });
});

app.get("/api/docs", (req, res) => {
  res.json({
    version: "1.0.0",
    endpoints: {
      health: ["GET /api/health"],
      auth: [
        "POST /api/auth/register",
        "POST /api/auth/login",
        "GET /api/auth/me",
      ],
      borrower: [
        "GET /api/borrower/dashboard",
        "POST /api/borrower/applications",
      ],
      assessments: [
        "GET /api/assessments/:id (borrower/lender)",
        "GET /api/assessments/:id/explainability (borrower/lender)",
        "GET /api/assessments/ (lender only, paginated)",
        "GET /api/assessments/export/csv (lender only)",
      ],
      lender: [
        "GET /api/lender/dashboard",
        "GET /api/lender/portfolio",
        "POST /api/lender/assessments/csv (export)",
      ],
      intelligence: [
        "POST /api/simulator",
        "GET /api/regional-risk/:state/:district",
      ],
    },
    for_full_docs: "See Swagger UI at /api/swagger",
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "QuantForge Score API",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: config.nodeEnv,
  });
});

// ============================================================================
// API ROUTES
// ============================================================================

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/borrower", borrowerRoutes);
app.use("/api/lender", lenderRoutes);
app.use("/api/assessments", assessmentRoutes);
app.use("/api/simulator", simulatorRoutes);
app.use("/api/regional-risk", regionalRiskRoutes);

// ============================================================================
// ERROR HANDLING
// ============================================================================

app.use(notFound);
app.use(errorHandler);

// ============================================================================
// START SERVER
// ============================================================================

app.listen(config.port, () => {
  logger.info(`✓ QuantForge Score API listening on port ${config.port}`);
  logger.info(`Environment: ${config.nodeEnv}`);
  logger.info(`Database: ${config.databaseUrl.replace(/:[^@]*@/, ":***@")}`);
  logger.info(`AI Service: ${config.aiServiceUrl}`);
  logger.info(`Client Origin: ${config.clientOrigin}`);
});
