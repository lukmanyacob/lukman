# Bot Resit Telegram → Google Sheets (percuma)

Ambil gambar resit dan hantar ke bot Telegram. Bot akan:

1. Baca resit guna **Google Gemini** (pakej percuma)
2. Simpan gambar dalam folder **Google Drive**
3. Tambah satu baris dalam **Google Sheets**
4. Balas: "✅ Resit direkod 🏪 Kedai 💰 Jumlah …"

Lajur dalam Sheet:

| date | vendor_name | vendor_tax_id | total_amount | gst_amount | payment_method | expense_category | is_deductible | file_url |
|---|---|---|---|---|---|---|---|---|

Baris tajuk dibuat sendiri jika Sheet masih kosong.

Semua yang diperlukan adalah percuma: Telegram, Gemini (pakej percuma), Google Drive/Sheets dan Render (pakej percuma).

---

## Langkah 1: Buat bot Telegram (2 minit)

1. Dalam Telegram, cari **@BotFather** (yang ada tanda biru ✔️) dan tekan **Start**.
2. Hantar `/newbot`
3. Bagi nama bot, contohnya `Resit Saya`
4. Bagi username yang berakhir dengan `bot`, contohnya `resit_lukman_bot`
5. BotFather akan bagi **token** seperti `1234567890:AAH...`. Simpan token ini → `TELEGRAM_BOT_TOKEN`

⚠️ Token ni macam kata laluan. Jangan kongsi dengan sesiapa.

## Langkah 2: Kunci Gemini percuma (5 minit)

1. Buka **aistudio.google.com/apikey** dan log masuk dengan akaun Gmail.
2. Tekan **Create API key**
3. Simpan kunci tersebut → `GEMINI_API_KEY`

## Langkah 3: Google Drive dan Sheets (20 minit)

### 3a. Folder dan Sheet
1. Dalam Google Drive, buat folder **Receipts**. Buka folder tu dan salin bahagian selepas `/folders/` dalam URL → `GOOGLE_DRIVE_FOLDER_ID`
2. Buat Google Sheet baru bernama **Receipts Data**. Salin bahagian antara `/d/` dan `/edit` dalam URL → `GOOGLE_SHEET_ID`

### 3b. Benarkan bot tulis ke Drive dan Sheets
1. Buka **console.cloud.google.com** dan buat projek baru (contohnya `resit-bot`).
2. Cari **Google Drive API** dan tekan **Enable**. Buat perkara yang sama untuk **Google Sheets API**.
3. Pergi ke **OAuth consent screen** (atau *Google Auth Platform*):
   - Jenis pengguna: **External**
   - Isi nama app dan email awak
   - Di bahagian *Audience*, tekan **Publish app** supaya statusnya **In production**.
     ⚠️ Kalau dibiarkan dalam status "Testing", akses akan tamat selepas 7 hari.
4. Pergi ke **Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - Di bawah *Authorized redirect URIs*, tambah: `https://developers.google.com/oauthplayground`
   - Tekan Create, kemudian salin **Client ID** → `GOOGLE_CLIENT_ID` dan **Client secret** → `GOOGLE_CLIENT_SECRET`
5. Buka **developers.google.com/oauthplayground**:
   - Tekan ikon ⚙️ di kanan atas, tanda **Use your own OAuth credentials**, dan masukkan Client ID dan Client secret tadi.
   - Di kotak kiri bawah (*Input your own scopes*), tampal:
     `https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/spreadsheets`
   - Tekan **Authorize APIs** dan log masuk. Google akan tunjuk amaran "app belum disahkan". Ini normal untuk app sendiri: tekan *Advanced → Go to …*
   - Tekan **Exchange authorization code for tokens**
   - Salin **Refresh token** → `GOOGLE_REFRESH_TOKEN`

## Langkah 4: Letak bot di Render (10 minit)

1. Daftar di **render.com** guna akaun GitHub awak.
2. **New → Web Service**, kemudian pilih repo `lukman`.
3. Isi:
   - **Branch:** branch yang ada folder `resit-telegram`
   - **Root Directory:** `resit-telegram`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** **Free**
4. Di bahagian **Environment Variables**, masukkan:
   - `TELEGRAM_BOT_TOKEN`
   - `GEMINI_API_KEY`
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REFRESH_TOKEN`
   - `GOOGLE_DRIVE_FOLDER_ID`
   - `GOOGLE_SHEET_ID`
   - `GOOGLE_SHEET_NAME` (biasanya `Sheet1`; semak nama tab di bawah Sheet)
5. Tekan **Deploy**. Tunggu sehingga status bertukar kepada **Live**.

Bot akan sambung ke Telegram secara automatik.

## Langkah 5: Cuba!

1. Buka bot awak dalam Telegram dan hantar `/start`. Bot akan tunjuk **ID Telegram** awak.
2. Dalam Render, tambah Environment Variable `ALLOWED_USER_IDS` = ID tersebut, kemudian simpan.
   Ini supaya hanya awak yang boleh guna bot ni.
3. Hantar gambar resit. Siap! 🎉

---

## Perkara biasa yang perlu tahu

- **Bot lambat balas kali pertama?** Pakej percuma Render membuatkan bot "tidur" selepas 15 minit tiada aktiviti. Resit pertama selepas itu ambil masa lebih kurang 1 minit. Selepas itu laju macam biasa.
- **Ralat model Gemini?** Tambah Environment Variable `GEMINI_MODEL` dengan nama model lain dari aistudio.google.com, contohnya `gemini-3.8-flash`.
- **Privasi:** dalam pakej percuma Gemini, Google boleh guna data yang dihantar untuk perbaiki produk mereka.
- **`is_deductible`** hanyalah tekaan AI. Semak semula sebelum isi borang cukai.
- Kategori perbelanjaan boleh diubah dalam `EXPENSE_CATEGORIES` di `src/extract.js`.

## Untuk developer

```bash
npm install
cp .env.example .env              # isi nilai-nilai
npm run test-extract -- resit.jpg # uji pembaca resit sahaja
npm start                         # tanpa PUBLIC_URL, bot guna polling (boleh uji di laptop)
```

| Fail | Fungsi |
|---|---|
| `src/server.js` | Server Express, webhook `/telegram` (atau polling) |
| `src/telegram.js` | Panggilan Telegram Bot API |
| `src/extract.js` | Hantar gambar ke Gemini dan dapatkan data dalam bentuk JSON |
| `src/google.js` | Muat naik ke Drive dan tambah baris ke Sheets |
| `src/process.js` | Gabungkan semua langkah untuk satu resit |
