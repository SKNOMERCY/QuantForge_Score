import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || "development",
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgresql://quantforge:quantforge@localhost:5432/quantforge_score",
  jwtSecret: process.env.JWT_SECRET || "dev-only-quantforge-secret",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  aiServiceUrl: process.env.AI_SERVICE_URL || "http://localhost:8000",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  allowAiFallback: process.env.ALLOW_AI_FALLBACK !== "false"
};
