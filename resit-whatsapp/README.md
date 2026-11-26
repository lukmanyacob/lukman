# Resit WhatsApp → Google Sheets

Hantar gambar resit ke nombor WhatsApp bot, dan bot akan:

1. Muat turun gambar (atau PDF) dari WhatsApp
2. Guna **Claude** untuk baca resit dan keluarkan data
3. Simpan gambar dalam folder **Google Drive**
4. Tambah satu baris dalam **Google Sheets**
5. Balas di WhatsApp: "✅ Resit direkod …"

Lajur dalam Sheet (sama macam dalam video):

| date | vendor_name | vendor_tax_id | total_amount | gst_amount | payment_method | expense_category | is_deductible | file_url |
|---|---|---|---|---|---|---|---|---|

Baris tajuk akan dibuat sendiri jika Sheet masih kosong.

---

## Apa yang awak perlukan

- Node.js 20 ke atas
- **Anthropic API key**: https://console.anthropic.com (bahagian API Keys)
- Akaun **Meta for Developers** dengan WhatsApp Cloud API
- Akaun **Google** (Gmail biasa pun boleh)
- Tempat untuk host server yang ada URL **HTTPS**, contohnya Google Cloud Run, Railway atau Render

## Langkah 1: Pasang projek

```bash
cd resit-whatsapp
npm install
cp .env.example .env
```

Isi `ANTHROPIC_API_KEY` dalam `.env`. Lepas tu awak boleh terus uji pembaca resit dengan satu gambar:

```bash
npm run test-extract -- gambar-resit.jpg
```

## Langkah 2: Google Drive dan Sheets

1. Dalam Google Drive, buat satu folder (contohnya "Receipts") dan satu Google Sheet (contohnya "Receipts Data").
   - `GOOGLE_DRIVE_FOLDER_ID`: bahagian selepas `/folders/` dalam URL folder
   - `GOOGLE_SHEET_ID`: bahagian antara `/d/` dan `/edit` dalam URL Sheet
   - `GOOGLE_SHEET_NAME`: nama tab di bawah Sheet (biasanya `Sheet1`)
2. Pergi ke https://console.cloud.google.com, buat projek baru, kemudian **Enable**:
   - Google Drive API
   - Google Sheets API
3. **OAuth consent screen**: pilih *External*, isi nama app, dan tambah email awak sebagai test user.
   Lepas tu tekan **Publish app** (status "In production").
   ⚠️ Kalau dibiarkan dalam status "Testing", token akan tamat tempoh selepas 7 hari dan bot berhenti menulis ke Sheet.
4. **Credentials → Create credentials → OAuth client ID → Desktop app**. Salin Client ID dan Client Secret ke `.env`.
5. Jalankan arahan ini di komputer awak sendiri:
   ```bash
   npm run google-auth
   ```
   Buka link yang keluar, log masuk dengan akaun Google awak, dan benarkan akses.
   (Google akan tunjuk amaran "app belum disahkan". Ini normal untuk app peribadi: tekan *Advanced → Go to …*.)
   Salin `GOOGLE_REFRESH_TOKEN=...` yang dipaparkan ke dalam `.env`.

## Langkah 3: WhatsApp Cloud API

1. Pergi ke https://developers.facebook.com → **My Apps → Create App** → pilih jenis *Business*, kemudian tambah produk **WhatsApp**.
2. Dalam **WhatsApp → API Setup**:
   - Salin **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`
   - Tambah nombor telefon awak dalam senarai "To" (untuk nombor ujian Meta)
3. Token:
   - Token sementara di halaman API Setup hanya tahan 24 jam. Bagus untuk uji sahaja.
   - Untuk token kekal: **Business Settings → System users** → buat system user → *Generate token* dengan kebenaran `whatsapp_business_messaging` dan `whatsapp_business_management` → `WHATSAPP_TOKEN`
4. **App settings → Basic → App secret** → `WHATSAPP_APP_SECRET`
5. Pilih apa-apa teks rahsia untuk `WHATSAPP_VERIFY_TOKEN` (contohnya `resit-rahsia-123`).
6. (Pilihan) `ALLOWED_NUMBERS=60123456789`: hanya nombor ini dibenarkan guna bot. Tulis dengan kod negara, tanpa `+`.

## Langkah 4: Deploy

### Google Cloud Run (contoh)

```bash
gcloud run deploy resit-whatsapp \
  --source . \
  --region asia-southeast1 \
  --allow-unauthenticated \
  --min-instances 1
```

Lepas tu, dalam Cloud Run console: **Edit & deploy new revision → Variables & Secrets**, dan masukkan semua pemboleh ubah dari `.env` (kecuali `PORT`, sebab Cloud Run set sendiri).

`--min-instances 1` memastikan server sentiasa hidup, supaya resit diproses dengan segera. Simpan secret dalam Secret Manager jika mahu lebih selamat.

### Railway / Render

Sambungkan repo ini, tetapkan *root directory* kepada `resit-whatsapp`, dan masukkan semua pemboleh ubah dari `.env` dalam bahagian *Variables*. Arahan mula: `npm start`.

### Daftar webhook

Selepas deploy, awak akan dapat URL seperti `https://resit-whatsapp-xxxx.run.app`.

1. Dalam Meta: **WhatsApp → Configuration → Webhook → Edit**
   - Callback URL: `https://URL-AWAK/webhook`
   - Verify token: sama dengan `WHATSAPP_VERIFY_TOKEN`
2. Tekan **Verify and save**, kemudian di bawah *Webhook fields*, **Subscribe** kepada `messages`.

Siap! Hantar gambar resit ke nombor WhatsApp bot.

## Uji di komputer sendiri (pilihan)

```bash
npm start
# di terminal lain:
npx ngrok http 3000     # atau cloudflared tunnel
```

Guna URL HTTPS dari ngrok sebagai Callback URL dalam Meta.

## Struktur kod

| Fail | Fungsi |
|---|---|
| `src/server.js` | Server Express, endpoint `/webhook` |
| `src/whatsapp.js` | Muat turun media, hantar balasan, semak tandatangan Meta |
| `src/extract.js` | Hantar gambar ke Claude dan dapatkan data dalam bentuk JSON |
| `src/google.js` | Muat naik ke Drive dan tambah baris ke Sheets |
| `src/process.js` | Gabungkan semua langkah untuk satu resit |
| `scripts/google-auth.js` | Dapatkan Google refresh token (sekali sahaja) |
| `scripts/test-extract.js` | Uji pembaca resit dengan fail tempatan |

## Nota

- Model lalai ialah `claude-opus-5-5` dengan `effort: "low"` (cukup untuk resit dan lebih jimat). Tukar dengan `CLAUDE_MODEL` jika perlu.
- Jika Claude menolak sesuatu permintaan, API akan cuba semula secara automatik dengan model lain (`fallbacks: "default"`).
- Kategori perbelanjaan boleh diubah dalam `EXPENSE_CATEGORIES` di `src/extract.js`.
- `is_deductible` hanyalah tekaan AI. Semak semula sebelum isi borang cukai.
