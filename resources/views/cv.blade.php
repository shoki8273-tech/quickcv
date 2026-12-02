<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>QuickCV: Buat CV Gratis, Data Tersimpan di Perangkatmu</title>
<meta name="description" content="Buat CV profesional langsung di browser: isi form, lihat hasilnya seketika, unduh sebagai PDF. Gratis, tanpa akun, dan datamu tidak pernah dikirim ke server.">
<meta name="theme-color" content="#0f1a2e">
<meta property="og:type" content="website">
<meta property="og:title" content="QuickCV: Buat CV Gratis">
<meta property="og:description" content="Isi data, CV langsung jadi. 4 template, bisa Indonesia atau English, tanpa akun, data tetap di perangkatmu.">
<link rel="icon" href="{{ asset('favicon.ico') }}" sizes="any">
<link rel="apple-touch-icon" href="{{ asset('apple-touch-icon.png') }}">
<link rel="stylesheet" href="{{ asset('css/app.css') }}">
</head>
<body>
<a class="skip" href="#form-panel">Lewati ke form</a>
<header class="appbar">
  <div class="appbar-in">
    <div class="brand">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#2f5bea"/>
        <rect x="9" y="6" width="14" height="20" rx="2" fill="#fff"/>
        <rect x="12" y="10" width="7" height="2.4" rx="1" fill="#2f5bea"/>
        <rect x="12" y="15" width="8" height="1.6" rx=".8" fill="#9db1f5"/>
        <rect x="12" y="19" width="6" height="1.6" rx=".8" fill="#9db1f5"/>
      </svg>
      <div><b>QuickCV</b><small>Versi: <span id="docname">CV Saya</span></small></div>
    </div>
    <div class="appbar-actions">
      <a class="applink" href="{{ url('/portofolio') }}">Portofolio</a>
      <a class="applink" href="{{ url('/tentang') }}">Tentang dan privasi</a>
      <button type="button" id="copy" class="ghost">Salin teks CV</button>
      <button type="button" id="print" class="primary">Unduh PDF</button>
    </div>
  </div>
</header>

<div class="privacy" id="privacy" hidden>
  <div class="privacy-in">
    <p><b>Datamu hanya tersimpan di perangkatmu.</b> Tidak ada akun dan tidak ada server yang menerima isi CV. <a href="{{ url('/tentang') }}">Selengkapnya</a></p>
    <button type="button" id="privacy-x">Mengerti</button>
  </div>
</div>

<main class="grid" id="grid" data-view="edit">
  <section class="panel" id="form-panel" aria-label="Editor CV">
    <div class="tabs" role="tablist" aria-label="Bagian editor">
      <button type="button" class="tab" role="tab" id="tab-isi" aria-selected="true" aria-controls="pane-isi">Isi data</button>
      <button type="button" class="tab" role="tab" id="tab-gaya" aria-selected="false" aria-controls="pane-gaya">Tampilan</button>
      <button type="button" class="tab" role="tab" id="tab-berkas" aria-selected="false" aria-controls="pane-berkas">Berkas</button>
    </div>
    <div id="pane-isi" role="tabpanel" aria-labelledby="tab-isi">
      <form id="form" autocomplete="on" onsubmit="return false"></form>
    </div>
    <div id="pane-gaya" role="tabpanel" aria-labelledby="tab-gaya" hidden></div>
    <div id="pane-berkas" role="tabpanel" aria-labelledby="tab-berkas" hidden></div>
  </section>

  <section class="preview-col" id="hasil" aria-label="Hasil CV">
    <div class="desk">
      <div class="desk-bar">
        <div class="desk-left">
          <span class="desk-label">Pratinjau A4</span>
          <span class="pages-chip" id="pages">1 halaman</span>
        </div>
        <div class="desk-tools">
          <div class="seg" role="group" aria-label="Bahasa CV">
            <button type="button" data-g="lang" data-v="id">ID</button>
            <button type="button" data-g="lang" data-v="en">EN</button>
          </div>
          <div class="seg" role="group" aria-label="Zoom pratinjau">
            <button type="button" data-g="zoom" data-v="fit">Pas layar</button>
            <button type="button" data-g="zoom" data-v="0.75">75%</button>
            <button type="button" data-g="zoom" data-v="1">100%</button>
          </div>
        </div>
      </div>
      <p id="badge" class="sample-badge" hidden>Ini contoh tampilan. Begitu Anda mulai mengisi form, CV Anda menggantikannya.</p>
      <div class="paper-wrap">
        <div id="paper" class="paper klasik"></div>
        <div id="marks" class="marks" aria-hidden="true"></div>
      </div>
    </div>
  </section>
</main>

<nav class="bottombar" aria-label="Navigasi cepat">
  <button type="button" id="bb-edit" aria-pressed="true">Isi</button>
  <button type="button" id="bb-view" aria-pressed="false">Pratinjau</button>
  <button type="button" id="bb-print" class="primary">Unduh</button>
</nav>

<div id="toast" role="status" aria-live="polite"></div>
<dialog id="dlg" aria-label="Dialog"></dialog>

<noscript><p style="padding:20px">Aplikasi ini membutuhkan JavaScript supaya bisa berjalan.</p></noscript>
<script src="{{ asset('js/data.js') }}"></script>
<script src="{{ asset('js/store.js') }}"></script>
<script src="{{ asset('js/render.js') }}"></script>
<script src="{{ asset('js/docx.js') }}"></script>
<script src="{{ asset('js/app.js') }}"></script>
</body>
</html>
