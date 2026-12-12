import { env } from "../config/env";
import { volcanoSyncService } from "../services/volcano-sync.service";

type TokenResponse = {
  token: string;
  type?: string;
  days_remaining?: number;
  expired_at?: string;
  message?: string;
};

const REFRESH_BUFFER_MS = 60_000;

class MagmaService {
  private token: string | null = env.MAGMA_BEARER_TOKEN?.trim() || null;
  private tokenExpiresAt: number | null = this.parseExpiry(
    env.MAGMA_BEARER_TOKEN_EXPIRES_AT
  );
  private loginPromise: Promise<string> | null = null;
  private lastSuccessfulLoginAt: number | null = null;

  private get baseUrl(): string {
    if (!env.MAGMA_BASE_URL) {
      throw new Error("MAGMA_BASE_URL belum diisi.");
    }
    return env.MAGMA_BASE_URL.replace(/\/+$/, "");
  }

  private parseExpiry(value?: string): number | null {
    if (!value?.trim()) return null;

    const normalized = value.trim();

    // Tanggal YYYY-MM-DD: berlaku sampai akhir tanggal tersebut.
    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
      const date = new Date(`${normalized}T00:00:00.000Z`);

      if (Number.isNaN(date.getTime())) {
        throw new Error("MAGMA expired_at tidak valid.");
      }

      date.setUTCDate(date.getUTCDate() + 1);
      return date.getTime();
    }

    const timestamp = Date.parse(normalized);

    if (Number.isNaN(timestamp)) {
      throw new Error("MAGMA_BEARER_TOKEN_EXPIRES_AT tidak valid.");
    }

    return timestamp;
  }

  private isTokenUsable(): boolean {
    if (!this.token) return false;

    // Jika expiry tidak diketahui, gunakan token sampai MAGMA menolaknya.
    return (
      this.tokenExpiresAt === null ||
      Date.now() + REFRESH_BUFFER_MS < this.tokenExpiresAt
    );
  }

  private async login(): Promise<string> {
    // Batasi login berhasil maksimal sekali per jam.
    const oneHourMs = 60 * 60 * 1000;

    if (
      this.lastSuccessfulLoginAt !== null &&
      Date.now() - this.lastSuccessfulLoginAt < oneHourMs
    ) {
      throw new Error(
        "Login ulang MAGMA ditahan karena batas satu login berhasil per jam."
      );
    }

    if (!env.MAGMA_APP_ID || !env.MAGMA_SECRET_KEY) {
      throw new Error(
        "MAGMA_APP_ID dan MAGMA_SECRET_KEY wajib dikonfigurasi untuk login ulang."
      );
    }

    const url = new URL(
      `${this.baseUrl}/api/login/stakeholder`
    );

    url.searchParams.set("app_id", env.MAGMA_APP_ID);
    url.searchParams.set("secret_key", env.MAGMA_SECRET_KEY);

    const response = await fetch(url, {
      method: "POST"
    });

    const payload = await response
      .json()
      .catch(() => ({})) as TokenResponse;

    if (!response.ok || !payload.token) {
      throw new Error(
        `MAGMA login gagal (HTTP ${response.status}): ${
          payload.message ?? "Respons token tidak valid"
        }`
      );
    }

    this.token = payload.token;
    this.tokenExpiresAt = this.parseExpiry(payload.expired_at);
    this.lastSuccessfulLoginAt = Date.now();

    return payload.token;
  }

  private async refreshToken(): Promise<string> {
    if (!this.loginPromise) {
      this.loginPromise = this.login().finally(() => {
        this.loginPromise = null;
      });
    }

    return this.loginPromise;
  }

  private async getToken(): Promise<string> {
    if (this.isTokenUsable()) {
      return this.token as string;
    }

    return this.refreshToken();
  }

  private request(path: string, token: string): Promise<Response> {
    return fetch(`${this.baseUrl}${path}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json"
      }
    });
  }

  async get(path: string): Promise<unknown> {
    if (!path.startsWith("/") || path.startsWith("//")) {
      throw new Error("Path MAGMA harus berupa path relatif.");
    }

    let token = await this.getToken();
    let response = await this.request(path, token);

    if (response.status === 401) {
      // Jika request lain sudah memperbarui token, gunakan token baru.
      if (
        this.token &&
        this.token !== token &&
        this.isTokenUsable()
      ) {
        token = this.token;
      } else {
        this.token = null;
        this.tokenExpiresAt = null;
        token = await this.refreshToken();
      }

      // Coba ulang hanya satu kali.
      response = await this.request(path, token);
    }

    if (!response.ok) {
      throw new Error(`MAGMA API error: HTTP ${response.status}`);
    }

    return response.json();
  }

  async getVolcanoList() {
    return this.get("/api/v2/volcano/list");
  }

  async getVolcanoStatuses() {
    return this.get("/api/v2/volcano/list/status");
  }

  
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


}

export const magmaService = new MagmaService();
