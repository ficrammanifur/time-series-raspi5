/* ═══════════════════════════════════════════════════════════
   TaniPintar — Dashboard Monitoring Bawang Brebes
   v1.3 — Sesuai worker.js asli (/analyze-photo + /chat)
   ═══════════════════════════════════════════════════════════ */

const API_BASE = 'https://ficram-chat-api.ficramm.workers.dev';

const ENDPOINT_ANALYZE = `${API_BASE}/analyze-photo`;
const ENDPOINT_CHAT    = `${API_BASE}/chat`;

const LS_KEYS = { PLOTS:'tp_plots', CHAT:'tp_chat', INSIGHT:'tp_insight', TREND:'tp_trend' };
const CACHE_VERSION = 2;

const PHASES = [
  { id:1, name:'Awal Tumbuh',      start:0,  end:10 },
  { id:2, name:'Vegetatif',        start:11, end:25 },
  { id:3, name:'Pembentukan Umbi', start:26, end:40 },
  { id:4, name:'Pengisian Umbi',   start:41, end:50 },
  { id:5, name:'Siap Panen',       start:51, end:65 },
];
const PANEN_MAX = 65;

// ─── MOCK PETAK ───────────────────────────────────────────
function daysAgoISO(n){ const d=new Date(); d.setDate(d.getDate()-n); return d.toISOString().slice(0,10); }
const MOCK_PLOTS = [
  { id:'A-1', name:'A-1', plantingDate:daysAgoISO(5),  status:'Sehat',           note:'Tanaman muda, penyiraman rutin.' },
  { id:'A-2', name:'A-2', plantingDate:daysAgoISO(18), status:'Sehat',           note:'Daun hijau segar, pertumbuhan seragam.' },
  { id:'A-3', name:'A-3', plantingDate:daysAgoISO(30), status:'Perlu Perhatian', note:'Beberapa daun menguning, cek kelembapan.' },
  { id:'B-1', name:'B-1', plantingDate:daysAgoISO(42), status:'Sehat',           note:'Umbi mulai mengisi, jaga air.' },
  { id:'B-2', name:'B-2', plantingDate:daysAgoISO(56), status:'Sehat',           note:'Siap panen minggu ini.' },
  { id:'B-3', name:'B-3', plantingDate:daysAgoISO(22), status:'Waspada',         note:'Ada bercak, waspada trotol.' },
];

// ─── STATE ────────────────────────────────────────────────
let plots = [];
let editingPlotId = null;
let activeChatPlot = null;
let chatHistory = [];
let trendData = [];
let lastAnalysis = null;

// ─── HELPERS ──────────────────────────────────────────────
const $ = (s)=>document.querySelector(s);
const $$ = (s)=>document.querySelectorAll(s);
const today = ()=> new Date();

