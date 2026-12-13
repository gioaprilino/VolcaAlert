
import { prisma } from "../lib/prisma";

interface VolcanoQuery {
  page?: number;
  limit?: number;
  search?: string;
  province?: string;
  activityLevel?: number;
  hasVona?: boolean;
}

class VolcanoService {
  // Daftar gunung api dengan pagination dan filter
  async getVolcanoes(query: VolcanoQuery) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;

    const where = {
      ...(query.search && {
        name: {
          contains: query.search,
          mode: "insensitive" as const,
        },
      }),
      ...(query.province && {
        province: {
          equals: query.province,
          mode: "insensitive" as const,
        },
      }),
      ...(query.activityLevel !== undefined && {
        activityLevel: query.activityLevel,
      }),
      ...(query.hasVona !== undefined && {
        hasVona: query.hasVona,
      }),
    };

    const [data, total] = await prisma.$transaction([
      prisma.volcano.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: "asc" },
        select: {
          code: true,
          smithsonianId: true,
          name: true,
          regency: true,
          province: true,
          city: true,
          elevation: true,
          longitude: true,
          latitude: true,
          activityLevel: true,
          hasVona: true,
          sourceUrl: true,
          sourceUpdatedAt: true,
          lastFetchedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.volcano.count({ where }),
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

  // Detail satu gunung api
  async getVolcanoByCode(code: string) {
    return prisma.volcano.findUnique({
      where: { code: code.toUpperCase() },
      select: {
        code: true,
        smithsonianId: true,
        name: true,
        regency: true,
        province: true,
        city: true,
        elevation: true,
        longitude: true,
        latitude: true,
        activityLevel: true,
        hasVona: true,
        sourceUrl: true,
        sourceUpdatedAt: true,
        lastFetchedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  // Riwayat snapshot aktivitas
  async getVolcanoHistory(
    code: string,
    page = 1,
    limit = 20
  ) {
    const normalizedCode = code.toUpperCase();
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));

    const volcano = await prisma.volcano.findUnique({
      where: { code: normalizedCode },
      select: { code: true, name: true },
    });

    if (!volcano) return null;

    const [data, total] = await prisma.$transaction([
      prisma.volcanoSnapshot.findMany({
        where: { volcanoCode: normalizedCode },
        orderBy: { fetchedAt: "desc" },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      }),
      prisma.volcanoSnapshot.count({
        where: { volcanoCode: normalizedCode },
      }),
    ]);

    return {
      volcano,
      data,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }

  // Statistik gunung api
  async getStatistics() {
    const [total, withVona, byActivityLevel, byProvince] =
      await Promise.all([
        prisma.volcano.count(),
        prisma.volcano.count({ where: { hasVona: true } }),
        prisma.volcano.groupBy({
          by: ["activityLevel"],
          _count: { _all: true },
          orderBy: { activityLevel: "asc" },
        }),
        prisma.volcano.groupBy({
          by: ["province"],
          _count: { _all: true },
          orderBy: { province: "asc" },
        }),
      ]);

    return {
      total,
      withVona,
      withoutVona: total - withVona,
      byActivityLevel,
      byProvince,
    };
  }
}

export const volcanoService = new VolcanoService();

