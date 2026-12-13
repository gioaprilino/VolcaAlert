
type VolcanoArticleInput = {
  code: string;
  name: string;
  province: string | null;
  regency: string | null;
  city: string | null;
  activityLevel: number | null;
  hasVona: boolean;
  sourceUpdatedAt: Date | null;
  lastFetchedAt: Date | null;
};

type GeneratedArticleDraft = {
  templateKey: string;
  title: string;
  body: string;
  summary: string;
};

const OPENING_VARIANTS = [
  (name: string, location: string) =>
    `Informasi aktivitas ${name}${location} disusun berdasarkan data MAGMA Indonesia, PVMBG yang tersimpan di VolcaAlert.`,
  (name: string, location: string) =>
    `VolcaAlert menyajikan pembaruan informasi aktivitas ${name}${location} dengan merujuk pada data MAGMA Indonesia, PVMBG.`,
  (name: string, location: string) =>
    `Data MAGMA Indonesia, PVMBG mencatat informasi aktivitas ${name}${location} sebagaimana dirangkum dalam laporan ini.`,
];

const ACTIVITY_VARIANTS = [
  (level: number) =>
    `Data sumber mencantumkan kode tingkat aktivitas gunung api ini sebagai ${level}.`,
  (level: number) =>
    `Kode tingkat aktivitas yang tercatat pada data sumber adalah ${level}.`,
  (level: number) =>
    `Berdasarkan data yang diterima, tingkat aktivitas tercatat dengan kode ${level}.`,
];

function formatDate(date: Date | null): string {
  if (!date) return "tidak tersedia";

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(date);
}

function createVariantIndex(code: string, date: Date | null): number {
  const seed = `${code}-${date?.toISOString() ?? "unknown"}`;

  let hash = 0;

  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }

  return hash % 3;
}


function buildLocation(volcano: VolcanoArticleInput): string {
  const values = [
    volcano.regency,
    volcano.city,
    volcano.province,
  ];

  const uniqueLocations = new Map<string, string>();

  for (const value of values) {
    if (!value?.trim()) continue;

    const parts = value
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);

    for (const part of parts) {
      const normalized = part.toLowerCase();

      if (!uniqueLocations.has(normalized)) {
        uniqueLocations.set(normalized, part);
      }
    }
  }

  const location = [...uniqueLocations.values()];

  if (location.length === 0) return "";

  return ` di wilayah ${location.join(", ")}`;
}

export function buildVolcanoArticle(
  volcano: VolcanoArticleInput,
): GeneratedArticleDraft {
  if (!volcano.code || !volcano.name) {
    throw new Error("Data gunung api tidak memiliki kode atau nama.");
  }

  if (volcano.activityLevel === null) {
    throw new Error(
      "Artikel tidak dapat dibuat karena kode tingkat aktivitas tidak tersedia.",
    );
  }

  const variantIndex = createVariantIndex(
    volcano.code,
    volcano.sourceUpdatedAt,
  );

  const location = buildLocation(volcano);

  const opening = OPENING_VARIANTS[variantIndex](
    volcano.name,
    location,
  );

  const activityDescription = ACTIVITY_VARIANTS[variantIndex](
    volcano.activityLevel,
  );

  const vonaDescription = volcano.hasVona
    ? "Data MAGMA juga menandai adanya informasi VONA (Volcano Observatory Notice for Aviation) untuk gunung api ini. Rincian VONA perlu merujuk pada publikasi resmi MAGMA."
    : "Pada data MAGMA yang digunakan untuk artikel ini, tidak terdapat penanda VONA.";

  const sourceDate = formatDate(volcano.sourceUpdatedAt);
  const fetchedDate = formatDate(volcano.lastFetchedAt);

  const title = `Informasi Aktivitas Gunung ${volcano.name}`;

  const body = [
    opening,
    activityDescription,
    vonaDescription,
    `Tanggal data aktivitas yang tercatat pada sumber: ${sourceDate}.`,
    `Data tersebut diterima oleh sistem VolcaAlert pada: ${fetchedDate}.`,
    "Masyarakat di sekitar gunung api diimbau untuk mengikuti informasi, rekomendasi, dan arahan resmi dari PVMBG serta instansi penanggulangan bencana setempat. Artikel ini tidak menetapkan zona bahaya maupun instruksi evakuasi.",
    "Informasi ini disusun secara otomatis menggunakan template berdasarkan data MAGMA Indonesia, PVMBG dan wajib melalui pemeriksaan pengelola sebelum dipublikasikan.",
    "VolcaAlert bukan kanal peringatan resmi PVMBG. Untuk informasi dan rekomendasi terkini, silakan merujuk pada kanal resmi PVMBG.",
  ].join("\n\n");

  const summary =
    `${volcano.name} tercatat memiliki kode tingkat aktivitas ${volcano.activityLevel}. ` +
    `Data aktivitas pada sumber: ${sourceDate}. ` +
    `Sumber: MAGMA Indonesia, PVMBG.`;

  return {
    templateKey: volcano.hasVona
      ? "VOLCANO_ACTIVITY_WITH_VONA"
      : "VOLCANO_ACTIVITY_GENERAL",
    title,
    body,
    summary,
  };
}

