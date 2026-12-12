# 📘 Panduan Lengkap Menyusun `README.md` — TaniPintar Bawang Brebes

Berdasarkan ringkasan yang kamu tulis, saya susun kerangka README yang **lengkap, terstruktur, dan siap presentasi** (untuk dosen/penguji, kolaborator, atau diri sendiri 6 bulan ke depan).

---

## 🎯 Struktur README yang Saya Sarankan

```
1.  Header (judul + badge + tagline)
2.  Ringkasan Proyek (elevator pitch)
3.  Latar Belakang & Masalah
4.  Solusi & Keunikan
5.  Arsitektur Sistem (diagram besar)
6.  Alur Data End-to-End (sequence diagram)
7.  Use Case & Aktor
8.  Teknologi yang Digunakan
9.  Struktur Folder & File Penting
10. Kontrak API (endpoints + contoh JSON)
11. Cara Menjalankan (Pi + Worker + Frontend)
12. Model AI & Dataset
13. Pengujian & Validasi
14. Catatan Operasional & Batasan
15. Roadmap / Pengembangan Selanjutnya
16. Troubleshooting
17. Lisensi & Kredit
```

---

## 📝 Template Lengkap `README.md` (Siap Copy-Paste)

```markdown
<h1 align="center">🌱 TaniPintar — Teman Petani Pintar</h1>
<h3 align="center">Asisten Agronomi AI untuk Bawang Merah Bima Brebes</h3>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Active-brightgreen?style=flat-square" />
  <img src="https://img.shields.io/badge/Varietas-Bima%20Brebes-green?style=flat-square" />
  <img src="https://img.shields.io/badge/Siklus-55--65%20HST-yellow?style=flat-square" />
  <img src="https://img.shields.io/badge/Edge-Raspberry%20Pi%205-c51a4a?style=flat-square&logo=raspberrypi" />
  <img src="https://img.shields.io/badge/Cloud-Cloudflare%20Workers-f38020?style=flat-square&logo=cloudflare" />
  <img src="https://img.shields.io/badge/AI-EfficientNetB0%20%2B%20Gemini%202.5-4285F4?style=flat-square&logo=google" />
</p>

<p align="center">
  <b>Sistem deteksi fase pertumbuhan & saran perawatan bawang merah berbasis foto</b><br/>
  Inferensi citra di edge (Raspberry Pi 5) · Orkestrasi & bahasa alami di cloud (Worker + Gemini)
</p>

---

## 📋 Daftar Isi

- [Ringkasan Proyek](#-ringkasan-proyek)
- [Latar Belakang & Masalah](#-latar-belakang--masalah)
- [Solusi & Keunikan](#-solusi--keunikan)
- [Arsitektur Sistem](#-arsitektur-sistem)
- [Alur Data End-to-End](#-alur-data-end-to-end)
- [Use Case & Aktor](#-use-case--aktor)
- [Teknologi yang Digunakan](#-teknologi-yang-digunakan)
- [Struktur Folder & File Penting](#-struktur-folder--file-penting)
- [Kontrak API](#-kontrak-api)
- [Cara Menjalankan](#-cara-menjalankan)
- [Model AI & Dataset](#-model-ai--dataset)
- [Pengujian & Validasi](#-pengujian--validasi)
- [Catatan Operasional & Batasan](#-catatan-operasional--batasan)
- [Roadmap Pengembangan](#-roadmap-pengembangan)
- [Troubleshooting](#-troubleshooting)
- [Lisensi & Kredit](#-lisensi--kredit)

---

## 🎯 Ringkasan Proyek

**TaniPintar** adalah sistem asisten agronomi pintar untuk petani bawang merah varietas **Bima Brebes** (siklus panen 55–65 HST). Petani cukup memotret tanaman menggunakan HP, lalu sistem akan:

1. **Mendeteksi fase pertumbuhan** tanaman dari foto (4 kelas: *Germination*, *Vegetative*, *Bulb Dev.*, *Maturation*)
2. **Memprediksi sisa hari menuju panen** berdasarkan fase terdeteksi dan HST input
3. **Memberikan 3 saran tindakan lapangan** hari ini (pemupukan, penyiraman, pengendalian hama) dalam bahasa petani

Sistem memisahkan tugas berat inferensi citra ke **edge node lokal (Raspberry Pi 5)** dan tugas orkestrasi + bahasa alami ke **serverless edge & LLM (Cloudflare Worker + Gemini)**.

---

## 🔍 Latar Belakang & Masalah

**Masalah petani bawang merah:**
- Sulit menentukan **fase pertumbuhan** secara akurat → salah waktu pemupukan
- Tidak tahu **kapan panen optimal** → kualitas umbi turun
- Kurang akses **penyuluh agronomi** yang cepat & personal

**Peluang teknologi:**
- Smartphone sudah umum di kalangan petani
- Model CNN ringan (EfficientNetB0) bisa jalan di perangkat murah (Raspberry Pi)
- LLM (Gemini) mampu menerjemahkan hasil prediksi teknis → bahasa praktis

---

## 💡 Solusi & Keunikan

| Aspek | Solusi TaniPintar |
|-------|-------------------|
| **Deteksi fase** | EfficientNetB0 ONNX 4 kelas, akurasi validasi >95% |
| **Privasi & biaya** | Foto diproses di edge lokal (Pi 5), bukan cloud mahal |
| **Saran personal** | Gemini 2.5 Flash dengan konteks Bima Brebes + hasil prediksi |
| **Aksesibilitas** | PWA ringan, jalan di HP jadul, hemat kuota (foto dikompres 800px) |
| **Bahasa** | Output "bahasa petani" bukan jargon teknis |

---

## 🏗️ Arsitektur Sistem

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          TANIPINTAR SYSTEM ARCHITECTURE                     │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐        ┌─────────────────────┐        ┌──────────────────┐
│    PETANI    │        │      CLOUDFLARE     │        │    EDGE NODE     │
│ (PWA Mobile) │        │     WORKER (API)    │        │  Raspberry Pi 5  │
│              │        │                     │        │                  │
│  tani.       │──────▶│  api.ficrammanifur  │───────▶│  pi_vision_      │
│ ficrammanifur│  POST  │  .cv                │  POST  │  server.py       │
│  .cv         │        │                     │        │  :26029          │
│              │        │  /analyze-photo     │        │  /predict        │
│              │        │  /chat              │        │                  │
│              │        │                     │        │  EfficientNetB0  │
│              │        │  ┌───────────────┐  │        │  ONNX Runtime    │
│              │        │  │ Gemini 2.5    │  │        │                  │
│              │        │  │ Flash (LLM)   │  │        └──────────────────┘
│              │        │  └───────────────┘  │                ▲
│              │◀──────│                     │                │
│              │  JSON  │                     │        Cloudflare Tunnel
└──────────────┘        └─────────────────────┘        (HTTPS secure)
                                                              ▲
                                                              │
                                                    ┌─────────┴─────────┐
                                                    │  cloudflared      │
                                                    │  (quick/named)    │
                                                    └───────────────────┘
```

