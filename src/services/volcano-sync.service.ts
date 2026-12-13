import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { magmaService } from "./magma.service";

type MagmaVolcano = Record<string, unknown>;

interface SyncResult {
  total: number;
  created: number;
  updated: number;
  unchanged: number;
  snapshots: number;
}

function toStringOrNull(value: unknown): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  return String(value);
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const result = Number(value);
  return Number.isFinite(result) ? result : null;
}

function toDateOrNull(value: unknown): Date | null {
  if (!value) return null;

  // MAGMA provides since.date as YYYY-MM-DD.
  const result = new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`);

  return Number.isNaN(result.getTime()) ? null : result;
}

function mapVolcano(row: MagmaVolcano) {
  const code = toStringOrNull(row.ga_code);
  const name = toStringOrNull(row.ga_nama_gapi);

  if (!code || !name) {
    throw new Error("MAGMA record is missing ga_code or ga_nama_gapi");
  }

  const since = row.since as Record<string, unknown> | null;

  return {
    code,
    smithsonianId: toStringOrNull(row.smithsonian_id),
    name,
    regency: toStringOrNull(row.ga_kab_gapi),
    province: toStringOrNull(row.ga_prov_gapi),
    city: toStringOrNull(row.ga_koter_gapi),
    elevation: toNumberOrNull(row.ga_elev_gapi),
    longitude: toNumberOrNull(row.ga_lon_gapi),
    latitude: toNumberOrNull(row.ga_lat_gapi),
    activityLevel: toNumberOrNull(row.ga_status),
    hasVona: row.has_vona === true,
    sourceUrl: toStringOrNull(row.url),
    sourceUpdatedAt: toDateOrNull(since?.date),
    rawData: row as Prisma.InputJsonValue,
  };
}

function sameDate(a: Date | null, b: Date | null): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;

  return a.getTime() === b.getTime();
}

class VolcanoSyncService {
  async syncVolcanoes(): Promise<SyncResult> {
    const fetchedAt = new Date();

    try {
      // 1. Fetch data from MAGMA
      const response = await magmaService.getVolcanoList();

      // API response is an object containing a data array.
      const rows = Array.isArray(response)
        ? response
        : (response as { data?: unknown })?.data;

      if (!Array.isArray(rows)) {
        throw new Error("Invalid MAGMA response: data must be an array");
      }

      // 2. Validate and normalize all records before writing.
      const volcanoes = (rows as MagmaVolcano[]).map(mapVolcano);

      const codes = volcanoes.map((item) => item.code);

      if (new Set(codes).size !== codes.length) {
        throw new Error("MAGMA response contains duplicate volcano codes");
      }

      const result: SyncResult = {
        total: volcanoes.length,
        created: 0,
        updated: 0,
        unchanged: 0,
        snapshots: 0,
      };

      // 3. Upsert master data and create snapshots atomically.
      await prisma.$transaction(async (tx) => {
        for (const item of volcanoes) {
          const previous = await tx.volcano.findUnique({
            where: { code: item.code },
          });

          const isNew = !previous;

          const hasActivityChange =
            isNew ||
            previous.activityLevel !== item.activityLevel ||
            previous.hasVona !== item.hasVona ||
            !sameDate(previous.sourceUpdatedAt, item.sourceUpdatedAt);

          await tx.volcano.upsert({
            where: { code: item.code },
            create: {
              ...item,
              lastFetchedAt: fetchedAt,
            },
            update: {
              ...item,
              lastFetchedAt: fetchedAt,
            },
          });

          if (isNew) {
            result.created++;
          } else {
            result.updated++;
          }

          // 4. Keep history only for initial data or relevant changes.
          if (hasActivityChange) {
            await tx.volcanoSnapshot.create({
              data: {
                volcanoCode: item.code,
                activityLevel: item.activityLevel,
                hasVona: item.hasVona,
                sourceUpdatedAt: item.sourceUpdatedAt,
                fetchedAt,
                rawData: item.rawData,
              },
            });

            result.snapshots++;
          }
        }

        // 5. Record successful synchronization.
        await tx.integrationLog.create({
          data: {
            provider: "MAGMA",
            action: "VOLCANO_SYNC",
            success: true,
            statusCode: 200,
            message: JSON.stringify(result),
          },
        });
      });

      return result;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown synchronization error";

      // Record failure separately so the failed transaction is not rolled back
      // together with its error log.
      try {
        await prisma.integrationLog.create({
          data: {
            provider: "MAGMA",
            action: "VOLCANO_SYNC",
            success: false,
            message,
          },
        });
      } catch (logError) {
        console.error("Failed to save MAGMA integration error log:", logError);
      }

      throw error;
    }
  }
}

export const volcanoSyncService = new VolcanoSyncService();
