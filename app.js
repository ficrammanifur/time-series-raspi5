/* ═══════════════════════════════════════════════════════════
   TaniPintar — Dashboard Monitoring Bawang Brebes
   ═══════════════════════════════════════════════════════════ */

const API_BASE = 'https://api.ficrammanifur.cv';
const LS_KEYS = { PLOTS:'tp_plots', CHAT:'tp_chat', INSIGHT:'tp_insight' };

// ─── 5 FASE BIMA BREBES ───────────────────────────────────
const PHASES = [
  { id:1, name:'Awal Tumbuh',      start:0,  end:10 },
  { id:2, name:'Vegetatif',        start:11, end:25 },
  { id:3, name:'Pembentukan Umbi', start:26, end:40 },
  { id:4, name:'Pengisian Umbi',   start:41, end:50 },
  { id:5, name:'Siap Panen',       start:51, end:65 },
];
const PANEN_MAX = 65;

// ─── MOCK DATA AWAL (6 petak, fase bervariasi) ────────────
function daysAgoISO(n){
  const d = new Date(); d.setDate(d.getDate()-n);
  return d.toISOString().slice(0,10);
}
const MOCK_PLOTS = [
  { id:'A-1', name:'A-1', plantingDate:daysAgoISO(5),  status:'Sehat',            note:'Tanaman muda, penyiraman rutin.' },
  { id:'A-2', name:'A-2', plantingDate:daysAgoISO(18), status:'Sehat',            note:'Daun hijau segar, pertumbuhan seragam.' },
  { id:'A-3', name:'A-3', plantingDate:daysAgoISO(30), status:'Perlu Perhatian',  note:'Beberapa daun menguning, cek kelembapan.' },
  { id:'B-1', name:'B-1', plantingDate:daysAgoISO(42), status:'Sehat',            note:'Umbi mulai mengisi, jaga air.' },
  { id:'B-2', name:'B-2', plantingDate:daysAgoISO(56), status:'Sehat',            note:'Siap panen minggu ini.' },
  { id:'B-3', name:'B-3', plantingDate:daysAgoISO(22), status:'Waspada',          note:'Ada bercak, waspada trotol.' },
];

// ─── STATE ────────────────────────────────────────────────
let plots = [];
let editingPlotId = null;
let activeChatPlot = null;
let chatHistory = [];
let trendChart = null;

// ─── UTIL ─────────────────────────────────────────────────
const $ = (s)=>document.querySelector(s);
const $$ = (s)=>document.querySelectorAll(s);
const today = ()=> new Date();

function calcHST(plantingDate){
  const p = new Date(plantingDate+'T00:00:00');
  const diff = Math.floor((today() - p) / (1000*60*60*24));
  return Math.max(0, diff);
}
function getPhase(hst){
  for (const f of PHASES){
    if (hst >= f.start && hst <= f.end) return f;
  }
  return hst > PANEN_MAX ? PHASES[4] : PHASES[0];
}
function estPanen(plantingDate){
  const p = new Date(plantingDate+'T00:00:00');
  p.setDate(p.getDate()+PANEN_MAX);
  return p;
}
function fmtDate(d){
  return d.toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'});
}
function statusMeta(s){
  return {
    'Sehat':          {dot:'bg-green-500', chip:'bg-green-100 text-green-700', label:'Sehat'},
    'Perlu Perhatian':{dot:'bg-yellow-500', chip:'bg-yellow-100 text-yellow-700', label:'Perlu Perhatian'},
    'Waspada':        {dot:'bg-red-500', chip:'bg-red-100 text-red-700', label:'Waspada'},
  }[s] || {dot:'bg-earth-400', chip:'bg-earth-100 text-earth-700', label:s};
}
function hstBadge(hst){
  if (hst > PANEN_MAX) return {txt:'Lewat panen', cls:'bg-red-100 text-red-700'};
  const left = PANEN_MAX - hst;
  if (left <= 7)  return {txt:`Siap panen (${left}h)`, cls:'bg-red-100 text-red-700'};
  if (left <= 15) return {txt:`Mendekati panen`, cls:'bg-yellow-100 text-yellow-700'};
  return {txt:`${left} hari lagi`, cls:'bg-agro-100 text-agro-700'};
}

