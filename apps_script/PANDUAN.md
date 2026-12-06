# Memasang penyimpanan data ke Google Sheets

1. Buka Google Sheets dengan akun UNJ, buat spreadsheet baru, beri nama misalnya **EQUITY_XAI_data**.
2. Menu **Extensions → Apps Script**. Hapus isi editor, tempel seluruh isi `Code.gs`.
3. Ganti `TOKEN` dengan kode rahasia sendiri (misalnya 16 huruf/angka acak). Simpan.
4. Klik **Deploy → New deployment** → ikon roda gigi → **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
   Klik **Deploy**, izinkan akses (Authorize), lalu salin **Web app URL** (berakhiran `/exec`).
5. Di aplikasi eksperimen, buka `js/config.js`:
   - `SAVE_URL:` isi dengan Web app URL tadi
   - `SAVE_TOKEN:` isi dengan kode rahasia yang sama dengan `TOKEN`
6. Uji: buka Web app URL di browser, harus muncul `{"ok":true,...}`. Lalu jalankan eksperimen sekali sampai selesai; tab **trials**, **blocks**, **participants** akan muncul di spreadsheet, dan file JSON mentah di folder Drive **EQUITY_XAI_raw**.

Catatan
- Jika `Code.gs` diubah, lakukan **Deploy → Manage deployments → Edit → Version: New version** agar URL yang sama memakai kode baru.
- Token hanya penyaring sederhana dari kiriman sembarangan, bukan pengaman penuh. Data tetap tersimpan di akun UNJ Anda.
- Jika koneksi peserta gagal, aplikasi otomatis mengunduh file CSV ke perangkat peserta sebagai cadangan.
