# VolcaAlert Core API

Backend awal VolcaAlert: Node.js, Express, TypeScript, PostgreSQL, Prisma.

## Prasyarat
- Node.js 20+
- PostgreSQL 15+
- Credential MAGMA API resmi dari PVMBG

## Menjalankan
```bash
cp .env.example .env
# Edit DATABASE_URL, MAGMA_BASE_URL, MAGMA_APP_ID, MAGMA_SECRET_KEY
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

## Endpoint awal
- `GET /api/health`
- `GET /api/magma/volcanoes`
- `GET /api/magma/volcanoes/status`

## Catatan integrasi MAGMA
- `MAGMA_BASE_URL` harus diisi dari base URL resmi yang diberikan PVMBG; jangan menebaknya dari nama collection.
- Login stakeholder memakai `app_id` dan `secret_key` sebagai query parameters, sesuai Postman collection.
- Collection menjelaskan batas login sukses satu kali per jam per app_id. Service menyimpan token dalam memori dan menghindari login pada setiap request. Untuk deployment multi-instance/restart-safe, tahap berikutnya perlu token cache persisten terenkripsi.
- Jika MAGMA mengembalikan 401/403/429, jangan melakukan retry login berulang.
- Jangan menampilkan token, app_id, atau secret_key di frontend, log, atau repository.
- Data MAGMA adalah sumber resmi; AI tidak boleh mengubah status atau rekomendasi PVMBG.
- Cache dan validasi kesegaran data perlu ditambahkan sebelum produksi. Skema snapshot sudah disiapkan sebagai fondasi.

## Belum termasuk
Autentikasi petugas, role/permission, AI generation, approval endpoints, notification dispatcher, dan cache worker. Modul-modul ini akan ditambahkan setelah koneksi MAGMA teruji.