// ═══════════════════════════════════════════════════════════
// ADAPTER LAYER — mudah disambung ke backend Python/Altare
// ═══════════════════════════════════════════════════════════
const DataAdapter = {
  async fetchPlots(){
    // TODO: ganti ke backend Altare
    // const r = await fetch('https://sg-sgp06.altare.global:26028/plots');
    // return r.json();
    const raw = localStorage.getItem(LS_KEYS.PLOTS);
    if (raw) return JSON.parse(raw);
    return structuredClone(MOCK_PLOTS);
  },
  async savePlots(list){
    localStorage.setItem(LS_KEYS.PLOTS, JSON.stringify(list));
    // TODO: POST ke backend Altare
  },
  async fetchWeather(){
    // Placeholder: nanti bisa Open-Meteo atau backend
    return { temp: 29, desc: 'Cerah berawan' };
  }
};

// ═══════════════════════════════════════════════════════════
// RENDER: HEADER
// ═══════════════════════════════════════════════════════════
async function renderHeader(){
  $('#header-date').textContent = today().toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short'});
  try{
    const w = await DataAdapter.fetchWeather();
    $('#header-weather').textContent = `${w.temp}°C · ${w.desc}`;
  }catch{ $('#header-weather').textContent = '—'; }
}

// ═══════════════════════════════════════════════════════════
// RENDER: STATS
// ═══════════════════════════════════════════════════════════
function renderStats(){
  const total = plots.length;
  const avg = total ? Math.round(plots.reduce((s,p)=>s+calcHST(p.plantingDate),0)/total) : 0;
  const ready = plots.filter(p=>{
    const hst = calcHST(p.plantingDate);
    return hst >= 44 && hst <= PANEN_MAX; // fase 4-5
  }).length;
  $('#stat-total').textContent = total;
  $('#stat-avg-hst').textContent = avg;
  $('#stat-ready').textContent = ready;
}

// ═══════════════════════════════════════════════════════════
// RENDER: TIMELINE
// ═══════════════════════════════════════════════════════════
function renderTimeline(){
  const container = $('#timeline-phases');
  if (!plots.length){
    container.innerHTML = '<div class="text-xs text-earth-400 py-1">Belum ada petak</div>';
    $('#timeline-progress').style.width = '0%';
    return;
  }
  // rata-rata HST
  const avg = plots.reduce((s,p)=>s+calcHST(p.plantingDate),0)/plots.length;
  const active = getPhase(Math.round(avg));
  const pct = Math.min(100, (avg / PANEN_MAX) * 100);
  $('#timeline-progress').style.width = pct + '%';
  $('#timeline-active-label').textContent = `Rata² Fase ${active.id}`;

  container.innerHTML = PHASES.map(f=>{
    const isActive = f.id === active.id;
    return `<div class="flex flex-col items-center" style="width:20%">
      <div class="phase-dot ${isActive?'active':''} w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${isActive?'bg-agro-500 text-white':'bg-agro-100 text-agro-700'}">${f.id}</div>
    </div>`;
  }).join('');
}