function calcHST(plantingDate){
  const p = new Date(plantingDate+'T00:00:00');
  return Math.max(0, Math.floor((today()-p)/(1000*60*60*24)));
}
function getPhase(hst){
  for (const f of PHASES) if (hst>=f.start && hst<=f.end) return f;
  return hst>PANEN_MAX ? PHASES[4] : PHASES[0];
}
function estPanen(plantingDate){
  const p = new Date(plantingDate+'T00:00:00'); p.setDate(p.getDate()+PANEN_MAX); return p;
}
function fmtDate(d){ return d.toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}); }
function statusMeta(s){
  return {
    'Sehat':          {dot:'bg-green-500',  chip:'bg-green-100 text-green-700'},
    'Perlu Perhatian':{dot:'bg-yellow-500', chip:'bg-yellow-100 text-yellow-700'},
    'Waspada':        {dot:'bg-red-500',    chip:'bg-red-100 text-red-700'},
  }[s] || {dot:'bg-earth-400', chip:'bg-earth-100 text-earth-700'};
}
function hstBadge(hst){
  if (hst>PANEN_MAX) return {txt:'Lewat panen', cls:'bg-red-100 text-red-700'};
  const left = PANEN_MAX-hst;
  if (left<=7)  return {txt:`Siap panen (${left}h)`, cls:'bg-red-100 text-red-700'};
  if (left<=15) return {txt:'Mendekati panen', cls:'bg-yellow-100 text-yellow-700'};
  return {txt:`${left} hari lagi`, cls:'bg-agro-100 text-agro-700'};
}
function escapeHtml(s){ return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

// ─── HASH RINGKAS UNTUK INVALIDASI CACHE ─────────────────
function plotsHash(list){
  const sig = list
    .map(p => `${p.id}|${p.plantingDate}|${p.status}`)
    .sort()
    .join(';');
  let h = 0;
  for (let i = 0; i < sig.length; i++){
    h = ((h << 5) - h + sig.charCodeAt(i)) | 0;
  }
  return `${list.length}_${(h >>> 0).toString(36)}`;
}

// ─── MIGRASI CACHE LAMA ───────────────────────────────────
function migrateCache(){
  const v = Number(localStorage.getItem('tp_cache_ver') || 1);
  if (v < CACHE_VERSION){
    localStorage.removeItem(LS_KEYS.INSIGHT);
    localStorage.setItem('tp_cache_ver', CACHE_VERSION);
  }
}

// ═══════════════════════════════════════════════════════════
// ADAPTER
// ═══════════════════════════════════════════════════════════
const DataAdapter = {
  async fetchPlots(){
    // TODO Altare: return (await fetch('https://sg-sgp06.altare.global:26028/plots')).json();
    const raw = localStorage.getItem(LS_KEYS.PLOTS);
    return raw ? JSON.parse(raw) : structuredClone(MOCK_PLOTS);
  },
  async savePlots(list){
    localStorage.setItem(LS_KEYS.PLOTS, JSON.stringify(list));
    // TODO Altare: POST /plots
  },
  async fetchWeather(){
    return { temp:29, desc:'Cerah berawan' };
  },
};

// ═══════════════════════════════════════════════════════════
// HEADER
// ═══════════════════════════════════════════════════════════
async function renderHeader(){
  $('#header-date').textContent = today().toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short'});
  try{
    const w = await DataAdapter.fetchWeather();
    $('#header-weather').textContent = `${w.temp}°C · ${w.desc}`;
  }catch{ $('#header-weather').textContent = '—'; }
}

// ═══════════════════════════════════════════════════════════
// STATS
// ═══════════════════════════════════════════════════════════
function renderStats(){
  const total = plots.length;
  const avg = total ? Math.round(plots.reduce((s,p)=>s+calcHST(p.plantingDate),0)/total) : 0;
  const ready = plots.filter(p=>{
    const hst = calcHST(p.plantingDate);
    return hst>=44 && hst<=PANEN_MAX;
  }).length;
  $('#stat-total').textContent = total;
  $('#stat-avg-hst').textContent = avg;
  $('#stat-ready').textContent = ready;
}

// ═══════════════════════════════════════════════════════════
// TIMELINE
// ═══════════════════════════════════════════════════════════
function renderTimeline(){
  const container = $('#timeline-phases');
  if (!plots.length){
    container.innerHTML = '<div class="text-xs text-earth-400 py-1">Belum ada petak</div>';
    $('#timeline-progress').style.width = '0%';
    $('#timeline-active-label').textContent = '—';
    return;
  }
  const avg = plots.reduce((s,p)=>s+calcHST(p.plantingDate),0)/plots.length;
  const active = getPhase(Math.round(avg));
  $('#timeline-progress').style.width = Math.min(100,(avg/PANEN_MAX)*100)+'%';
  $('#timeline-active-label').textContent = `Rata² Fase ${active.id}`;
  container.innerHTML = PHASES.map(f=>{
    const isActive = f.id===active.id;
    return `<div class="flex flex-col items-center" style="width:20%">
      <div class="phase-dot ${isActive?'active':''} w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${isActive?'bg-agro-500 text-white':'bg-agro-100 text-agro-700'}">${f.id}</div>
    </div>`;
  }).join('');
}

// ═══════════════════════════════════════════════════════════
// DAFTAR PETAK
// ═══════════════════════════════════════════════════════════
function renderPlots(){
  const list = $('#plot-list');
  if (!plots.length){
    list.innerHTML = `<div class="text-center py-8 text-earth-400 text-sm">Belum ada petak. Tekan "Tambah Petak".</div>`;
    return;
  }
  list.innerHTML = plots.map(p=>{
    const hst = calcHST(p.plantingDate);
    const phase = getPhase(hst);
    const panen = estPanen(p.plantingDate);
    const sm = statusMeta(p.status);
    const badge = hstBadge(hst);
    const pct = Math.min(100, Math.round((hst/PANEN_MAX)*100));
    return `
    <div class="bg-white rounded-xl p-3 shadow-sm border border-agro-100">
      <div class="flex items-start justify-between gap-2 mb-2">
        <div class="flex items-center gap-2 min-w-0">
          <div class="w-2.5 h-2.5 rounded-full ${sm.dot} shrink-0"></div>
          <div class="min-w-0">
            <div class="font-bold text-earth-800 text-sm truncate">Petak ${p.name}</div>
            <div class="text-[10px] text-earth-500">${hst} HST · Fase ${phase.id} · ${phase.name}</div>
          </div>
        </div>
        <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${badge.cls}">${badge.txt}</span>
      </div>

      <div class="h-2 bg-agro-100 rounded-full overflow-hidden mb-2">
        <div class="h-full bg-gradient-to-r from-agro-400 to-agro-600" style="width:${pct}%"></div>
      </div>

      <div class="grid grid-cols-2 gap-2 text-[11px] mb-2">
        <div><span class="text-earth-400">Tanam:</span> <span class="font-semibold text-earth-700">${fmtDate(new Date(p.plantingDate+'T00:00:00'))}</span></div>
        <div><span class="text-earth-400">Panen:</span> <span class="font-semibold text-earth-700">${fmtDate(panen)}</span></div>
      </div>

      <div class="text-[11px] text-earth-600 italic mb-2 leading-snug line-clamp-2">"${escapeHtml(p.note)||'—'}"</div>

      <div class="flex gap-2">
        <button class="btn-chat flex-1 flex items-center justify-center gap-1 text-[11px] font-semibold bg-agro-50 text-agro-700 border border-agro-200 py-1.5 rounded-lg active:scale-95" data-plot="${p.id}">
          <svg class="icon"><use href="#i-chat"/></svg> Tanya
        </button>
        <button class="btn-edit flex-1 flex items-center justify-center gap-1 text-[11px] font-semibold bg-earth-50 text-earth-700 border border-earth-200 py-1.5 rounded-lg active:scale-95" data-plot="${p.id}">
          <svg class="icon"><use href="#i-edit"/></svg> Edit
        </button>
        <button class="btn-del text-[11px] font-semibold bg-red-50 text-red-600 border border-red-200 px-2 py-1.5 rounded-lg active:scale-95" data-plot="${p.id}" aria-label="Hapus">
          <svg class="icon"><use href="#i-trash"/></svg>
        </button>
      </div>
    </div>`;
  }).join('');

  list.querySelectorAll('.btn-chat').forEach(b=>b.onclick=()=>openChat(b.dataset.plot));
  list.querySelectorAll('.btn-edit').forEach(b=>b.onclick=()=>openPlotModal(b.dataset.plot));
  list.querySelectorAll('.btn-del').forEach(b=>b.onclick=()=>deletePlot(b.dataset.plot));
}

// ═══════════════════════════════════════════════════════════
// SPARKLINE SVG
// ═══════════════════════════════════════════════════════════
function generateTrend(){
  const raw = localStorage.getItem(LS_KEYS.TREND);
  if (raw){
    try{
      const parsed = JSON.parse(raw);
      if (parsed.date === today().toISOString().slice(0,10)) return parsed.data;
    }catch{}
  }
  const labels=[], data=[];
  const base=78;
  for (let i=6;i>=0;i--){
    const d=new Date(); d.setDate(d.getDate()-i);
    labels.push(d.toLocaleDateString('id-ID',{day:'numeric',month:'short'}));
    data.push(Math.max(40, Math.min(100, base + Math.round(Math.sin(i)*6 + (Math.random()*8-4)))));
  }
  const out = {date:today().toISOString().slice(0,10), data:{labels, data}};
  localStorage.setItem(LS_KEYS.TREND, JSON.stringify(out));
  return out.data;
}
function renderSparkline(){
  const t = generateTrend();
  trendData = t;
  const svg = $('#sparkline');
  const W=320, H=80, PAD=6;
  const vals = t.data;
  const min = Math.min(...vals)-5;
  const max = Math.max(...vals)+5;
  const stepX = (W-PAD*2)/(vals.length-1);
  const scaleY = v => H-PAD - ((v-min)/(max-min||1))*(H-PAD*2);
  const pts = vals.map((v,i)=>({x:PAD+i*stepX, y:scaleY(v), v}));

  const areaPath = `M${pts[0].x},${H-PAD} ` +
    pts.map(p=>`L${p.x},${p.y}`).join(' ') +
    ` L${pts[pts.length-1].x},${H-PAD} Z`;

  let linePath = `M${pts[0].x},${pts[0].y}`;
  for (let i=1;i<pts.length;i++){
    const prev=pts[i-1], cur=pts[i];
    const cx=(prev.x+cur.x)/2;
    linePath += ` C${cx},${prev.y} ${cx},${cur.y} ${cur.x},${cur.y}`;
  }

  const last = pts[pts.length-1];

  svg.innerHTML = `
    <defs>
      <linearGradient id="spark-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3a8f3a" stop-opacity=".28"/>
        <stop offset="100%" stop-color="#3a8f3a" stop-opacity="0"/>
      </linearGradient>
    </defs>
    ${[0.25,0.5,0.75].map(r=>`<line x1="${PAD}" x2="${W-PAD}" y1="${PAD+ (H-PAD*2)*r}" y2="${PAD+(H-PAD*2)*r}" stroke="#dcefdc" stroke-width="1"/>`).join('')}
    <path d="${areaPath}" fill="url(#spark-grad)"/>
    <path d="${linePath}" fill="none" stroke="#3a8f3a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    ${pts.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="2.5" fill="#2d6a4f"/>`).join('')}
    <circle cx="${last.x}" cy="${last.y}" r="4.5" fill="#2d6a4f" stroke="#fff" stroke-width="2"/>
    <text x="${last.x-2}" y="${Math.max(10,last.y-8)}" text-anchor="end" font-size="9" fill="#2d6a4f" font-weight="700">${last.v}</text>
  `;

  $('#spark-labels').innerHTML = t.labels.map((l,i)=>{
    const show = i===0 || i===3 || i===6;
    return `<span class="flex-1 text-center ${show?'':'opacity-0'}">${show?l:''}</span>`;
  }).join('');

  const avg = Math.round(vals.reduce((a,b)=>a+b,0)/vals.length);
  const diff = vals[vals.length-1]-vals[0];
  const arrow = diff>=0 ? '+' : '';
  $('#trend-summary').innerHTML = `Rata-rata <b>${avg}</b> · perubahan 7 hari <b>${arrow}${diff}</b> poin`;
}

// ═══════════════════════════════════════════════════════════
// INSIGHT AI
// ═══════════════════════════════════════════════════════════
async function loadInsight(){
  const statusEl = $('#ai-status');
  const todayKey = today().toISOString().slice(0,10);
  const sig = plotsHash(plots);
  const cacheKey = `${todayKey}#${sig}`;

  const cached = localStorage.getItem(LS_KEYS.INSIGHT);
  if (cached){
    try{
      const obj = JSON.parse(cached);
      if (obj.key === cacheKey){
        renderInsightText(obj.text);
        statusEl.textContent = 'cache';
        statusEl.className = 'ml-auto text-[10px] bg-white/20 px-2 py-0.5 rounded-full';
        return;
      }
    }catch{}
  }

  if (!plots.length){
    renderInsightText('Belum ada petak untuk dianalisis. Tambahkan petak dulu ya.');
    statusEl.textContent = 'kosong';
    statusEl.className = 'ml-auto text-[10px] bg-white/20 px-2 py-0.5 rounded-full';
    return;
  }

  statusEl.textContent = 'memuat';
  statusEl.className = 'ml-auto text-[10px] bg-white/20 px-2 py-0.5 rounded-full';

  try{
    const summary = plots.map(p=>{
      const hst = calcHST(p.plantingDate);
      return `- Petak ${p.name}: ${hst} HST, Fase ${getPhase(hst).id}, status ${p.status}, catatan: ${p.note || '-'}`;
    }).join('\n');

    const prompt = `Data petak petani SAAT INI (hanya ini yang ada, jangan menyebut petak lain):\n${summary}\n\nBerikan 1 insight singkat (maks 3 kalimat) dalam bahasa petani yang ramah. Fokus HANYA pada petak di atas. Kalau hanya ada 1 petak, cukup bahas petak itu. Jangan mengarang nama petak yang tidak ada di daftar.`;

    const resp = await fetch(ENDPOINT_CHAT,{
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        message: prompt,
        context: '',
        history: []
      }),
      signal: AbortSignal.timeout(8000)
    });
    if (!resp.ok) throw new Error('HTTP '+resp.status);
    const data = await resp.json();
    let text = data.reply || data.text || data.message || '';

    text = sanitizeInsight(text, plots);
    if (!text) throw new Error('empty');

    renderInsightText(text);
    statusEl.textContent = 'AI live';
    statusEl.className = 'ml-auto text-[10px] bg-white/20 px-2 py-0.5 rounded-full';
    localStorage.setItem(LS_KEYS.INSIGHT, JSON.stringify({ key: cacheKey, text }));
  }catch(e){
    renderInsightText(fallbackInsight());
    statusEl.textContent = 'offline';
    statusEl.className = 'ml-auto text-[10px] bg-yellow-400/30 px-2 py-0.5 rounded-full';
  }
}

