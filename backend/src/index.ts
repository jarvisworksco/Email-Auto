/**
 * Email Auto — Express Backend Entry Point
 */
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { initSchema } from "./db/schema.js";
import leadsRouter from "./routes/leads.js";
import campaignsRouter from "./routes/campaigns.js";
import sequencesRouter from "./routes/sequences.js";
import sendingRouter from "./routes/sending.js";
import repliesRouter from "./routes/replies.js";
import authRouter from "./routes/auth.js";
import settingsRouter from "./routes/settings.js";
import dashboardRouter from "./routes/dashboard.js";

dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT ?? "4000", 10);

// Middleware
app.use(cors({ origin: "http://localhost:3000", credentials: true }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Initialize database
initSchema();

// Routes
app.use("/api/leads", leadsRouter);
app.use("/api/campaigns", campaignsRouter);
app.use("/api/sequences", sequencesRouter);
app.use("/api/send", sendingRouter);
app.use("/api/replies", repliesRouter);
app.use("/api/auth", authRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/dashboard", dashboardRouter);

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[Error]", err.message);
  res.status(500).json({ error: err.message || "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`✅ Email Auto backend running on http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health`);
});