// ═══════════════════════════════════════════════════════════
// RENDER: DAFTAR PETAK
// ═══════════════════════════════════════════════════════════
function renderPlots(){
  const list = $('#plot-list');
  if (!plots.length){
    list.innerHTML = `<div class="text-center py-8 text-earth-400 text-sm">Belum ada petak. Tekan "+ Tambah Petak".</div>`;
    return;
  }
  list.innerHTML = plots.map(p=>{
    const hst = calcHST(p.plantingDate);
    const phase = getPhase(hst);
    const panen = estPanen(p.plantingDate);
    const sisa = Math.max(0, Math.round((panen - today())/(1000*60*60*24)));
    const sm = statusMeta(p.status);
    const badge = hstBadge(hst);
    const pct = Math.min(100, Math.round((hst/PANEN_MAX)*100));
    const isPanen = hst > PANEN_MAX;
    return `
    <div class="bg-white rounded-xl p-3 shadow-sm border border-agro-100" data-plot="${p.id}">
      <div class="flex items-start justify-between gap-2 mb-2">
        <div class="flex items-center gap-2">
          <div class="w-2.5 h-2.5 rounded-full ${sm.dot}"></div>
          <div>
            <div class="font-bold text-earth-800 text-sm">Petak ${p.name}</div>
            <div class="text-[10px] text-earth-500">${hst} HST · Fase ${phase.id} · ${phase.name}</div>
          </div>
        </div>
        <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${badge.cls}">${badge.txt}</span>
      </div>

      <!-- Progress bar -->
      <div class="h-2 bg-agro-100 rounded-full overflow-hidden mb-2">
        <div class="h-full bg-gradient-to-r from-agro-400 to-agro-600" style="width:${pct}%"></div>
      </div>

      <div class="grid grid-cols-2 gap-2 text-[11px] mb-2">
        <div><span class="text-earth-400">Tanam:</span> <span class="font-semibold text-earth-700">${fmtDate(new Date(p.plantingDate+'T00:00:00'))}</span></div>
        <div><span class="text-earth-400">Panen:</span> <span class="font-semibold text-earth-700">${fmtDate(panen)}</span></div>
      </div>

      <div class="text-[11px] text-earth-600 italic mb-2 leading-snug">"${p.note || '—'}"</div>

      <div class="flex gap-2">
        <button class="btn-chat flex-1 text-[11px] font-semibold bg-agro-50 text-agro-700 border border-agro-200 py-1.5 rounded-lg active:scale-95" data-plot="${p.id}">💬 Tanya AI</button>
        <button class="btn-edit flex-1 text-[11px] font-semibold bg-earth-50 text-earth-700 border border-earth-200 py-1.5 rounded-lg active:scale-95" data-plot="${p.id}">✏️ Edit</button>
        <button class="btn-del text-[11px] font-semibold bg-red-50 text-red-600 border border-red-200 px-2 py-1.5 rounded-lg active:scale-95" data-plot="${p.id}">🗑️</button>
      </div>
    </div>`;
  }).join('');

  // event listener delegasi
  list.querySelectorAll('.btn-chat').forEach(b=>b.onclick=()=>openChat(b.dataset.plot));
  list.querySelectorAll('.btn-edit').forEach(b=>b.onclick=()=>openPlotModal(b.dataset.plot));
  list.querySelectorAll('.btn-del').forEach(b=>b.onclick=()=>deletePlot(b.dataset.plot));
}

// ═══════════════════════════════════════════════════════════
// RENDER: TREN CHART (mock 7 hari)
// ═══════════════════════════════════════════════════════════
function renderTrend(){
  const labels = [];
  const data = [];
  const base = 80;
  for (let i=6;i>=0;i--){
    const d = new Date(); d.setDate(d.getDate()-i);
    labels.push(d.toLocaleDateString('id-ID',{day:'numeric',month:'short'}));
    data.push(base + Math.round(Math.sin(i)*6 + Math.random()*8));
  }
  const ctx = document.getElementById('trend-chart').getContext('2d');
  if (trendChart) trendChart.destroy();
  trendChart = new Chart(ctx,{
    type:'line',
    data:{ labels, datasets:[{
      label:'Skor Kesehatan',
      data,
      borderColor:'#3a8f3a',
      backgroundColor:'rgba(58,143,58,.12)',
      fill:true, tension:.35, pointRadius:3, pointBackgroundColor:'#2d6a4f'
    }]},
    options:{
      plugins:{ legend:{ display:false } },
      scales:{
        y:{ min:0, max:100, ticks:{ font:{size:9} } },
        x:{ ticks:{ font:{size:9} } }
      },
      responsive:true, maintainAspectRatio:false
    }
  });
}

