<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Portofolio · QuickCV</title>
<meta name="description" content="Buat portofolio dari proyek-proyekmu dan lampirkan bukti hasil kerja. Gratis, tanpa akun, dan semua berkas tersimpan di perangkatmu.">
<meta name="theme-color" content="#0f1a2e">
<link rel="icon" href="{{ asset('favicon.ico') }}" sizes="any">
<link rel="apple-touch-icon" href="{{ asset('apple-touch-icon.png') }}">
<link rel="stylesheet" href="{{ asset('css/app.css') }}">
<link rel="stylesheet" href="{{ asset('css/portofolio.css') }}">
</head>
<body>
<header class="appbar">
  <div class="appbar-in">
    <div class="brand"><div><b>QuickCV</b><small>Portofolio</small></div></div>
    <div class="appbar-actions">
      <a class="applink" href="{{ url('/') }}">Pembuat CV</a>
      <a class="applink" href="{{ url('/tentang') }}">Tentang dan privasi</a>
      <button type="button" id="pf-print" class="ghost">Cetak / PDF</button>
      <button type="button" id="pf-word" class="primary">Unduh Word</button>
      <button type="button" id="pf-download" class="ghost">Unduh HTML</button>
    </div>
  </div>
</header>
<main class="pf-wrap">
  <section class="panel pf-edit" id="pf-edit" aria-label="Isi portofolio"></section>
  <section class="pf-preview" aria-label="Pratinjau portofolio"><div class="pv" id="pf-view"></div></section>
</main>
<div id="toast" role="status" aria-live="polite"></div>
<script src="{{ asset('js/docx.js') }}"></script>
<script src="{{ asset('js/portofolio.js') }}"></script>
</body>
</html>