function sanitizeInsight(text, list){
  if (!text) return '';
  const validAll = new Set();
  list.forEach(p => { validAll.add(p.name); validAll.add(p.id); });

  const parts = text.split(/(?<=[.!?])\s+/);
  const kept = parts.filter(s=>{
    const matches = s.matchAll(/petak\s+([A-Za-z0-9\-]+)/gi);
    for (const m of matches){
      const name = m[1];
      if (!validAll.has(name)) return false;
    }
    return true;
  });
  return kept.join(' ').trim();
}

function renderInsightText(txt){
  const el = $('#ai-insight');
  el.textContent = txt;
  el.classList.remove('skeleton','text-transparent');
  el.classList.add('opacity-95');
}

function fallbackInsight(){
  if (!plots.length) return 'Belum ada petak untuk dianalisis. Tambahkan petak dulu ya.';

  if (plots.length === 1){
    const t = plots[0];
    const hst = calcHST(t.plantingDate);
    const ph = getPhase(hst);
    if (t.status === 'Waspada')
      return `Petak ${t.name} (${hst} HST) berstatus waspada. Segera cek daun bagian bawah untuk bercak trotol atau ulat, dan kurangi kelembapan berlebih.`;
    if (t.status === 'Perlu Perhatian')
      return `Petak ${t.name} (${hst} HST, Fase ${ph.id}) perlu perhatian. Cek kelembapan tanah dan pastikan drainase lancar, terutama kalau daun menguning.`;
    return `Petak ${t.name} di Fase ${ph.id} (${hst} HST) terpantau sehat. Jaga penyiraman rutin pagi hari dan pantau cuaca.`;
  }

  const rank = {'Sehat':0,'Perlu Perhatian':1,'Waspada':2};
  const sorted = [...plots].sort((a,b)=> rank[b.status]-rank[a.status]);
  const t = sorted[0];
  const hst = calcHST(t.plantingDate);
  if (t.status === 'Waspada')
    return `Petak ${t.name} (${hst} HST) berstatus waspada. Cek daun bagian bawah untuk bercak trotol atau ulat, kurangi kelembapan berlebih.`;
  if (t.status === 'Perlu Perhatian')
    return `Petak ${t.name} (${hst} HST) perlu perhatian. Cek kelembapan tanah dan drainase. Daun menguning bisa tanda kurang nitrogen ringan.`;
  return `Semua petak terpantau sehat. Petak ${t.name} di Fase ${getPhase(hst).id} (${hst} HST) — jaga penyiraman pagi dan pantau cuaca.`;
}

