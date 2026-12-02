/* Menyusun tampilan kertas CV, teks biasa untuk disalin, dan skor kelengkapan. */
(function (CV) {
  "use strict";

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
  }
  function add(parent, node) { if (node) { parent.appendChild(node); } return parent; }

  function secTitle(s, lang) {
    if (s.title && s.title.trim()) { return s.title.trim(); }
    return CV.KINDS[s.kind][lang === "en" ? "en" : "id"];
  }
  CV.secTitle = secTitle;

  /* Tautan hanya boleh http, https, mailto, atau tel. Selain itu tampil sebagai teks biasa. */
  function hrefOf(u) {
    u = (u || "").trim();
    if (!u) { return ""; }
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) { return /^https?:\/\//i.test(u) ? u : ""; }
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u)) { return ""; }
    return /\S+\.\S+/.test(u) ? "https://" + u : "";
  }

  /* Mengubah dokumen mentah (hasil form) menjadi data bersih siap tampil. Bagian tersembunyi dan kosong dibuang. */
  CV.toView = function (doc) {
    var p = doc.p;
    var v = {
      lang: doc.style.lang, p: { nama: p.nama.trim(), posisi: p.posisi.trim(), email: p.email.trim(), telepon: p.telepon.trim(), lokasi: p.lokasi.trim(),
        foto: p.showFoto ? p.foto : "", fotoShape: p.fotoShape },
      links: p.links.map(function (l) { return { label: l.label.trim(), url: l.url.trim() }; }).filter(function (l) { return l.url; }),
      secs: []
    };
    doc.sections.forEach(function (s) {
      if (s.hidden) { return; }
      var k = CV.KINDS[s.kind], o = { kind: s.kind, type: k.type, title: secTitle(s, v.lang) };
      if (k.type === "text") { o.text = (s.text || "").trim(); if (!o.text) { return; } }
      else if (k.type === "tags") { o.tags = s.items.slice(); if (!o.tags.length) { return; } }
      else {
        o.entries = s.items.filter(function (e) { return e.a.trim() || e.b.trim() || e.c.trim() || e.desc.trim(); }).map(function (e) {
          return { a: e.a.trim(), b: e.b.trim(), c: e.c.trim(),
            bullets: e.desc.split(/\r?\n/).map(function (l) { return l.replace(/^[-•*]\s*/, "").trim(); }).filter(Boolean) };
        });
        if (!o.entries.length) { return; }
      }
      v.secs.push(o);
    });
    return v;
  };
  CV.isEmptyView = function (v) {
    var p = v.p;
    return !(p.nama || p.posisi || p.email || p.telepon || p.lokasi || v.links.length || v.secs.length);
  };
  /* Contoh tampilan: dipakai saat form masih kosong. */
  CV.sampleView = function (doc) {
    var smp = CV.SAMPLE[doc.style.lang === "en" ? "en" : "id"];
    var raw = {
      style: doc.style,
      p: { nama: smp.p.nama, posisi: smp.p.posisi, email: smp.p.email, telepon: smp.p.telepon, lokasi: smp.p.lokasi, links: smp.p.links, foto: doc.p.foto, showFoto: doc.p.showFoto, fotoShape: doc.p.fotoShape },
      sections: smp.sections.map(function (s) {
        var o = { id: s.kind, kind: s.kind, title: "", hidden: false };
        if (s.text != null) { o.text = s.text; } else { o.items = s.items; }
        return o;
      })
    };
    return CV.toView(raw);
  };

  /* ---------- Komponen ---------- */
  function section(title) {
    var s = el("section", "cv-sec");
    s.appendChild(el("h3", "cv-h", title));
    return s;
  }
  function entriesSection(sec) {
    var s = section(sec.title);
    sec.entries.forEach(function (en) {
      var box = el("div", "cv-entry" + (en.c ? "" : " no-date"));
      var head = el("div", "cv-entry-head");
      head.appendChild(el("span", "cv-entry-title", en.a || en.b || ""));
      if (en.c) { head.appendChild(el("span", "cv-entry-date", en.c)); }
      box.appendChild(head);
      if (en.a && en.b) { box.appendChild(el("div", "cv-entry-sub", en.b)); }
      if (en.bullets.length) {
        var ul = el("ul", "cv-bullets");
        en.bullets.forEach(function (t) { ul.appendChild(el("li", null, t)); });
        box.appendChild(ul);
      }
      s.appendChild(box);
    });
    return s;
  }
  function tagsSection(sec, plain) {
    var s = section(sec.title);
    if (plain) { s.appendChild(el("p", "cv-plain", sec.tags.join(", "))); return s; }
    var wrap = el("div", "cv-chips");
    sec.tags.forEach(function (t) { wrap.appendChild(el("span", "cv-chip", t)); });
    s.appendChild(wrap);
    return s;
  }
  function textSection(sec) {
    var s = section(sec.title);
    s.appendChild(el("p", null, sec.text));
    return s;
  }
  function secNode(sec, plain) {
    if (sec.type === "text") { return textSection(sec); }
    if (sec.type === "tags") { return tagsSection(sec, plain); }
    return entriesSection(sec);
  }
  function contactItems(v) {
    var items = [];
    if (v.p.email) { items.push({ t: v.p.email, h: "mailto:" + v.p.email }); }
    if (v.p.telepon) { var tel = v.p.telepon.replace(/[^\d+]/g, ""); items.push({ t: v.p.telepon, h: tel.length > 5 ? "tel:" + tel : "" }); }
    if (v.p.lokasi) { items.push({ t: v.p.lokasi, h: "" }); }
    v.links.forEach(function (l) { items.push({ t: (l.label ? l.label + ": " : "") + l.url, h: hrefOf(l.url) }); });
    return items;
  }
  function contactBlock(v) {
    var items = contactItems(v);
    if (!items.length) { return null; }
    var c = el("div", "cv-contact");
    items.forEach(function (i) {
      var n;
      if (i.h) { n = el("a", null, i.t); n.href = i.h; if (/^https?:/.test(i.h)) { n.target = "_blank"; n.rel = "noopener noreferrer"; } }
      else { n = el("span", null, i.t); }
      c.appendChild(n);
    });
    return c;
  }
  function nameBlock(v) {
    var f = document.createDocumentFragment();
    f.appendChild(el("h1", "cv-name", v.p.nama || CV.UI[v.lang].name));
    if (v.p.posisi) { f.appendChild(el("p", "cv-role", v.p.posisi)); }
    return f;
  }
  function photoNode(v) {
    if (!v.p.foto) { return null; }
    var i = el("img", "cv-photo " + (v.p.fotoShape === "square" ? "square" : "round"));
    i.src = v.p.foto; i.alt = CV.UI[v.lang].photo;
    return i;
  }

  /* Menggambar CV ke dalam elemen kertas. */
  CV.drawPaper = function (paper, v, style) {
    var tpl = style.template;
    paper.className = "paper " + tpl + (style.align === "center" ? " center" : "");
    paper.style.setProperty("--cv-accent", style.accent);
    paper.style.setProperty("--cv-on", CV.onColor(style.accent));
    paper.style.setProperty("--cv-font", CV.fontCss(style.font));
    paper.style.setProperty("--cv-scale", String(style.size / 100));
    paper.style.setProperty("--cv-gap", String(style.gap));
    paper.style.setProperty("--cv-h", String(style.height / 100));
    paper.lang = v.lang;
    paper.textContent = "";

    if (tpl === "modern") {
      var side = el("aside", "cv-side"), main = el("div", "cv-main");
      var ph = photoNode(v);
      if (ph) { side.appendChild(ph); }
      var contact = contactBlock(v);
      if (contact) { var sc = section(CV.UI[v.lang].contact); sc.appendChild(contact); side.appendChild(sc); }
      main.appendChild(nameBlock(v));
      v.secs.forEach(function (s) { (s.type === "tags" ? side : main).appendChild(secNode(s)); });
      paper.appendChild(side); paper.appendChild(main);
      return;
    }
    var head = el("header", "cv-head");
    var left = el("div", "cv-head-text");
    left.appendChild(nameBlock(v));
    add(left, contactBlock(v));
    head.appendChild(left);
    if (tpl !== "ats") { add(head, photoNode(v)); }
    paper.appendChild(head);
    v.secs.forEach(function (s) { paper.appendChild(secNode(s, tpl === "ats")); });
  };

  /* ---------- Teks biasa untuk disalin ---------- */
  CV.toPlain = function (v) {
    var out = [];
    if (v.p.nama) { out.push(v.p.nama.toUpperCase()); }
    if (v.p.posisi) { out.push(v.p.posisi); }
    var c = contactItems(v).map(function (i) { return i.t; }).join(" | ");
    if (c) { out.push(c); }
    v.secs.forEach(function (s) {
      out.push("", s.title.toUpperCase());
      if (s.type === "text") { out.push(s.text); }
      else if (s.type === "tags") { out.push(s.tags.join(", ")); }
      else {
        s.entries.forEach(function (en) {
          out.push([en.a, en.b, en.c].filter(Boolean).join(" | "));
          en.bullets.forEach(function (b) { out.push("- " + b); });
        });
      }
    });
    return out.join("\n");
  };

  /* ---------- Warna dan font ---------- */
  function lum(h) {
    var n = parseInt(h.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    function c(x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }
    return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
  }
  CV.onColor = function (h) { return 1.05 / (lum(h) + 0.05) >= 4.5 ? "#ffffff" : "#101418"; };
  CV.fontCss = function (id) {
    for (var i = 0; i < CV.FONTS.length; i++) { if (CV.FONTS[i].id === id) { return CV.FONTS[i].css; } }
    return CV.FONTS[0].css;
  };

  /* ---------- Kelengkapan CV ---------- */
  CV.completeness = function (doc) {
    var v = CV.toView(doc), p = v.p, find = function (k) { return v.secs.filter(function (s) { return s.kind === k; })[0]; };
    var ring = find("ringkasan"), exp = find("pengalaman"), edu = find("pendidikan"), sk = find("skill"), bh = find("bahasa");
    var extra = v.secs.some(function (s) { return ["proyek", "organisasi", "penghargaan", "kursus"].indexOf(s.kind) !== -1; });
    var hasBullets = !!(exp && exp.entries.some(function (e) { return e.bullets.length; }));
    var checks = [
      [10, !!p.nama, "Isi nama lengkap"],
      [5, !!p.posisi, "Tulis posisi atau profesi yang dilamar"],
      [10, !!p.email, "Tambahkan email"],
      [5, !!p.telepon, "Tambahkan nomor telepon"],
      [3, !!p.lokasi, "Isi kota domisili"],
      [12, !!ring && ring.text.length >= 80, "Tulis ringkasan diri (minimal 2 kalimat)"],
      [10, !!exp, "Isi pengalaman kerja, magang, atau organisasi"],
      [10, hasBullets, "Tambahkan poin tugas dan pencapaian pada pengalaman"],
      [10, !!edu, "Isi riwayat pendidikan"],
      [10, !!sk && sk.tags.length >= 3, "Tambahkan minimal 3 keahlian"],
      [5, v.links.length > 0, "Tambahkan tautan LinkedIn atau portofolio"],
      [3, !!bh, "Tambahkan bahasa yang dikuasai"],
      [7, extra, "Tambahkan proyek atau penghargaan"]
    ];
    var score = 0, tips = [];
    checks.forEach(function (c) { if (c[1]) { score += c[0]; } else { tips.push(c[2]); } });
    return { score: score, tips: tips };
  };
})(window.CV);
