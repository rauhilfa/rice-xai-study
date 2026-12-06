# Memasang penyimpanan data ke Google Sheets

1. Buka Google Sheets dengan akun Google Anda, buat spreadsheet baru, beri nama misalnya **EQUITY_XAI_data**.
2. Menu **Extensions → Apps Script**. Hapus isi editor, tempel seluruh isi `Code.gs`.
3. Simpan (Ctrl+S).
4. Klik **Deploy → New deployment** → ikon roda gigi → **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
   Klik **Deploy**, izinkan akses (Authorize), lalu salin **Web app URL** (berakhiran `/exec`).
5. Di aplikasi eksperimen, buka `js/config.js`, isi `SAVE_URL:` dengan Web app URL tadi.
6. Uji: buka Web app URL di browser, harus muncul `{"ok":true,...}`. Lalu jalankan eksperimen sekali sampai selesai; tab **trials**, **blocks**, **participants** akan muncul di spreadsheet, dan file JSON mentah di folder Drive **EQUITY_XAI_raw**.

Catatan
- Jika `Code.gs` diubah, lakukan **Deploy → Manage deployments → Edit → Version: New version** agar URL yang sama memakai kode baru.
- Penerima data hanya menerima kiriman yang berbentuk data satu sesi eksperimen (ID peserta, 1–60 baris foto, 1–3 blok, 1 baris peserta) dan maksimal 3 MB. Ini penyaring kiriman sembarangan, bukan pengaman penuh.
- Jika koneksi peserta gagal, aplikasi otomatis mengunduh file CSV ke perangkat peserta sebagai cadangan.
