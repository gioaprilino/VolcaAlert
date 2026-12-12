import { env } from "../config/env";

type TokenResponse = {
  token: string;
  type?: string;
  days_remaining?: number;
  expired_at?: string;
};

class MagmaService {
  private token: string | null = null;
  private tokenExpiresAt: number | null = null;
  private loginPromise: Promise<string> | null = null;

  private get baseUrl(): string {
    if (!env.MAGMA_BASE_URL) {
      throw new Error("MAGMA_BASE_URL belum diisi. Periksa konfigurasi resmi MAGMA API.");
    }
    return env.MAGMA_BASE_URL.replace(/\/+$/, "");
  }

  private async login(): Promise<string> {
    if (!env.MAGMA_APP_ID || !env.MAGMA_SECRET_KEY) {
      throw new Error("MAGMA_APP_ID dan MAGMA_SECRET_KEY belum dikonfigurasi.");
    }

    const url = new URL(`${this.baseUrl}/api/login/stakeholder`);
    url.searchParams.set("app_id", env.MAGMA_APP_ID);
    url.searchParams.set("secret_key", env.MAGMA_SECRET_KEY);

    const response = await fetch(url, { method: "POST" });
    const payload = await response.json().catch(() => ({})) as TokenResponse & { message?: string };

    if (!response.ok || !payload.token) {
      throw new Error(`MAGMA login gagal (${response.status}): ${payload.message ?? "Respons token tidak valid"}`);
    }

    this.token = payload.token;
    // Token mengikuti masa berlaku app_id. Refresh dilakukan secara konservatif
    // sebelum akhir hari expired_at; token tidak diminta ulang pada setiap request.
    if (payload.expired_at) {
      const expiry = new Date(`${payload.expired_at}T00:00:00Z`);
      expiry.setUTCDate(expiry.getUTCDate() + 1);
      this.tokenExpiresAt = expiry.getTime();
    } else {
      this.tokenExpiresAt = null;
    }
    return payload.token;
  }

  private async getToken(): Promise<string> {
    if (this.token && (!this.tokenExpiresAt || Date.now() < this.tokenExpiresAt)) {
      return this.token;
    }
    // Hindari beberapa request login bersamaan. Dokumentasi collection membatasi
    // login sukses menjadi satu kali per app_id per jam.
    if (!this.loginPromise) {
      this.loginPromise = this.login().finally(() => { this.loginPromise = null; });
    }
    return this.loginPromise;
  }

  async get(path: string): Promise<unknown> {
    const token = await this.getToken();
    const response = await fetch(`${this.baseUrl}${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }
    });

    if (response.status === 401) {
      // Jangan otomatis login ulang: batas login MAGMA ketat. Laporkan agar
      // operator dapat memeriksa status credential/token terlebih dahulu.
      throw new Error("MAGMA mengembalikan 401. Periksa token, app_id, dan status akses.");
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
}

export const magmaService = new MagmaService();