// ═══════════════════════════════════════════════════════════
// KAMERA + KOMPRES + ANALISIS AI
// ═══════════════════════════════════════════════════════════
let camStream = null;
let camFacing = 'environment';
let capturedBlob = null;
let capturedHST = null;

function openCameraModal(){
  $('#camera-modal').classList.remove('hidden');
  $('#camera-modal').classList.add('flex');
  resetCameraUI();
}
function closeCameraModal(){
  stopCameraStream();
  $('#camera-modal').classList.add('hidden');
  $('#camera-modal').classList.remove('flex');
  resetCameraUI();
}
function resetCameraUI(){
  stopCameraStream();
  capturedBlob = null;
  capturedHST = null;
  $('#video-preview').classList.add('hidden');
  $('#photo-preview').classList.add('hidden');
  $('#camera-empty').classList.remove('hidden');
  $('#camera-loading').classList.add('hidden');
  $('#camera-actions').classList.remove('hidden');
  $('#camera-capture').classList.add('hidden');
  $('#camera-capture').classList.remove('grid');
  $('#camera-submit').classList.add('hidden');
  const inp = $('#input-plant-date');
  if (inp) inp.value = '';
}
function stopCameraStream(){
  if (camStream){ camStream.getTracks().forEach(t=>t.stop()); camStream = null; }
}

