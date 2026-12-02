/* Portofolio: proyek beserta bukti hasil kerja (gambar, PDF, dokumen).
   Data dan file disimpan di IndexedDB browser, tidak diunggah ke mana pun.
   Hasil unduhan berupa satu file HTML yang bisa dikirim, dan bisa dibuka lagi di sini untuk diedit. */
(function () {
  "use strict";

  var DB_NAME = "cv-otomatis-portofolio";
  var MAX_IMG_IN = 25 * 1024 * 1024, MAX_FILE = 8 * 1024 * 1024, MAX_SIDE = 1600, MAX_IMPORT = 120 * 1024 * 1024;
  var ALLOWED = { jpg: 1, jpeg: 1, png: 1, webp: 1, gif: 1, pdf: 1, doc: 1, docx: 1, ppt: 1, pptx: 1, xls: 1, xlsx: 1, txt: 1 };
  var ACCEPT = ".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt";
  var ID_RE = /^[a-z0-9]{6,40}$/;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text != null) { e.textContent = text; } return e; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function str(v, n) { return typeof v === "string" ? v.slice(0, n) : ""; }
  function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function safeName(t) { return (String(t || "portofolio").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "portofolio").slice(0, 40); }
  function ext(name) { var m = /\.([a-z0-9]+)$/i.exec(name || ""); return m ? m[1].toLowerCase() : ""; }
  function fmtSize(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function isImg(type) { return /^image\/(jpeg|png|webp|gif)$/.test(type || ""); }

  var toastEl = $("toast"), toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 4200);
  }

  /* ---------- Data ---------- */
  var S = blank(), files = {}, urls = {}, openSet = {}, memOnly = false, db = null;
  function blank() { return { profil: { nama: "", posisi: "", tentang: "", email: "", tautan: "", telepon: "", lokasi: "", foto: "", layanan: [], tpl: "standar", warna: "#2f5bea", mode: "auto" }, proyek: [] }; }
  function blankProject() { return { id: uid(), judul: "", peran: "", periode: "", alat: "", deskripsi: "", hasil: "", tautan: "", bukti: [] }; }

  function clean(o) {
    var r = blank();
    if (!o || typeof o !== "object") { return r; }
    var p = o.profil && typeof o.profil === "object" ? o.profil : {};
    r.profil = { nama: str(p.nama, 80), posisi: str(p.posisi, 100), tentang: str(p.tentang, 1500), email: str(p.email, 100), tautan: str(p.tautan, 600),
      telepon: str(p.telepon, 40), lokasi: str(p.lokasi, 80), foto: typeof p.foto === "string" && ID_RE.test(p.foto) ? p.foto : "",
      layanan: (Array.isArray(p.layanan) ? p.layanan : []).slice(0, 8).filter(function (x) { return x && typeof x === "object"; }).map(function (x) { return { judul: str(x.judul, 60), isi: str(x.isi, 400) }; }),
      tpl: TPL_IDS.indexOf(p.tpl) !== -1 ? p.tpl : "standar",
      warna: typeof p.warna === "string" && /^#[0-9a-f]{6}$/i.test(p.warna) ? p.warna.toLowerCase() : "#2f5bea",
      mode: p.mode === "light" || p.mode === "dark" ? p.mode : "auto" };
    (Array.isArray(o.proyek) ? o.proyek : []).slice(0, 60).forEach(function (x) {
      if (!x || typeof x !== "object") { return; }
      r.proyek.push({
        id: typeof x.id === "string" && ID_RE.test(x.id) ? x.id : uid(),
        judul: str(x.judul, 120), peran: str(x.peran, 100), periode: str(x.periode, 60), alat: str(x.alat, 200),
        deskripsi: str(x.deskripsi, 2500), hasil: str(x.hasil, 1000), tautan: str(x.tautan, 600),
        bukti: (Array.isArray(x.bukti) ? x.bukti : []).slice(0, 30).filter(function (b) { return b && typeof b.id === "string" && ID_RE.test(b.id); })
          .map(function (b) { return { id: b.id, nama: str(b.nama, 120) || "berkas", tipe: str(b.tipe, 80) }; })
      });
    });
    return r;
  }

  /* ---------- IndexedDB ---------- */
  function openDb() {
    return new Promise(function (res) {
      try {
        var rq = indexedDB.open(DB_NAME, 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore("kv"); };
        rq.onsuccess = function () { db = rq.result; res(); };
        rq.onerror = rq.onblocked = function () { memOnly = true; res(); };
      } catch (e) { memOnly = true; res(); }
    });
  }
  function idbRead() {
    return new Promise(function (res) {
      if (!db) { res({}); return; }
      var out = {}, rq = db.transaction("kv").objectStore("kv").openCursor();
      rq.onsuccess = function () { var c = rq.result; if (c) { out[c.key] = c.value; c.continue(); } else { res(out); } };
      rq.onerror = function () { res({}); };
    });
  }
  /* ops: [{k, v}] (v kosong berarti hapus); op.clear menghapus semuanya dulu. */
  function idbWrite(ops, clear) {
    return new Promise(function (res) {
      if (!db) { res(!memOnly); return; }
      try {
        var tx = db.transaction("kv", "readwrite"), st = tx.objectStore("kv");
        if (clear) { st.clear(); }
        ops.forEach(function (o) { if (o.v === undefined) { st.delete(o.k); } else { st.put(o.v, o.k); } });
        tx.oncomplete = function () { res(true); };
        tx.onerror = tx.onabort = function () { res(false); };
      } catch (e) { res(false); }
    });
  }
  var saveTimer = null, warned = false;
  function saveNow() {
    clearTimeout(saveTimer);
    idbWrite([{ k: "data", v: S }]).then(function (ok) {
      if (!ok && !warned) { warned = true; toast("Penyimpanan browser penuh atau diblokir. Unduh portofolio agar datamu aman."); }
    });
  }
  function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }

  function urlOf(id) {
    if (!urls[id] && files[id]) { urls[id] = URL.createObjectURL(files[id].blob); }
    return urls[id] || "";
  }
  function dropFile(id) {
    if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; }
    delete files[id];
    idbWrite([{ k: "f:" + id, v: undefined }]);
  }

  /* ---------- Pratinjau dan hasil unduhan (satu pembuat HTML) ---------- */
  var PV_CSS = [
    '.pv{--pv-bg:#fff;--pv-fg:#18202c;--pv-mut:#5b6676;--pv-line:#e1e6ee;--pv-base:#2f5bea;--pv-acc:var(--pv-base);--pv-soft:color-mix(in srgb,var(--pv-acc) 12%,var(--pv-bg));--pv-n:#f1f4f9;--pv-on:#fff;font-family:Inter,system-ui,-apple-system,"Segoe UI",Arial,sans-serif;color:var(--pv-fg);background:var(--pv-bg);line-height:1.55;padding:30px;border-radius:14px;font-size:15px}',
    '@media (prefers-color-scheme:dark){.pv{--pv-bg:#10151d;--pv-fg:#e8edf5;--pv-mut:#9aa6b8;--pv-line:#263041;--pv-acc:color-mix(in srgb,var(--pv-base) 55%,#fff);--pv-n:#182131;--pv-on:#0b1020}}',
    '.pv[data-t="light"]{--pv-bg:#fff;--pv-fg:#18202c;--pv-mut:#5b6676;--pv-line:#e1e6ee;--pv-acc:var(--pv-base);--pv-n:#f1f4f9;--pv-on:#fff}',
    '.pv[data-t="dark"]{--pv-bg:#10151d;--pv-fg:#e8edf5;--pv-mut:#9aa6b8;--pv-line:#263041;--pv-acc:color-mix(in srgb,var(--pv-base) 55%,#fff);--pv-n:#182131;--pv-on:#0b1020}',
    '.pv *{box-sizing:border-box}.pv a{color:var(--pv-acc)}',
    '.pv-head{padding-bottom:18px;border-bottom:2px solid var(--pv-acc);margin-bottom:22px}',
    '.pv-head h1{margin:0;font-size:32px;line-height:1.15;letter-spacing:-.02em}',
    '.pv-role{margin:4px 0 0;font-size:18px;color:var(--pv-acc);font-weight:600}',
    '.pv-about{margin:12px 0 0;white-space:pre-line;max-width:70ch}',
    '.pv-contact{margin:12px 0 0;display:flex;flex-wrap:wrap;gap:6px 16px;font-size:14px;color:var(--pv-mut)}',
    '.pv-grid{display:grid;gap:18px}',
    '.pv-card{border:1px solid var(--pv-line);border-radius:12px;padding:18px;display:grid;gap:10px;align-content:start}',
    '.pv-card h2{margin:0;font-size:20px;line-height:1.25}',
    '.pv-meta{margin:0;color:var(--pv-mut);font-size:14px}',
    '.pv-tags{margin:0;display:flex;flex-wrap:wrap;gap:6px}',
    '.pv-tags span{background:var(--pv-soft);color:var(--pv-acc);border-radius:999px;padding:2px 10px;font-size:12.5px;font-weight:600}',
    '.pv-card p{margin:0}.pv-card ul{margin:0;padding-left:20px;display:grid;gap:3px}',
    '.pv-impact{border-left:3px solid var(--pv-acc);padding-left:10px;white-space:pre-line}',
    '.pv-label{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--pv-mut)}',
    '.pv-proof{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}',
    '.pv-proof img{width:100%;height:110px;object-fit:cover;border-radius:8px;border:1px solid var(--pv-line);cursor:zoom-in;background:var(--pv-soft)}',
    '.pv .pv-file{display:flex;align-items:center;gap:8px;border:1px solid var(--pv-line);border-radius:8px;padding:8px 10px;font-size:13.5px;text-decoration:none;color:var(--pv-fg);min-width:0;word-break:break-word}',
    '.pv-ext{flex:none;background:var(--pv-soft);color:var(--pv-acc);border-radius:5px;padding:1px 6px;font-size:11px;font-weight:700;text-transform:uppercase}',
    '.pv img.zoom{position:fixed;inset:0;margin:auto;width:auto;height:auto;max-width:96vw;max-height:96vh;object-fit:contain;z-index:99;cursor:zoom-out;box-shadow:0 0 0 100vmax rgba(0,0,0,.82);border:0;background:#000}',
    '.pv-empty{color:var(--pv-mut);text-align:center;padding:40px 10px}',
    '@media (min-width:820px){.pv-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}',
    '.pv .pv-ic{width:1.15em;height:1.15em;flex:none}',
    '.pv-sample{margin:0 0 16px;background:var(--pv-soft);color:var(--pv-acc);border-radius:10px;padding:9px 12px;font-size:13px;font-weight:500}',
    '.pv-sub{margin:24px 0 12px;font-size:19px;letter-spacing:-.01em}',
    '.pv-svc{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}',
    '.pv-svc-i{border-radius:16px;padding:14px 16px;background:var(--pv-n)}',
    '.pv-svc-i:nth-child(odd){background:var(--pv-soft)}',
    '.pv-svc-i h4{margin:0 0 4px;font-size:16px}',
    '.pv-svc-i p{margin:0;font-size:14px;color:var(--pv-mut);white-space:pre-line}',
    '.pv .pv-photo{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:24px;background:var(--pv-soft)}',
    '.pv .pv-ph{display:flex;align-items:center;justify-content:center;font-size:44px;font-weight:700;color:var(--pv-acc)}',
    '.pv .pv-soc{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:0}',
    '.pv .pv-soc a{display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:12px;background:var(--pv-n);color:var(--pv-acc);text-decoration:none;font-size:18px}',
    '.pv .pv-soc a:hover{background:var(--pv-soft)}',
    '.pv-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}',
    '.pv-bar-r{justify-content:flex-end;margin-bottom:6px}',
    '.pv-brand{font-size:22px;font-weight:800;letter-spacing:-.02em}.pv-brand b{color:var(--pv-acc)}',
    '.pv .pv-theme{display:inline-flex;align-items:center;justify-content:center;width:42px;height:42px;padding:0;border:1px solid var(--pv-line);border-radius:50%;background:var(--pv-n);color:var(--pv-fg);cursor:pointer;font-size:18px}',
    '.pv .pv-btn{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:999px;padding:11px 20px;background:var(--pv-acc);color:var(--pv-on);font:inherit;font-size:14px;font-weight:600;cursor:pointer}',
    '.pv .pv-btn:hover{filter:brightness(1.08)}',
    '.pv-h2{display:flex;align-items:center;gap:14px;margin:0 0 14px;font-size:26px;letter-spacing:-.01em;text-transform:uppercase}',
    '.pv-h2::after{content:"";flex:1;height:2px;border-radius:2px;background:var(--pv-acc)}',
    '.t-samping .pv-shell{display:grid;gap:18px;grid-template-columns:minmax(0,1fr)}',
    '.t-samping .pv-side{border:1px solid var(--pv-line);border-radius:24px;padding:20px;display:grid;gap:14px;justify-items:center;text-align:center}',
    '.t-samping .pv-side .pv-photo{width:min(100%,170px);border-radius:28px}',
    '.t-samping .pv-side h1{margin:0;font-size:24px;line-height:1.2}',
    '.t-samping .pv-side .pv-role{margin:0;color:var(--pv-mut);font-weight:500;font-size:15px}',
    '.pv .pv-info{width:100%;background:var(--pv-n);border-radius:18px;padding:4px 14px;text-align:left;display:grid}',
    '.pv-info>div{display:flex;gap:12px;align-items:center;padding:11px 0;border-bottom:1px solid var(--pv-line);min-width:0}.pv-info>div:last-child{border-bottom:0}',
    '.pv-info .pv-ic{color:var(--pv-acc);width:20px;height:20px}',
    '.pv-info small{display:block;color:var(--pv-mut);font-size:12px}',
    '.pv-info .v{display:block;font-size:14px;font-weight:600;word-break:break-word}.pv-info .v a{color:var(--pv-fg);text-decoration:none}.pv-info .v a:hover{color:var(--pv-acc)}',
    '.pv-info-lg{max-width:520px}',
    '.pv .pv-tabs{display:flex;gap:8px;overflow-x:auto;padding:6px;border:1px solid var(--pv-line);border-radius:22px;margin-bottom:14px}',
    '.pv .pv-tab{display:flex;flex-direction:column;align-items:center;gap:4px;flex:1 0 76px;padding:11px 8px;border:0;border-radius:16px;background:var(--pv-n);color:var(--pv-fg);font:inherit;font-size:13px;font-weight:600;cursor:pointer}',
    '.pv .pv-tab .pv-ic{width:22px;height:22px}',
    '.pv .pv-tab.on{background:var(--pv-acc);color:var(--pv-on)}',
    '.t-samping .pv-pane{display:none;border:1px solid var(--pv-line);border-radius:24px;padding:22px}.t-samping .pv-pane.on{display:block}',
    '.t-samping .pv-about{margin:0;white-space:pre-line;max-width:68ch}',
    '.t-galeri .pv-hero{display:grid;justify-items:center;text-align:center;gap:10px;padding:4px 0 26px;border-bottom:1px solid var(--pv-line);margin-bottom:6px}',
    '.t-galeri .pv-hero .pv-photo{width:124px;border-radius:50%}',
    '.t-galeri .pv-hero h1{margin:6px 0 0;font-size:36px;line-height:1.1;letter-spacing:-.025em}',
    '.t-galeri .pv-hero .pv-role{margin:0;color:var(--pv-acc);font-weight:600;font-size:18px}',
    '.t-galeri .pv-hero .pv-about{margin:4px 0 0;max-width:62ch;color:var(--pv-mut);white-space:pre-line}',
    '.pv .pv-pills{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:8px 0 0}',
    '.pv .pv-pills a,.pv .pv-pills span{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--pv-line);border-radius:999px;padding:6px 13px;font-size:13.5px;font-weight:600;color:var(--pv-fg);text-decoration:none}',
    '.pv .pv-pills .pv-ic{color:var(--pv-acc)}',
    '.t-galeri .pv-card{padding:0;overflow:hidden;gap:0}',
    '.t-galeri .pv-cbody{padding:16px 18px 18px;display:grid;gap:10px;align-content:start}',
    '.pv .pv-cover{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;background:var(--pv-soft);border:0;border-radius:0;height:auto;cursor:zoom-in}',
    '.pv .pv-cover-ph{display:flex;align-items:center;justify-content:center;font-size:42px;font-weight:800;color:var(--pv-acc);cursor:default}',
    '@media (min-width:820px){.t-samping .pv-shell{grid-template-columns:minmax(230px,290px) minmax(0,1fr);align-items:start}}',
    '@media (max-width:520px){.pv{padding:18px}.pv-h2{font-size:21px}.t-galeri .pv-hero h1{font-size:28px}}',
    '@media print{.t-samping .pv-pane{display:block !important;margin-bottom:14px}.pv-theme,.pv-btn,.pv-tabs{display:none !important}.t-samping .pv-shell{grid-template-columns:250px minmax(0,1fr)}.pv-bar-r{display:none}}',
    '@media print{.pv{padding:0;border-radius:0}.pv-card{break-inside:avoid}.pv-grid{grid-template-columns:1fr 1fr}}'
  ].join("\n");

  /* ---------- Template, ikon, dan contoh isi ---------- */
  var THUMB = '<svg viewBox="0 0 60 80" aria-hidden="true"><rect x=".5" y=".5" width="59" height="79" rx="3" fill="#fff" stroke="currentColor" stroke-opacity=".3"/>';
  var TEMPLATES = [
    { id: "standar", name: "Standar",
      svg: THUMB + '<rect x="8" y="8" width="26" height="4" rx="1" fill="#1d2430"/><rect x="8" y="15" width="16" height="2.4" rx="1" fill="currentColor"/><rect x="8" y="21" width="44" height="1.2" fill="currentColor"/>' +
        '<g fill="#e6ecfd" stroke="#cfd5df" stroke-width=".6"><rect x="8" y="28" width="20" height="20" rx="2"/><rect x="32" y="28" width="20" height="20" rx="2"/><rect x="8" y="52" width="20" height="20" rx="2"/><rect x="32" y="52" width="20" height="20" rx="2"/></g></svg>' },
    { id: "samping", name: "Profil Samping",
      svg: THUMB + '<rect x="27" y="6" width="8" height="8" rx="2" fill="currentColor"/><rect x="37" y="6" width="8" height="8" rx="2" fill="#dde2ea"/><rect x="47" y="6" width="8" height="8" rx="2" fill="#dde2ea"/>' +
        '<rect x="5" y="18" width="18" height="56" rx="3" fill="#f1f4f9" stroke="#cfd5df" stroke-width=".6"/><rect x="8" y="22" width="12" height="12" rx="3" fill="currentColor"/>' +
        '<rect x="8" y="38" width="12" height="2" rx="1" fill="#1d2430"/><g fill="#cfd5df"><rect x="8" y="44" width="12" height="1.6" rx=".8"/><rect x="8" y="49" width="12" height="1.6" rx=".8"/><rect x="8" y="54" width="12" height="1.6" rx=".8"/></g>' +
        '<rect x="27" y="18" width="28" height="56" rx="3" fill="#fff" stroke="#cfd5df" stroke-width=".6"/><rect x="31" y="23" width="14" height="3" rx="1" fill="#1d2430"/>' +
        '<g fill="#e6ecfd" stroke="#cfd5df" stroke-width=".6"><rect x="31" y="32" width="20" height="14" rx="2"/><rect x="31" y="50" width="20" height="14" rx="2"/></g></svg>' },
    { id: "galeri", name: "Galeri",
      svg: THUMB + '<circle cx="30" cy="14" r="6" fill="currentColor"/><rect x="19" y="24" width="22" height="3" rx="1" fill="#1d2430"/><rect x="23" y="30" width="14" height="2" rx="1" fill="#cfd5df"/>' +
        '<g fill="#fff" stroke="#cfd5df" stroke-width=".6"><rect x="6" y="38" width="22" height="34" rx="2"/><rect x="32" y="38" width="22" height="34" rx="2"/></g>' +
        '<g fill="#e6ecfd"><rect x="6.3" y="38.3" width="21.4" height="16" rx="1.7"/><rect x="32.3" y="38.3" width="21.4" height="16" rx="1.7"/></g>' +
        '<g fill="#cfd5df"><rect x="9" y="59" width="14" height="2" rx="1"/><rect x="9" y="64" width="10" height="1.6" rx=".8"/><rect x="35" y="59" width="14" height="2" rx="1"/><rect x="35" y="64" width="10" height="1.6" rx=".8"/></g></svg>' }
  ];
  var TPL_IDS = TEMPLATES.map(function (t) { return t.id; });
  var COLORS = [["#2f5bea", "Biru"], ["#0f766e", "Hijau tosca"], ["#2f6f3e", "Hijau"], ["#c2410c", "Oranye"], ["#b4281f", "Merah"], ["#be185d", "Merah muda"], ["#6d3fc0", "Ungu"], ["#1f2937", "Arang"]];
  var MODES = [["auto", "Otomatis"], ["light", "Terang"], ["dark", "Gelap"]];

  /* Contoh isi (tokoh fiktif) supaya template langsung terlihat sebelum pengguna mengisi apa pun. */
  var SAMPLE = {
    profil: {
      nama: "Rina Pratama", posisi: "UI/UX Designer dan Frontend Developer",
      tentang: "Saya merancang dan membangun antarmuka web yang rapi dan mudah dipakai. Sudah lebih dari tiga tahun bekerja bersama tim produk, desain, dan engineering di perusahaan rintisan.\nSaya senang mengubah alur yang membingungkan menjadi langkah yang jelas.",
      email: "rina.pratama@email.com", telepon: "+62 812-0000-0000", lokasi: "Bandung, Indonesia",
      tautan: "linkedin.com/in/rinapratama\ngithub.com/rinapratama\ninstagram.com/rinapratama",
      layanan: [
        { judul: "Desain Antarmuka", isi: "Wireframe, prototipe, dan sistem desain di Figma yang siap diserahkan ke developer." },
        { judul: "Pengembangan Web", isi: "Membangun situs dan aplikasi dengan React yang cepat dan mudah dirawat." },
        { judul: "Riset Pengguna", isi: "Wawancara dan uji kegunaan untuk menemukan masalah sebelum fitur dibangun." },
        { judul: "Mentoring", isi: "Membimbing desainer dan developer pemula lewat kelas dan sesi review portofolio." }
      ]
    },
    proyek: [
      { judul: "Redesain aplikasi kasir", peran: "Desainer utama", periode: "Mar 2024 - Agu 2024", alat: "Figma, React, Maze",
        deskripsi: "Memetakan alur kerja kasir di 12 toko\nMembuat prototipe dan mengujinya dengan 15 kasir\nMenyusun komponen desain yang dipakai tim engineering",
        hasil: "Waktu satu transaksi turun dari 45 detik menjadi 20 detik" },
      { judul: "Dasbor penjualan untuk UMKM", peran: "Frontend developer", periode: "Okt 2023 - Jan 2024", alat: "React, TypeScript, Recharts",
        deskripsi: "Membangun grafik penjualan harian dan bulanan\nMenambahkan ekspor laporan ke Excel", hasil: "Laporan bulanan yang tadinya dibuat manual selesai dalam hitungan menit" },
      { judul: "Aplikasi belajar bahasa Inggris", peran: "UI designer", periode: "2023", alat: "Figma, Illustrator",
        deskripsi: "Merancang 40 layar untuk iOS dan Android\nMembuat ilustrasi dan ikon khusus", hasil: "" }
    ]
  };

  /* Ikon: Feather (lisensi MIT) */
  var IC = {
    mail: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><path d="M22 6l-10 7L2 6"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    work: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
    github: '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"/>',
    twitter: '<path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"/>',
    instagram: '<rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/>',
    facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
    youtube: '<path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><path d="M9.75 15.02l5.75-3.27-5.75-3.27z"/>'
  };
  var BRAND_NAME = { linkedin: "LinkedIn", github: "GitHub", twitter: "X / Twitter", instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", globe: "Situs web" };
  function ico(n) { return '<svg class="pv-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || IC.globe) + "</svg>"; }
  function brandOf(u) {
    var h = u.replace(/^https?:\/\//i, "").split("/")[0].toLowerCase().replace(/^www\./, "");
    if (/(^|\.)linkedin\.com$/.test(h)) { return "linkedin"; }
    if (/(^|\.)github\.com$/.test(h)) { return "github"; }
    if (/(^|\.)(twitter|x)\.com$/.test(h)) { return "twitter"; }
    if (/(^|\.)instagram\.com$/.test(h)) { return "instagram"; }
    if (/(^|\.)(facebook|fb)\.com$/.test(h)) { return "facebook"; }
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(h)) { return "youtube"; }
    return "globe";
  }
  function hostOf(u) { return u.replace(/^https?:\/\//i, "").replace(/\/$/, ""); }
  function mailOk(m) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m); }
  function initials(n) { return String(n || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return x.charAt(0).toUpperCase(); }).join("") || "?"; }

  function safeUrl(u) {
    u = (u || "").trim();
    if (/^https?:\/\/\S+$/i.test(u)) { return u; }
    if (!/:/.test(u) && /^[^\s@\/]+\.[^\s@]{2,}(\/\S*)?$/.test(u)) { return "https://" + u; }
    return "";
  }
  function lines(t) { return String(t || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean); }
  function linkItems(pr) { return lines(pr.tautan).map(safeUrl).filter(Boolean).map(function (u) { return { u: u, b: brandOf(u), t: hostOf(u) }; }); }
  function isBlank(st) { var p = st.profil; return !p.nama && !p.posisi && !p.tentang && !p.layanan.length && !st.proyek.length; }
  function sampleState() {
    var st = clean(SAMPLE), pr = S.profil;
    st.profil.tpl = pr.tpl; st.profil.warna = pr.warna; st.profil.mode = pr.mode;
    return st;
  }

  /* ---------- Potongan tampilan yang dipakai bersama ---------- */
  function extA(u, inner, cls, label) {
    return "<a" + (cls ? ' class="' + cls + '"' : "") + ' href="' + esc(u) + '" target="_blank" rel="noopener noreferrer"' + (label ? ' aria-label="' + esc(label) + '" title="' + esc(label) + '"' : "") + ">" + inner + "</a>";
  }
  function photoHtml(pr, fileUrl) {
    if (pr.foto && files[pr.foto]) { return '<img class="pv-photo" data-fid="' + pr.foto + '" src="' + esc(fileUrl(pr.foto)) + '" alt="' + esc(pr.nama || "Foto profil") + '">'; }
    return '<div class="pv-photo pv-ph" aria-hidden="true">' + esc(initials(pr.nama)) + "</div>";
  }
  function socialHtml(pr) {
    var ls = linkItems(pr);
    if (!ls.length) { return ""; }
    return '<p class="pv-soc">' + ls.map(function (l) { return extA(l.u, ico(l.b), "", BRAND_NAME[l.b] + ": " + l.t); }).join("") + "</p>";
  }
  function serviceHtml(pr) {
    var sv = pr.layanan.filter(function (s) { return s.judul || s.isi; });
    if (!sv.length) { return ""; }
    return '<h3 class="pv-sub">Yang saya kerjakan</h3><div class="pv-svc">' + sv.map(function (s) {
      return '<div class="pv-svc-i"><h4>' + esc(s.judul || "Layanan") + "</h4>" + (s.isi ? "<p>" + esc(s.isi) + "</p>" : "") + "</div>";
    }).join("") + "</div>";
  }
  function themeBtn() { return '<button type="button" class="pv-theme" data-act="theme" aria-label="Ganti mode terang atau gelap" title="Ganti mode terang atau gelap">' + ico("moon") + "</button>"; }
  function infoRow(icon, label, value, href, ext) {
    var v = href ? '<a href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + value + "</a>" : value;
    return "<div>" + ico(icon) + '<span><small>' + esc(label) + '</small><span class="v">' + v + "</span></span></div>";
  }
  function contactRows(pr) {
    var rows = [], em = pr.email.trim(), tl = pr.telepon.trim(), lk = pr.lokasi.trim();
    if (mailOk(em)) { rows.push(infoRow("mail", "Email", esc(em), "mailto:" + em)); }
    if (tl) { var dg = tl.replace(/[^0-9+]/g, ""); rows.push(infoRow("phone", "Telepon", esc(tl), dg ? "tel:" + dg : "")); }
    if (lk) { rows.push(infoRow("pin", "Lokasi", esc(lk), "")); }
    return rows;
  }

  function projectHtml(p, fileUrl, cover) {
    var h = [], bs = p.bukti.filter(function (b) { return files[b.id]; }), cv = null, i;
    if (cover) { for (i = 0; i < bs.length; i++) { if (isImg(files[bs[i].id].type)) { cv = bs[i]; break; } } }
    h.push('<article class="pv-card">');
    if (cover) {
      if (cv) { h.push('<img class="pv-cover" data-fid="' + cv.id + '" src="' + esc(fileUrl(cv.id)) + '" alt="' + esc(cv.nama) + '" title="' + esc(cv.nama) + '">'); }
      else { h.push('<div class="pv-cover pv-cover-ph" aria-hidden="true">' + esc(initials(p.judul)) + "</div>"); }
      h.push('<div class="pv-cbody">');
    }
    h.push("<h2>" + esc(p.judul || "Proyek tanpa judul") + "</h2>");
    var meta = [p.peran, p.periode].filter(Boolean).join("  ·  ");
    if (meta) { h.push('<p class="pv-meta">' + esc(meta) + "</p>"); }
    var tags = p.alat.split(",").map(function (t) { return t.trim(); }).filter(Boolean);
    if (tags.length) { h.push('<p class="pv-tags">' + tags.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</p>"); }
    var d = lines(p.deskripsi).map(function (l) { return l.replace(/^[-•*]\s*/, ""); });
    if (d.length === 1) { h.push("<p>" + esc(d[0]) + "</p>"); }
    else if (d.length > 1) { h.push("<ul>" + d.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul>"); }
    if (p.hasil.trim()) { h.push('<p class="pv-impact"><b>Hasil:</b> ' + esc(p.hasil.trim()) + "</p>"); }
    var ls = lines(p.tautan).map(safeUrl).filter(Boolean);
    if (ls.length) { h.push('<p class="pv-meta">' + ls.map(function (u) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(hostOf(u)) + "</a>"; }).join("  ·  ") + "</p>"); }
    var rest = cv ? bs.filter(function (b) { return b !== cv; }) : bs;
    if (rest.length) {
      h.push('<p class="pv-label">Bukti hasil kerja</p><div class="pv-proof">');
      rest.forEach(function (b) {
        var u = fileUrl(b.id);
        if (isImg(files[b.id].type)) { h.push('<img data-fid="' + b.id + '" src="' + esc(u) + '" alt="' + esc(b.nama) + '" title="' + esc(b.nama) + '">'); }
        else { h.push('<a class="pv-file" data-fid="' + b.id + '" href="' + esc(u) + '" download="' + esc(b.nama) + '"><span class="pv-ext">' + esc(ext(b.nama) || "file") + "</span><span>" + esc(b.nama) + "</span></a>"); }
      });
      h.push("</div>");
    }
    if (cover) { h.push("</div>"); }
    h.push("</article>");
    return h.join("");
  }

  /* ---------- Tiga template ---------- */
  function viewStandar(st, fileUrl) {
    var pr = st.profil, h = [], contact = [];
    h.push('<header class="pv-head"><h1>' + esc(pr.nama || "Nama kamu") + "</h1>");
    if (pr.posisi) { h.push('<p class="pv-role">' + esc(pr.posisi) + "</p>"); }
    if (pr.tentang) { h.push('<p class="pv-about">' + esc(pr.tentang) + "</p>"); }
    if (mailOk(pr.email.trim())) { contact.push('<a href="mailto:' + esc(pr.email.trim()) + '">' + esc(pr.email.trim()) + "</a>"); }
    if (pr.telepon.trim()) { contact.push(esc(pr.telepon.trim())); }
    if (pr.lokasi.trim()) { contact.push(esc(pr.lokasi.trim())); }
    linkItems(pr).forEach(function (l) { contact.push(extA(l.u, esc(l.t))); });
    if (contact.length) { h.push('<p class="pv-contact">' + contact.map(function (c) { return "<span>" + c + "</span>"; }).join("") + "</p>"); }
    h.push("</header>");
    h.push(serviceHtml(pr));
    if (st.proyek.length && pr.layanan.length) { h.push('<h3 class="pv-sub">Proyek</h3>'); }
    h.push('<div class="pv-grid">');
    st.proyek.forEach(function (p) { h.push(projectHtml(p, fileUrl, false)); });
    h.push("</div>");
    return h.join("");
  }

  function tabBtn(k, icon, label, on) {
    return '<button type="button" class="pv-tab' + (on ? " on" : "") + '" role="tab" aria-selected="' + (on ? "true" : "false") + '" data-tab="' + k + '">' + ico(icon) + "<span>" + label + "</span></button>";
  }
  function viewSamping(st, fileUrl) {
    var pr = st.profil, h = [], nm = (pr.nama || "Nama kamu").trim().split(/\s+/), first = nm.shift(), rest = nm.join(" ");
    h.push('<div class="pv-bar"><span class="pv-brand">' + esc(first) + (rest ? " <b>" + esc(rest) + "</b>" : "") + "</span>" + themeBtn() + "</div>");
    h.push('<div class="pv-shell"><aside class="pv-side">' + photoHtml(pr, fileUrl) + "<h1>" + esc(pr.nama || "Nama kamu") + "</h1>");
    if (pr.posisi) { h.push('<p class="pv-role">' + esc(pr.posisi) + "</p>"); }
    h.push(socialHtml(pr));
    var rows = contactRows(pr);
    if (rows.length) { h.push('<div class="pv-info">' + rows.join("") + "</div>"); }
    h.push('<button type="button" class="pv-btn" data-act="print">' + ico("print") + "<span>Cetak / Simpan PDF</span></button></aside>");
    h.push('<div class="pv-mainc"><nav class="pv-tabs" role="tablist" aria-label="Bagian portofolio">' + tabBtn("home", "home", "Beranda", true) + tabBtn("work", "work", "Proyek", false) + tabBtn("contact", "user", "Kontak", false) + "</nav>");
    h.push('<section class="pv-pane on" data-pane="home" role="tabpanel"><h2 class="pv-h2">Tentang saya</h2>');
    h.push(pr.tentang ? '<p class="pv-about">' + esc(pr.tentang) + "</p>" : '<p class="pv-meta">Isi bagian Tentang saya di editor.</p>');
    h.push(serviceHtml(pr) + "</section>");
    h.push('<section class="pv-pane" data-pane="work" role="tabpanel"><h2 class="pv-h2">Proyek</h2>');
    if (st.proyek.length) { h.push('<div class="pv-grid">' + st.proyek.map(function (p) { return projectHtml(p, fileUrl, false); }).join("") + "</div>"); }
    else { h.push('<p class="pv-meta">Belum ada proyek.</p>'); }
    h.push("</section>");
    var crow = rows.slice();
    linkItems(pr).forEach(function (l) { crow.push(infoRow(l.b, BRAND_NAME[l.b], esc(l.t), l.u, true)); });
    h.push('<section class="pv-pane" data-pane="contact" role="tabpanel"><h2 class="pv-h2">Kontak</h2>' + (crow.length ? '<div class="pv-info pv-info-lg">' + crow.join("") + "</div>" : '<p class="pv-meta">Isi email atau tautan di editor.</p>') + "</section>");
    h.push("</div></div>");
    return h.join("");
  }

  function viewGaleri(st, fileUrl) {
    var pr = st.profil, h = [], pills = [], em = pr.email.trim(), tl = pr.telepon.trim(), lk = pr.lokasi.trim();
    if (mailOk(em)) { pills.push('<a href="mailto:' + esc(em) + '">' + ico("mail") + esc(em) + "</a>"); }
    if (tl) { var dg = tl.replace(/[^0-9+]/g, ""); pills.push(dg ? '<a href="tel:' + dg + '">' + ico("phone") + esc(tl) + "</a>" : "<span>" + ico("phone") + esc(tl) + "</span>"); }
    if (lk) { pills.push("<span>" + ico("pin") + esc(lk) + "</span>"); }
    linkItems(pr).forEach(function (l) { pills.push(extA(l.u, ico(l.b) + esc(BRAND_NAME[l.b]))); });
    h.push('<div class="pv-bar pv-bar-r">' + themeBtn() + "</div>");
    h.push('<header class="pv-hero">' + photoHtml(pr, fileUrl) + "<h1>" + esc(pr.nama || "Nama kamu") + "</h1>");
    if (pr.posisi) { h.push('<p class="pv-role">' + esc(pr.posisi) + "</p>"); }
    if (pr.tentang) { h.push('<p class="pv-about">' + esc(pr.tentang) + "</p>"); }
    if (pills.length) { h.push('<p class="pv-pills">' + pills.join("") + "</p>"); }
    h.push("</header>");
    h.push(serviceHtml(pr));
    if (st.proyek.length) {
      h.push('<h3 class="pv-sub">Proyek</h3><div class="pv-grid">' + st.proyek.map(function (p) { return projectHtml(p, fileUrl, true); }).join("") + "</div>");
    }
    return h.join("");
  }

  function viewHtml(fileUrl, st) {
    st = st || S;
    if (isBlank(st)) { return '<div class="pv-empty">Pratinjau portofolio akan muncul di sini setelah kamu mengisi profil atau menambah proyek.</div>'; }
    var t = st.profil.tpl;
    return t === "samping" ? viewSamping(st, fileUrl) : t === "galeri" ? viewGaleri(st, fileUrl) : viewStandar(st, fileUrl);
  }

  /* Satu penangan klik untuk pratinjau dan file HTML hasil unduhan (ditanam apa adanya, jadi tidak boleh memakai variabel di luar fungsi ini). */
  function pvClick(e) {
    var t = e.target;
    if (!t || !t.closest) { return; }
    var z = t.closest("img[data-fid]");
    if (z && !z.classList.contains("pv-photo")) { z.classList.toggle("zoom"); return; }
    var tb = t.closest("[data-tab]"), i, a;
    if (tb) {
      var pv = tb.closest(".pv"), k = tb.getAttribute("data-tab");
      a = pv.querySelectorAll("[data-tab]");
      for (i = 0; i < a.length; i++) { var on = a[i] === tb; a[i].classList.toggle("on", on); a[i].setAttribute("aria-selected", on ? "true" : "false"); }
      a = pv.querySelectorAll("[data-pane]");
      for (i = 0; i < a.length; i++) { a[i].classList.toggle("on", a[i].getAttribute("data-pane") === k); }
      return;
    }
    var th = t.closest('[data-act="theme"]');
    if (th) {
      var p2 = th.closest(".pv"), c = p2.getAttribute("data-t");
      var dark = c === "dark" || (c !== "light" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
      p2.setAttribute("data-t", dark ? "light" : "dark");
      if (!p2.id) { document.body.style.background = dark ? "#f3f5f9" : "#0b0f16"; }
      return;
    }
    if (t.closest('[data-act="print"]')) { window.print(); }
  }

  function setPhoto(f) {
    var pr = S.profil;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > MAX_IMG_IN) { toast("Foto harus berformat JPG, PNG, atau WebP, maksimal 25 MB."); return; }
    toast("Memproses foto...");
    shrink(f, 900).then(function (blob) {
      var id = uid(), old = pr.foto;
      files[id] = { blob: blob, name: f.name, type: blob.type || f.type };
      return idbWrite([{ k: "f:" + id, v: files[id] }]).then(function (ok) {
        if (!ok) { delete files[id]; toast("Penyimpanan penuh, foto tidak tersimpan."); return; }
        if (old) { dropFile(old); }
        pr.foto = id; saveNow(); buildEditor(); renderPreview(); toast("Foto ditambahkan.");
      });
    });
  }

  function loadSample() {
    if (!isBlank(S) && !confirm("Isi portofolio yang sekarang akan diganti dengan contoh. Lanjutkan?")) { return; }
    Object.keys(files).forEach(dropFile);
    var ns = clean(SAMPLE), pr = S.profil;
    ns.profil.tpl = pr.tpl; ns.profil.warna = pr.warna; ns.profil.mode = pr.mode;
    S = ns; openSet = {}; saveNow(); buildEditor(); renderPreview();
    toast("Contoh diisi. Ganti dengan datamu sendiri.");
  }

  var pvTimer = null;
  function renderPreview() {
    var pv = $("pf-view"), pr = S.profil, cur = pv.getAttribute("data-t"), at = pv.querySelector(".pv-tab.on"), key = at ? at.getAttribute("data-tab") : "";
    var demo = isBlank(S);
    pv.className = "pv t-" + pr.tpl;
    pv.style.setProperty("--pv-base", pr.warna);
    if (!cur && pr.mode !== "auto") { cur = pr.mode; }
    if (cur) { pv.setAttribute("data-t", cur); } else { pv.removeAttribute("data-t"); }
    pv.innerHTML = (demo ? '<p class="pv-sample">Ini contoh tampilan. Isi profilmu atau tekan "Isi dengan contoh" di editor.</p>' : "") + viewHtml(urlOf, demo ? sampleState() : S);
    if (key) { var tb = pv.querySelector('[data-tab="' + key + '"]'); if (tb) { tb.click(); } }
  }
  function schedulePreview() { clearTimeout(pvTimer); pvTimer = setTimeout(renderPreview, 150); }
  function changed() { scheduleSave(); schedulePreview(); }

  /* ---------- Berkas: gambar dikecilkan, jenis berkas dibatasi ---------- */
  function shrink(file, side) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || typeof createImageBitmap !== "function") { return Promise.resolve(file); }
    return createImageBitmap(file).then(function (bmp) {
      var sc = Math.min(1, (side || MAX_SIDE) / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(bmp.width * sc)); c.height = Math.max(1, Math.round(bmp.height * sc));
      var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise(function (res) { c.toBlob(function (b) { res(b && b.size < file.size ? b : file); }, "image/jpeg", 0.85); });
    }).catch(function () { return file; });
  }
  function mimeFor(name, type) {
    if (type) { return type; }
    var m = { pdf: "application/pdf", txt: "text/plain", doc: "application/msword", xls: "application/vnd.ms-excel", ppt: "application/vnd.ms-powerpoint" };
    return m[ext(name)] || "application/octet-stream";
  }
  function addFiles(p, list) {
    var arr = Array.prototype.slice.call(list), bad = [], chain = Promise.resolve();
    toast("Memproses berkas...");
    arr.forEach(function (f) {
      chain = chain.then(function () {
        if (p.bukti.length >= 30) { bad.push(f.name + " (maksimal 30 bukti per proyek)"); return; }
        if (!ALLOWED[ext(f.name)]) { bad.push(f.name + " (jenis berkas tidak didukung)"); return; }
        var img = /^image\//.test(f.type);
        if (f.size > (img ? MAX_IMG_IN : MAX_FILE)) { bad.push(f.name + " (terlalu besar, maksimal " + (img ? "25" : "8") + " MB)"); return; }
        return shrink(f).then(function (blob) {
          var id = uid(), type = mimeFor(f.name, blob.type || f.type);
          files[id] = { blob: blob, name: f.name, type: type };
          p.bukti.push({ id: id, nama: f.name.slice(0, 120), tipe: type });
          return idbWrite([{ k: "f:" + id, v: files[id] }]).then(function (ok) {
            if (!ok) { p.bukti.pop(); delete files[id]; bad.push(f.name + " (penyimpanan penuh)"); }
          });
        });
      });
    });
    return chain.then(function () {
      saveNow(); buildEditor(); renderPreview();
      toast(bad.length ? "Tidak semua berkas masuk: " + bad.join("; ") : "Berkas ditambahkan.");
    });
  }

  /* ---------- Editor ---------- */
  var fid = 0;
  function field(label, val, max, set, o) {
    o = o || {};
    var d = el("div", "field"), id = "pf" + (++fid), lb = el("label", null, label);
    lb.htmlFor = id;
    var inp = o.area ? el("textarea") : el("input");
    inp.id = id; if (!o.area) { inp.type = "text"; }
    inp.value = val; inp.maxLength = max; if (o.ph) { inp.placeholder = o.ph; } if (o.rows) { inp.rows = o.rows; }
    inp.addEventListener("input", function () { set(inp.value); if (o.after) { o.after(inp.value); } changed(); });
    d.appendChild(lb); d.appendChild(inp);
    if (o.hint) { d.appendChild(el("p", "note", o.hint)); }
    return d;
  }
  function btn(text, cls, fn) { var b = el("button", cls || "", text); b.type = "button"; b.addEventListener("click", fn); return b; }

  function totalBytes() {
    var n = 0, id; for (id in files) { if (files.hasOwnProperty(id)) { n += files[id].blob.size; } } return n;
  }

  function buildEditor() {
    var root = $("pf-edit"); root.textContent = ""; fid = 0;
    if (memOnly) { root.appendChild(el("p", "pf-warn", "Penyimpanan browser tidak tersedia, jadi data hilang saat halaman ditutup. Unduh portofolio untuk menyimpannya.")); }

    var top = el("div", "pf-actions");
    var imp = el("input"); imp.type = "file"; imp.accept = ".docx,.html,.htm,text/html"; imp.hidden = true;
    imp.addEventListener("change", function () { var f = imp.files && imp.files[0]; imp.value = ""; if (f) { importFile(f); } });
    top.appendChild(btn("Buka portofolio dari file", "", function () { imp.click(); }));
    top.appendChild(btn("Ambil data dari CV", "", fromCv));
    top.appendChild(btn("Isi dengan contoh", "", loadSample));
    top.appendChild(imp);
    root.appendChild(top);
    root.appendChild(el("p", "note", "Simpan portofolio sebagai Word atau HTML, lalu buka file itu di sini lagi (di perangkat mana pun) untuk melanjutkan mengedit. PDF (Cetak / PDF) cocok untuk dikirim, tapi tidak bisa dibuka lagi untuk diedit."));

    var pr = S.profil;

    root.appendChild(el("h2", "pf-h", "Tampilan"));
    var tw = el("div", "pf-stack"), tg = el("div", "tpl-grid"), tbtns = [];
    TEMPLATES.forEach(function (t) {
      var b = btn("", "tpl", function () {
        pr.tpl = t.id; scheduleSave(); renderPreview();
        tbtns.forEach(function (x) { x.b.setAttribute("aria-pressed", String(x.id === pr.tpl)); });
      });
      b.setAttribute("aria-pressed", String(pr.tpl === t.id));
      var th = el("span", "tpl-thumb"); th.innerHTML = t.svg;
      b.appendChild(th); b.appendChild(el("span", "tpl-name", t.name));
      tg.appendChild(b); tbtns.push({ id: t.id, b: b });
    });
    tw.appendChild(tg);

    var sw = el("div", "swatches"), swb = [], cin = el("input");
    function setColor(v) {
      pr.warna = v; cin.value = v; scheduleSave(); renderPreview();
      swb.forEach(function (x) { x.b.setAttribute("aria-pressed", String(x.c === v)); });
    }
    COLORS.forEach(function (c) {
      var b = btn("", "swatch", function () { setColor(c[0]); });
      b.style.background = c[0]; b.setAttribute("aria-label", c[1]); b.title = c[1];
      b.setAttribute("aria-pressed", String(pr.warna === c[0]));
      sw.appendChild(b); swb.push({ b: b, c: c[0] });
    });
    var cp = el("label", "color-pick");
    cin.type = "color"; cin.value = pr.warna; cin.setAttribute("aria-label", "Pilih warna sendiri");
    cin.addEventListener("input", function () { setColor(cin.value.toLowerCase()); });
    cp.appendChild(cin); cp.appendChild(el("span", null, "Atau pilih warna sendiri"));
    var cg = el("div", "pf-stack"); cg.appendChild(el("b", null, "Warna utama")); cg.appendChild(sw); cg.appendChild(cp);
    tw.appendChild(cg);

    var mg = el("div", "pf-stack"), ms = el("div", "seg"), mbs = [];
    ms.setAttribute("role", "group"); ms.setAttribute("aria-label", "Mode warna");
    MODES.forEach(function (m) {
      var b = btn(m[1], "", function () {
        pr.mode = m[0]; $("pf-view").removeAttribute("data-t"); scheduleSave(); renderPreview();
        mbs.forEach(function (x) { x.b.setAttribute("aria-pressed", String(x.id === pr.mode)); });
      });
      b.setAttribute("aria-pressed", String(pr.mode === m[0])); ms.appendChild(b); mbs.push({ id: m[0], b: b });
    });
    mg.appendChild(el("b", null, "Mode warna")); mg.appendChild(ms);
    mg.appendChild(el("p", "note", "Otomatis mengikuti pengaturan perangkat pembaca. Di template Profil Samping dan Galeri, pembaca juga bisa menggantinya lewat tombol bulan."));
    tw.appendChild(mg);
    root.appendChild(tw);

    root.appendChild(el("h2", "pf-h", "Profil"));
    var g = el("div", "pf-stack");
    g.appendChild(field("Nama", pr.nama, 80, function (v) { pr.nama = v; }));
    g.appendChild(field("Posisi atau keahlian", pr.posisi, 100, function (v) { pr.posisi = v; }, { ph: "Contoh: UI Designer" }));

    var pw = el("div", "pf-stack"), pbox = el("div", "pf-photo"), hasPhoto = pr.foto && files[pr.foto];
    pw.appendChild(el("b", null, "Foto profil"));
    if (hasPhoto) { var pim = el("img"); pim.src = urlOf(pr.foto); pim.alt = ""; pbox.appendChild(pim); }
    else { pbox.appendChild(el("span", "ph", initials(pr.nama))); }
    var pin = el("input"); pin.type = "file"; pin.accept = ".jpg,.jpeg,.png,.webp"; pin.hidden = true;
    pin.addEventListener("change", function () { var f = pin.files && pin.files[0]; pin.value = ""; if (f) { setPhoto(f); } });
    pbox.appendChild(btn(hasPhoto ? "Ganti foto" : "Unggah foto", "", function () { pin.click(); }));
    if (hasPhoto) { pbox.appendChild(btn("Hapus foto", "small danger", function () { dropFile(pr.foto); pr.foto = ""; saveNow(); buildEditor(); renderPreview(); })); }
    pbox.appendChild(pin);
    pw.appendChild(pbox);
    pw.appendChild(el("p", "note", "Tampil di template Profil Samping dan Galeri. Foto dikecilkan otomatis dan hanya tersimpan di perangkatmu."));
    g.appendChild(pw);

    g.appendChild(field("Tentang saya", pr.tentang, 1500, function (v) { pr.tentang = v; }, { area: true, rows: 3, ph: "Dua atau tiga kalimat tentang kamu dan bidang yang kamu kerjakan." }));
    g.appendChild(field("Email", pr.email, 100, function (v) { pr.email = v; }));
    g.appendChild(field("Telepon", pr.telepon, 40, function (v) { pr.telepon = v; }, { ph: "Contoh: +62 812-3456-7890" }));
    g.appendChild(field("Lokasi", pr.lokasi, 80, function (v) { pr.lokasi = v; }, { ph: "Contoh: Bandung, Indonesia" }));
    g.appendChild(field("Tautan", pr.tautan, 600, function (v) { pr.tautan = v; }, { area: true, rows: 2, ph: "linkedin.com/in/namakamu", hint: "Satu tautan per baris. LinkedIn, GitHub, Instagram, dan lainnya otomatis mendapat ikon di template Profil Samping dan Galeri." }));
    root.appendChild(g);

    root.appendChild(el("h2", "pf-h", "Yang saya kerjakan"));
    root.appendChild(el("p", "note", "Tampil sebagai kartu layanan atau keahlian utama. Maksimal 8 kartu."));
    pr.layanan.forEach(function (s, i) {
      var c = el("div", "card"), hd = el("div", "card-head");
      hd.appendChild(el("span", null, "Kartu " + (i + 1)));
      hd.appendChild(btn("Hapus", "small danger", function () { pr.layanan.splice(i, 1); saveNow(); buildEditor(); renderPreview(); }));
      c.appendChild(hd);
      c.appendChild(field("Judul", s.judul, 60, function (v) { s.judul = v; }, { ph: "Contoh: Pengembangan Web" }));
      c.appendChild(field("Penjelasan singkat", s.isi, 400, function (v) { s.isi = v; }, { area: true, rows: 2, ph: "Satu atau dua kalimat." }));
      root.appendChild(c);
    });
    if (pr.layanan.length < 8) { root.appendChild(btn("+ Tambah kartu", "add", function () { pr.layanan.push({ judul: "", isi: "" }); saveNow(); buildEditor(); renderPreview(); })); }

    root.appendChild(el("h2", "pf-h", "Proyek"));
    if (!S.proyek.length) { root.appendChild(el("p", "note", "Belum ada proyek. Tambahkan hasil kerja yang ingin kamu tunjukkan.")); }
    S.proyek.forEach(function (p, i) { root.appendChild(projectCard(p, i)); });
    var add = btn("+ Tambah proyek", "add", function () {
      var p = blankProject(); S.proyek.push(p); openSet[p.id] = true; saveNow(); buildEditor(); renderPreview();
      var last = root.querySelector(".pf-proj:last-of-type input"); if (last) { last.focus(); }
    });
    root.appendChild(add);

    var sz = totalBytes();
    root.appendChild(el("p", "note", "Total berkas bukti: " + fmtSize(sz) + (sz > 40 * 1048576 ? ". Cukup besar, file unduhan akan berat dikirim." : "") + ". Gambar dikecilkan otomatis."));
    root.appendChild(btn("Hapus semua portofolio", "link danger", clearAll));
  }

  function projectCard(p, i) {
    var det = el("details", "card pf-proj"), sum = el("summary", "pf-sum", p.judul || "Proyek tanpa judul");
    det.open = !!openSet[p.id];
    det.addEventListener("toggle", function () { openSet[p.id] = det.open; });
    det.appendChild(sum);
    var body = el("div", "pf-stack");
    body.appendChild(field("Judul proyek", p.judul, 120, function (v) { p.judul = v; }, { after: function (v) { sum.textContent = v || "Proyek tanpa judul"; }, ph: "Contoh: Redesain aplikasi kasir" }));
    body.appendChild(field("Peran kamu", p.peran, 100, function (v) { p.peran = v; }, { ph: "Contoh: Desainer utama" }));
    body.appendChild(field("Periode", p.periode, 60, function (v) { p.periode = v; }, { ph: "Contoh: Mar 2024 - Agu 2024" }));
    body.appendChild(field("Alat atau teknologi", p.alat, 200, function (v) { p.alat = v; }, { ph: "Figma, React, Photoshop", hint: "Pisahkan dengan koma." }));
    body.appendChild(field("Penjelasan", p.deskripsi, 2500, function (v) { p.deskripsi = v; }, { area: true, rows: 4, hint: "Satu poin per baris." }));
    body.appendChild(field("Hasil atau dampak", p.hasil, 1000, function (v) { p.hasil = v; }, { area: true, rows: 2, ph: "Contoh: Waktu transaksi turun dari 45 detik menjadi 20 detik" }));
    body.appendChild(field("Tautan proyek", p.tautan, 600, function (v) { p.tautan = v; }, { area: true, rows: 2, ph: "github.com/nama/proyek", hint: "Demo, repositori, atau halaman proyek. Satu tautan per baris." }));

    var bw = el("div", "pf-stack");
    bw.appendChild(el("b", null, "Bukti hasil kerja"));
    var list = el("div", "pf-files");
    p.bukti.forEach(function (b, bi) {
      var row = el("div", "pf-file"), f = files[b.id];
      if (f && isImg(f.type)) { var im = el("img"); im.src = urlOf(b.id); im.alt = ""; row.appendChild(im); }
      else { row.appendChild(el("span", "pv-ext", ext(b.nama) || "file")); }
      row.appendChild(el("span", "pf-fname", b.nama + (f ? " (" + fmtSize(f.blob.size) + ")" : " (hilang)")));
      row.appendChild(btn("Hapus", "small danger", function () { dropFile(b.id); p.bukti.splice(bi, 1); saveNow(); buildEditor(); renderPreview(); }));
      list.appendChild(row);
    });
    bw.appendChild(list);
    var inp = el("input"); inp.type = "file"; inp.multiple = true; inp.accept = ACCEPT; inp.hidden = true;
    inp.addEventListener("change", function () { var l = inp.files; if (l && l.length) { addFiles(p, l); } inp.value = ""; });
    bw.appendChild(btn("+ Tambah bukti", "add", function () { inp.click(); }));
    bw.appendChild(inp);
    bw.appendChild(el("p", "note", "Gambar (JPG, PNG, WebP, GIF), PDF, Word, PowerPoint, Excel, atau teks. Maksimal 8 MB per dokumen."));
    body.appendChild(bw);

    var row = el("div", "btn-row");
    var up = btn("\u2191 Naik", "small", function () { if (i > 0) { S.proyek.splice(i - 1, 0, S.proyek.splice(i, 1)[0]); saveNow(); buildEditor(); renderPreview(); } });
    var dn = btn("\u2193 Turun", "small", function () { if (i < S.proyek.length - 1) { S.proyek.splice(i + 1, 0, S.proyek.splice(i, 1)[0]); saveNow(); buildEditor(); renderPreview(); } });
    up.disabled = i === 0; dn.disabled = i === S.proyek.length - 1;
    row.appendChild(up); row.appendChild(dn);
    row.appendChild(btn("Hapus proyek", "small danger", function () {
      if (!confirm("Hapus proyek ini beserta berkas buktinya?")) { return; }
      p.bukti.forEach(function (b) { dropFile(b.id); });
      S.proyek.splice(i, 1); saveNow(); buildEditor(); renderPreview();
    }));
    body.appendChild(row);
    det.appendChild(body);
    return det;
  }

  function clearAll() {
    if (!confirm("Hapus seluruh portofolio dan semua berkas buktinya dari browser ini?")) { return; }
    Object.keys(urls).forEach(function (id) { URL.revokeObjectURL(urls[id]); });
    urls = {}; files = {}; S = blank(); openSet = {};
    idbWrite([{ k: "data", v: S }], true); buildEditor(); renderPreview(); toast("Portofolio dihapus.");
  }

  function fromCv() {
    var d = null;
    try {
      var o = JSON.parse(localStorage.getItem("cv-otomatis-v3") || "null");
      if (o && Array.isArray(o.docs)) { d = o.docs.filter(function (x) { return x && x.id === o.active; })[0] || o.docs[0]; }
    } catch (e) { d = null; }
    if (!d || !d.p || !(d.p.nama || d.p.posisi || d.p.email)) { toast("Belum ada data CV di browser ini. Isi dulu di halaman pembuat CV."); return; }
    var p = d.p;
    S.profil.nama = str(p.nama, 80) || S.profil.nama;
    S.profil.posisi = str(p.posisi, 100) || S.profil.posisi;
    S.profil.email = str(p.email, 100) || S.profil.email;
    S.profil.telepon = str(p.telepon, 40) || S.profil.telepon;
    S.profil.lokasi = str(p.lokasi, 80) || S.profil.lokasi;
    var ls = (Array.isArray(p.links) ? p.links : []).map(function (l) { return l && typeof l.url === "string" ? l.url.trim() : ""; }).filter(Boolean);
    if (ls.length && !S.profil.tautan) { S.profil.tautan = ls.join("\n").slice(0, 600); }
    saveNow(); buildEditor(); renderPreview(); toast("Profil diisi dari CV.");
  }

  /* ---------- Unduh dan buka kembali ---------- */
  function toDataUrl(blob) {
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result)); }; r.onerror = rej; r.readAsDataURL(blob); });
  }
  function download(name, text) {
    var a = document.createElement("a"), blob = typeof text === "string" ? new Blob([text], { type: "text/html" }) : text;
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function exportHtml() {
    if (!S.proyek.length && !S.profil.nama) { toast("Isi profil atau tambah proyek dulu."); return; }
    toast("Menyiapkan file...");
    var ids = [];
    if (S.profil.foto && files[S.profil.foto]) { ids.push(S.profil.foto); }
    S.proyek.forEach(function (p) { p.bukti.forEach(function (b) { if (files[b.id]) { ids.push(b.id); } }); });
    var map = {};
    Promise.all(ids.map(function (id) { return toDataUrl(files[id].blob).then(function (u) { map[id] = u; }); })).then(function () {
      var meta = JSON.stringify({ app: "cv-otomatis-portofolio", version: 1, profil: S.profil, proyek: S.proyek }).replace(/</g, "\\u003c");
      var pr = S.profil, auto = pr.mode === "auto", bodyBg = pr.mode === "dark" ? "#0b0f16" : "#f3f5f9";
      var page = '<!doctype html>\n<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
        "<title>Portofolio " + esc(pr.nama) + '</title><meta name="generator" content="QuickCV"><style>body{margin:0;padding:16px;background:' + bodyBg + "}" +
        (auto ? "@media (prefers-color-scheme:dark){body{background:#0b0f16}}" : "") + ".pv{max-width:1120px;margin:0 auto}\n" + PV_CSS + '</style></head><body><div class="pv t-' + pr.tpl + '"' +
        (auto ? "" : ' data-t="' + pr.mode + '"') + ' style="--pv-base:' + pr.warna + '">' + viewHtml(function (id) { return map[id] || ""; }) +
        '</div><script type="application/json" id="cvo-portofolio">' + meta + "</script><script>document.addEventListener('click'," + String(pvClick) + ");</script></body></html>";
      download("portofolio-" + safeName(S.profil.nama) + ".html", page);
      toast("Portofolio diunduh.");
    }).catch(function () { toast("Gagal menyiapkan file. Coba kurangi jumlah atau ukuran bukti."); });
  }

  function importFile(f) {
    if (f.size > MAX_IMPORT) { toast("Berkas terlalu besar."); return; }
    f.arrayBuffer().then(function (buf) {
      var bytes = new Uint8Array(buf);
      if (bytes[0] === 0x50 && bytes[1] === 0x4B) { return fromDocx(bytes); }
      return fromHtml(new TextDecoder().decode(bytes));
    }).catch(function () { toast("Berkas tidak dikenali. Pakai file Word atau HTML portofolio yang diunduh dari aplikasi ini."); });
  }
  var NOT_PF = "File ini bukan portofolio buatan QuickCV, jadi belum bisa dibuka untuk diedit.";

  function fromHtml(txt) {
    var doc = new DOMParser().parseFromString(txt, "text/html"), node = doc.getElementById("cvo-portofolio"), meta = null;
    try { meta = node ? JSON.parse(node.textContent) : null; } catch (e) { meta = null; }
    if (!meta || meta.app !== "cv-otomatis-portofolio") { toast(NOT_PF); return; }
    return finishImport(meta, function (b) {
      var n = doc.querySelector('[data-fid="' + b.id + '"]'), u = n ? (n.getAttribute("src") || n.getAttribute("href") || "") : "";
      return /^data:[a-z0-9.+\/-]+;base64,/i.test(u) ? fetch(u).then(function (r) { return r.blob(); }) : Promise.resolve(null);
    });
  }

  function fromDocx(bytes) {
    return CV.docx.extractPf(bytes).then(function (r) {
      var meta = null;
      try { meta = r ? JSON.parse(r.json) : null; } catch (e) { meta = null; }
      if (!meta || meta.app !== "cv-otomatis-portofolio") { toast(NOT_PF); return; }
      var byId = {}, order = Array.isArray(meta.order) ? meta.order : [], extra = meta.extra && typeof meta.extra === "object" ? meta.extra : {};
      function base(m) { return m.name.replace(/\.[^.]+$/, ""); }
      r.media.forEach(function (m) { byId[base(m)] = m; });
      /* Bila Word menamai ulang gambar (image1, image2, ...), cocokkan menurut urutan kemunculan di dokumen. */
      var generic = r.media.filter(function (m) { return order.indexOf(base(m)) === -1; }).sort(function (x, y) { return (parseInt(x.name.replace(/\D/g, ""), 10) || 0) - (parseInt(y.name.replace(/\D/g, ""), 10) || 0); });
      order.forEach(function (id) { if (!byId[id] && generic.length) { byId[id] = generic.shift(); } });
      return finishImport(meta, function (b) {
        var m = byId[b.id];
        if (m) {
          var png = /\.png$/i.test(m.name);
          b.nama = b.nama.replace(/\.[a-z0-9]+$/i, "") + (png ? ".png" : ".jpg"); b.tipe = png ? "image/png" : "image/jpeg";
          return Promise.resolve(new Blob([m.bytes], { type: b.tipe }));
        }
        var x = extra[b.id];
        if (x && typeof x.b64 === "string" && /^[A-Za-z0-9+\/=]+$/.test(x.b64) && typeof x.type === "string" && /^[a-z0-9.+\/-]+$/i.test(x.type)) {
          return fetch("data:" + x.type + ";base64," + x.b64).then(function (rs) { return rs.blob(); });
        }
        return Promise.resolve(null);
      });
    });
  }

  function finishImport(meta, getBlob) {
    if ((S.proyek.length || S.profil.nama) && !confirm("Portofolio yang sekarang akan diganti dengan isi file ini. Lanjutkan?")) { return; }
    var ns = clean(meta), jobs = [], nf = {}, fid0 = ns.profil.foto;
    if (fid0) {
      jobs.push(Promise.resolve(getBlob({ id: fid0, nama: "foto.jpg", tipe: "" })).then(function (bl) {
        if (bl && bl.size <= MAX_IMG_IN && /^image\//.test(bl.type || "image/jpeg")) { nf[fid0] = { blob: bl, name: "foto", type: bl.type || "image/jpeg" }; }
      }).catch(function () {}));
    }
    ns.proyek.forEach(function (p) {
      p.bukti.forEach(function (b) {
        jobs.push(getBlob(b).then(function (bl) {
          if (!bl || bl.size > MAX_IMG_IN) { return; }
          var type = mimeFor(b.nama, bl.type);
          if (!ALLOWED[ext(b.nama)]) { return; }
          nf[b.id] = { blob: bl, name: b.nama, type: type };
        }));
      });
    });
    return Promise.all(jobs).then(function () {
      ns.proyek.forEach(function (p) { p.bukti = p.bukti.filter(function (b) { return nf[b.id]; }); });
      if (ns.profil.foto && !nf[ns.profil.foto]) { ns.profil.foto = ""; }
      Object.keys(urls).forEach(function (id) { URL.revokeObjectURL(urls[id]); });
      urls = {}; files = nf; S = ns; openSet = {};
      if (S.proyek[0]) { openSet[S.proyek[0].id] = true; }
      var ops = [{ k: "data", v: S }];
      Object.keys(nf).forEach(function (id) { ops.push({ k: "f:" + id, v: nf[id] }); });
      return idbWrite(ops, true).then(function (ok) {
        buildEditor(); renderPreview();
        toast(ok ? "Portofolio dibuka. Silakan diedit." : "Portofolio dibuka, tapi tidak bisa disimpan di browser ini (penyimpanan penuh).");
      });
    });
  }

  /* ---------- Word (.docx) ---------- */
  function exportWord() {
    if (!S.proyek.length && !S.profil.nama) { toast("Isi profil atau tambah proyek dulu."); return; }
    toast("Menyiapkan file...");
    var imgs = {}, extra = {}, jobs = [];
    function asExtra(id, f) { return toDataUrl(f.blob).then(function (u) { extra[id] = { type: f.type, b64: u.split(",")[1] || "" }; }); }
    S.proyek.forEach(function (p) {
      p.bukti.forEach(function (b) {
        var f = files[b.id]; if (!f) { return; }
        if (!isImg(f.type) || typeof createImageBitmap !== "function") { jobs.push(asExtra(b.id, f)); return; }
        var png = f.type === "image/png", dims = null;
        jobs.push(createImageBitmap(f.blob).then(function (bmp) {
          var c = document.createElement("canvas"), g; c.width = bmp.width; c.height = bmp.height; g = c.getContext("2d");
          if (!png) { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }
          g.drawImage(bmp, 0, 0); dims = { w: bmp.width, h: bmp.height };
          return new Promise(function (res) { c.toBlob(res, png ? "image/png" : "image/jpeg", 0.9); });
        }).then(function (blob) {
          if (!blob) { return asExtra(b.id, f); }
          return blob.arrayBuffer().then(function (ab) { imgs[b.id] = { ext: png ? "png" : "jpg", bytes: new Uint8Array(ab), w: dims.w, h: dims.h }; });
        }).catch(function () { return asExtra(b.id, f); }));
      });
    });
    Promise.all(jobs).then(function () {
      var bytes = CV.docx.buildPf({ profil: S.profil, proyek: S.proyek, imgs: imgs, extra: extra });
      download("portofolio-" + safeName(S.profil.nama) + ".docx", new Blob([bytes], { type: CV.docx.mime }));
      toast("Word diunduh.");
    }).catch(function () { toast("Gagal menyiapkan file Word. Coba kurangi jumlah atau ukuran bukti."); });
  }

  /* ---------- Mulai ---------- */
  var style = document.createElement("style"); style.textContent = PV_CSS; document.head.appendChild(style);
  $("pf-download").addEventListener("click", exportHtml);
  $("pf-word").addEventListener("click", exportWord);
  $("pf-print").addEventListener("click", function () { if (isBlank(S)) { toast("Isi profil atau tambah proyek dulu."); return; } renderPreview(); window.print(); });
  $("pf-view").addEventListener("click", pvClick);
  window.addEventListener("pagehide", function () { clearTimeout(saveTimer); saveNow(); });

  openDb().then(idbRead).then(function (all) {
    S = clean(all.data);
    Object.keys(all).forEach(function (k) {
      if (k.slice(0, 2) === "f:" && all[k] && all[k].blob) { files[k.slice(2)] = all[k]; }
    });
    if (S.proyek[0]) { openSet[S.proyek[0].id] = true; }
    buildEditor(); renderPreview();
  });
})();
