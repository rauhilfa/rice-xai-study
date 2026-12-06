/* XAI rice disease user study – jsPsych 8 experiment
   Reads stimuli/manifest_<lang>.csv and stimuli/latin_square.json exported by the Colab notebook. */
const params = new URLSearchParams(location.search);
const rid = () => Math.random().toString(36).slice(2, 8).toUpperCase() + Date.now().toString(36).slice(-4).toUpperCase();
const hashStr = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const PREVIEW = typeof CONFIG !== 'undefined' && CONFIG.PREVIEW === true;
const truthy = (v) => String(v).trim().toLowerCase() === 'true';

async function fetchText(url) {
  const r = await fetch(url, {cache: 'no-store'});
  if (!r.ok) throw new Error(`Cannot load ${url} (${r.status})`);
  return r.text();
}
async function loadManifest(lang) {
  let txt;
  try { txt = await fetchText(CONFIG.STIMULI_DIR + CONFIG.MANIFEST(lang)); }
  catch (e) { console.warn(e.message, '- using fallback manifest'); txt = await fetchText(CONFIG.STIMULI_DIR + CONFIG.FALLBACK_MANIFEST); }
  const rows = Papa.parse(txt, {header: true, skipEmptyLines: true}).data;
  rows.forEach(r => { r.ai_correct = truthy(r.ai_correct); r.ai_conf = parseFloat(r.ai_conf); });
  return rows;
}
function maybeLoadJatos() {
  return new Promise(res => {
    if (!location.pathname.includes('/publix/')) return res(false);
    const s = document.createElement('script'); s.src = 'jatos.js';
    s.onload = () => jatos.onLoad(() => res(true)); s.onerror = () => res(false);
    document.head.appendChild(s);
  });
}

