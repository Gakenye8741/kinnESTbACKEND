// src/server.ts

import express, { Application, Request, Response, NextFunction } from "express";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import authRouter from "./modules/Auth/auth.routes";
import membersRouter from "./modules/members/members.route";
import santaRouter from "./modules/santa/santa.routes";
import feedRouter from "./modules/feed/feed.routes";
import chatRouter from "./modules/chat/chat.routes";
import moneyRouter from "./modules/money/money.routes";
import eventRouter from "./modules/events/event.routes";
import personalRouter from "./modules/Personal/personal.routes";
import spotlightRouter from "./modules/spotlight/spotlight.route";
import { purgeExpiredStoriesService } from "./modules/feed/feed.service";

import { checkPushReceiptsService, sendDueNotificationsService } from "./modules/push/push.service";
import pushRouter from "./modules/push/push.routes";




dotenv.config();

const app: Application = express();

const PORT = Number(process.env.PORT) || 5000;
const NODE_ENV = process.env.NODE_ENV || "development";

// Trust reverse proxies in production (e.g. Nginx, Render, Railway).
if (NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// ==========================================
// SECURITY MIDDLEWARE
// ==========================================

app.use(helmet());

// ==========================================
// CORS CONFIGURATION
// ==========================================

const allowedOrigins = (
  process.env.CLIENT_URL || "http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header (e.g. server-to-server).
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Accept", "X-Requested-With"],
  })
);

// ==========================================
// BODY & COOKIE PARSING
// ==========================================

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ==========================================
// HTTP REQUEST LOGGING
// ==========================================

app.use(morgan(NODE_ENV === "production" ? "combined" : "dev"));

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Welcome to the API 🚀",
    environment: NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/health", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "API is healthy",
    uptime: process.uptime(),
  });
});

// ==========================================
// API ROUTES
// ==========================================

app.use("/api/auth", authRouter);

// Removed for now (auth-only build):
 app.use("/api/members", membersRouter);
 app.use("/api/santa", santaRouter);
 app.use("/api/feed", feedRouter);
 app.use("/api/chat", chatRouter);
 app.use("/api/money", moneyRouter);
app.use("/api/events", eventRouter);
app.use("/api/personal", personalRouter);
app.use("/api/spotlight", spotlightRouter);
app.use("/api", pushRouter); // /api/push/... and /api/notifications
// app.use("/api/reviews", reviewRouter);
// app.use("/api/monetization", monetizationRouter);

// ==========================================
// 404 HANDLER
// ==========================================

app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use(
  (
    err: Error,
    _req: Request,
    res: Response,
    _next: NextFunction
  ) => {
    console.error("Server Error:", err.message);

    res.status(500).json({
      success: false,
      message:
        NODE_ENV === "production"
          ? "Internal server error"
          : err.message,
    });
  }
);

// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, () => {
  console.log(`
  =========================================
       🚀 EXPRESS API SERVER STARTED
  =========================================
       Environment : ${NODE_ENV}
       Port        : ${PORT}
       Base URL    : http://localhost:${PORT}
       Auth API    : /api/auth
       Health      : /api/health
  =========================================
  `);

  // Purge expired stories once on boot (cleans anything missed during downtime)
  purgeExpiredStoriesService()
    .then((n) => n && console.log(`[stories] purged ${n} on boot`))
    .catch((err) => console.error("[stories] boot purge failed", err));

  // Then every 10 minutes
  setInterval(() => {
    purgeExpiredStoriesService()
      .then((n) => n && console.log(`[stories] purged ${n}`))
      .catch((err) => console.error("[stories] purge failed", err));
  }, 10 * 60 * 1000).unref();

  // Push notifications: each job waits for the last run before the next
  const every = (ms: number, job: () => Promise<unknown>) => {
    const run = () =>
      job()
        .catch((err) => console.error("[push] worker failed", err))
        .finally(() => setTimeout(run, ms).unref());
    run();
  };
  every(15 * 1000, sendDueNotificationsService);
  every(15 * 60 * 1000, checkPushReceiptsService);
});

export default app;