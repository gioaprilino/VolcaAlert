import { Router } from "express";
import { magmaService } from "../services/magma.service";
import { volcanoSyncService } from "../services/volcano-sync.service";

export const magmaRouter = Router();

// GET: Daftar gunung api langsung dari MAGMA
magmaRouter.get("/volcanoes", async (_req, res, next) => {
  try {
    const data = await magmaService.getVolcanoList();

    res.json({
      success: true,
      source: "MAGMA Indonesia, PVMBG",
      fetchedAt: new Date().toISOString(),
      data,
    });
  } catch (error) {
    next(error);
  }
});

// GET: Status gunung api dari MAGMA
magmaRouter.get("/volcanoes/status", async (_req, res, next) => {
  try {
    const data = await magmaService.getVolcanoStatuses();

    res.json({
      success: true,
      source: "MAGMA Indonesia, PVMBG",
      fetchedAt: new Date().toISOString(),
      data,
    });
  } catch (error) {
    next(error);
  }
});

// POST: Sinkronisasi MAGMA ke PostgreSQL
magmaRouter.post("/volcanoes/sync", async (_req, res, next) => {
  try {
    const result = await volcanoSyncService.syncVolcanoes();

    res.json({
      success: true,
      source: "MAGMA Indonesia, PVMBG",
      syncedAt: new Date().toISOString(),
      result,
    });
  } catch (error) {
    next(error);
  }
});