async function startCameraStream(){
  try{
    stopCameraStream();
    camStream = await navigator.mediaDevices.getUserMedia({
      video:{ facingMode: camFacing, width:{ideal:1280}, height:{ideal:720} },
      audio:false
    });
    const v = $('#video-preview');
    v.srcObject = camStream;
    v.classList.remove('hidden');
    $('#photo-preview').classList.add('hidden');
    $('#camera-empty').classList.add('hidden');
    $('#camera-actions').classList.add('hidden');
    $('#camera-capture').classList.remove('hidden');
    $('#camera-capture').classList.add('grid');
    $('#camera-submit').classList.add('hidden');
  }catch(err){
    console.warn('Kamera gagal:', err);
    $('#file-input').click();
  }
}

function snapPhoto(){
  const v = $('#video-preview');
  if (!v.videoWidth) return;
  const canvas = document.createElement('canvas');
  canvas.width = v.videoWidth;
  canvas.height = v.videoHeight;
  canvas.getContext('2d').drawImage(v,0,0);
  canvas.toBlob(blob=>{
    capturedBlob = blob;
    showPreviewFromBlob(blob);
    stopCameraStream();
    $('#camera-capture').classList.add('hidden');
    $('#camera-capture').classList.remove('grid');
    $('#camera-submit').classList.remove('hidden');
  }, 'image/jpeg', 0.9);
}

function showPreviewFromBlob(blob){
  const url = URL.createObjectURL(blob);
  const img = $('#photo-preview');
  img.src = url;
  img.classList.remove('hidden');
  $('#video-preview').classList.add('hidden');
  $('#camera-empty').classList.add('hidden');
}

function compressImage(blob){
  return new Promise((resolve,reject)=>{
    const img = new Image();
    img.onload = ()=>{
      const MAX = 800;
      let w = img.width, h = img.height;
      if (w > MAX){ h = Math.round(h * MAX / w); w = MAX; }
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img,0,0,w,h);
      canvas.toBlob(b=> b ? resolve(b) : reject(new Error('toBlob failed')), 'image/jpeg', 0.75);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(blob);
  });
}

