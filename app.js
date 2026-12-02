const COLUMNS = [
  { key: "penghasilan_min", label: "Gaji Min", numeric: true, money: true, highlight: "col-gaji" },
  { key: "penghasilan_max", label: "Gaji Max", numeric: true, money: true, highlight: "col-gaji" },
  { key: "lokasi_formasi", label: "Lokasi", highlight: "col-lokasi", combobox: true },
  { key: "usia_min", label: "Usia Min", numeric: true, highlight: "col-usia" },
  { key: "usia_max", label: "Usia Max", numeric: true, highlight: "col-usia" },
  { key: "jumlah", label: "Kebutuhan", numeric: true, highlight: "col-kebutuhan" },
  { key: "instansi", label: "Instansi" },
  { key: "nama_jabatan", label: "Jabatan" },
  { key: "nama_event", label: "Seleksi" },
  { key: "jenis_pengadaan", label: "CPNS / PPPK" },
  { key: "jenis_formasi", label: "Kategori Formasi", combobox: true },
  { key: "nama_pendidikan", label: "Pendidikan" },
];

let allRows = [];
let filteredRows = [];
let sortKey = "penghasilan_max";
let sortDir = -1;
let expandedId = null;
let filters = {};

// desktop pagination
let page = 1;
let pageSize = 50;

// mobile infinite scroll
let mobileLoaded = 0;
const MOBILE_CHUNK = 25;
let io = null;

function fmtMoney(v) {
  if (v === null || v === undefined || isNaN(v)) return "-";
  return "Rp " + Number(v).toLocaleString("id-ID");
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function isMobile() {
  return window.matchMedia("(max-width: 760px)").matches;
}

function applyFilters() {
  const active = Object.entries(filters).filter(([, v]) => v);

  filteredRows = allRows.filter(r => {
    for (const [key, q] of active) {
      const col = COLUMNS.find(c => c.key === key);
      if (col && col.numeric) {
        if (q.startsWith(">=")) {
          const n = parseFloat(q.slice(2));
          if (!isNaN(n) && !(r[key] !== null && r[key] >= n)) return false;
          continue;
        }
        if (q.startsWith("<=")) {
          const n = parseFloat(q.slice(2));
          if (!isNaN(n) && !(r[key] !== null && r[key] <= n)) return false;
          continue;
        }
        const n = parseFloat(q);
        if (!isNaN(n) && r[key] !== n) return false;
        continue;
      }
      if (!r._search[key].includes(q.toLowerCase())) return false;
    }
    return true;
  });

  sortRows();
  page = 1;
  mobileLoaded = 0;

  if (isMobile()) renderMobile();
  else renderDesktop();
}

function sortRows() {
  if (!sortKey) return;
  const col = COLUMNS.find(c => c.key === sortKey);
  filteredRows.sort((a, b) => {
    let av = a[sortKey], bv = b[sortKey];
    if (col && col.numeric) {
      av = av === null ? -Infinity : av;
      bv = bv === null ? -Infinity : bv;
      return (av - bv) * sortDir;
    }
    av = (av || "").toString();
    bv = (bv || "").toString();
    return av.localeCompare(bv) * sortDir;
  });
}

// ---------- DESKTOP ----------
function renderDesktop() {
  document.getElementById("countInfo").textContent =
    `${filteredRows.length.toLocaleString("id-ID")} dari ${allRows.length.toLocaleString("id-ID")} formasi`;

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  if (page > totalPages) page = totalPages;
  const start = (page - 1) * pageSize;
  const pageRows = filteredRows.slice(start, start + pageSize);

  let html = "<table><thead><tr>";
  for (const col of COLUMNS) {
    let cls = sortKey === col.key ? (sortDir === 1 ? "sorted-asc" : "sorted-desc") : "";
    if (col.highlight) cls += " " + col.highlight;
    html += `<th data-key="${col.key}" class="${cls}" title="Klik buat sort">${col.label}</th>`;
  }
  html += "</tr><tr class=\"filter-row\">";
  for (const col of COLUMNS) {
    const v = filters[col.key] || "";
    const hint = col.numeric ? "coba >=5000000" : (col.combobox ? "pilih/ketik..." : "ketik yuk...");
    const listAttr = col.combobox ? `list="dl-${col.key}"` : "";
    html += `<th class="${col.highlight || ""}"><input data-key="${col.key}" ${listAttr} placeholder="${hint}" value="${escapeHtml(v)}" autocomplete="off"></th>`;
  }
  html += "</tr></thead><tbody>";

  for (const r of pageRows) {
    html += `<tr data-id="${r.id}">`;
    for (const col of COLUMNS) {
      let v = r[col.key];
      v = col.money ? fmtMoney(v) : (v === "" || v === null || v === undefined ? "-" : v);
      const cls = [col.numeric ? "num" : "", col.highlight || ""].filter(Boolean).join(" ");
      html += `<td class="${cls}" title="${escapeHtml(v)}">${escapeHtml(v)}</td>`;
    }
    html += "</tr>";
    if (expandedId === r.id) {
      html += `<tr class="detail-row"><td colspan="${COLUMNS.length}">${escapeHtml(r.jobdesc || "(tidak ada deskripsi)")}</td></tr>`;
    }
  }
  html += "</tbody></table>";
  document.getElementById("tableWrap").innerHTML = html;

  document.getElementById("pageInfo").textContent = `Halaman ${page} / ${totalPages}`;
  document.getElementById("prevBtn").disabled = page <= 1;
  document.getElementById("nextBtn").disabled = page >= totalPages;

  for (const th of document.querySelectorAll("thead tr:first-child th")) {
    th.addEventListener("click", () => {
      const key = th.dataset.key;
      if (sortKey === key) sortDir *= -1; else { sortKey = key; sortDir = 1; }
      sortRows();
      page = 1;
      renderDesktop();
    });
  }
  for (const input of document.querySelectorAll(".filter-row input")) {
    input.addEventListener("input", e => { filters[e.target.dataset.key] = e.target.value; applyFilters(); });
    input.addEventListener("click", e => e.stopPropagation());
  }
  for (const tr of document.querySelectorAll("tbody tr[data-id]")) {
    tr.addEventListener("click", () => {
      expandedId = expandedId === tr.dataset.id ? null : tr.dataset.id;
      renderDesktop();
    });
  }
}

// ---------- MOBILE ----------
function renderMobile() {
  document.getElementById("countInfo").textContent =
    `${filteredRows.length.toLocaleString("id-ID")} dari ${allRows.length.toLocaleString("id-ID")} formasi`;

  mobileLoaded = Math.min(MOBILE_CHUNK, filteredRows.length);
  renderMobileCards(true);
  setupInfiniteScroll();
}

function renderMobileCards(reset) {
  const list = document.getElementById("cardList");
  const rows = filteredRows.slice(0, mobileLoaded);
  const cardsHtml = rows.map(r => `
    <div class="card" data-id="${r.id}">
      <h3>${escapeHtml(r.nama_jabatan)}</h3>
      <div class="instansi">${escapeHtml(r.instansi)} &middot; ${escapeHtml(r.nama_event)}</div>
      <div class="row"><b>Lokasi:</b> ${escapeHtml(r.lokasi_formasi || "-")}</div>
      <div class="row"><b>Pendidikan:</b> ${escapeHtml(r.nama_pendidikan || "-")}</div>
      <div class="row"><b>Kebutuhan:</b> ${r.jumlah ?? "-"} orang &middot; <b>Usia:</b> ${r.usia_min ?? "?"}-${r.usia_max ?? "?"} th</div>
      <div class="row gaji">${fmtMoney(r.penghasilan_min)} - ${fmtMoney(r.penghasilan_max)}</div>
    </div>
  `).join("");
  list.innerHTML = cardsHtml + `<div id="loadMoreSentinel">${mobileLoaded < filteredRows.length ? "Memuat lebih banyak..." : (filteredRows.length ? "Semua data sudah dimuat." : "Tidak ada hasil.")}</div>`;
}

function setupInfiniteScroll() {
  if (io) io.disconnect();
  const sentinel = document.getElementById("loadMoreSentinel");
  io = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && mobileLoaded < filteredRows.length) {
      mobileLoaded = Math.min(mobileLoaded + MOBILE_CHUNK, filteredRows.length);
      renderMobileCards(false);
      setupInfiniteScroll();
    }
  }, { rootMargin: "200px" });
  io.observe(sentinel);
}

