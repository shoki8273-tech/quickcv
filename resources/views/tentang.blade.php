<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tentang dan Privasi · QuickCV</title>
<meta name="description" content="Cara QuickCV menjaga datamu: semua isi CV hanya tersimpan di browser perangkatmu, tanpa akun dan tanpa server penerima data.">
<meta name="theme-color" content="#0f1a2e">
<link rel="icon" href="{{ asset('favicon.ico') }}" sizes="any">
<link rel="apple-touch-icon" href="{{ asset('apple-touch-icon.png') }}">
<link rel="stylesheet" href="{{ asset('css/app.css') }}">
</head>
<body>
<header class="appbar">
  <div class="appbar-in">
    <div class="brand"><b>QuickCV</b></div>
    <div class="appbar-actions"><a class="applink" href="{{ url('/') }}">Kembali ke pembuat CV</a></div>
  </div>
</header>
<main class="doc">
  <h1>Datamu hanya tersimpan di perangkatmu</h1>
  <p class="lead">CV berisi nama, nomor telepon, alamat email, dan riwayat kerja. Itu data pribadi, jadi QuickCV dibuat supaya data itu tidak pernah meninggalkan perangkatmu.</p>
  <a class="cta" href="{{ url('/') }}">Mulai buat CV</a>

  <h2>Apa artinya dalam praktik</h2>
  <ul>
    <li><b>Tanpa akun.</b> Tidak ada pendaftaran, login, atau kata sandi.</li>
    <li><b>Tanpa server penerima data.</b> Aplikasi ini hanya berkas web biasa. Isi form, foto, dan hasil CV diproses seluruhnya di browser kamu.</li>
    <li><b>Tersimpan otomatis di browser.</b> Setiap ketikan disimpan ke penyimpanan lokal browser (localStorage), jadi CV masih ada saat kamu kembali.</li>
    <li><b>Foto dipotong di perangkatmu.</b> Foto tidak diunggah ke mana pun.</li>
    <li><b>Portofolio juga lokal.</b> Teks proyek dan berkas bukti (gambar, PDF, dokumen) disimpan di penyimpanan browser (IndexedDB), tidak diunggah ke mana pun. Berkas yang kamu unduh adalah satu file HTML yang bisa kamu kirim sendiri.</li>
    <li><b>Font ikut dalam aplikasi.</b> Tidak ada permintaan ke layanan font pihak ketiga.</li>
  </ul>

  <h2>Yang perlu kamu ketahui</h2>
  <ul>
    <li><b>Data terikat pada satu browser.</b> Ganti HP, ganti browser, atau bersihkan data situs, maka CV tidak ikut. Gunakan <b>Berkas, lalu Unduh Word</b> untuk menyimpannya, dan <b>Buka CV dari file</b> untuk melanjutkan mengedit di perangkat lain.</li>
    <li><b>Jangan pakai komputer bersama</b> untuk data pribadi, kecuali kamu mengosongkan isi CV setelahnya (Berkas, lalu Kosongkan isi versi ini).</li>
    <li><b>Mode privat</b> biasanya menghapus penyimpanan saat jendela ditutup.</li>
    <li><b>Berkas yang kamu unduh</b> (PDF atau Word) milikmu sepenuhnya. Jaga seperti dokumen pribadi lainnya.</li>
  </ul>

  <h2>Fitur</h2>
  <ul>
    <li>Pratinjau langsung berukuran A4 dengan penanda batas halaman</li>
    <li>4 template, termasuk satu yang ramah sistem rekrutmen otomatis (ATS)</li>
    <li>Judul bagian dalam Bahasa Indonesia atau English</li>
    <li>Foto profil dengan potongan bulat atau kotak, bisa disembunyikan</li>
    <li>Tambah, urutkan, dan sembunyikan bagian CV: organisasi, penghargaan, kursus, referensi, atau bagian buatan sendiri</li>
    <li>Beberapa versi CV untuk lamaran yang berbeda</li>
    <li>Indikator kelengkapan, contoh kalimat, dan pemeriksa panjang ringkasan</li>
  </ul>

  <h2>Cara menyimpan sebagai PDF</h2>
  <p>Tekan <b>Unduh PDF</b>, lalu di jendela cetak browser pilih <b>Simpan sebagai PDF</b>, ukuran <b>A4</b>, dan matikan <b>Header dan footer</b>. Hasil paling rapi didapat dari Chrome atau Edge.</p>
</main>
</body>
</html>