**Peran tiap komponen:**

| Komponen | Peran | Alasan |
|----------|-------|--------|
| **PWA (Cloudflare Pages)** | UI mobile-first, kamera, kompres foto, render hasil | Ringan, offline-ready, tanpa build step |
| **Cloudflare Worker** | Orkestrator, CORS, prompt engineering ke Gemini | Serverless, latensi rendah, global edge |
| **Cloudflare Tunnel** | Ekspos `/predict` Pi ke HTTPS publik tanpa port forwarding | Aman, tidak buka router |
| **Raspberry Pi 5** | Inferensi EfficientNetB0 ONNX (CPU) | Privasi foto, biaya nol, latensi <200ms |
| **Gemini 2.5 Flash** | Terjemahkan prediksi → saran agronomi | LLM cepat, murah, paham konteks lokal |

---

## 🔄 Alur Data End-to-End

### Sequence Diagram — Analisis Foto

```mermaid
sequenceDiagram
    autonumber
    participant U as 👨‍🌾 Petani (HP)
    participant PWA as 📱 PWA
    participant W as ☁️ Worker
    participant Pi as 🍓 Raspberry Pi
    participant G as 🤖 Gemini

    U->>PWA: Buka kamera / pilih galeri
    PWA->>PWA: Kompres foto (800px, JPEG 0.75)
    PWA->>W: POST /analyze-photo<br/>{ image_base64, hst, note }
    W->>Pi: POST /predict (via Cloudflare Tunnel)<br/>{ image_base64 }
    Pi->>Pi: Preprocess (224×224, normalize)
    Pi->>Pi: onnxruntime inference
    Pi-->>W: { prediction: { phase, confidence, scores } }
    W->>G: generateContent (prompt + prediksi)
    G-->>W: advice (teks saran agronomi)
    W-->>PWA: { status, prediction, advice }
    PWA->>PWA: parse + render kartu hasil
    PWA-->>U: Tampil fase, sisa panen, 3 saran
```