// ---------- EXPORT ----------
function exportCsv() {
  const cols = COLUMNS.map(c => c.key).concat(["jobdesc"]);
  const csv = Papa.unparse({
    fields: cols,
    data: allRows.map(r => cols.map(k => r[k] ?? "")),
  });
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `formasi-cpns-2026-all-${allRows.length}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------- INIT ----------
function wireToolbar() {
  document.getElementById("exportBtn").addEventListener("click", exportCsv);
  document.getElementById("resetBtn").addEventListener("click", () => {
    filters = {};
    sortKey = "penghasilan_max";
    sortDir = -1;
    applyFilters();
  });
  document.getElementById("prevBtn").addEventListener("click", () => { page--; renderDesktop(); });
  document.getElementById("nextBtn").addEventListener("click", () => { page++; renderDesktop(); });
  document.getElementById("pageSize").addEventListener("change", e => { pageSize = Number(e.target.value); page = 1; renderDesktop(); });
  window.addEventListener("resize", () => { if (isMobile()) renderMobile(); else renderDesktop(); });
}

function toNum(v) {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

function buildDatalists() {
  for (const col of COLUMNS.filter(c => c.combobox)) {
    const uniq = Array.from(new Set(allRows.map(r => r[col.key]).filter(Boolean))).sort();
    const dl = document.createElement("datalist");
    dl.id = `dl-${col.key}`;
    dl.innerHTML = uniq.map(v => `<option value="${escapeHtml(v)}">`).join("");
    document.body.appendChild(dl);
  }
}

Papa.parse(new URL("formasi-slim.csv", document.baseURI).href, {
  download: true,
  header: true,
  worker: true,
  skipEmptyLines: true,
  complete: function (results) {
    allRows = results.data.map(r => {
      r.jumlah = toNum(r.jumlah);
      r.usia_min = toNum(r.usia_min);
      r.usia_max = toNum(r.usia_max);
      r.penghasilan_min = toNum(r.penghasilan_min);
      r.penghasilan_max = toNum(r.penghasilan_max);
      r._search = {
        instansi: (r.instansi || "").toLowerCase(),
        nama_jabatan: (r.nama_jabatan || "").toLowerCase(),
        nama_event: (r.nama_event || "").toLowerCase(),
        jenis_pengadaan: (r.jenis_pengadaan || "").toLowerCase(),
        jenis_formasi: (r.jenis_formasi || "").toLowerCase(),
        lokasi_formasi: (r.lokasi_formasi || "").toLowerCase(),
        nama_pendidikan: (r.nama_pendidikan || "").toLowerCase(),
      };
      return r;
    });
    document.getElementById("status").textContent =
      `${allRows.length.toLocaleString("id-ID")} formasi dimuat · default sort: Gaji Max tertinggi`;
    buildDatalists();
    wireToolbar();
    applyFilters();
  },
  error: function (err) {
    document.getElementById("tableWrap").innerHTML =
      "Gagal memuat formasi-slim.csv: " + err;
  },
});
