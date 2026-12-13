
import { createHash } from "node:crypto";
import { prisma } from "../lib/prisma";
import { buildVolcanoArticle } from "./article-template.service";

const TEMPLATE_VERSION = "1.0.1";

function createSourceFingerprint(volcano: {
  code: string;
  name: string;
  province: string | null;
  regency: string | null;
  city: string | null;
  activityLevel: number | null;
  hasVona: boolean;
  sourceUpdatedAt: Date | null;
}) {
  const sourceData = {
    code: volcano.code,
    name: volcano.name,
    province: volcano.province,
    regency: volcano.regency,
    city: volcano.city,
    activityLevel: volcano.activityLevel,
    hasVona: volcano.hasVona,
    sourceUpdatedAt:
      volcano.sourceUpdatedAt?.toISOString() ?? null,
    templateVersion: TEMPLATE_VERSION,
  };

  return createHash("sha256")
    .update(JSON.stringify(sourceData))
    .digest("hex");
}

class ArticleGenerationService {
  async generateForVolcano(volcanoCode: string) {
    const code = volcanoCode.trim().toUpperCase();

    const volcano = await prisma.volcano.findUnique({
      where: { code },
      select: {
        code: true,
        name: true,
        province: true,
        regency: true,
        city: true,
        activityLevel: true,
        hasVona: true,
        sourceUpdatedAt: true,
        lastFetchedAt: true,
      },
    });

    if (!volcano) {
      throw new Error(`Gunung api dengan kode ${code} tidak ditemukan.`);
    }

    if (!volcano.lastFetchedAt) {
      throw new Error(
        "Data gunung api belum memiliki waktu pengambilan data.",
      );
    }

    const article = buildVolcanoArticle(volcano);

    const sourceFingerprint = createSourceFingerprint(volcano);

    // Prevent duplicate drafts for the same source data and template version.
    const existing = await prisma.generatedContent.findUnique({
      where: { sourceFingerprint },
    });

    if (existing) {
      return {
        created: false,
        message: "Artikel untuk data ini sudah pernah dibuat.",
        article: existing,
      };
    }

    const created = await prisma.generatedContent.create({
      data: {
        volcanoCode: volcano.code,
        title: article.title,
        body: article.body,
        summary: article.summary,
        sourceName: "MAGMA Indonesia, PVMBG",
        sourceIssuedAt: volcano.sourceUpdatedAt,
        sourceFetchedAt: volcano.lastFetchedAt,
        sourceFingerprint,
        templateKey: article.templateKey,
        templateVersion: TEMPLATE_VERSION,
        status: "DRAFT",
      },
    });

    return {
      created: true,
      message: "Draft artikel berhasil dibuat.",
      article: created,
    };
  }

  async getArticles(params: {
    page?: number;
    limit?: number;
    status?: string;
    volcanoCode?: string;
  }) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 20));

    const where = {
      ...(params.status ? { status: params.status as
        | "DRAFT"
        | "PENDING_REVIEW"
        | "APPROVED"
        | "REJECTED"
        | "PUBLISHED" } : {}),
      ...(params.volcanoCode
        ? { volcanoCode: params.volcanoCode.toUpperCase() }
        : {}),
    };

    const [data, total] = await prisma.$transaction([
      prisma.generatedContent.findMany({
        where,
        include: {
          volcano: {
            select: {
              code: true,
              name: true,
              province: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.generatedContent.count({ where }),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getArticleById(id: string) {
    return prisma.generatedContent.findUnique({
      where: { id },
      include: {
        volcano: {
          select: {
            code: true,
            name: true,
            province: true,
          },
        },
      },
    });
  }
}

export const articleGenerationService =
  new ArticleGenerationService();

