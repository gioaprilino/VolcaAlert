
import { Router } from "express";
import { volcanoService } from "../services/volcano.service";

export const volcanoRouter = Router();

// GET /api/volcanoes/statistics
volcanoRouter.get("/statistics", async (_req, res, next) => {
  try {
    const data = await volcanoService.getStatistics();

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/volcanoes
volcanoRouter.get("/", async (req, res, next) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const activityLevel =
      req.query.activityLevel !== undefined
        ? Number(req.query.activityLevel)
        : undefined;

    const hasVona =
      req.query.hasVona === "true"
        ? true
        : req.query.hasVona === "false"
          ? false
          : undefined;

    const result = await volcanoService.getVolcanoes({
      page,
      limit,
      search:
        typeof req.query.search === "string"
          ? req.query.search
          : undefined,
      province:
        typeof req.query.province === "string"
          ? req.query.province
          : undefined,
      activityLevel,
      hasVona,
    });

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/volcanoes/:code/history
volcanoRouter.get("/:code/history", async (req, res, next) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;

    const result = await volcanoService.getVolcanoHistory(
      req.params.code,
      page,
      limit
    );

    if (!result) {
      res.status(404).json({
        success: false,
        message: "Volcano not found",
      });
      return;
    }

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/volcanoes/:code
volcanoRouter.get("/:code", async (req, res, next) => {
  try {
    const data = await volcanoService.getVolcanoByCode(req.params.code);

    if (!data) {
      res.status(404).json({
        success: false,
        message: "Volcano not found",
      });
      return;
    }

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
});