### Flowchart — Keputusan Pengguna

```mermaid
flowchart TD
    A[Petani buka PWA] --> B{Sudah punya akun/petak?}
    B -->|Belum| C[Tambah petak + tanggal tanam]
    B -->|Sudah| D[Dashboard monitoring]
    C --> D
    
    D --> E{Pilih aksi}
    E -->|Lihat status| F[Dashboard fase & prediksi panen]
    E -->|Periksa tanaman| G[Buka kamera/galeri]
    E -->|Tanya AI| H[Chat drawer]
    
    G --> I[Foto tanaman]
    I --> J[Kompres + kirim ke Worker]
    J --> K[Worker → Pi → Gemini]
    K --> L[Tampil kartu hasil analisis]
    L --> M{Mau tanya lanjutan?}
    M -->|Ya| H
    M -->|Tidak| D
    
    H --> N[Chat dengan konteks]
    N --> D
```

---

## 👥 Use Case & Aktor

### Diagram Use Case

```mermaid
graph LR
    Petani((👨‍🌾 Petani))
    Penyuluh((👨‍🏫 Penyuluh))
    Admin((🔧 Admin))
    
    Petani --> UC1[Foto tanaman & analisis AI]
    Petani --> UC2[Lihat fase & prediksi panen]
    Petani --> UC3[Kelola petak]
    Petani --> UC4[Tanya AI via chat]
    
    Penyuluh --> UC2
    Penyuluh --> UC5[Pantau banyak petak]
    
    Admin --> UC6[Deploy & maintenance]
    Admin --> UC7[Update model AI]
```

### Tabel Use Case

| Kode | Use Case | Aktor | Deskripsi |
|------|----------|-------|-----------|
| UC-01 | Foto tanaman & analisis AI | Petani | Ambil foto via kamera/galeri, sistem deteksi fase & beri saran |
| UC-02 | Lihat fase & prediksi panen | Petani, Penyuluh | Dashboard menampilkan timeline 5 fase, HST, estimasi panen |
| UC-03 | Kelola petak | Petani | CRUD petak (nama, tanggal tanam, status) |
| UC-04 | Tanya AI via chat | Petani | Chat lanjutan dengan konteks petak/hasil analisis |
| UC-05 | Pantau banyak petak | Penyuluh | (Roadmap) Melihat agregat semua petak binaan |
| UC-06 | Deploy & maintenance | Admin | Deploy Worker, update tunnel, monitor uptime |
| UC-07 | Update model AI | Admin | Retrain model, export ONNX, deploy ke Pi |

---

## 🛠️ Teknologi yang Digunakan

### Frontend (PWA)
- **HTML5 + Tailwind CSS (CDN)** — tanpa build step
- **Vanilla JavaScript (ES2020+)** — modern tanpa framework
- **Canvas API** — kompresi gambar client-side (max 800px, JPEG 0.75)
- **Service Worker + Manifest** — installable, offline-ready
- **Hosting:** Cloudflare Pages (`tani.ficrammanifur.cv`)

