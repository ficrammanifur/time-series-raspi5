/* ═══════════════════════════════════════════════════════════
   TaniPintar — Dashboard Monitoring Bawang Brebes
   v1.1 — Sparkline SVG + Kamera AI
   ═══════════════════════════════════════════════════════════ */

const API_BASE = 'https://api.ficrammanifur.cv';
const LS_KEYS = { PLOTS:'tp_plots', CHAT:'tp_chat', INSIGHT:'tp_insight', TREND:'tp_trend' };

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

// ═══════════════════════════════════════════════════════════
// ADAPTER — gampang disambung ke Altare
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
         
