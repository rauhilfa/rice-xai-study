/**
 * Rice Leaf AI Study – penerima data (Google Apps Script web app)
 * Menyimpan data peserta ke Google Sheet (tab: trials, blocks, participants)
 * dan data mentah jsPsych sebagai file JSON di folder Drive "EQUITY_XAI_raw".
 * Tanpa kode rahasia: kiriman diterima hanya jika strukturnya sesuai data eksperimen.
 *
 * Cara pasang: lihat apps_script/PANDUAN.md
 */
const RAW_FOLDER = 'EQUITY_XAI_raw';
const MAX_BYTES = 3 * 1024 * 1024;
const PID_RE = /^[A-Za-z0-9_-]{4,40}$/;
const CONDITIONS = ['K1', 'K2', 'K3'];

function doPost(e) {
  try {
    if (!e.postData || e.postData.length > MAX_BYTES) return out_({ok: false, error: 'payload too large'});
    const p = JSON.parse(e.postData.contents);
    const err = validate_(p);
    if (err) return out_({ok: false, error: err});
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      append_(ss, 'trials', p.trials);
      append_(ss, 'blocks', p.blocks);
      append_(ss, 'participants', p.participant);
    } finally { lock.releaseLock(); }
    if (Array.isArray(p.raw)) folder_().createFile(`${p.pid}_${Date.now()}_raw.json`, JSON.stringify(p.raw), MimeType.PLAIN_TEXT);
    return out_({ok: true});
  } catch (err) {
    return out_({ok: false, error: 'invalid request'});
  }
}

// Menolak kiriman yang tidak berbentuk data satu sesi eksperimen.
function validate_(p) {
  if (!p || typeof p !== 'object') return 'invalid body';
  if (!PID_RE.test(String(p.pid || ''))) return 'invalid pid';
  if (!Array.isArray(p.trials) || p.trials.length < 1 || p.trials.length > 60) return 'invalid trials';
  if (!Array.isArray(p.blocks) || p.blocks.length < 1 || p.blocks.length > 3) return 'invalid blocks';
  if (!Array.isArray(p.participant) || p.participant.length !== 1) return 'invalid participant';
  const okRow = (r) => r && typeof r === 'object' && r.participant_id === p.pid;
  if (!p.trials.every(r => okRow(r) && CONDITIONS.includes(r.condition) && typeof r.stim_id === 'string')) return 'invalid trial rows';
  if (!p.blocks.every(r => okRow(r) && CONDITIONS.includes(r.condition))) return 'invalid block rows';
  if (!okRow(p.participant[0])) return 'invalid participant row';
  return '';
}

function doGet() { return out_({ok: true, msg: 'Rice Leaf AI Study endpoint is running'}); }

function append_(ss, name, rows) {
  if (!rows || !rows.length) return;
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  let header = sh.getLastRow() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0] : [];
  const keys = [...new Set(rows.flatMap(r => Object.keys(r)))];
  if (!header.length) { header = ['received_at', ...keys]; sh.appendRow(header); sh.setFrozenRows(1); }
  else {
    const extra = keys.filter(k => !header.includes(k));
    if (extra.length) { header = header.concat(extra); sh.getRange(1, 1, 1, header.length).setValues([header]); }
  }
  const now = new Date();
  const values = rows.map(r => header.map(h => h === 'received_at' ? now : clean_(r[h])));
  sh.getRange(sh.getLastRow() + 1, 1, values.length, header.length).setValues(values);
}

function clean_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'object') v = JSON.stringify(v);
  if (typeof v === 'string' && /^[=+\-@]/.test(v)) v = "'" + v;   // cegah formula injection dari jawaban terbuka
  if (typeof v === 'string' && v.length > 5000) v = v.slice(0, 5000);
  return v;
}

function folder_() {
  const it = DriveApp.getFoldersByName(RAW_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(RAW_FOLDER);
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