### Backend Orchestrator
- **Cloudflare Workers** — runtime V8 isolates, global edge
- **Gemini 2.5 Flash** — `generativelanguage.googleapis.com`
- **Endpoints:** `/analyze-photo`, `/chat`, `GET /`

### Edge Inference
- **Raspberry Pi 5** (aarch64)
- **Python 3.11** + `venv_vision`
- **onnxruntime** (CPUExecutionProvider)
- **Pillow + NumPy** — preprocessing
- **HTTP server** port `26029`

### Model AI
- **EfficientNetB0** — 4 kelas (Germination, Vegetative, Bulb Dev., Maturation)
- **Format:** ONNX (`efficientnet_b0_bawang.onnx`, opset 14)
- **Input:** 224×224×3, ImageNet normalization
- **Output:** softmax 4 kelas + confidence

### Infrastruktur
- **Cloudflare Tunnel** — ekspos Pi tanpa port forwarding
- **Tailscale** — akses SSH/debug internal (`100.120.23.93`)
- **`nohup`** — Pi server tetap hidup setelah SSH close

---

## 📁 Struktur Folder & File Penting

### Di Raspberry Pi 5

```
~/tanipintar_pi/
├── pi_vision_server.py          # HTTP server (port 26029)
├── efficientnet_b0_bawang.onnx  # Model ONNX (~15 MB)
├── labels.json                  # Metadata kelas, mean/std, HST range
├── pi_vision.log                # Log nohup (runtime)
└── venv_vision/                 # Virtualenv Python
    └── bin/activate
```

### Di Cloudflare Worker

```
worker/
├── worker.js                    # Handler /analyze-photo + /chat
├── wrangler.toml                # Config deploy
└── .dev.vars                    # Local secret (GEMINI_API_KEY)
```

**Environment variables Worker:**

| Variable | Nilai | Keterangan |
|----------|-------|------------|
| `PI_VISION_URL` | `https://<tunnel>.trycloudflare.com/predict` | Endpoint Pi via tunnel |
| `GEMINI_API_KEY` | `<secret>` | Set via `wrangler secret put` |
| `GEMINI_MODEL` | `gemini-2.5-flash` (opsional) | Default `gemini-2.5-flash` |

### Di Frontend (PWA)

```
tanipintar-pwa/
├── index.html                   # UI dashboard + modal kamera + chat
├── app.js                       # Logika utama
├── manifest.json                # PWA manifest
├── sw.js                        # Service worker (offline cache)
└── _headers                     # Cloudflare Pages headers
```

---

## 📡 Kontrak API

### 1. `GET /health` (Raspberry Pi)

**Request:**
```bash
curl http://127.0.0.1:26029/health
```

**Response:**
```json
{
  "status": "ok",
  "model": "efficientnet_b0_bawang.onnx",
  "variety": "Bima Brebes",
  "classes": ["Germination", "Vegetative", "Bulb Dev.", "Maturation"],
  "input_size": [224, 224],
  "runtime": "onnxruntime"
}
```

### 2. `POST /predict` (Raspberry Pi)

**Request:**
```json
{
  "image_base64": "<base64-encoded JPEG>"
}
```

**Response:**
```json
{
  "status": "ok",
  "prediction": {
    "model": "EfficientNetB0",
    "variety": "Bima Brebes",
    "harvest_cycle_hst": "55-65 HST",
    "phase_number": 2,
    "predicted_label": "Vegetative",
    "phase_name_id": "Fase 2 - Pertumbuhan Vegetatif",
    "hst_range": "11-25 HST",
    "confidence": 0.9989,
    "scores": {
      "Germination": 0.0001,
      "Vegetative": 0.9989,
      "Bulb Dev.": 0.0008,
      "Maturation": 0.0002
    }
  }
}
```

### 3. `POST /analyze-photo` (Cloudflare Worker)

