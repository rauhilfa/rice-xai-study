# Rice Leaf AI Study – aplikasi eksperimen (jsPsych 8)

Aplikasi web statis untuk eksperimen XAI: tebakan awal → saran AI (K1/K2/K3) → keputusan akhir → tingkat yakin, ditambah kuesioner per blok. Tidak ada model yang dijalankan; semua stimulus berupa gambar dari notebook `XAI_Rice_Stimulus_Builder.ipynb`.

## Struktur
```
index.html          halaman awal (pilih bahasa)
js/config.js        pengaturan (kelas, folder, ambang waktu, blok attention check)
js/texts.js         semua teks peserta (ID, EN; tambah bahasa mitra di sini)
js/experiment.js    alur eksperimen dan penyimpanan data
css/style.css
vendor/             jsPsych 8 + plugin + PapaParse (offline, lisensi MIT)
stimuli/            ISI DENGAN OUTPUT NOTEBOOK (saat ini berisi stimulus DEMO acak)
reference/          foto contoh gejala: "Bacterial Blight.jpg", "Brown Spot.jpg", "Healthy.jpg", "Tungro.jpg"
```

## Langkah pakai
1. Jalankan notebook, lalu salin isi folder output (`images/`, `manifest_id.csv`, `manifest_en.csv`, `latin_square.json`) ke `stimuli/`, menggantikan stimulus demo.
2. Taruh 1 foto contoh per kelas di `reference/` (nama file = nama kelas model + `.jpg`).
3. Isi bagian `[institusi mitra]`, `[nama, email]` di `js/texts.js` (lembar persetujuan).
4. Cek ulang butir kuesioner di `texts.js` terhadap sumber aslinya (Hoffman dkk. 2018; NASA-TLX) dan terjemahannya.
5. Uji lokal:
   ```
   python -m http.server 8000
   ```
   lalu buka `http://localhost:8000/?pid=TEST01&group=G1&lang=id`. Di mode lokal, data diunduh otomatis sebagai 4 file CSV di akhir sesi.

## Parameter URL
- `lang=id|en` lewati halaman pilih bahasa
- `group=G1..G6` paksa kelompok Latin square (tanpa ini, kelompok dibagi otomatis dari ID peserta)
- `pid=...` ID peserta (tanpa ini dibuat acak)
- `site=UNJ|...` kode lokasi (default di `config.js`)

Untuk pembagian kelompok yang seimbang, sebar 6 tautan berbeda (`group=G1` s.d. `G6`) secara bergiliran.

## Hosting untuk pengumpulan data
- **GitHub Pages + Google Sheets (disarankan, gratis):** taruh folder ini di repositori GitHub publik, aktifkan Settings → Pages (branch `main`, folder root). Pasang penerima data dengan `apps_script/Code.gs` (panduan di `apps_script/PANDUAN.md`), lalu isi `SAVE_URL` dan `SAVE_TOKEN` di `js/config.js`. Tautan peserta: `https://<akun>.github.io/<repo>/?group=G1` s.d. `G6`.
- **JATOS (disarankan):** buat study baru, upload seluruh folder sebagai komponen (`index.html`). Aplikasi otomatis mendeteksi JATOS dan mengirim data (raw + tabel ringkasan) ke server. Bisa di server UNJ sendiri, atau layanan JATOS gratis untuk peneliti seperti MindProbe (cek syarat dan lokasi servernya untuk kebutuhan etik).
- **Uji pilot tatap muka:** cukup jalankan lokal di laptop; file CSV tersimpan di folder Download.

## Data yang dihasilkan
- `<pid>_trials.csv` satu baris per foto: kondisi, set, label benar, prediksi AI, `ai_correct`, jawaban awal/akhir, benar/salah, waktu (ms), tingkat yakin (1–7), `followed_ai`, `switched`, `rair_case`/`rair_hit`, `rsr_case`/`rsr_hit`, `too_fast`.
- `<pid>_blocks.csv` satu baris per blok: akurasi, RAIR, RSR, rata-rata yakin dan waktu, skor kepercayaan (`trust_items` 1–7), kepuasan penjelasan (`es_items`, tidak ada untuk K1), NASA-TLX raw (0–100), hasil cek manipulasi.
- `<pid>_participant.csv` demografi, literasi AI (`ailit_1-4`), kecenderungan percaya (`prop_1-3`), preferensi, jawaban terbuka, `attention_pass`, durasi.
- `<pid>_raw.csv` semua data jsPsych.

Catatan analisis: `trust_6` ("waspada") dan `prop_3` ("ragu") harus dibalik skornya (8 − skor). `trust_mean_raw` di file blok belum dibalik. RAIR dan RSR dihitung ulang di tingkat kondisi saat analisis (gabungkan kasus antar peserta di GLMM), karena per blok kasusnya sedikit.