async function startExperiment(lang) {
  document.getElementById('lang-select').remove();
  const T = TEXTS[lang];
  const usingJatos = await maybeLoadJatos();
  const pid = params.get('pid') || (usingJatos && jatos.workerId ? 'J' + jatos.workerId : rid());
  const [manifest, schemes] = await Promise.all([
    loadManifest(lang), fetchText(CONFIG.STIMULI_DIR + CONFIG.LATIN_SQUARE).then(JSON.parse)]);
  const groups = schemes.map(s => s.group);
  const group = groups.includes(params.get('group')) ? params.get('group') : groups[hashStr(pid) % groups.length];
  const scheme = schemes.find(s => s.group === group);

  const jsPsych = initJsPsych({show_progress_bar: true, auto_update_progress_bar: true, message_progress_bar: ''});
  jsPsych.data.addProperties({participant_id: pid, site: params.get('site') || CONFIG.SITE_ID, lang, group,
                              user_agent: navigator.userAgent, start_time: new Date().toISOString()});

  const img = (f) => CONFIG.STIMULI_DIR + CONFIG.IMAGE_SUBDIR + f;
  const classLabel = (c) => T.classNames[c] || c;
  const labels = CONFIG.CLASSES.map(classLabel);
  const btn = (c) => `<button class="jspsych-btn choice-btn">${c}</button>`;
  const refHTML = (open) => `<details class="ref"${open ? ' open' : ''}><summary>${T.refShow}</summary><div class="ref-grid">` +
    CONFIG.CLASSES.map(c => `<div class="ref-card"><img src="${CONFIG.REFERENCE_DIR}${encodeURIComponent(c)}.jpg" onerror="this.style.display='none'"><br><b>${classLabel(c)}</b><br>${T.symptoms[c] || ''}</div>`).join('') +
    `</div></details>`;
  const info = (html, choice = T.next) => ({type: jsPsychHtmlButtonResponse, stimulus: html, choices: [choice], data: {phase: 'info'}});
  const likert7 = T.likert7;
  const timeline = [];

  // preload
  const files = manifest.flatMap(r => [img(r.file), img(r.raw_file)]);
  timeline.push({type: jsPsychPreload, images: [...new Set(files)], show_progress_bar: true});

  if (PREVIEW) timeline.push(info(lang === 'id'
    ? '<h2>Mode pratinjau</h2><p>Versi singkat: 4 foto per bagian dan 1 foto latihan. Jawaban <b>tidak disimpan</b>. Ringkasan hasil Anda ditampilkan di akhir.</p>'
    : '<h2>Preview mode</h2><p>Short version: 4 photos per part and 1 practice photo. Answers are <b>not saved</b>. A summary of your results is shown at the end.</p>', T.start));

  // consent
  timeline.push({type: jsPsychHtmlButtonResponse, stimulus: `<h2>${T.consentTitle}</h2><div style="text-align:left">${T.consentBody}</div>`,
    choices: [T.agree, T.disagree], data: {phase: 'consent'},
    on_finish: (d) => { d.consent = d.response === 0; if (!d.consent) jsPsych.abortExperiment(T.noConsent); }});

  // demographics and covariates
  timeline.push({type: jsPsychSurveyMultiChoice, preamble: `<h3>${T.demoTitle}</h3>`, data: {phase: 'demographics'},
    questions: [{prompt: T.age, options: T.ageOpts, name: 'age', required: true},
                {prompt: T.gender, options: T.genderOpts, name: 'gender', required: true},
                {prompt: T.farm, options: T.farmOpts, name: 'farm_experience', required: true},
                {prompt: T.aiUse, options: T.aiUseOpts, name: 'ai_use', required: true}]});
  timeline.push({type: jsPsychSurveyText, data: {phase: 'demographics_text'}, questions: [{prompt: T.field, name: 'field', required: true}]});
  timeline.push({type: jsPsychSurveyLikert, preamble: `<h3>${T.aiLitTitle}</h3>`, data: {phase: 'ai_literacy'},
    questions: T.aiLit.map((q, i) => ({prompt: q, labels: likert7, required: true, name: `ailit_${i + 1}`}))});
  timeline.push({type: jsPsychSurveyLikert, preamble: `<h3>${T.propTitle}</h3>`, data: {phase: 'trust_propensity'},
    questions: T.prop.map((q, i) => ({prompt: q, labels: likert7, required: true, name: `prop_${i + 1}`}))});

  // symptom reference and instructions
  timeline.push(info(`<h2>${T.refTitle}</h2><p>${T.refIntro}</p>${refHTML(true)}`));
  timeline.push(info(T.taskIntro, T.start));

  // trial factory
  const stimTrials = (row, phase, blockIdx, trialIdx, nTrials) => {
    const base = {phase, block: blockIdx, condition: row.condition, set: row.set, stim_id: row.stim_id, true_class: row.true,
                  ai_pred: row.ai_pred, ai_conf: row.ai_conf, ai_correct: row.ai_correct, trial_in_block: trialIdx};
    const head = `<p class="progress-note">${trialIdx}/${nTrials}</p>`;
    const choiceTrial = (step, file, q) => ({type: jsPsychHtmlButtonResponse,
      stimulus: `${head}<img class="stim-img ${step === 'initial' ? 'raw-img' : ''}" src="${img(file)}"><p class="q">${q}</p>`,
      prompt: refHTML(false), choices: labels, button_html: btn, data: {...base, step},
      on_finish: (d) => { d.response_class = CONFIG.CLASSES[d.response]; d.correct = d.response_class === row.true; }});
    return [
      choiceTrial('initial', row.raw_file, T.initialQ),
      choiceTrial('final', row.file, T.finalQ),
      {type: jsPsychHtmlButtonResponse, stimulus: `${head}<p class="q">${T.confQ}</p>`,
       prompt: `<p class="progress-note">1 = ${T.confLabels[0]} &nbsp; 7 = ${T.confLabels[1]}</p>`,
       choices: ['1', '2', '3', '4', '5', '6', '7'], data: {...base, step: 'confidence'},
       on_finish: (d) => { d.confidence = d.response + 1; }}
    ];
  };

  // practice
  const practice = manifest.filter(r => r.set === 'P' && r.condition === 'K1');
  if (practice.length) {
    timeline.push(info(T.practiceIntro));
    practice.forEach((r, i) => timeline.push(...stimTrials(r, 'practice', 0, i + 1, practice.length)));
    timeline.push(info(T.practiceDone));
  }

  // main blocks
  scheme.blocks.forEach((b, bi) => {
    const blockIdx = bi + 1;
    const rows = jsPsych.randomization.shuffle(manifest.filter(r => r.set === b.set && r.condition === b.condition));
    timeline.push(info(`<h2>${T.blockIntro(blockIdx)}</h2><div class="cond-box">${T.condIntro[b.condition]}</div>`, T.start));
    rows.forEach((r, i) => {
      timeline.push(...stimTrials(r, 'main', blockIdx, i + 1, rows.length));
      if (blockIdx === CONFIG.ATTENTION_CHECK_BLOCK && i === Math.floor(rows.length / 2) - 1) {
        const target = CONFIG.CLASSES[CONFIG.CLASSES.length - 1];
        timeline.push({type: jsPsychHtmlButtonResponse, stimulus: `<p class="q">${T.attention(classLabel(target))}</p>`,
          choices: labels, button_html: btn, data: {phase: 'attention_check', block: blockIdx},
          on_finish: (d) => { d.attention_pass = CONFIG.CLASSES[d.response] === target; }});
      }
    });
    // after-block measures
    const manipQs = [{prompt: T.manipQ, options: T.manipOpts, name: 'manip_condition', required: true}];
    if (b.condition === 'K2') manipQs.push({prompt: T.heatQ, options: T.heatOpts, name: 'manip_heatmap', required: true});
    timeline.push({type: jsPsychSurveyMultiChoice, questions: manipQs, data: {phase: 'manipulation_check', block: blockIdx, condition: b.condition},
      on_finish: (d) => { d.manip_correct = d.response.manip_condition === T.manipOpts[['K1', 'K2', 'K3'].indexOf(b.condition)];
                          if (b.condition === 'K2') d.heatmap_correct = d.response.manip_heatmap === T.heatOpts[0]; }});
    timeline.push({type: jsPsychSurveyLikert, preamble: `<h3>${T.trustTitle}</h3>`, data: {phase: 'trust', block: blockIdx, condition: b.condition},
      questions: T.trust.map((q, i) => ({prompt: q, labels: likert7, required: true, name: `trust_${i + 1}`}))});
    if (b.condition !== 'K1') timeline.push({type: jsPsychSurveyLikert, preamble: `<h3>${T.esTitle}</h3>`,
      data: {phase: 'explanation_satisfaction', block: blockIdx, condition: b.condition},
      questions: T.es.map((q, i) => ({prompt: q, labels: likert7, required: true, name: `es_${i + 1}`}))});
    T.tlx.forEach(([name, q], i) => timeline.push({type: jsPsychHtmlSliderResponse,
      stimulus: `<h3>${T.tlxTitle}</h3><p class="q"><b>${name}</b><br>${q}</p>`, labels: T.tlxLabels,
      min: 0, max: 100, step: 5, slider_start: 50, require_movement: true, button_label: T.next,
      data: {phase: 'tlx', block: blockIdx, condition: b.condition, tlx_item: i + 1}}));
  });

  // end questions
  timeline.push({type: jsPsychSurveyMultiChoice, data: {phase: 'preference'},
    questions: [{prompt: T.prefQ, options: T.prefOpts, name: 'preferred', required: true}]});
  timeline.push({type: jsPsychSurveyText, data: {phase: 'open_questions'},
    questions: [{prompt: T.open1, name: 'not_follow_reason', rows: 4, required: false},
                {prompt: T.open2, name: 'comments', rows: 3, required: false}]});

  // build summary tables and save
  timeline.push({type: jsPsychCallFunction, async: true, data: {phase: 'save'},
    func: (done) => {
      const out = buildTables(jsPsych, {pid, group, lang});
      const payload = {raw: jsPsych.data.get().values(), ...out};
      const finish = (mode) => done({save_mode: mode, trials_json: JSON.stringify(out.trials), blocks_json: JSON.stringify(out.blocks),
                                     participant_json: JSON.stringify(out.participant)});
      if (PREVIEW) { window.__previewBlocks = out.blocks; finish('preview'); return; }
      if (usingJatos) {
        jatos.submitResultData(JSON.stringify(payload)).then(() => finish('jatos')).catch(() => { downloadAll(jsPsych, out, pid); finish('jatos_failed_local'); });
      } else if (CONFIG.SAVE_URL) {
        window.__saveMode = 'sheets';
        postWithRetry({token: CONFIG.SAVE_TOKEN, pid, ...payload}, 3)
          .then(() => finish('sheets'))
          .catch((e) => { console.error(e); window.__saveMode = 'sheets_failed';
            try { localStorage.setItem('xai_unsent_' + pid, JSON.stringify(payload)); } catch (_) {}
            downloadAll(jsPsych, out, pid); finish('sheets_failed_local'); });
      } else { downloadAll(jsPsych, out, pid); finish('local'); }
    }});
  timeline.push({type: jsPsychHtmlButtonResponse, stimulus: () => T.debrief + (PREVIEW ? previewSummary(lang) : `<p>${usingJatos || window.__saveMode === 'sheets' ? T.saved : (window.__saveMode === 'sheets_failed' ? T.saveFailed : T.savedLocal)}</p>`),
    choices: [], response_ends_trial: false, data: {phase: 'debrief'},
    on_load: () => { if (usingJatos) setTimeout(() => jatos.endStudy(), 4000); }});

  jsPsych.run(timeline);
}

