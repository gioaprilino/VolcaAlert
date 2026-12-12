import { Router } from "express";
import { magmaService } from "../services/magma.service";

export const magmaRouter = Router();

magmaRouter.get("/volcanoes", async (_req, res, next) => {
  try {
    const data = await magmaService.getVolcanoList();
    res.json({ success: true, source: "MAGMA Indonesia, PVMBG", fetchedAt: new Date().toISOString(), data });
  } catch (error) {
    next(error);
  }
});

magmaRouter.get("/volcanoes/status", async (_req, res, next) => {
  try {
    const data = await magmaService.getVolcanoStatuses();
    res.json({ success: true, source: "MAGMA Indonesia, PVMBG", fetchedAt: new Date().toISOString(), data });
  } catch (error) {
    next(error);
  }
});