**Request:**
```json
{
  "image_base64": "<base64-encoded JPEG>",
  "hst": 20,
  "note": "daun bawah agak menguning"
}
```

**Response:**
```json
{
  "status": "ok",
  "prediction": { /* sama seperti /predict */ },
  "advice": "Halo, Pak/Bu Tani! ... (teks saran agronomi dari Gemini)",
  "gemini_model": "gemini-2.5-flash"
}
```

### 4. `POST /chat` (Cloudflare Worker)

**Request:**
```json
{
  "message": "Pupuk apa yang cocok sekarang?",
  "context": "Konteks: hasil analisis foto terbaru.\nFase terdeteksi: Fase 2 - Pertumbuhan Vegetatif\nUmur: 20 HST\nKondisi: Sehat",
  "history": [
    { "role": "user", "text": "Halo" },
    { "role": "assistant", "text": "Halo Pak/Bu Tani!" }
  ]
}
```

**Response:**
```json
{
  "status": "ok",
  "reply": "Untuk fase vegetatif (20 HST), Bapak/Ibu bisa berikan pupuk susulan...",
  "model": "gemini-2.5-flash"
}
```

### 5. `GET /` (Cloudflare Worker — Health)

**Response:**
```json
{
  "status": "online",
  "service": "tanipintar-bawang-brebes-worker",
  "variety": "Bima Brebes",
  "gemini_configured": true,
  "pi_vision_url": "https://drink-publishing-contrary-begin.trycloudflare.com/predict",
  "model": "gemini-2.5-flash"
}
```

---

## 🚀 Cara Menjalankan

### Prasyarat

- Raspberry Pi 5 (aarch64) dengan Raspberry Pi OS 64-bit
- Python 3.11+
- Akun Cloudflare (Workers + Pages)
- API key Gemini (`aistudio.google.com`)

### A. Setup Raspberry Pi 5

```bash
# 1. Clone repo / upload file ke Pi
cd ~/tanipintar_pi

# 2. Buat virtualenv
python3 -m venv venv_vision
source venv_vision/bin/activate

# 3. Install dependencies (minimal)
pip install onnxruntime pillow numpy

# 4. Verifikasi model
python -c "import onnxruntime as ort; s = ort.InferenceSession('efficientnet_b0_bawang.onnx'); print('OK', s.get_inputs()[0].shape)"

# 5. Jalankan server (background)
nohup python3 pi_vision_server.py > pi_vision.log 2>&1 &

# 6. Cek health
sleep 1
curl -s http://127.0.0.1:26029/health
```

### B. Setup Cloudflare Tunnel

```bash
# 1. Install cloudflared (arm64)
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64 -o cloudflared
chmod +x cloudflared
sudo mv cloudflared /usr/local/bin/

# 2. Quick Tunnel (untuk testing)
cloudflared tunnel --url http://127.0.0.1:26029

# Output: https://<random>.trycloudflare.com
# Simpan URL, dipakai di PI_VISION_URL Worker
```

