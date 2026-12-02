/* Data statis: jenis bagian, terjemahan judul, template, warna, font, contoh isi, dan pembuat dokumen baru. */
window.CV = window.CV || {};
(function (CV) {
  "use strict";

  /* Jenis bagian CV. type: text (satu paragraf), entries (daftar entri), tags (daftar kata kunci). */
  CV.KINDS = {
    ringkasan: { type: "text", id: "Ringkasan", en: "Summary", unique: true, label: "Ringkasan diri" },
    pengalaman: { type: "entries", id: "Pengalaman Kerja", en: "Work Experience", label: "Pengalaman kerja", item: "Pengalaman", add: "Tambah pengalaman",
      f: [["Jabatan", "Contoh: Frontend Developer"], ["Perusahaan", "Nama perusahaan atau instansi"], ["Periode", "Contoh: Jan 2024 - Jun 2024"]],
      desc: ["Tugas dan pencapaian", "Satu poin per baris. Contoh: Membangun halaman katalog produk dengan React"], ex: "kerja" },
    pendidikan: { type: "entries", id: "Pendidikan", en: "Education", label: "Pendidikan", item: "Pendidikan", add: "Tambah pendidikan",
      f: [["Jenjang dan jurusan", "Contoh: S1 Teknik Informatika"], ["Nama sekolah atau kampus", "Contoh: Universitas Padjadjaran"], ["Tahun", "Contoh: 2019 - 2023"]],
      desc: ["Keterangan (opsional)", "Misalnya IPK, prestasi, atau skripsi. Satu poin per baris"] },
    proyek: { type: "entries", id: "Proyek", en: "Projects", label: "Proyek", item: "Proyek", add: "Tambah proyek",
      f: [["Nama proyek", "Contoh: Aplikasi Catatan Keuangan"], ["Teknologi atau alat", "Contoh: React, Firebase"], ["Tahun", "Contoh: 2023"]],
      desc: ["Penjelasan singkat", "Satu poin per baris. Contoh: Pencatat pengeluaran harian dengan grafik bulanan"], ex: "proyek" },
    organisasi: { type: "entries", id: "Pengalaman Organisasi", en: "Organizations", label: "Organisasi", item: "Organisasi", add: "Tambah organisasi",
      f: [["Jabatan", "Contoh: Ketua Divisi Acara"], ["Organisasi", "Contoh: BEM Fakultas Teknik"], ["Periode", "Contoh: 2021 - 2022"]],
      desc: ["Kegiatan dan hasil", "Satu poin per baris. Contoh: Memimpin 15 panitia untuk seminar dengan 300 peserta"], ex: "kerja" },
    penghargaan: { type: "entries", id: "Penghargaan", en: "Awards", label: "Penghargaan", item: "Penghargaan", add: "Tambah penghargaan",
      f: [["Nama penghargaan", "Contoh: Juara 2 Lomba Karya Tulis"], ["Pemberi", "Contoh: Kemendikbudristek"], ["Tahun", "Contoh: 2022"]],
      desc: ["Keterangan (opsional)", "Satu poin per baris"] },
    kursus: { type: "entries", id: "Kursus dan Pelatihan", en: "Courses & Training", label: "Kursus dan pelatihan", item: "Kursus", add: "Tambah kursus",
      f: [["Nama kursus", "Contoh: Digital Marketing Fundamentals"], ["Penyelenggara", "Contoh: Google Skillshop"], ["Tahun", "Contoh: 2023"]], desc: null },
    referensi: { type: "entries", id: "Referensi", en: "References", label: "Referensi", item: "Referensi", add: "Tambah referensi",
      f: [["Nama", "Contoh: Ibu Rina Wijaya"], ["Jabatan dan instansi", "Contoh: Manajer HRD, PT Contoh Teknologi"], ["Kontak", "Contoh: 0811-0000-0000"]], desc: null },
    skill: { type: "tags", id: "Keahlian", en: "Skills", unique: true, label: "Keahlian", ph: "Ketik keahlian lalu tekan Enter" },
    bahasa: { type: "tags", id: "Bahasa", en: "Languages", unique: true, label: "Bahasa", ph: "Contoh: Inggris (aktif), lalu Enter" },
    custom: { type: "entries", id: "Bagian Baru", en: "New Section", label: "Bagian buatan sendiri", item: "Entri", add: "Tambah entri", custom: true,
      f: [["Judul entri", "Contoh: Relawan Bank Pangan"], ["Keterangan singkat", "Contoh: Jakarta"], ["Tanggal", "Contoh: 2023"]],
      desc: ["Penjelasan (opsional)", "Satu poin per baris"] }
  };

  CV.UI = {
    id: { contact: "Kontak", name: "Nama Lengkap", photo: "Foto profil" },
    en: { contact: "Contact", name: "Full Name", photo: "Profile photo" }
  };

  /* Contoh kalimat poin pengalaman, untuk membantu orang yang bingung memulai. */
  CV.EXAMPLES = {
    kerja: [
      "Mengelola [jumlah] pelanggan setiap hari dan menjaga tingkat kepuasan di atas [angka]%",
      "Meningkatkan [hasil, misalnya penjualan] sebesar [angka]% dalam [jangka waktu]",
      "Menyusun laporan [jenis laporan] mingguan untuk [siapa yang memakai]",
      "Berkoordinasi dengan tim [nama tim] untuk menyelesaikan [tugas] tepat waktu",
      "Melatih [jumlah] anggota baru tentang [topik]",
      "Memangkas waktu proses [nama proses] dari [angka lama] menjadi [angka baru]"
    ],
    proyek: [
      "Membangun [nama fitur atau produk] menggunakan [teknologi]",
      "Dipakai oleh [jumlah] pengguna selama [jangka waktu]",
      "Mengerjakan [bagian yang Anda tangani] dalam tim [jumlah] orang",
      "Menerapkan [teknik atau metode] sehingga [hasil yang terukur]"
    ]
  };

  CV.TEMPLATES = [
    { id: "klasik", name: "Klasik", pad: 3.2 },
    { id: "modern", name: "Modern", pad: 2.8 },
    { id: "minimal", name: "Minimalis", pad: 3.6 },
    { id: "ats", name: "Ramah ATS", pad: 2.6 },
    { id: "kompak", name: "Kompak", pad: 2.2 }
  ];
  CV.COLORS = [
    ["#1f4e8c", "Biru tua"], ["#0f766e", "Hijau tosca"], ["#2f6f3e", "Hijau"], ["#a16207", "Kuning tua"],
    ["#c2410c", "Oranye"], ["#b4281f", "Merah"], ["#6d3fc0", "Ungu"], ["#1f2937", "Arang"]
  ];
  CV.FONTS = [
    { id: "serif", name: "Lora", css: 'Lora, Georgia, "Times New Roman", serif' },
    { id: "sans", name: "Inter", css: 'Inter, system-ui, "Segoe UI", Arial, sans-serif' },
    { id: "dm", name: "DM Sans", css: '"DM Sans", system-ui, "Segoe UI", Arial, sans-serif' },
    { id: "source", name: "Source Sans", css: '"Source Sans 3", system-ui, "Segoe UI", Arial, sans-serif' }
  ];
  CV.GAPS = [[0.75, "Rapat"], [1, "Normal"], [1.3, "Lega"]];

  CV.defaultStyle = function () {
    return { template: "klasik", accent: "#1f4e8c", font: "serif", size: 100, gap: 1, align: "left", height: 100, zoom: "fit", lang: "id" };
  };

  /* ---------- Pembuat dokumen ---------- */
  var uid = 0;
  CV.uid = function () { uid += 1; return Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + uid; };
  CV.blankEntry = function () { return { a: "", b: "", c: "", desc: "" }; };
  CV.newSection = function (kind, title) {
    var k = CV.KINDS[kind], s = { id: CV.uid(), kind: kind, title: title || "", hidden: false };
    if (k.type === "text") { s.text = ""; }
    else if (k.type === "tags") { s.items = []; }
    else { s.items = []; }
    return s;
  };
  CV.newDoc = function (name) {
    var secs = ["ringkasan", "pengalaman", "pendidikan", "proyek", "skill", "bahasa"].map(function (k) { return CV.newSection(k); });
    secs[1].items.push(CV.blankEntry());
    secs[2].items.push(CV.blankEntry());
    return {
      id: CV.uid(), name: name || "CV Saya", updated: Date.now(),
      p: { nama: "", posisi: "", email: "", telepon: "", lokasi: "", links: [{ label: "LinkedIn", url: "" }], foto: "", showFoto: true, fotoShape: "round" },
      sections: secs, style: CV.defaultStyle()
    };
  };

  /* ---------- Contoh tampilan saat form masih kosong ---------- */
  CV.SAMPLE = {
    id: {
      p: { nama: "Budi Santoso", posisi: "Frontend Developer", email: "budi.santoso@email.com", telepon: "0812-3456-7890", lokasi: "Bandung, Jawa Barat",
        links: [{ label: "LinkedIn", url: "linkedin.com/in/budisantoso" }, { label: "GitHub", url: "github.com/budisantoso" }], foto: "" },
      sections: [
        { kind: "ringkasan", text: "Lulusan Teknik Informatika dengan pengalaman 6 bulan membangun antarmuka web memakai React. Terbiasa bekerja bersama tim desain dan backend, serta mencari peran frontend yang menantang." },
        { kind: "pengalaman", items: [{ a: "Frontend Developer (Magang)", b: "PT Contoh Teknologi", c: "Jan 2024 - Jun 2024", desc: "Membangun halaman katalog produk dengan React dan Tailwind CSS\nMemangkas waktu muat halaman utama dari 4 detik menjadi 2,5 detik" }] },
        { kind: "pendidikan", items: [{ a: "S1 Teknik Informatika", b: "Universitas Contoh", c: "2019 - 2023", desc: "IPK 3,62 dari 4,00" }] },
        { kind: "proyek", items: [{ a: "Aplikasi Catatan Keuangan", b: "React, Firebase", c: "2023", desc: "Pencatat pengeluaran harian dengan grafik bulanan" }] },
        { kind: "skill", items: ["React", "JavaScript", "TypeScript", "HTML & CSS", "Figma", "Git"] },
        { kind: "bahasa", items: ["Indonesia (native)", "Inggris (aktif)"] }
      ]
    },
    en: {
      p: { nama: "Budi Santoso", posisi: "Frontend Developer", email: "budi.santoso@email.com", telepon: "+62 812-3456-7890", lokasi: "Bandung, West Java",
        links: [{ label: "LinkedIn", url: "linkedin.com/in/budisantoso" }, { label: "GitHub", url: "github.com/budisantoso" }], foto: "" },
      sections: [
        { kind: "ringkasan", text: "Computer Science graduate with 6 months of experience building web interfaces with React. Used to working alongside design and backend teams, and looking for a challenging frontend role." },
        { kind: "pengalaman", items: [{ a: "Frontend Developer (Intern)", b: "PT Contoh Teknologi", c: "Jan 2024 - Jun 2024", desc: "Built the product catalogue pages with React and Tailwind CSS\nCut home page load time from 4 seconds to 2.5 seconds" }] },
        { kind: "pendidikan", items: [{ a: "B.Sc. Computer Science", b: "Universitas Contoh", c: "2019 - 2023", desc: "GPA 3.62 out of 4.00" }] },
        { kind: "proyek", items: [{ a: "Personal Finance Tracker", b: "React, Firebase", c: "2023", desc: "Daily expense tracker with monthly charts" }] },
        { kind: "skill", items: ["React", "JavaScript", "TypeScript", "HTML & CSS", "Figma", "Git"] },
        { kind: "bahasa", items: ["Indonesian (native)", "English (professional)"] }
      ]
    }
  };
})(window.CV);