// ═══════════════════════════════════════════════════════════
// INSIGHT AI (Gemini via Worker, fallback)
// ═══════════════════════════════════════════════════════════
async function loadInsight(){
  const el = $('#ai-insight');
  const statusEl = $('#ai-status');
  const cached = localStorage.getItem(LS_KEYS.INSIGHT);
  const cachedObj = cached ? JSON.parse(cached) : null;
  const todayKey = today().toISOString().slice(0,10);

  if (cachedObj && cachedObj.date === todayKey){
    renderInsightText(cachedObj.text);
    statusEl.textContent = 'cache';
    statusEl.className = 'ml-auto text-[10px] bg-white/20 px-2 py-0.5 rounded-full';
    return;
  }

  statusEl.textContent = 'memuat…';
  try{
    // Ringkasan kondisi untuk prompt AI
    const summary = plots.map(p=>{
      const hst = calcHST(p.plantingDate);
      return `- Petak ${p.name}: ${hst} HST, Fase ${getPhase(hst).id}, status ${p.status}, catatan: ${p.note||'-'}`;
    }).join('\n');

    const prompt = `Kamu asisten agronomi bawang merah Bima Brebes. Berikan 1 insight singkat (maks 3 kalimat) dalam bahasa petani yang ramah untuk dashboard monitoring. Fokus pada petak yang paling butuh perhatian. Data petak hari ini:\n${summary}`;

    const resp = await fetch(`${API_BASE}/chat`,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ message: prompt, analysisContext: null, history: [] }),
      signal: AbortSignal.timeout(8000)
    });
    if (!resp.ok) throw new Error('HTTP '+resp.status);
    const data = await resp.json();
    const text = data.reply || data.text || data.message || JSON.stringify(data);
    renderInsightText(text);
    statusEl.textContent = 'AI live';
    localStorage.setItem(LS_KEYS.INSIGHT, JSON.stringify({date:todayKey, text}));
  }catch(e){
    console.warn('Insight AI gagal, pakai fallback:', e);
    const fallback = generateFallbackInsight();
    renderInsightText(fallback);
    statusEl.textContent = 'offline';
    statusEl.className = 'ml-auto text-[10px] bg-yellow-400/30 px-2 py-0.5 rounded-full';
  }
}
function renderInsightText(txt){
  const el = $('#ai-insight');
  el.textContent = txt;
  el.classList.remove('skeleton','text-transparent');
  el.classList.add('opacity-95');
}
function generateFallbackInsight(){
  if (!plots.length) return 'Belum ada petak untuk dianalisis. Tambahkan petak dulu ya.';
  const sorted = [...plots].sort((a,b)=>{
    const rank = {'Sehat':0,'Perlu Perhatian':1,'Waspada':2};
    return rank[b.status]-rank[a.status];
  });
  const top = sorted[0];
  const hst = calcHST(top.plantingDate);
  const ph = getPhase(hst);
  if (top.status === 'Waspada')
    return `⚠️ Petak ${top.name} (${hst} HST, Fase ${ph.id}) berstatus waspada. Segera cek daun bagian bawah untuk bercak trotol atau ulat, dan kurangi kelembapan berlebih.`;
  if (top.status === 'Perlu Perhatian')
    return `Petak ${top.name} (${hst} HST) perlu perhatian. Cek kelembapan tanah dan pastikan drainase lancar. Daun menguning bisa jadi tanda kekurangan nitrogen ringan.`;
  return `Semua petak terpantau sehat. Petak ${top.name} di Fase ${ph.id} (${hst} HST) — jaga penyiraman rutin pagi hari dan pantau cuaca.`;
}

// ═══════════════════════════════════════════════════════════
// MODAL TAMBAH/EDIT PETAK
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

$('#btn-add-plot').onclick = ()=>openPlotModal();
$('#plot-cancel').onclick = closePlotModal;
$('#plot-form').onsubmit = async (e)=>{
  e.preventDefault();
  const fd = new FormData(e.target);
  const name = fd.get('name').trim();
  const plantingDate = fd.get('plantingDate');
  const status = fd.get('status');
  if (editingPlotId){
    const p = plots.find(x=>x.id===editingPlotId);
    p.name = name; p.plantingDate = plantingDate; p.status = status;
  } else {
    plots.push({ id:name, name, plantingDate, status, note:'' });
  }
  await DataAdapter.savePlots(plots);
  closePlotModal();
  renderAll();
};