**⚠️ Catatan:** Quick Tunnel URL **berubah** setiap restart. Untuk produksi, gunakan named tunnel (lihat [Roadmap](#-roadmap-pengembangan)).

### C. Deploy Cloudflare Worker

```bash
cd worker/

# 1. Login
npx wrangler login

# 2. Set secret
npx wrangler secret put GEMINI_API_KEY
# (paste API key saat diminta)

# 3. Set PI_VISION_URL di wrangler.toml
# [vars]
# PI_VISION_URL = "https://<tunnel>.trycloudflare.com/predict"

# 4. Deploy
npx wrangler deploy

# 5. Test
curl https://ficram-chat-api.ficramm.workers.dev/
```

### D. Deploy Frontend PWA

```bash
cd tanipintar-pwa/

# 1. Update API_BASE di app.js jika perlu

# 2. Deploy via Cloudflare Pages (Dashboard atau wrangler)
npx wrangler pages deploy . --project-name=tanipintar

# 3. Custom domain: tani.ficrammanifur.cv
```

---

## 🤖 Model AI & Dataset

### Arsitektur Model

| Aspek | Detail |
|-------|--------|
| **Backbone** | EfficientNetB0 (ImageNet pre-trained) |
| **Classifier head** | Custom 4-class (fc: 1280 → 4) |
| **Input** | 224×224×3 RGB |
| **Normalization** | ImageNet: mean `[0.485, 0.456, 0.406]`, std `[0.229, 0.224, 0.225]` |
| **Output** | Softmax 4 kelas |
| **Format Export** | ONNX opset 14 |
| **Ukuran file** | ~15 MB |
| **Runtime** | onnxruntime CPUExecutionProvider |

### Kelas & Rentang HST

| Kelas | Fase | Rentang HST | Deskripsi |
|-------|------|-------------|-----------|
| 0 | Germination | 0–10 | Perkecambahan & awal tumbuh |
| 1 | Vegetative | 11–25 | Pertumbuhan vegetatif (daun, anakan) |
| 2 | Bulb Dev. | 26–50 | Pembentukan & pembesaran umbi |
| 3 | Maturation | 51–65 | Pematangan & siap panen |

### Dataset

- **Sumber:** Foto lapangan varietas Bima Brebes (Brebes, Jawa Tengah)
- **Augmentasi:** Rotasi, flip, brightness, contrast
- **Split:** Train/Validation/Test
- **Catatan:** Dataset asli tidak disertakan di repo publik (privasi)

---

## 🧪 Pengujian & Validasi

### Test End-to-End (Sudah Dilakukan)

**Skenario:** Foto fase Vegetatif dengan `hst: 20`

```bash
curl -X POST https://ficram-chat-api.ficramm.workers.dev/analyze-photo \
  -H "Content-Type: application/json" \
  -d '{"image_base64":"<b64>","hst":20}'
```

**Hasil:**
- ✅ Prediksi: `Vegetative` (confidence **0.9989**)
- ✅ Saran Gemini: 3 langkah perawatan spesifik untuk 20 HST
- ✅ Response time: ~3–5 detik (Pi + Gemini)

### Metrik Model

| Metrik | Nilai |
|--------|-------|
| Validation accuracy | > 95% |
| Inference time (Pi 5 CPU) | < 200ms |
| Model size (ONNX) | ~15 MB |
| Confidence rata-rata (test set) | > 0.90 |

*(Isi dengan angka aktual dari training kamu)*

---

## ⚠️ Catatan Operasional & Batasan

### 🔴 Batasan Saat Ini

| Aspek | Keterangan | Rencana Perbaikan |
|-------|------------|-------------------|
| **Tunnel URL** | Quick Tunnel `trycloudflare.com` berubah tiap restart | Named tunnel + systemd |
| **Uptime Pi** | Pi bisa mati/reboot → endpoint 502 | systemd service auto-restart |
| **Gemini max tokens** | Response bisa terpotong jika `maxOutputTokens` kecil | Set 700–1200, monitor |
| **User-Agent** | Cloudflare bisa block request tanpa UA valid | Frontend kirim UA browser |
| **Model accuracy** | 4 kelas saja, belum deteksi penyakit spesifik | Tambah kelas penyakit (trotol, moler, ulat) |
| **Offline mode** | Frontend bisa offline, tapi analisis AI butuh internet | Cache hasil terakhir |

### 🟡 Hal yang Perlu Diperhatikan

- **CORS:** Worker sudah set `Access-Control-Allow-Origin: *`
- **Compress foto:** Frontend kompres ke 800px JPEG 0.75 sebelum kirim (hemat kuota)
- **Latensi total:** Foto → Pi → Gemini ≈ 3–6 detik (tergantung jaringan)
- **Biaya:** Gemini free tier cukup untuk <1500 request/hari

---

## 🗺️ Roadmap Pengembangan

### Fase 1 (MVP) — ✅ Selesai
- [x] Model EfficientNetB0 4 kelas
- [x] Pi vision server + ONNX runtime
- [x] Cloudflare Worker + Gemini
- [x] PWA dashboard + kamera AI

### Fase 2 (Stabilisasi) — 🔄 In Progress
- [ ] Named tunnel `pi-vision.ficrammanifur.cv`
- [ ] systemd service Pi (auto-restart)
- [ ] Health check dashboard (uptime monitor)
- [ ] Retry mechanism + offline queue

### Fase 3 (Fitur) — 📋 Planned
- [ ] Deteksi penyakit spesifik (trotol, moler, ulat)
- [ ] Multi-bahasa (Jawa, Sunda)
- [ ] Integrasi cuaca real-time (Open-Meteo)
- [ ] Rekomendasi pupuk otomatis dengan dosis

### Fase 4 (Skala) — 💡 Ide
- [ ] Dashboard penyuluh (multi-petani)
- [ ] Notifikasi WhatsApp/Telegram
- [ ] Marketplace hasil panen
- [ ] Mobile app native (Flutter)

---

## 🐛 Troubleshooting

### ❌ Pi `/health` tidak merespons

```bash
# Cek proses
ps aux | grep pi_vision

# Cek log
tail -n 50 ~/tanipintar_pi/pi_vision.log

# Cek port
sudo lsof -i :26029

# Restart
pkill -f pi_vision_server.py
cd ~/tanipintar_pi && source venv_vision/bin/activate
nohup python3 pi_vision_server.py > pi_vision.log 2>&1 &
```

### ❌ Worker 502 "Gagal mengambil prediksi"

**Penyebab:** Tunnel mati / URL berubah

**Solusi:**
```bash
# Cek tunnel di Pi
ps aux | grep cloudflared

# Kalau mati, restart:
cloudflared tunnel --url http://127.0.0.1:26029

# Copy URL baru → update PI_VISION_URL di wrangler.toml
npx wrangler deploy
```

### ❌ Gemini error "API key invalid"

```bash
cd worker/
npx wrangler secret put GEMINI_API_KEY
# paste API key baru dari aistudio.google.com

# Verify
curl https://ficram-chat-api.ficramm.workers.dev/
# → "gemini_configured": true
```

### ❌ PWA tidak bisa akses kamera

- **Penyebab:** Bukan HTTPS / permission ditolak
- **Solusi:** Pastikan domain `https://` (bukan `http://`), izinkan akses kamera di browser

---

## 📄 Lisensi & Kredit

**Lisensi:** Proprietary — © 2025 Universitas Cendekia Abditama

**Kredit:**
- Model EfficientNetB0: [PyTorch Vision](https://pytorch.org/vision/)
- ONNX Runtime: [Microsoft](https://onnxruntime.ai/)
- Gemini API: [Google AI Studio](https://aistudio.google.com/)
- Cloudflare Workers/Pages/Tunnel: [Cloudflare](https://cloudflare.com/)

**Kontak:**
- Developer: Ficram Manifur
- Email: *(isi dengan email kamu)*
- Repository: *(isi dengan URL repo GitHub/GitLab)*

---

<div align="center">

**Dibuat dengan 🌱 untuk petani bawang Brebes**

[⬆ Kembali ke atas](#-tanipintar--teman-petani-pintar)

</div>
```

---

## ✨ Tambahan yang Saya Sarankan

Selain template di atas, ini **elemen tambahan** yang bikin README lebih jelas & profesional:

### 1. 📸 Screenshot / GIF Demo

Tambahkan di bagian atas setelah Ringkasan:

```markdown
## 🖼️ Tangkapan Layar

<p align="center">
  <img src="docs/screenshot-dashboard.png" width="250" alt="Dashboard"/>
  <img src="docs/screenshot-camera.png" width="250" alt="Kamera AI"/>
  <img src="docs/screenshot-result.png" width="250" alt="Hasil Analisis"/>
</p>
```

**Cara dapat screenshot:** buka PWA di Chrome desktop → DevTools → Toggle device toolbar (mobile view) → screenshot.

### 2. 🎬 GIF Demo End-to-End (Opsional)

```markdown
<p align="center">
  <img src="docs/demo.gif" alt="Demo TaniPintar" width="400"/>
</p>
```

Gunakan [ScreenToGif](https://www.screentogif.com/) atau `ffmpeg` untuk rekam → compress <5MB.

### 3. 🏆 Hasil Pengujian (Tabel Benchmark)

```markdown
## 📊 Benchmark

| Skenario | Latensi | Confidence | Akurasi |
|----------|---------|------------|---------|
| Foto Vegetatif (HST 20) | 3.2s | 0.9989 | ✅ |
| Foto Bulb Dev. (HST 35) | 3.5s | 0.9412 | ✅ |
| Foto Maturation (HST 55) | 3.1s | 0.9876 | ✅ |
| Foto blur | 3.0s | 0.6120 | ⚠️ |
```

### 4. 🔗 Diagram Arsitektur PNG (Selain Mermaid)

Kalau penguji buka README di viewer yang tidak render Mermaid, sediakan PNG:

```markdown
<p align="center">
  <img src="docs/architecture.png" alt="Arsitektur Sistem" width="100%"/>
</p>
```

Bikin di [draw.io](https://app.diagrams.net/) atau [Excalidraw](https://excalidraw.com/).

### 5. 📋 FAQ

```markdown
## ❓ FAQ

**Q: Apakah bisa dipakai untuk varietas bawang selain Bima Brebes?**  
A: Saat ini hanya Bima Brebes. Untuk varietas lain perlu retraining model.

**Q: Berapa biaya operasional per bulan?**  
A: Gemini free tier (<1500 req/hari), Cloudflare free tier (100k req/hari), listrik Pi ~Rp 30k/bulan. **Total ~Rp 30-50k/bulan**.

**Q: Apakah foto disimpan di cloud?**  
A: Tidak. Foto diproses di Pi lokal dan tidak disimpan permanen. Hanya hasil prediksi (teks) yang dikirim ke Gemini.
```

### 6. 📈 Badge Status Dinamis (Opsional)

Kalau punya akun [Shields.io](https://shields.io/) + endpoint uptime:

```markdown
![Uptime](https://img.shields.io/uptimerobot/ratio/7/m123456789)
![Last Commit](https://img.shields.io/github/last-commit/user/repo)
```

### 7. 👥 Tim & Kontributor

```markdown
## 👥 Tim

| Nama | Peran | Kontak |
|------|-------|--------|
| Ficram Manifur | Fullstack + ML | ficram@example.com |
| Dosen Pembimbing | Advisor | dosen@university.ac.id |
```

### 8. 📚 Referensi & Sitasi

```markdown
## 📚 Referensi

1. Tan, M., & Le, Q. (2019). *EfficientNet: Rethinking Model Scaling for Convolutional Neural Networks*. ICML.
2. Google AI. (2024). *Gemini API Documentation*. https://ai.google.dev/
3. Cloudflare. (2024). *Workers Documentation*. https://developers.cloudflare.com/workers/
```

### 9. 🔐 Keamanan & Privasi (Penting untuk Skripsi)

```markdown
## 🔐 Keamanan & Privasi

- **Foto tidak disimpan** di server manapun (hanya transit)
- **API key** disimpan sebagai Worker secret (tidak di repo)
- **HTTPS end-to-end** via Cloudflare Tunnel
- **Tidak ada data pribadi** yang dikumpulkan
- **Rate limiting** di Cloudflare (opsional)
```

### 10. 📞 Kontak & Dukungan

```markdown
## 📞 Dukungan

- 🐛 **Bug report:** [Buka issue](https://github.com/user/repo/issues)
- 💬 **Diskusi:** [GitHub Discussions](https://github.com/user/repo/discussions)
- 📧 **Email:** ficram@example.com
- 📱 **WhatsApp:** +62 xxx (opsional)
```
