
import { Router } from "express";
import { z } from "zod";
import { articleGenerationService } from "../services/article-generation.service";

export const articleRouter = Router();

const articleQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum([
    "DRAFT",
    "PENDING_REVIEW",
    "PENDING_APPROVAL",
    "APPROVED",
    "REJECTED",
    "PUBLISHED",
  ]).optional(),
  volcanoCode: z.string().trim().min(1).max(10).optional(),
});

// POST /api/articles/generate/:volcanoCode
articleRouter.post("/generate/:volcanoCode", async (req, res, next) => {
  try {
    const volcanoCode = z.string()
      .trim()
      .min(1)
      .max(10)
      .parse(req.params.volcanoCode);

    const result =
      await articleGenerationService.generateForVolcano(volcanoCode);

    res.status(result.created ? 201 : 200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/articles
articleRouter.get("/", async (req, res, next) => {
  try {
    const query = articleQuerySchema.parse(req.query);

    const result = await articleGenerationService.getArticles(query);

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/articles/:id
articleRouter.get("/:id", async (req, res, next) => {
  try {
    const id = z.string().min(1).parse(req.params.id);

    const article = await articleGenerationService.getArticleById(id);

    if (!article) {
      res.status(404).json({
        success: false,
        message: "Artikel tidak ditemukan.",
      });
      return;
    }

    res.json({
      success: true,
      data: article,
    });
  } catch (error) {
    next(error);
  }
});

