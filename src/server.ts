import express, { ErrorRequestHandler } from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { healthRouter } from "./routes/health.routes";
import { magmaRouter } from "./routes/magma.routes";
import { volcanoRouter } from "./routes/volcano.routes";
import { articleRouter } from "./routes/article.routes";
import { authRouter } from "./routes/auth.routes";

const app = express();

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN.split(",").map((x) => x.trim()) }));
app.use(express.json({ limit: "1mb" }));

app.use("/api/health", healthRouter);
app.use("/api/magma", magmaRouter);
app.use("/api/volcanoes", volcanoRouter);
app.use("/api/articles", articleRouter);
app.use("/api/auth", authRouter);

app.use(((error, _req, res, _next) => {
  const message = error instanceof Error ? error.message : "Internal server error";
  console.error("[API ERROR]", message);
  res.status(502).json({ success: false, message });
}) as ErrorRequestHandler);

app.listen(env.PORT, () => {
  console.log(`VolcaAlert Core API running at http://localhost:${env.PORT}`);
});
