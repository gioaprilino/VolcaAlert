import { Router } from "express";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  res.json({
    success: true,
    service: "VolcaAlert Core API",
    timestamp: new Date().toISOString()
  });
});
