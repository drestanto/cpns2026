# Formasi CPNS/PPPK 2026 - Unofficial Viewer

Situs tidak resmi untuk lihat, filter, dan sort data formasi CPNS/PPPK 2026 lebih fleksibel dibanding situs resminya — termasuk sort by gaji dan filter range gaji/usia yang gak ada di sana.

Demo: `https://<username>.github.io/cpns2026/` (aktifkan GitHub Pages di Settings repo ini)

Data bersumber dari API publik BKN (lihat di bawah), bukan data pribadi pelamar — hanya informasi lowongan formasi (instansi, jabatan, lokasi, syarat, gaji, dsb). Selalu cek [sscasn.bkn.go.id/daftar-formasi](https://sscasn.bkn.go.id/daftar-formasi/) untuk info resmi sebelum mendaftar.

## Cara ambil datanya sendiri (API)

Website resmi (`https://sscasn.bkn.go.id/daftar-formasi/`) adalah SPA yang mengambil datanya dari API publik berikut (ditemukan lewat reverse-engineering bundle JS-nya, tanpa perlu auth/API key):

**1. Daftar event seleksi**

```bash
curl -s -A "Mozilla/5.0" "https://api-rekrutmen.bkn.go.id/portal/api/event"
```

Contoh respons:

```json
{"status":200,"error":false,"message":"success","data":[
  {"event_id":"01a1f6d0-b9de-7098-8ffc-ea929f5ad285","nama_event":"Seleksi CASN Nasional 2026"},
  ...
]}
```

**2. Semua formasi untuk satu event** (ganti `{event_id}` dari respons di atas; tidak ada pagination, semua formasi event tersebut dikirim sekaligus)

```bash
curl -s -A "Mozilla/5.0" "https://api-rekrutmen.bkn.go.id/portal/api/spf/{event_id}" -o formasi.json
```

Field penting di tiap item `data[]`: `instansi`, `nama_jabatan`, `nama_event`, `jenis_pengadaan` (CPNS/PPPK), `jenis_formasi`, `lokasi_formasi`, `nama_pendidikan`, `jumlah` (kebutuhan), `usia_min`/`usia_max`, `penghasilan_min`/`penghasilan_max`, `jobdesc`, `persyaratan[]` (daftar dokumen wajib, nested).

## Reproduksi dataset lengkap (CSV)

Script crawler Python (loop semua event → gabung ke CSV) ada di repo utama proyek ini (`crawl.py`, tidak disertakan di sini karena repo ini cuma untuk hosting viewer statis). Alurnya:

1. `GET /portal/api/event` → ambil semua `event_id`
2. Loop tiap `event_id` → `GET /portal/api/spf/{event_id}`
3. Flatten tiap baris formasi ke CSV, dan `persyaratan[]` ke CSV relasi terpisah (`formasi_id -> dokumen`)

`formasi-slim.csv` di repo ini adalah hasil crawl di atas, sudah di-trim kolom yang gak dipakai viewer (`event_id`, `rekrutmen_id`, `jabatan_kode`, `group_pendidikan`, `is_disabilitas`, `is_butuh_str`) biar lebih ringan di-host.

## Struktur file

- `index.html`, `style.css`, `app.js` — viewer statis (table + filter + sort di desktop, card + infinite scroll di mobile), parsing CSV pakai [PapaParse](https://www.papaparse.com/) di Web Worker
- `formasi-slim.csv` — data hasil crawl

## Disclaimer

Bukan situs resmi, tidak berafiliasi dengan BKN. Data bisa saja telat update dibanding situs resmi. Dibikin iseng aja. wkwkwkwk 🤖
