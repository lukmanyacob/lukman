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

Semua yang diperlukan adalah percuma: Telegram, Gemini (pakej percuma), Google Sheets + Apps Script dan Render (pakej percuma). Tak perlu Google Cloud console.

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

## Langkah 3: Google Drive dan Sheets (10 minit)

### 3a. Folder dan Sheet
1. Dalam Google Drive, buat folder bernama **Receipts**. Nama mesti sama dengan `FOLDER_NAME` dalam skrip.
2. Buat Google Sheet baru bernama **Receipts Data**.

### 3b. Pasang skrip dalam Sheet
1. Dalam Sheet **Receipts Data**, pergi ke menu **Extensions → Apps Script**.
2. Padam semua kod yang ada, kemudian tampal isi fail [`apps-script/Code.gs`](apps-script/Code.gs).
3. Tukar `TUKAR-KATA-RAHSIA-INI` kepada kata rahsia awak sendiri (huruf dan nombor, tanpa jarak). Simpan juga kata rahsia ni → `APPS_SCRIPT_SECRET`
4. Tekan ikon 💾 untuk simpan.
5. Tekan **Deploy → New deployment**. Tekan ikon ⚙️ di sebelah *Select type*, kemudian pilih **Web app**:
   - **Execute as:** Me
   - **Who has access:** Anyone
6. Tekan **Deploy**, kemudian **Authorize access**, dan pilih akaun awak.
   Google akan tunjuk amaran "Google hasn't verified this app". Ini normal untuk skrip sendiri: tekan **Advanced → Go to … (unsafe) → Allow**.
7. Salin **Web app URL** (yang berakhir dengan `/exec`) → `APPS_SCRIPT_URL`
8. Uji: buka URL tu dalam browser. Ia sepatutnya tunjuk `{"ok":true,"message":"Resit bot script is running"}`.

Kalau awak ubah skrip nanti: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. URL kekal sama.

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
   - `APPS_SCRIPT_URL`
   - `APPS_SCRIPT_SECRET`
5. Tekan **Deploy**. Tunggu sehingga status bertukar kepada **Live**.

Bot akan sambung ke Telegram secara automatik.

## Langkah 5: Cuba!

1. Buka bot awak dalam Telegram dan hantar `/start`. Bot akan tunjuk **ID Telegram** awak.
2. Dalam Render, tambah Environment Variable `ALLOWED_USER_IDS` = ID tersebut, kemudian simpan.
   Ini supaya hanya awak yang boleh guna bot ni.
3. Hantar gambar resit. Siap! 🎉

---

## Tips

- **Tambah nota (caption)** semasa hantar gambar, contohnya `27/11/2026` kalau tarikh pada resit kabur, atau `kerja` untuk perbelanjaan kerja. AI akan guna nota tersebut.
- **Semak kesihatan bot:** buka `https://NAMA-BOT-AWAK.onrender.com/status`. Jika `pending_messages` lebih dari 0 atau ada `last_error_message`, maksudnya Telegram ada masalah menghantar mesej kepada bot.

## Elak bot "tidur" (disyorkan)

Pakej percuma Render menidurkan bot selepas 15 minit tiada aktiviti. Mesej yang dihantar semasa bot sedang bangun boleh jadi lambat, atau kadang-kadang tersangkut. Untuk mengelakkannya:

1. Daftar percuma di **cron-job.org**
2. **Create cronjob**:
   - URL: `https://NAMA-BOT-AWAK.onrender.com/`
   - Schedule: **every 10 minutes**
3. Simpan.

Pakej percuma Render memberi 750 jam sebulan, cukup untuk satu bot berjalan 24 jam setiap hari.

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
| `src/sheet.js` | Hantar resit ke Apps Script |
| `apps-script/Code.gs` | Skrip dalam Google Sheet: simpan gambar ke Drive dan tambah baris |
| `src/process.js` | Gabungkan semua langkah untuk satu resit |