function previewSummary(lang) {
  const b = window.__previewBlocks || [];
  const pct = (x) => x === null || x === undefined ? '–' : Math.round(x * 100) + '%';
  const names = lang === 'id' ? {K1: 'Tanpa penjelasan', K2: 'Peta warna', K3: 'Kalimat alasan'} : {K1: 'No explanation', K2: 'Colour map', K3: 'Sentence'};
  const head = lang === 'id' ? ['Bagian', 'Kondisi', 'Keputusan benar', 'Ikut AI saat AI benar', 'Menolak AI saat AI salah']
                             : ['Part', 'Condition', 'Correct decisions', 'Followed AI when right', 'Rejected AI when wrong'];
  const rows = b.map(r => `<tr><td>${r.block}</td><td>${names[r.condition]}</td><td>${pct(r.accuracy)}</td><td>${pct(r.rair)}</td><td>${pct(r.rsr)}</td></tr>`).join('');
  return `<p>${lang === 'id' ? 'Mode pratinjau: data tidak disimpan. Ringkasan Anda:' : 'Preview mode: data not saved. Your summary:'}</p>
    <table class="sum"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
    <p class="progress-note">${lang === 'id' ? '"–" berarti tidak ada kasus seperti itu pada bagian tersebut.' : '"–" means no such case in that part.'}</p>`;
}

