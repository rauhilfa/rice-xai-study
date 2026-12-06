// ===== Experiment settings (edit here) =====
const CONFIG = {
  STIMULI_DIR: 'stimuli/',             // folder exported by the Colab notebook
  IMAGE_SUBDIR: 'images/',
  MANIFEST: (lang) => `manifest_${lang}.csv`,
  FALLBACK_MANIFEST: 'manifest_id.csv',
  LATIN_SQUARE: 'latin_square.json',
  REFERENCE_DIR: 'reference/',         // one example photo per class: "<Class Name>.jpg"
  LANGUAGES: ['id'],                   // add 'en' after running the notebook with LANG='en' (manifest_en.csv), then partner language
  CLASSES: ['Bacterial Blight', 'Brown Spot', 'Healthy', 'Tungro'], // must match manifest 'true'/'ai_pred'
  MIN_RT_MS: 1500,                     // faster final decisions are flagged as too fast
  ATTENTION_CHECK_BLOCK: 2,            // which block (1-3) contains the attention check
  SITE_ID: 'UNJ',                      // set to partner code (e.g. 'BD') when deploying at partner site
  // Google Apps Script web app URL (see apps_script/PANDUAN.md). Leave empty for local mode (CSV download).
  SAVE_URL: 'https://script.google.com/macros/s/AKfycbyQevFevxjbnenKzBRKQbFsjjD6fhxvBTqzuMrfHBtHXOEMBKvB1kxUt1qKW9xghWUC/exec',
  PREVIEW: false,                      // true = preview build: nothing saved, summary shown at end
};