function blobToBase64(blob){
  return new Promise((resolve,reject)=>{
    const r = new FileReader();
    r.onload = ()=> resolve(r.result.split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

async function analyzePhoto(){
  if (!capturedBlob) return;
  $('#camera-loading').classList.remove('hidden');

  const dateInput = $('#input-plant-date')?.value;
  if (dateInput){
    const d = new Date(dateInput + 'T00:00:00');
    capturedHST = Math.max(0, Math.floor((new Date() - d) / (1000*60*60*24)));
  } else {
    capturedHST = null;
  }

  try{
    const compressed = await compressImage(capturedBlob);
    const base64 = await blobToBase64(compressed);

    const resp = await fetch(ENDPOINT_ANALYZE, {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        image_base64: base64,
        hst: capturedHST,
        note: ''
      }),
      signal: AbortSignal.timeout(45000)
    });
    if (!resp.ok) throw new Error('HTTP '+resp.status);
    const data = await resp.json();
    const parsed = parseAnalysis(data);
    lastAnalysis = parsed;
    closeCameraModal();
    showResult(parsed, compressed);
  }catch(err){
    console.warn('Analisis gagal:', err);
    $('#camera-loading').classList.add('hidden');
    alert('Gagal menganalisis. Cek koneksi internet lalu coba lagi.');
  }
}

/**
 * Parser: menerima format worker kamu { status, prediction, advice }.
 * Juga fallback ke format lama /analyze-onion { fase_ke, ... }.
 */
function parseAnalysis(data){
  // FORMAT UTAMA: { prediction:{...}, advice }
  if (data.prediction && data.prediction.predicted_label){
    const p = data.prediction;
    const hstNow = capturedHST || estimateHSTFromPhase(p.phase_number, p.hst_range);
    const sisa = Math.max(0, PANEN_MAX - hstNow);
    const scoreNote = (()=>{
      const v = p.scores?.Vegetative ?? 0;
      const b = p.scores?.['Bulb Dev.'] ?? 0;
      if (Math.abs(v-b) < 0.15) return ' Model mencatat skor Vegetative & Bulb Dev. berdekatan — tanaman sedang di masa transisi fase.';
      return '';
    })();

    const kondisi = p.confidence >= 0.85 ? 'Sehat'
                  : p.confidence >= 0.6  ? 'Perlu Perhatian'
                  : 'Waspada';

    const saran = extractSuggestions(data.advice);

    return {
      fase_ke: p.phase_number,
      nama_fase: p.phase_name_id,
      estimasi_hst: `${p.hst_range}${capturedHST ? ` · input ${capturedHST} HST` : ''}`,
      estimasi_panen_hari_ini: `± ${sisa} hari lagi (panen 55–65 HST)`,
      kondisi_tanaman: kondisi,
      diagnosis_singkat: `Terdeteksi ${p.phase_name_id} dengan keyakinan ${(p.confidence*100).toFixed(1)}%.${scoreNote}`,
      saran_tindakan: saran.length ? saran : [
        'Lanjutkan perawatan rutin sesuai fase.',
        'Cek kelembapan tanah dan drainase bedengan.',
        'Pantau tanda hama/bercak pada daun bagian bawah.'
      ],
      pesan_ramah: 'Hasil analisis dari Raspberry Pi + Gemini. Mau tanya lebih lanjut? Tekan tombol chat di bawah.',
      _raw: data
    };
  }

  // FORMAT LAMA: { fase_ke, ... }
  if (data.fase_ke) return data;

  // FORMAT dibungkus { reply: "{...}" }
  const raw = data.reply || data.text || data.message;
  if (typeof raw === 'string'){
    try{
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) return JSON.parse(match[0]);
    }catch{}
  }

  // Fallback
  return {
    fase_ke: 3,
    nama_fase: 'Fase 3 - Pembentukan Umbi',
    estimasi_hst: '26 - 40 HST',
    estimasi_panen_hari_ini: '± 30 hari lagi',
    kondisi_tanaman: 'Perlu Perhatian',
    diagnosis_singkat: 'Analisis tidak dapat diselesaikan sepenuhnya.',
    saran_tindakan: ['Coba foto ulang dengan pencahayaan cukup.', 'Pastikan koneksi internet stabil.'],
    pesan_ramah: 'Silakan coba lagi.'
  };
}

function estimateHSTFromPhase(phaseNum, hstRange){
  if (!hstRange) return 30;
  const nums = hstRange.match(/\d+/g);
  if (!nums || !nums.length) return 30;
  const lo = parseInt(nums[0]);
  const hi = nums[1] ? parseInt(nums[1]) : lo;
  return Math.round((lo+hi)/2);
}

function extractSuggestions(advice){
  if (!advice) return [];
  const lines = advice.split('\n');
  const bullets = [];
  for (const line of lines){
    const m = line.match(/^\s*(?:\d+\.|[-*•])\s*(.+)$/);
    if (m && m[1].length > 20){
      bullets.push(m[1].replace(/\*\*/g,'').trim());
      if (bullets.length >= 3) break;
    }
  }
  if (!bullets.length){
    const sentences = advice.split(/(?<=[.!?])\s+/).filter(s=>s.length > 30);
    bullets.push(...sentences.slice(-3).map(s=>s.replace(/\*\*/g,'').trim()));
  }
  return bullets;
}

function showResult(r, blob){
  const modal = $('#result-modal');
  const body = $('#result-body');
  const imgUrl = URL.createObjectURL(blob);
  const sm = statusMeta(r.kondisi_tanaman || 'Sehat');
  const safe = escapeHtml;

  body.innerHTML = `
    <img src="${imgUrl}" class="w-full rounded-lg mb-2" alt="foto analisis"/>
    <div class="flex items-center gap-2">
      <span class="w-2.5 h-2.5 rounded-full ${sm.dot}"></span>
      <span class="text-xs font-semibold px-2 py-0.5 rounded-full ${sm.chip}">${safe(r.kondisi_tanaman)}</span>
    </div>
    <div>
      <div class="text-xs text-earth-500">Fase Terdeteksi</div>
      <div class="font-bold text-earth-800">${safe(r.nama_fase)}</div>
      <div class="text-xs text-earth-500">Estimasi ${safe(r.estimasi_hst)}</div>
    </div>
    <div class="bg-red-50 border border-red-100 rounded-lg p-2">
      <div class="text-[11px] text-earth-500">Perkiraan Panen</div>
      <div class="font-bold text-red-700 text-sm">${safe(r.estimasi_panen_hari_ini)}</div>
    </div>
    <div>
      <div class="text-xs font-semibold text-earth-700 mb-1">Diagnosis</div>
      <p class="text-sm text-earth-700 leading-snug">${safe(r.diagnosis_singkat)}</p>
    </div>
    <div>
      <div class="text-xs font-semibold text-earth-700 mb-1">Saran Hari Ini</div>
      <ul class="space-y-1 text-sm text-earth-700">
        ${(r.saran_tindakan||[]).map(s=>`<li class="flex gap-2"><span class="text-agro-600 font-bold">•</span><span>${safe(s)}</span></li>`).join('')}
      </ul>
    </div>
    <div class="text-xs italic text-earth-500 border-t border-agro-100 pt-2">${safe(r.pesan_ramah)}</div>
  `;

  modal.classList.remove('hidden');
  modal.classList.add('flex');

  $('#result-chat').onclick = ()=>{
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    activeChatPlot = { id:'foto', name:'Foto terbaru', analysis:r };
    $('#chat-context-label').textContent = `Konteks: Hasil analisis foto (${r.nama_fase||''})`;
    const raw = localStorage.getItem(LS_KEYS.CHAT);
    chatHistory = raw ? JSON.parse(raw) : [];
    chatHistory.push({ role:'assistant', text:`Analisis foto: ${r.nama_fase}. Kondisi: ${r.kondisi_tanaman}. ${r.diagnosis_singkat}` });
    renderChatMessages();
    renderQuickChips();
    $('#chat-backdrop').classList.remove('hidden');
    $('#chat-drawer').classList.remove('translate-y-full');
  };
}

// ═══════════════════════════════════════════════════════════
// MODAL PETAK
// ═══════════════════════════════════════════════════════════
function openPlotModal(id=null){
  editingPlotId = id;
  const modal = $('#plot-modal');
  const form = $('#plot-form');
  modal.classList.remove('hidden'); modal.classList.add('flex');
  if (id){
    const p = plots.find(x=>x.id===id);
    $('#plot-modal-title').textContent = 'Edit Petak';
    form.name.value = p.name;
    form.plantingDate.value = p.plantingDate;
    form.status.value = p.status;
  } else {
    $('#plot-modal-title').textContent = 'Tambah Petak';
    form.reset();
    form.plantingDate.value = today().toISOString().slice(0,10);
  }
}
function closePlotModal(){
  $('#plot-modal').classList.add('hidden');
  $('#plot-modal').classList.remove('flex');
  editingPlotId = null;
}
async function deletePlot(id){
  if (!confirm(`Hapus petak ${id}?`)) return;
  plots = plots.filter(p=>p.id!==id);
  await DataAdapter.savePlots(plots);
  renderAll();
}

// ═══════════════════════════════════════════════════════════
// CHAT
// ═══════════════════════════════════════════════════════════
const QUICK_CHIPS = [
  'Pupuk apa yang cocok sekarang?',
  'Ciri siap panen?',
  'Antisipasi jamur saat hujan',
  'Cara atasi trotol?',
];

function openChat(plotId){
  activeChatPlot = plots.find(p=>p.id===plotId) || null;
  $('#chat-context-label').textContent = activeChatPlot
    ? `Petak ${activeChatPlot.name} · ${calcHST(activeChatPlot.plantingDate)} HST`
    : 'Umum';
  const raw = localStorage.getItem(LS_KEYS.CHAT);
  chatHistory = raw ? JSON.parse(raw) : [];
  renderChatMessages();
  renderQuickChips();
  $('#chat-backdrop').classList.remove('hidden');
  $('#chat-drawer').classList.remove('translate-y-full');
}
function closeChat(){
  $('#chat-backdrop').classList.add('hidden');
  $('#chat-drawer').classList.add('translate-y-full');
  activeChatPlot = null;
}
function renderQuickChips(){
  $('#quick-chips').innerHTML = QUICK_CHIPS.map(q=>
    `<button class="quick-chip shrink-0 text-[11px] bg-agro-100 text-agro-700 px-2.5 py-1 rounded-full font-medium" data-q="${q.replace(/"/g,'&quot;')}">${q}</button>`
  ).join('');
  $$('.quick-chip').forEach(b=>b.onclick=()=>{
    $('#chat-input').value = b.dataset.q;
    $('#chat-form').requestSubmit();
  });
}
function renderChatMessages(){
  const box = $('#chat-messages');
  if (!chatHistory.length){
    box.innerHTML = `<div class="text-center text-earth-400 text-xs py-6">Mulai tanya-jawab dengan Teman Petani</div>`;
    return;
  }
  box.innerHTML = chatHistory.map(m=>{
    const isUser = m.role==='user';
    return `<div class="flex ${isUser?'justify-end':'justify-start'}">
      <div class="max-w-[80%] text-xs px-3 py-2 rounded-2xl ${isUser?'bg-agro-600 text-white rounded-br-sm':'bg-white text-earth-800 border border-agro-100 rounded-bl-sm'} whitespace-pre-wrap">${escapeHtml(m.text)}</div>
    </div>`;
  }).join('');
  box.scrollTop = box.scrollHeight;
}

// ═══════════════════════════════════════════════════════════
// RENDER ALL
// ═══════════════════════════════════════════════════════════
function renderAll(){
  renderStats();
  renderTimeline();
  renderPlots();
  loadInsight();
}

// ═══════════════════════════════════════════════════════════
// EVENT BINDINGS
// ═══════════════════════════════════════════════════════════
function bindEvents(){
  $('#btn-open-camera').onclick = openCameraModal;
  $('#camera-close').onclick = closeCameraModal;
  $('#btn-use-camera').onclick = startCameraStream;
  $('#btn-use-gallery').onclick = ()=> $('#file-input').click();
  $('#btn-snap').onclick = snapPhoto;
  $('#btn-cancel-cam').onclick = resetCameraUI;
  $('#btn-switch').onclick = ()=>{
    camFacing = camFacing==='environment' ? 'user' : 'environment';
    startCameraStream();
  };
  $('#btn-analyze').onclick = analyzePhoto;

  $('#file-input').onchange = (e)=>{
    const f = e.target.files[0];
    if (!f) return;
    capturedBlob = f;
    showPreviewFromBlob(f);
    $('#camera-actions').classList.add('hidden');
    $('#camera-capture').classList.add('hidden');
    $('#camera-capture').classList.remove('grid');
    $('#camera-submit').classList.remove('hidden');
    e.target.value = '';
  };

  $('#result-close').onclick = ()=>{
    $('#result-modal').classList.add('hidden');
    $('#result-modal').classList.remove('flex');
  };

  $('#btn-add-plot').onclick = ()=>openPlotModal();
  $('#plot-cancel').onclick = closePlotModal;
  $('#plot-form').onsubmit = async (e)=>{
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = fd.get('name').trim();
    const plantingDate = fd.get('plantingDate');
    const status = fd.get('status');
    if (!name) return;
    if (editingPlotId){
      const p = plots.find(x=>x.id===editingPlotId);
      p.name=name; p.plantingDate=plantingDate; p.status=status;
    } else {
      const id = name;
      if (plots.find(p=>p.id===id)){ alert('Nama petak sudah ada.'); return; }
      plots.push({ id, name, plantingDate, status, note:'' });
    }
    await DataAdapter.savePlots(plots);
    closePlotModal();
    renderAll();
  };

  $('#chat-close').onclick = closeChat;
  $('#chat-backdrop').onclick = closeChat;
  $('#chat-form').onsubmit = async (e)=>{
    e.preventDefault();
    const input = $('#chat-input');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';

    chatHistory.push({ role:'user', text });
    renderChatMessages();

    const phId = 'ph-'+Date.now();
    chatHistory.push({ role:'assistant', text:'…', _pid:phId });
    renderChatMessages();

    // Bangun context STRING (sesuai worker kamu: body.context)
    let contextStr = '';
    if (activeChatPlot){
      if (activeChatPlot.analysis){
        const a = activeChatPlot.analysis;
        const raw = a._raw || {};
        const p = raw.prediction || {};
        const lines = [
          'Konteks: hasil analisis foto terbaru.',
          `Fase terdeteksi: ${a.nama_fase || '-'}`,
          `Estimasi HST: ${a.estimasi_hst || '-'}`,
          `Kondisi: ${a.kondisi_tanaman || '-'}`,
          `Diagnosis: ${a.diagnosis_singkat || '-'}`,
        ];
        if (p.confidence != null) lines.push(`Confidence model: ${(p.confidence*100).toFixed(1)}%`);
        if (p.scores) lines.push(`Skor fase: ${JSON.stringify(p.scores)}`);
        contextStr = lines.join('\n');
      } else {
        const hst = calcHST(activeChatPlot.plantingDate);
        const ph = getPhase(hst);
        contextStr = [
          `Konteks: petak ${activeChatPlot.name}.`,
          `Umur: ${hst} HST (Fase ${ph.id} - ${ph.name}).`,
          `Status: ${activeChatPlot.status}.`,
          activeChatPlot.note ? `Catatan: ${activeChatPlot.note}` : '',
        ].filter(Boolean).join('\n');
      }
    }

    try{
      const resp = await fetch(ENDPOINT_CHAT,{
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({
          message: text,
          context: contextStr,
          history: chatHistory
            .filter(m => !m._pid)
            .slice(-10)
            .map(m => ({ role: m.role, text: m.text }))
        }),
        signal: AbortSignal.timeout(20000)
      });
      if (!resp.ok) throw new Error('HTTP '+resp.status);
      const data = await resp.json();
      const reply = data.reply || data.text || data.message || 'Maaf, tidak ada jawaban.';
      chatHistory = chatHistory.map(m=>m._pid===phId ? {role:'assistant',text:reply} : m);
    }catch(err){
      console.warn('Chat gagal:', err);
      const fb = 'Maaf, koneksi AI terputus. Coba lagi nanti ya.';
      chatHistory = chatHistory.map(m=>m._pid===phId ? {role:'assistant',text:fb} : m);
    }
    chatHistory = chatHistory.filter(m=>!m._pid);
    localStorage.setItem(LS_KEYS.CHAT, JSON.stringify(chatHistory.slice(-30)));
    renderChatMessages();
  };
}

// ═══════════════════════════════════════════════════════════
// BOOT
// ═══════════════════════════════════════════════════════════
(async function boot(){
  migrateCache();
  plots = await DataAdapter.fetchPlots();
  await DataAdapter.savePlots(plots);
  renderHeader();
  renderAll();
  renderSparkline();
  bindEvents();
  if ('serviceWorker' in navigator){
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  }
})();