function buildTables(jsPsych, meta) {
  const d = jsPsych.data.get();
  const main = d.filter({phase: 'main'}).values();
  const trials = [];
  const key = (r) => `${r.block}|${r.stim_id}`;
  const byKey = {};
  main.forEach(r => { (byKey[key(r)] = byKey[key(r)] || {})[r.step] = r; });
  Object.values(byKey).forEach(g => {
    const i = g.initial, f = g.final, c = g.confidence; if (!i || !f) return;
    trials.push({participant_id: meta.pid, group: meta.group, lang: meta.lang, block: i.block, condition: i.condition, set: i.set,
      stim_id: i.stim_id, trial_in_block: i.trial_in_block, true_class: i.true_class, ai_pred: i.ai_pred, ai_conf: i.ai_conf,
      ai_correct: i.ai_correct, initial_response: i.response_class, initial_correct: i.correct, initial_rt: i.rt,
      final_response: f.response_class, final_correct: f.correct, final_rt: f.rt, confidence: c ? c.confidence : null,
      followed_ai: f.response_class === i.ai_pred, switched: f.response_class !== i.response_class,
      // appropriate reliance components (Schemmer et al., 2023)
      rair_case: !i.correct && i.ai_correct, rair_hit: !i.correct && i.ai_correct && f.response_class === i.ai_pred,
      rsr_case: i.correct && !i.ai_correct, rsr_hit: i.correct && !i.ai_correct && f.response_class === i.response_class,
      too_fast: f.rt < CONFIG.MIN_RT_MS});
  });
  const mean = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
  const blocks = [];
  [1, 2, 3].forEach(b => {
    const t = trials.filter(r => r.block === b); if (!t.length) return;
    const trust = d.filter({phase: 'trust', block: b}).values()[0];
    const es = d.filter({phase: 'explanation_satisfaction', block: b}).values()[0];
    const tlx = d.filter({phase: 'tlx', block: b}).values();
    const manip = d.filter({phase: 'manipulation_check', block: b}).values()[0];
    const likertMean = (x) => x ? mean(Object.values(x.response).map(v => v + 1)) : null;
    const rc = t.filter(r => r.rair_case), sc = t.filter(r => r.rsr_case);
    blocks.push({participant_id: meta.pid, group: meta.group, lang: meta.lang, block: b, condition: t[0].condition, set: t[0].set,
      accuracy: mean(t.map(r => +r.final_correct)), initial_accuracy: mean(t.map(r => +r.initial_correct)),
      rair: rc.length ? mean(rc.map(r => +r.rair_hit)) : null, n_rair_cases: rc.length,
      rsr: sc.length ? mean(sc.map(r => +r.rsr_hit)) : null, n_rsr_cases: sc.length,
      agreement_with_ai: mean(t.map(r => +r.followed_ai)), mean_confidence: mean(t.map(r => r.confidence)),
      mean_final_rt: mean(t.map(r => r.final_rt)), n_too_fast: t.filter(r => r.too_fast).length,
      trust_mean_raw: likertMean(trust), trust_items: trust ? JSON.stringify(Object.fromEntries(Object.entries(trust.response).map(([k, v]) => [k, v + 1]))) : '',
      es_mean: likertMean(es), es_items: es ? JSON.stringify(Object.fromEntries(Object.entries(es.response).map(([k, v]) => [k, v + 1]))) : '',
      tlx_raw: tlx.length ? mean(tlx.map(x => Number(x.response))) : null,
      manip_correct: manip ? manip.manip_correct : null, heatmap_correct: manip && 'heatmap_correct' in manip ? manip.heatmap_correct : null});
  });
  const one = (ph) => (d.filter({phase: ph}).values()[0] || {}).response || {};
  const att = d.filter({phase: 'attention_check'}).values()[0];
  const participant = {participant_id: meta.pid, group: meta.group, lang: meta.lang, ...one('demographics'), ...one('demographics_text'),
    ...Object.fromEntries(Object.entries(one('ai_literacy')).map(([k, v]) => [k, v + 1])),
    ...Object.fromEntries(Object.entries(one('trust_propensity')).map(([k, v]) => [k, v + 1])),
    ...one('preference'), ...one('open_questions'), attention_pass: att ? att.attention_pass : null,
    total_time_min: Math.round(jsPsych.getTotalTime() / 600) / 100};
  return {trials, blocks, participant: [participant]};
}