// ═══════════════════════════════════════════════════════════
// CHAT DRAWER
// ═══════════════════════════════════════════════════════════
const QUICK_CHIPS = [
  'Pupuk apa yang cocok sekarang?',
  'Ciri-ciri siap panen gimana?',
  'Antisipasi jamur saat hujan',
  'Cara atasi trotol?',
  'Berapa dosis urea per petak?',
];

function openChat(plotId){
  activeChatPlot = plots.find(p=>p.id===plotId) || null;
  $('#chat-context-label').textContent = activeChatPlot
    ? `Petak ${activeChatPlot.name} · ${calcHST(activeChatPlot.plantingDate)} HST`
    : 'Umum';

  // muat history dari localStorage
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
    `<button class="quick-chip shrink-0 text-[11px] bg-agro-100 text-agro-700 px-2.5 py-1 rounded-full font-medium" data-q="${q}">${q}</button>`
  ).join('');
  $$('.quick-chip').forEach(b=>b.onclick=()=>{
    $('#chat-input').value = b.dataset.q;
    $('#chat-form').requestSubmit();
  });
}
function renderChatMessages(){
  const box = $('#chat-messages');
  if (!chatHistory.length){
    box.innerHTML = `<div class="text-center text-earth-400 text-xs py-6">Mulai tanya-jawab dengan Teman Petani 🌱</div>`;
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
function escapeHtml(s){ return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

$('#chat-close').onclick = closeChat;
$('#chat-backdrop').onclick = closeChat;

$('#chat-form').onsubmit = async (e)=>{
  e.preventDefault();
  const input = $('#chat-input');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';

  chatHistory.push({role:'user', text});
  renderChatMessages();
  // placeholder asisten
  const phId = 'ph-'+Date.now();
  chatHistory.push({role:'assistant', text:'…', _pid:phId});
  renderChatMessages();

  const ctx = activeChatPlot ? {
    plot: activeChatPlot.name,
    hst: calcHST(activeChatPlot.plantingDate),
    fase: getPhase(calcHST(activeChatPlot.plantingDate)).name,
    status: activeChatPlot.status,
    note: activeChatPlot.note,
  } : null;

  try{
    const resp = await fetch(`${API_BASE}/chat`,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({
        message: text,
        analysisContext: ctx,
        history: chatHistory.filter(m=>!m._pid).map(m=>({role:m.role, text:m.text}))
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!resp.ok) throw new Error('HTTP '+resp.status);
    const data = await resp.json();
    const reply = data.reply || data.text || data.message || JSON.stringify(data);
    chatHistory = chatHistory.map(m=>m._pid===phId ? {role:'assistant', text:reply} : m);
  }catch(err){
    console.warn('Chat gagal:', err);
    const fb = activeChatPlot
      ? `Maaf, koneksi AI sedang terputus. Untuk petak ${activeChatPlot.name} (${calcHST(activeChatPlot.plantingDate)} HST), pastikan penyiraman pagi & cek daun bagian bawah. Coba lagi nanti ya.`
      : `Maaf, koneksi AI terputus. Coba lagi nanti atau periksa jaringan internet.`;
    chatHistory = chatHistory.map(m=>m._pid===phId ? {role:'assistant', text:fb} : m);
  }
  // bersihkan placeholder & simpan
  chatHistory = chatHistory.filter(m=>!m._pid);
  localStorage.setItem(LS_KEYS.CHAT, JSON.stringify(chatHistory.slice(-30)));
  renderChatMessages();
};

// ═══════════════════════════════════════════════════════════
// RENDER ALL
// ═══════════════════════════════════════════════════════════
function renderAll(){
  renderStats();
  renderTimeline();
  renderPlots();
}

// ═══════════════════════════════════════════════════════════
// BOOT
// ═══════════════════════════════════════════════════════════
(async function boot(){
  plots = await DataAdapter.fetchPlots();
  await DataAdapter.savePlots(plots);
  renderHeader();
  renderAll();
  renderTrend();
  loadInsight();

  // daftar service worker
  if ('serviceWorker' in navigator){
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  }
})();
