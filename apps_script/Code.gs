/**
 * Rice Leaf AI Study – penerima data (Google Apps Script web app)
 * Menyimpan data peserta ke Google Sheet (tab: trials, blocks, participants)
 * dan data mentah jsPsych sebagai file JSON di folder Drive "EQUITY_XAI_raw".
 *
 * Cara pasang: lihat apps_script/PANDUAN.md
 */
const TOKEN = 'ganti-dengan-kode-rahasia';   // samakan dengan SAVE_TOKEN di js/config.js
const RAW_FOLDER = 'EQUITY_XAI_raw';

function doPost(e) {
  try {
    const p = JSON.parse(e.postData.contents);
    if (p.token !== TOKEN) return out_({ok: false, error: 'invalid token'});
    const pid = String(p.pid || 'unknown').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      append_(ss, 'trials', p.trials);
      append_(ss, 'blocks', p.blocks);
      append_(ss, 'participants', p.participant);
    } finally { lock.releaseLock(); }
    if (p.raw) folder_().createFile(`${pid}_${Date.now()}_raw.json`, JSON.stringify(p.raw), MimeType.PLAIN_TEXT);
    return out_({ok: true});
  } catch (err) {
    return out_({ok: false, error: String(err)});
  }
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
  return v;
}

function folder_() {
  const it = DriveApp.getFoldersByName(RAW_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(RAW_FOLDER);
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