async function postWithRetry(body, tries) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(CONFIG.SAVE_URL, {method: 'POST', body: JSON.stringify(body), headers: {'Content-Type': 'text/plain;charset=utf-8'}});
      const j = await r.json();
      if (j.ok) return j;
      throw new Error(j.error || 'save failed');
    } catch (e) { if (i === tries - 1) throw e; await new Promise(res => setTimeout(res, 1500 * (i + 1))); }
  }
}

function downloadAll(jsPsych, out, pid) {
  const toCsv = (rows) => Papa.unparse(rows);
  const save = (name, text) => { const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], {type: 'text/csv'})); a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
  save(`${pid}_trials.csv`, toCsv(out.trials));
  save(`${pid}_blocks.csv`, toCsv(out.blocks));
  save(`${pid}_participant.csv`, toCsv(out.participant));
  save(`${pid}_raw.csv`, jsPsych.data.get().csv());
}

// language chooser
window.addEventListener('DOMContentLoaded', () => {
  const box = document.getElementById('lang-buttons');
  const pre = params.get('lang');
  if (pre && TEXTS[pre]) return startExperiment(pre).catch(showError);
  CONFIG.LANGUAGES.filter(l => TEXTS[l]).forEach(l => {
    const b = document.createElement('button'); b.className = 'jspsych-btn choice-btn'; b.textContent = TEXTS[l].langName;
    b.onclick = () => startExperiment(l).catch(showError); box.appendChild(b);
  });
});
function showError(e) { console.error(e); document.body.innerHTML = `<p style="color:#b00;padding:2em">Error: ${e.message}</p>`; }
