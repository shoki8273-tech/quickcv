/* Antarmuka: form, panel tampilan, versi CV, pratinjau, foto, unduh PDF. */
(function () {
  "use strict";
  var CV = window.CV;
  CV.store.load();

  function D() { return CV.store.doc(); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
  }
  function btn(label, cls, onClick) {
    var b = el("button", cls || null, label);
    b.type = "button";
    if (onClick) { b.addEventListener("click", onClick); }
    return b;
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- Elemen halaman ---------- */
  var formEl = document.getElementById("form");
  var stylePane = document.getElementById("pane-gaya");
  var filePane = document.getElementById("pane-berkas");
  var paper = document.getElementById("paper");
  var wrapEl = document.querySelector(".paper-wrap");
  var marksEl = document.getElementById("marks");
  var badge = document.getElementById("badge");
  var copyBtn = document.getElementById("copy");
  var printBtn = document.getElementById("print");
  var pagesChip = document.getElementById("pages");
  var docName = document.getElementById("docname");
  var grid = document.getElementById("grid");
  var dlg = document.getElementById("dlg");
  var toastEl = document.getElementById("toast");
  var bbEdit = document.getElementById("bb-edit"), bbView = document.getElementById("bb-view"), bbPrint = document.getElementById("bb-print");

  /* ---------- Pemberitahuan singkat ---------- */
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 3200);
  }
  CV.onSaveError = function () { toast("Penyimpanan browser penuh atau diblokir. Unduh Word di tab Berkas agar data aman."); };

  /* ---------- Dialog ---------- */
  function openDialog(title, bodyNodes, actions) {
    dlg.textContent = "";
    var box = el("div", "dlg-box");
    box.appendChild(el("h2", null, title));
    bodyNodes.forEach(function (n) { box.appendChild(n); });
    var foot = el("div", "dlg-foot");
    actions.forEach(function (a) {
      foot.appendChild(btn(a.label, a.primary ? "primary" : "", function () {
        var keep = a.onClick ? a.onClick() === false : false;
        if (!keep) { closeDialog(); }
      }));
    });
    box.appendChild(foot);
    dlg.appendChild(box);
    if (typeof dlg.showModal === "function") { if (!dlg.open) { dlg.showModal(); } } else { dlg.setAttribute("open", ""); }
    return box;
  }
  function closeDialog() { if (typeof dlg.close === "function") { dlg.close(); } else { dlg.removeAttribute("open"); } }
  dlg.addEventListener("click", function (e) { if (e.target === dlg) { closeDialog(); } });

  /* Tombol dua langkah: klik pertama meminta konfirmasi, klik kedua menjalankan. */
  function armed(b, label, action) {
    var orig = b.textContent, on = false, t = null;
    b.addEventListener("click", function () {
      if (!on) {
        on = true; b.textContent = "Klik lagi untuk " + label; b.classList.add("danger");
        t = setTimeout(reset, 3000); return;
      }
      reset(); action();
    });
    function reset() { on = false; clearTimeout(t); b.textContent = orig; b.classList.remove("danger"); }
    return b;
  }

  /* ---------- Perubahan data ---------- */
  var previewQueued = false;
  function changed() {
    CV.store.touch();
    if (!previewQueued) { previewQueued = true; requestAnimationFrame(function () { previewQueued = false; renderPreview(); updateMeta(); }); }
  }
  function rebuild(focusId) {
    buildForm();
    changed();
    if (focusId) { var f = document.getElementById(focusId); if (f) { f.focus(); } }
  }

  /* ---------- Komponen form ---------- */
  function field(id, label, ph, value, opts, onInput) {
    var w = el("div", "field");
    var l = el("label", null, label);
    l.htmlFor = id;
    var inp = el(opts.multi ? "textarea" : "input");
    inp.id = id; inp.name = id; inp.placeholder = ph || ""; inp.value = value;
    if (opts.multi) { inp.rows = opts.rows || 3; } else { inp.type = opts.type || "text"; }
    if (opts.auto) { inp.autocomplete = opts.auto; } else { inp.autocomplete = "off"; }
    if (opts.list) { inp.setAttribute("list", opts.list); }
    if (opts.max) { inp.maxLength = opts.max; }
    inp.addEventListener("input", function () { onInput(inp.value, inp); });
    w.appendChild(l); w.appendChild(inp);
    return w;
  }
  function group(title, cls) {
    var g = el("div", "group" + (cls ? " " + cls : ""));
    if (title) { g.appendChild(el("h3", null, title)); }
    return g;
  }
  function row() { return el("div", "row"); }

  var metaRefs = {};
  function completenessCard() {
    var c = el("div", "complete");
    var top = el("div", "complete-top");
    metaRefs.label = el("strong", null, "");
    top.appendChild(metaRefs.label);
    c.appendChild(top);
    var bar = el("div", "bar");
    metaRefs.fill = el("span"); bar.appendChild(metaRefs.fill);
    bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100");
    metaRefs.bar = bar;
    c.appendChild(bar);
    metaRefs.tips = el("p", "note", "");
    c.appendChild(metaRefs.tips);
    return c;
  }
  function updateMeta() {
    if (!metaRefs.label) { return; }
    var r = CV.completeness(D());
    metaRefs.label.textContent = "CV " + r.score + "% lengkap";
    metaRefs.fill.style.width = r.score + "%";
    metaRefs.bar.setAttribute("aria-valuenow", String(r.score));
    metaRefs.tips.textContent = r.tips.length ? "Selanjutnya: " + r.tips.slice(0, 2).join(". ") + "." : "Semua bagian penting sudah terisi. Periksa sekali lagi sebelum diunduh.";
    docName.textContent = D().name;
  }

  /* ---------- Data diri, foto, tautan ---------- */
  function profileGroup() {
    var d = D(), p = d.p, g = group("Data diri");
    var r1 = row();
    r1.appendChild(field("f-nama", "Nama lengkap", "Masukkan nama lengkap Anda", p.nama, { auto: "name" }, function (v) { p.nama = v; changed(); }));
    r1.appendChild(field("f-posisi", "Posisi atau profesi", "Contoh: Frontend Developer", p.posisi, {}, function (v) { p.posisi = v; changed(); }));
    g.appendChild(r1);
    var r2 = row();
    r2.appendChild(field("f-email", "Email", "Contoh: nama@email.com", p.email, { type: "email", auto: "email" }, function (v) { p.email = v; changed(); }));
    r2.appendChild(field("f-telepon", "Nomor telepon", "Contoh: 0812-3456-7890", p.telepon, { type: "tel", auto: "tel" }, function (v) { p.telepon = v; changed(); }));
    g.appendChild(r2);
    g.appendChild(field("f-lokasi", "Kota domisili", "Contoh: Bandung, Jawa Barat", p.lokasi, { auto: "address-level2" }, function (v) { p.lokasi = v; changed(); }));

    /* Foto */
    var ph = el("div", "photo-box");
    var thumb = el("div", "photo-thumb " + (p.fotoShape === "square" ? "square" : "round"));
    if (p.foto) { var im = el("img"); im.src = p.foto; im.alt = "Foto profil saat ini"; thumb.appendChild(im); } else { thumb.textContent = "Foto"; }
    ph.appendChild(thumb);
    var pr = el("div", "photo-ctl");
    var file = el("input"); file.type = "file"; file.accept = "image/*"; file.id = "f-foto"; file.hidden = true;
    file.addEventListener("change", function () { if (file.files && file.files[0]) { openCrop(file.files[0]); } file.value = ""; });
    var up = btn(p.foto ? "Ganti foto" : "Unggah foto", "", function () { file.click(); });
    pr.appendChild(up); pr.appendChild(file);
    if (p.foto) {
      pr.appendChild(armed(btn("Hapus foto", ""), "menghapus", function () { p.foto = ""; rebuild("f-foto-btn"); }));
    }
    up.id = "f-foto-btn";
    ph.appendChild(pr);
    g.appendChild(ph);
    var opts = el("div", "photo-opts");
    var cbL = el("label", "check");
    var cb = el("input"); cb.type = "checkbox"; cb.checked = p.showFoto;
    cb.addEventListener("change", function () { p.showFoto = cb.checked; changed(); });
    cbL.appendChild(cb); cbL.appendChild(el("span", null, "Tampilkan foto di CV"));
    opts.appendChild(cbL);
    var sh = el("div", "seg"); sh.setAttribute("role", "group"); sh.setAttribute("aria-label", "Bentuk foto");
    [["round", "Bulat"], ["square", "Kotak"]].forEach(function (o) {
      var b = btn(o[1], "", function () { p.fotoShape = o[0]; rebuild(); });
      b.setAttribute("aria-pressed", String(p.fotoShape === o[0]));
      sh.appendChild(b);
    });
    opts.appendChild(sh);
    g.appendChild(opts);
    g.appendChild(el("p", "note", "Foto dipotong dan disimpan di perangkat Anda saja. Template Ramah ATS tidak menampilkan foto."));

    /* Tautan */
    g.appendChild(el("h3", "sub", "Tautan"));
    var dl = el("datalist"); dl.id = "link-labels";
    ["LinkedIn", "GitHub", "Portofolio", "Instagram", "Website", "Behance"].forEach(function (x) { var o = el("option"); o.value = x; dl.appendChild(o); });
    g.appendChild(dl);
    p.links.forEach(function (l, i) {
      var lr = el("div", "link-row");
      lr.appendChild(field("l-" + i + "-label", "Nama tautan", "LinkedIn", l.label, { list: "link-labels", max: 30 }, function (v) { l.label = v; changed(); }));
      lr.appendChild(field("l-" + i + "-url", "Alamat", "linkedin.com/in/nama-anda", l.url, { auto: "url" }, function (v) { l.url = v; changed(); }));
      var del = btn("Hapus", "danger small", function () { p.links.splice(i, 1); rebuild("add-link"); });
      del.setAttribute("aria-label", "Hapus tautan " + (i + 1));
      lr.appendChild(del);
      g.appendChild(lr);
    });
    if (p.links.length < 6) {
      var ad = btn("+ Tambah tautan", "add", function () { p.links.push({ label: "", url: "" }); rebuild("l-" + (p.links.length - 1) + "-label"); });
      ad.id = "add-link";
      g.appendChild(ad);
    }
    return g;
  }

  /* ---------- Bagian CV ---------- */
  function moveItem(list, i, dir) {
    var j = i + dir;
    if (j < 0 || j >= list.length) { return false; }
    var t = list[i]; list[i] = list[j]; list[j] = t;
    return true;
  }

  function tagsEditor(s, k) {
    var wrap = el("div", "tags");
    var chips = el("div", "tag-list");
    var inp = el("input"); inp.type = "text"; inp.placeholder = k.ph; inp.id = "s-" + s.id + "-tags"; inp.autocomplete = "off";
    inp.setAttribute("aria-label", k.label);
    function draw() {
      chips.textContent = "";
      s.items.forEach(function (t, i) {
        var c = el("span", "tag");
        c.appendChild(el("span", null, t));
        var x = btn("×", "tag-x", function () { s.items.splice(i, 1); draw(); changed(); inp.focus(); });
        x.setAttribute("aria-label", "Hapus " + t);
        c.appendChild(x);
        chips.appendChild(c);
      });
    }
    function addTags(text) {
      var parts = text.split(/[,\n]/).map(function (x) { return x.trim(); }).filter(Boolean), n = 0;
      parts.forEach(function (t) {
        if (s.items.length < 60 && !s.items.some(function (x) { return x.toLowerCase() === t.toLowerCase(); })) { s.items.push(t.slice(0, 60)); n++; }
      });
      if (n) { draw(); changed(); }
    }
    inp.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTags(inp.value); inp.value = ""; }
      else if (e.key === "Backspace" && !inp.value && s.items.length) { s.items.pop(); draw(); changed(); }
    });
    inp.addEventListener("input", function () {
      if (inp.value.indexOf(",") !== -1) { var parts = inp.value.split(","); var last = parts.pop(); addTags(parts.join(",")); inp.value = last; }
    });
    inp.addEventListener("blur", function () { if (inp.value.trim()) { addTags(inp.value); inp.value = ""; } });
    wrap.appendChild(chips); wrap.appendChild(inp);
    draw();
    var w = el("div", "field");
    var l = el("label", null, "Daftar " + k.label.toLowerCase()); l.htmlFor = inp.id;
    w.appendChild(l); w.appendChild(wrap);
    w.appendChild(el("p", "note", "Tekan Enter atau koma untuk menambah. Tempel daftar bertanda koma juga bisa."));
    return w;
  }

  function summaryField(s) {
    var w = field("s-" + s.id + "-text", "Ceritakan tentang Anda", "Tulis 2 sampai 3 kalimat: latar belakang, keahlian utama, dan yang sedang Anda cari.", s.text, { multi: true, rows: 4, max: 3000 }, function (v) { s.text = v; hint(); changed(); });
    var h = el("p", "note counter"); w.appendChild(h);
    function hint() {
      var n = s.text.trim().length, msg;
      if (!n) { msg = "Tulis 2 sampai 3 kalimat: latar belakang, keahlian utama, dan tujuan Anda."; }
      else if (n < 80) { msg = n + " karakter. Masih pendek, tambahkan keahlian utama atau tujuan karier."; }
      else if (n <= 450) { msg = n + " karakter. Panjangnya sudah pas."; }
      else { msg = n + " karakter. Terlalu panjang, ringkas jadi sekitar 3 sampai 4 kalimat."; }
      h.textContent = msg;
      h.classList.toggle("warn", n > 450);
    }
    hint();
    return w;
  }

  function entryCard(s, k, i) {
    var en = s.items[i];
    var card = el("div", "card");
    var head = el("div", "card-head");
    head.appendChild(el("span", null, k.item + " " + (i + 1)));
    var tools = el("div", "card-tools");
    var up = btn("↑", "small", function () { if (moveItem(s.items, i, -1)) { rebuild("e-" + s.id + "-" + (i - 1) + "-up"); } });
    up.id = "e-" + s.id + "-" + i + "-up"; up.disabled = i === 0; up.setAttribute("aria-label", "Naikkan " + k.item.toLowerCase() + " " + (i + 1));
    var dn = btn("↓", "small", function () { if (moveItem(s.items, i, 1)) { rebuild("e-" + s.id + "-" + (i + 1) + "-dn"); } });
    dn.id = "e-" + s.id + "-" + i + "-dn"; dn.disabled = i === s.items.length - 1; dn.setAttribute("aria-label", "Turunkan " + k.item.toLowerCase() + " " + (i + 1));
    var del = btn("Hapus", "danger small", function () { s.items.splice(i, 1); rebuild("add-" + s.id); });
    del.setAttribute("aria-label", "Hapus " + k.item.toLowerCase() + " " + (i + 1));
    tools.appendChild(up); tools.appendChild(dn); tools.appendChild(del);
    head.appendChild(tools);
    card.appendChild(head);

    var r = row();
    ["a", "b", "c"].forEach(function (p, idx) {
      r.appendChild(field("s-" + s.id + "-" + i + "-" + p, k.f[idx][0], k.f[idx][1], en[p], { max: idx === 2 ? 100 : 200 }, function (v) { en[p] = v; changed(); }));
    });
    card.appendChild(r);

    if (k.desc) {
      var warn = el("p", "note warn");
      warn.hidden = true;
      var df = field("s-" + s.id + "-" + i + "-desc", k.desc[0], k.desc[1], en.desc, { multi: true, rows: 3, max: 3000 }, function (v, inp) { en.desc = v; check(); changed(); });
      var ta = df.querySelector("textarea");
      function check() {
        var long = en.desc.split(/\r?\n/).some(function (l) { return l.trim().length > 170; });
        warn.hidden = !long;
        if (long) { warn.textContent = "Ada poin yang lebih dari 170 karakter. Pecah menjadi dua poin supaya mudah dibaca."; }
      }
      df.appendChild(warn);
      if (k.ex && CV.EXAMPLES[k.ex]) {
        var exWrap = el("div", "examples"); exWrap.hidden = true;
        exWrap.appendChild(el("p", "note", "Klik kalimat untuk menambahkannya, lalu ganti bagian [dalam kurung] dengan data Anda. Mulai poin dengan kata kerja."));
        CV.EXAMPLES[k.ex].forEach(function (t) {
          exWrap.appendChild(btn(t, "ex", function () {
            en.desc = en.desc.trim() ? en.desc.replace(/\s+$/, "") + "\n" + t : t;
            ta.value = en.desc; check(); changed(); ta.focus();
          }));
        });
        var tg = btn("Lihat contoh kalimat", "link", function () {
          exWrap.hidden = !exWrap.hidden;
          tg.textContent = exWrap.hidden ? "Lihat contoh kalimat" : "Sembunyikan contoh kalimat";
          tg.setAttribute("aria-expanded", String(!exWrap.hidden));
        });
        tg.setAttribute("aria-expanded", "false");
        df.appendChild(tg); df.appendChild(exWrap);
      }
      check();
      card.appendChild(df);
    }
    return card;
  }

  function sectionGroup(s, i) {
    var d = D(), k = CV.KINDS[s.kind], lang = d.style.lang;
    var box = group(null, "sec" + (s.hidden ? " is-hidden" : ""));
    box.id = "sec-" + s.id;
    var head = el("div", "sec-head");
    head.appendChild(el("h3", null, (k.custom ? (s.title.trim() || k.label) : k.label)));
    var tools = el("div", "sec-tools");
    var up = btn("↑", "small", function () { if (moveItem(d.sections, i, -1)) { rebuild("mv-" + s.id + "-up"); } });
    up.id = "mv-" + s.id + "-up"; up.disabled = i === 0; up.setAttribute("aria-label", "Naikkan bagian " + k.label);
    var dn = btn("↓", "small", function () { if (moveItem(d.sections, i, 1)) { rebuild("mv-" + s.id + "-dn"); } });
    dn.id = "mv-" + s.id + "-dn"; dn.disabled = i === d.sections.length - 1; dn.setAttribute("aria-label", "Turunkan bagian " + k.label);
    var hide = btn(s.hidden ? "Tampilkan" : "Sembunyikan", "small", function () { s.hidden = !s.hidden; rebuild("hd-" + s.id); });
    hide.id = "hd-" + s.id; hide.setAttribute("aria-pressed", String(s.hidden));
    hide.setAttribute("aria-label", (s.hidden ? "Tampilkan" : "Sembunyikan") + " bagian " + k.label + " di CV");
    var rm = armed(btn("Hapus bagian", "small"), "menghapus", function () { d.sections.splice(i, 1); rebuild("add-section"); });
    tools.appendChild(up); tools.appendChild(dn); tools.appendChild(hide); tools.appendChild(rm);
    head.appendChild(tools);
    box.appendChild(head);

    if (s.hidden) { box.appendChild(el("p", "note", "Bagian ini disembunyikan dari CV. Isinya tetap tersimpan.")); return box; }

    var defTitle = k[lang === "en" ? "en" : "id"];
    box.appendChild(field("s-" + s.id + "-title", k.custom ? "Judul bagian" : "Judul di CV (opsional)", defTitle, s.title, { max: 60 }, function (v) {
      s.title = v; head.firstChild.textContent = k.custom ? (v.trim() || k.label) : k.label; changed();
    }));

    if (k.type === "text") { box.appendChild(summaryField(s)); }
    else if (k.type === "tags") { box.appendChild(tagsEditor(s, k)); }
    else {
      s.items.forEach(function (en, idx) { box.appendChild(entryCard(s, k, idx)); });
      var ad = btn("+ " + k.add, "add", function () {
        if (s.items.length >= 40) { toast("Maksimal 40 entri per bagian."); return; }
        s.items.push(CV.blankEntry()); rebuild("s-" + s.id + "-" + (s.items.length - 1) + "-a");
      });
      ad.id = "add-" + s.id;
      box.appendChild(ad);
    }
    return box;
  }

  function addSectionBlock() {
    var d = D(), g = group(null, "addsec");
    var open = false;
    var list = el("div", "addsec-list"); list.hidden = true;
    var toggle = btn("+ Tambah bagian CV", "add", function () {
      open = !open; list.hidden = !open; toggle.setAttribute("aria-expanded", String(open));
    });
    toggle.id = "add-section"; toggle.setAttribute("aria-expanded", "false");
    g.appendChild(toggle);
    var present = {};
    d.sections.forEach(function (s) { present[s.kind] = true; });
    Object.keys(CV.KINDS).forEach(function (key) {
      var k = CV.KINDS[key];
      if (!k.custom && present[key]) { return; }
      var b = btn(k.custom ? "Bagian buatan sendiri" : k.label, "chip-btn", function () {
        var s = CV.newSection(key);
        if (k.type === "entries") { s.items.push(CV.blankEntry()); }
        d.sections.push(s);
        buildForm(); changed();
        var f = document.getElementById("s-" + s.id + (k.type === "entries" && !k.custom ? "-0-a" : k.type === "tags" ? "-tags" : k.type === "text" ? "-text" : "-title"));
        if (f) { f.scrollIntoView({ block: "center", behavior: "smooth" }); f.focus({ preventScroll: true }); }
      });
      list.appendChild(b);
    });
    g.appendChild(list);
    return g;
  }

  function buildForm() {
    formEl.textContent = "";
    var d = D();
    formEl.appendChild(completenessCard());
    formEl.appendChild(profileGroup());
    d.sections.forEach(function (s, i) { formEl.appendChild(sectionGroup(s, i)); });
    formEl.appendChild(addSectionBlock());
    updateMeta();
  }

  /* ---------- Panel Tampilan ---------- */
  var colorInput, sizeInput, sizeVal, heightInput, heightVal, tplNote;
  function ST() { return D().style; }
  function sgroup(title) { var g = el("div", "sgroup"); g.appendChild(el("h3", null, title)); return g; }
  function heightLabel() { var h = ST().height; return h === 0 ? "Sesuai isi" : h + "% A4"; }

  function pick(b, name, value) {
    b.type = "button"; b.setAttribute("data-g", name); b.setAttribute("data-v", String(value));
    b.addEventListener("click", function () {
      var v = value;
      if (name === "gap" || name === "size" || name === "height") { v = Number(value); }
      ST()[name] = v; styleChanged();
    });
    return b;
  }

  var THUMB_BASE = '<rect x=".5" y=".5" width="59" height="79" rx="3" fill="#fff" stroke="currentColor" stroke-opacity=".3"/>';
  var THUMBS = {
    klasik: '<rect x="8" y="8" width="26" height="5" rx="1" fill="#1d2430"/><rect x="8" y="16" width="18" height="2.5" rx="1" fill="currentColor"/><rect x="8" y="22" width="44" height="1.2" fill="currentColor"/><g fill="#cfd5df"><rect x="8" y="29" width="44" height="2" rx="1"/><rect x="8" y="35" width="38" height="2" rx="1"/><rect x="8" y="41" width="44" height="2" rx="1"/><rect x="8" y="51" width="44" height="2" rx="1"/><rect x="8" y="57" width="34" height="2" rx="1"/></g>',
    modern: '<path d="M3.5 .5H20V79.5H3.5a3 3 0 0 1-3-3V3.5a3 3 0 0 1 3-3z" fill="currentColor"/><g fill="#fff" fill-opacity=".85"><rect x="5" y="10" width="10" height="2" rx="1"/><rect x="5" y="16" width="8" height="2" rx="1"/><rect x="5" y="22" width="10" height="2" rx="1"/></g><rect x="26" y="9" width="24" height="5" rx="1" fill="#1d2430"/><rect x="26" y="17" width="16" height="2.5" rx="1" fill="currentColor"/><g fill="#cfd5df"><rect x="26" y="28" width="28" height="2" rx="1"/><rect x="26" y="34" width="24" height="2" rx="1"/><rect x="26" y="40" width="28" height="2" rx="1"/><rect x="26" y="50" width="28" height="2" rx="1"/></g>',
    minimal: '<rect x="8" y="9" width="30" height="3.5" rx="1" fill="#1d2430" fill-opacity=".7"/><rect x="8" y="16" width="18" height="2" rx="1" fill="#9aa3b2"/><rect x="8" y="27" width="12" height="2" rx="1" fill="currentColor"/><g fill="#cfd5df"><rect x="8" y="34" width="10" height="2" rx="1"/><rect x="23" y="34" width="29" height="2" rx="1"/><rect x="23" y="40" width="24" height="2" rx="1"/><rect x="8" y="50" width="10" height="2" rx="1"/><rect x="23" y="50" width="29" height="2" rx="1"/></g>',
    ats: '<rect x="8" y="8" width="28" height="4" rx="1" fill="#111"/><rect x="8" y="15" width="40" height="1.6" rx=".8" fill="#888"/><g fill="#111"><rect x="8" y="24" width="14" height="2" rx="1"/></g><rect x="8" y="28" width="44" height=".8" fill="#888"/><g fill="#bbb"><rect x="8" y="33" width="44" height="2" rx="1"/><rect x="8" y="39" width="40" height="2" rx="1"/><rect x="8" y="45" width="44" height="2" rx="1"/></g><rect x="8" y="54" width="14" height="2" rx="1" fill="#111"/><rect x="8" y="58" width="44" height=".8" fill="#888"/><g fill="#bbb"><rect x="8" y="63" width="44" height="2" rx="1"/></g>',
    kompak: '<rect x="7" y="7" width="26" height="4" rx="1" fill="#1d2430"/><rect x="7" y="13" width="16" height="2" rx="1" fill="currentColor"/><g fill="#cfd5df"><rect x="7" y="19" width="46" height="1.6" rx=".8"/><rect x="7" y="23" width="40" height="1.6" rx=".8"/></g><rect x="7" y="29" width="1.6" height="4" fill="currentColor"/><rect x="10.5" y="29.5" width="14" height="3" rx="1" fill="currentColor"/><g fill="#cfd5df"><rect x="7" y="36" width="46" height="1.6" rx=".8"/><rect x="7" y="40" width="42" height="1.6" rx=".8"/><rect x="7" y="44" width="46" height="1.6" rx=".8"/></g><rect x="7" y="51" width="1.6" height="4" fill="currentColor"/><rect x="10.5" y="51.5" width="12" height="3" rx="1" fill="currentColor"/><g fill="#cfd5df"><rect x="7" y="58" width="46" height="1.6" rx=".8"/><rect x="7" y="62" width="38" height="1.6" rx=".8"/><rect x="7" y="66" width="44" height="1.6" rx=".8"/></g>'
  };

  function buildStylePanel() {
    stylePane.textContent = "";
    var gt = sgroup("Template");
    var tg = el("div", "tpl-grid");
    CV.TEMPLATES.forEach(function (t) {
      var b = pick(el("button", "tpl"), "template", t.id);
      var th = el("span", "tpl-thumb");
      th.innerHTML = '<svg viewBox="0 0 60 80" aria-hidden="true">' + THUMB_BASE + THUMBS[t.id] + "</svg>";
      b.appendChild(th); b.appendChild(el("span", "tpl-name", t.name));
      tg.appendChild(b);
    });
    gt.appendChild(tg);
    tplNote = el("p", "note");
    gt.appendChild(tplNote);
    stylePane.appendChild(gt);

    var gl = sgroup("Bahasa CV");
    var sl = el("div", "seg"); sl.setAttribute("role", "group"); sl.setAttribute("aria-label", "Bahasa CV");
    sl.appendChild(pick(el("button", null, "Indonesia"), "lang", "id"));
    sl.appendChild(pick(el("button", null, "English"), "lang", "en"));
    gl.appendChild(sl);
    gl.appendChild(el("p", "note", "Mengubah judul bagian (misalnya Pengalaman Kerja menjadi Work Experience). Isi yang Anda ketik tidak diterjemahkan."));
    stylePane.appendChild(gl);

    var gh = sgroup("Panjang kertas");
    var sh = el("div", "seg"); sh.setAttribute("role", "group");
    [["0", "Sesuai isi"], ["100", "1 halaman"], ["200", "2 halaman"]].forEach(function (h) { sh.appendChild(pick(el("button", null, h[1]), "height", h[0])); });
    gh.appendChild(sh);
    var rh = el("div", "range-row");
    heightInput = el("input"); heightInput.type = "range"; heightInput.min = "0"; heightInput.max = "200"; heightInput.step = "10";
    heightInput.setAttribute("aria-label", "Panjang kertas");
    heightInput.addEventListener("input", function () { ST().height = Number(heightInput.value); styleChanged(); });
    heightVal = el("span", "range-val");
    rh.appendChild(heightInput); rh.appendChild(heightVal);
    gh.appendChild(rh);
    gh.appendChild(el("p", "note", "Kertas tetap memanjang sendiri kalau isinya lebih banyak. Angka ini hanya batas terpendeknya."));
    stylePane.appendChild(gh);

    var gc = sgroup("Warna utama");
    var sw = el("div", "swatches");
    CV.COLORS.forEach(function (c) {
      var b = pick(el("button", "swatch"), "accent", c[0]);
      b.style.background = c[0]; b.setAttribute("aria-label", c[1]); b.title = c[1];
      sw.appendChild(b);
    });
    gc.appendChild(sw);
    var cp = el("label", "color-pick");
    colorInput = el("input"); colorInput.type = "color";
    colorInput.addEventListener("input", function () { ST().accent = colorInput.value.toLowerCase(); styleChanged(); });
    cp.appendChild(colorInput); cp.appendChild(el("span", null, "Atau pilih warna sendiri"));
    gc.appendChild(cp);
    stylePane.appendChild(gc);

    var gf = sgroup("Jenis huruf");
    var fl = el("div", "fonts");
    CV.FONTS.forEach(function (f) {
      var b = pick(el("button", "fontbtn"), "font", f.id);
      var aa = el("span", "aa", "Aa Bb"); aa.style.fontFamily = f.css;
      b.appendChild(aa); b.appendChild(el("span", "nm", f.name));
      fl.appendChild(b);
    });
    gf.appendChild(fl);
    stylePane.appendChild(gf);

    var gz = sgroup("Ukuran huruf");
    var rr = el("div", "range-row");
    sizeInput = el("input"); sizeInput.type = "range"; sizeInput.min = "85"; sizeInput.max = "115"; sizeInput.step = "5";
    sizeInput.setAttribute("aria-label", "Ukuran huruf CV");
    sizeInput.addEventListener("input", function () { ST().size = Number(sizeInput.value); styleChanged(); });
    sizeVal = el("span", "range-val");
    rr.appendChild(sizeInput); rr.appendChild(sizeVal);
    gz.appendChild(rr);
    stylePane.appendChild(gz);

    var gg = sgroup("Jarak antar bagian");
    var sg = el("div", "seg"); sg.setAttribute("role", "group");
    CV.GAPS.forEach(function (g) { sg.appendChild(pick(el("button", null, g[1]), "gap", g[0])); });
    gg.appendChild(sg);
    stylePane.appendChild(gg);

    var ga = sgroup("Rata judul");
    var sa = el("div", "seg"); sa.setAttribute("role", "group");
    sa.appendChild(pick(el("button", null, "Kiri"), "align", "left"));
    sa.appendChild(pick(el("button", null, "Tengah"), "align", "center"));
    ga.appendChild(sa);
    stylePane.appendChild(ga);

    var rs = el("div", "reset-row");
    rs.appendChild(btn("Kembalikan tampilan awal", "", function () { var l = ST().lang; D().style = CV.defaultStyle(); D().style.lang = l; styleChanged(); }));
    stylePane.appendChild(rs);
    syncStyleUI();
  }

  function syncStyleUI() {
    var s = ST(), all = document.querySelectorAll("[data-g]");
    for (var i = 0; i < all.length; i++) {
      var b = all[i], g = b.getAttribute("data-g"), v = b.getAttribute("data-v"), cur = String(s[g]);
      if (g === "accent") { cur = cur.toLowerCase(); }
      b.setAttribute("aria-pressed", String(cur === v));
    }
    if (colorInput) { colorInput.value = s.accent; }
    if (sizeInput) { sizeInput.value = String(s.size); sizeVal.textContent = s.size + "%"; }
    if (heightInput) { heightInput.value = String(s.height); heightVal.textContent = heightLabel(); }
    if (tplNote) {
      tplNote.textContent = s.template === "ats"
        ? "Satu kolom, tanpa foto dan tanpa warna. Paling aman dibaca sistem rekrutmen otomatis (ATS)."
        : s.template === "kompak"
          ? "Jarak lebih rapat supaya lebih banyak isi muat dalam satu halaman."
          : "";
      tplNote.hidden = !tplNote.textContent;
    }
  }
  function styleChanged() {
    CV.store.touch(); syncStyleUI(); renderPreview();
  }
  /* Judul bawaan di placeholder form ikut bahasa CV. */
  function refreshPlaceholders() {
    var lang = ST().lang;
    D().sections.forEach(function (s) {
      var f = document.getElementById("s-" + s.id + "-title");
      if (f) { f.placeholder = CV.KINDS[s.kind][lang === "en" ? "en" : "id"]; }
    });
  }

  /* ---------- Panel Berkas dan versi ---------- */
  function fmtDate(t) {
    try { return new Date(t).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; }
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var a = el("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function safeName(s) { return (s || "cv").trim().replace(/[^\w\- ]+/g, "").replace(/\s+/g, "-").slice(0, 40) || "cv"; }

  function buildFilePanel() {
    filePane.textContent = "";
    var d = D();
    var gv = sgroup("Versi CV");
    gv.appendChild(el("p", "note", "Simpan beberapa versi, misalnya satu untuk tiap lamaran. Semuanya tersimpan di browser ini."));
    var sel = el("select"); sel.id = "ver"; sel.setAttribute("aria-label", "Pilih versi CV");
    CV.store.list().forEach(function (x) {
      var o = el("option", null, x.name + "  ·  " + fmtDate(x.updated)); o.value = x.id; if (x.id === d.id) { o.selected = true; }
      sel.appendChild(o);
    });
    sel.addEventListener("change", function () { CV.store.switchTo(sel.value); rebuildAll(); });
    gv.appendChild(sel);
    gv.appendChild(field("ver-name", "Nama versi ini", "Contoh: Lamaran Bank", d.name, { max: 60 }, function (v) { CV.store.rename(v); docName.textContent = D().name; }));
    var vr = el("div", "btn-row");
    vr.appendChild(btn("Versi baru", "", function () { CV.store.create(); rebuildAll(); toast("Versi baru dibuat."); }));
    vr.appendChild(btn("Duplikat", "", function () { CV.store.duplicate(); rebuildAll(); toast("Versi diduplikat."); }));
    vr.appendChild(armed(btn("Hapus versi ini", ""), "menghapus", function () { CV.store.remove(); rebuildAll(); toast("Versi dihapus."); }));
    gv.appendChild(vr);
    filePane.appendChild(gv);

    var gb = sgroup("Simpan dan buka CV");
    gb.appendChild(el("p", "note", "Data hanya ada di browser ini. Simpan CV sebagai file Word, lalu buka file itu di sini lagi (di HP atau komputer mana pun) untuk melanjutkan mengedit. Filenya juga bisa diedit langsung di Word. Teks (.txt) dan PDF cocok untuk dikirim atau dibaca, tapi tidak bisa dibuka lagi untuk diedit."));
    var br = el("div", "btn-row");
    br.appendChild(btn("Unduh Word (.docx)", "", function () {
      CV.store.flush();
      download("cv-" + safeName(D().p.nama || D().name) + ".docx", CV.docx.build(D()), CV.docx.mime);
    }));
    br.appendChild(btn("Unduh teks (.txt)", "", function () {
      var v = CV.toView(D());
      if (CV.isEmptyView(v)) { toast("Isi data dulu supaya ada yang diunduh."); return; }
      download("cv-" + safeName(D().p.nama || D().name) + ".txt", CV.toPlain(v), "text/plain;charset=utf-8");
    }));
    var imp = el("input"); imp.type = "file"; imp.accept = ".docx,.cv,.json,application/json"; imp.hidden = true;
    imp.addEventListener("change", function () {
      var f = imp.files && imp.files[0]; imp.value = "";
      if (!f) { return; }
      if (f.size > 12000000) { toast("Berkas terlalu besar untuk CV."); return; }
      f.arrayBuffer().then(function (ab) {
        var bytes = new Uint8Array(ab);
        if (bytes[0] === 0x50 && bytes[1] === 0x4B) {
          return CV.docx.extract(bytes).then(function (t) {
            if (!t) { toast("File Word ini bukan buatan QuickCV, jadi belum bisa dibuka untuk diedit. Pakai file Word yang diunduh dari sini."); return; }
            CV.store.importJSON(t); rebuildAll(); toast("CV berhasil dibuka sebagai versi baru. Silakan diedit.");
          });
        }
        var txt = new TextDecoder().decode(bytes);
        CV.store.importJSON(txt); rebuildAll(); toast("CV berhasil dibuka sebagai versi baru. Silakan diedit.");
      }).catch(function () { toast("Berkas tidak dikenali. Pakai file Word yang diunduh dari aplikasi ini."); });
    });
    br.appendChild(btn("Buka CV dari file", "", function () { imp.click(); }));
    br.appendChild(imp);
    gb.appendChild(br);
    filePane.appendChild(gb);

    var gk = sgroup("Lainnya");
    var kr = el("div", "btn-row");
    kr.appendChild(btn("Salin teks CV", "", copyText));
    kr.appendChild(armed(btn("Kosongkan isi versi ini", ""), "mengosongkan", function () { CV.store.reset(); rebuildAll(); toast("Isi dikosongkan."); }));
    gk.appendChild(kr);
    filePane.appendChild(gk);
  }

  /* ---------- Pratinjau ---------- */
  var isEmptyDoc = true;
  var mqDesktop = window.matchMedia("(min-width: 960px)");
  function renderPreview() {
    var d = D(), v = CV.toView(d), empty = CV.isEmptyView(v);
    badge.hidden = !empty;
    isEmptyDoc = empty;
    CV.drawPaper(paper, empty ? CV.sampleView(d) : v, d.style);
    var root = document.documentElement;
    root.setAttribute("data-tpl", d.style.template);
    root.style.setProperty("--cv-accent", d.style.accent);
    applyZoom();
    updatePages();
    refreshPlaceholders();
  }

  function applyZoom() {
    var z = 1, s = ST();
    if (s.zoom === "fit") {
      if (mqDesktop.matches) {
        wrapEl.style.width = "100%";
        var colW = wrapEl.clientWidth;
        var r = paper.offsetHeight / Math.max(1, paper.offsetWidth);
        var bar = document.querySelector(".desk-bar");
        var avail = window.innerHeight - 92 - 36 - bar.offsetHeight - 12 - (badge.hidden ? 0 : badge.offsetHeight + 12) - 6;
        z = Math.min(1, Math.max(0.35, (avail / r) / Math.max(1, colW)));
      }
    } else { z = Number(s.zoom) || 1; }
    wrapEl.style.width = (z * 100).toFixed(1) + "%";
  }

  var USABLE_MM = 273; // tinggi isi per halaman saat dicetak: A4 297 mm dikurangi margin atas dan bawah 12 mm
  var pageCount = 1;
  function updatePages() {
    var s = ST(), pw = paper.offsetWidth;
    if (!pw) { return; }
    var tpl = CV.TEMPLATES.filter(function (t) { return t.id === s.template; })[0];
    var mm = 210 / pw, em = parseFloat(getComputedStyle(paper).fontSize) || 12;
    paper.style.minHeight = "0";
    var h = paper.offsetHeight;
    paper.style.minHeight = "";
    var pad = tpl.pad * em * mm;
    var n = Math.max(1, Math.ceil((h * mm - 2 * pad) / USABLE_MM - 0.001));
    if (s.height > 0) { n = Math.max(n, Math.ceil(s.height / 100 - 0.001)); }
    pageCount = n;
    marksEl.textContent = "";
    for (var k = 1; k < n; k++) {
      var m = el("div", "page-mark");
      m.style.top = (((pad + k * USABLE_MM) / 210) * 100).toFixed(3) + "cqw";
      m.appendChild(el("span", null, "Halaman " + (k + 1) + " mulai di sini"));
      marksEl.appendChild(m);
    }
    pagesChip.textContent = n + " halaman";
    pagesChip.classList.toggle("warn", n > 1);
    pagesChip.title = n > 1 ? "CV Anda lebih dari 1 halaman. Garis putus-putus menandai perkiraan batas halaman saat dicetak." : "CV muat dalam 1 halaman.";
  }

  /* ---------- Salin teks dan unduh PDF ---------- */
  function flash(msg) {
    copyBtn.textContent = msg;
    setTimeout(function () { copyBtn.textContent = "Salin teks CV"; }, 1800);
  }
  function copyText() {
    var v = CV.toView(D());
    if (CV.isEmptyView(v)) { toast("Isi data dulu supaya ada yang disalin."); return; }
    var text = CV.toPlain(v);
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta);
      flash(ok ? "Tersalin" : "Gagal menyalin"); toast(ok ? "Teks CV tersalin." : "Gagal menyalin.");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flash("Tersalin"); toast("Teks CV tersalin."); }, fallback);
    } else { fallback(); }
  }
  copyBtn.addEventListener("click", copyText);

  function doPrint() { window.print(); }
  var prevTitle = document.title;
  window.addEventListener("beforeprint", function () { prevTitle = document.title; document.title = "CV-" + safeName(D().p.nama || D().name); });
  window.addEventListener("afterprint", function () { document.title = prevTitle; });

  function startDownload() {
    if (isEmptyDoc) { toast("Isi data dulu supaya ada CV yang diunduh."); return; }
    if (lsGet("cv-otomatis-skipguide") === "1") { doPrint(); return; }
    var body = [];
    body.push(el("p", null, "CV Anda saat ini " + pageCount + " halaman. Setelah menekan Lanjut, jendela cetak browser akan terbuka. Ikuti langkah ini:"));
    var ol = el("ol", "steps");
    ["Pada pilihan Tujuan atau Printer, pilih Simpan sebagai PDF.",
     "Ukuran kertas A4, skala 100%. Matikan Header dan footer.",
     "Aktifkan Grafik latar belakang (Background graphics) kalau ada, supaya warna template ikut tercetak.",
     "Tekan Simpan, lalu beri nama berkas."].forEach(function (t) { ol.appendChild(el("li", null, t)); });
    body.push(ol);
    body.push(el("p", "note", "Di HP Android (Chrome): pilih Simpan sebagai PDF di daftar printer, lalu ketuk ikon unduh. Di iPhone (Safari): cubit pratinjau halaman di jendela cetak untuk membuka PDF, lalu ketuk Bagikan dan Simpan ke Berkas. Hasil terbaik didapat dari Chrome atau Edge."));
    var cbL = el("label", "check"); var cb = el("input"); cb.type = "checkbox";
    cbL.appendChild(cb); cbL.appendChild(el("span", null, "Jangan tampilkan petunjuk ini lagi"));
    body.push(cbL);
    openDialog("Menyimpan CV sebagai PDF", body, [
      { label: "Batal" },
      { label: "Lanjut ke jendela cetak", primary: true, onClick: function () { if (cb.checked) { lsSet("cv-otomatis-skipguide", "1"); } closeDialog(); setTimeout(doPrint, 120); return false; } }
    ]);
  }
  printBtn.addEventListener("click", startDownload);
  bbPrint.addEventListener("click", startDownload);

  /* ---------- Potong foto ---------- */
  function openCrop(file) {
    if (!/^image\//.test(file.type)) { toast("Pilih berkas gambar (JPG atau PNG)."); return; }
    var url = URL.createObjectURL(file), img = new Image();
    img.onerror = function () { URL.revokeObjectURL(url); toast("Gambar tidak bisa dibuka. Coba format JPG atau PNG."); };
    img.onload = function () {
      URL.revokeObjectURL(url);
      var V = 280, p = D().p, round = p.fotoShape !== "square";
      var base = Math.max(V / img.width, V / img.height), zoom = 1, ox = 0, oy = 0;
      var cv = el("canvas", "crop"); cv.width = V; cv.height = V;
      cv.setAttribute("aria-label", "Area potong foto. Geser untuk mengatur posisi.");
      var ctx = cv.getContext("2d");
      function clamp() {
        var w = img.width * base * zoom, h = img.height * base * zoom;
        ox = Math.max(-(w - V) / 2, Math.min((w - V) / 2, ox));
        oy = Math.max(-(h - V) / 2, Math.min((h - V) / 2, oy));
      }
      function paint(c, size, mask) {
        var k = size / V, w = img.width * base * zoom * k, h = img.height * base * zoom * k;
        c.fillStyle = "#fff"; c.fillRect(0, 0, size, size);
        c.drawImage(img, size / 2 + ox * k - w / 2, size / 2 + oy * k - h / 2, w, h);
        if (mask) {
          c.fillStyle = "rgba(0,0,0,.45)"; c.beginPath(); c.rect(0, 0, size, size);
          if (round) { c.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2, true); } else { c.rect(2, 2, size - 4, size - 4); }
          c.fill("evenodd");
        }
      }
      function draw() { clamp(); paint(ctx, V, true); }
      var drag = null;
      cv.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY, ox: ox, oy: oy }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener("pointermove", function (e) { if (drag) { ox = drag.ox + (e.clientX - drag.x); oy = drag.oy + (e.clientY - drag.y); draw(); } });
      cv.addEventListener("pointerup", function () { drag = null; });
      cv.addEventListener("pointercancel", function () { drag = null; });
      var zr = el("input"); zr.type = "range"; zr.min = "100"; zr.max = "300"; zr.value = "100"; zr.setAttribute("aria-label", "Perbesar foto");
      zr.addEventListener("input", function () { zoom = Number(zr.value) / 100; draw(); });
      var zl = el("label", "color-pick"); zl.appendChild(el("span", null, "Perbesar")); zl.appendChild(zr);
      draw();
      openDialog("Atur foto profil", [cv, zl, el("p", "note", "Geser foto di dalam bingkai, lalu atur zoom. Bagian yang gelap tidak ikut tersimpan.")], [
        { label: "Batal" },
        { label: "Pakai foto ini", primary: true, onClick: function () {
          var out = document.createElement("canvas"); out.width = 480; out.height = 480;
          paint(out.getContext("2d"), 480, false);
          p.foto = out.toDataURL("image/jpeg", 0.86); p.showFoto = true;
          rebuild();
        } }
      ]);
    };
    img.src = url;
  }

  /* ---------- Tab, tampilan HP, dan seluruh bagian ---------- */
  var TABS = ["isi", "gaya", "berkas"];
  function showTab(which) {
    TABS.forEach(function (k) {
      var on = k === which;
      document.getElementById("tab-" + k).setAttribute("aria-selected", String(on));
      document.getElementById("pane-" + k).hidden = !on;
    });
  }
  TABS.forEach(function (k) { document.getElementById("tab-" + k).addEventListener("click", function () { showTab(k); }); });

  function setView(v) {
    grid.setAttribute("data-view", v);
    bbEdit.setAttribute("aria-pressed", String(v === "edit"));
    bbView.setAttribute("aria-pressed", String(v === "preview"));
    window.scrollTo(0, 0);
    if (v === "preview") { applyZoom(); updatePages(); }
  }
  bbEdit.addEventListener("click", function () { setView("edit"); });
  bbView.addEventListener("click", function () { setView("preview"); });

  function rebuildAll() {
    buildForm(); buildStylePanel(); buildFilePanel(); renderPreview(); updateMeta();
  }

  var zoomBtns = document.querySelectorAll(".desk-tools [data-g]");
  for (var zi = 0; zi < zoomBtns.length; zi++) { pick(zoomBtns[zi], zoomBtns[zi].getAttribute("data-g"), zoomBtns[zi].getAttribute("data-v")); }
  window.addEventListener("resize", function () { applyZoom(); updatePages(); });
  window.addEventListener("pagehide", function () { CV.store.flush(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { CV.store.flush(); } });
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { updatePages(); }); }

  /* Banner privasi sekali tampil */
  var banner = document.getElementById("privacy");
  if (lsGet("cv-otomatis-banner") !== "1") { banner.hidden = false; }
  document.getElementById("privacy-x").addEventListener("click", function () { banner.hidden = true; lsSet("cv-otomatis-banner", "1"); });

  rebuildAll();
  setView("edit");
})();
