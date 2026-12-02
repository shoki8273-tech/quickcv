/* Penyimpanan di browser (localStorage): beberapa versi CV, migrasi dari versi lama, ekspor dan impor JSON. */
(function (CV) {
  "use strict";
  var KEY = "cv-otomatis-v3", OLD_FORM = "cv-otomatis-form-v2", OLD_STYLE = "cv-otomatis-style-v1";
  var S = { active: null, docs: [] };
  var timer = null;

  function str(v, max) { return (typeof v === "string" ? v : v == null ? "" : String(v)).slice(0, max || 5000); }
  function hex(v, d) { return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d; }

  function cleanStyle(o) {
    var s = CV.defaultStyle();
    if (!o || typeof o !== "object") { return s; }
    if (CV.TEMPLATES.some(function (t) { return t.id === o.template; })) { s.template = o.template; }
    s.accent = hex(o.accent, s.accent);
    var fmap = { mono: "source" }; // font lama yang sudah tidak ada
    var fid = fmap[o.font] || o.font;
    if (CV.FONTS.some(function (f) { return f.id === fid; })) { s.font = fid; }
    if (typeof o.size === "number" && o.size >= 85 && o.size <= 115) { s.size = o.size; }
    if ([0.75, 1, 1.3].indexOf(o.gap) !== -1) { s.gap = o.gap; }
    if (o.align === "center" || o.align === "left") { s.align = o.align; }
    if (typeof o.height === "number" && o.height >= 0 && o.height <= 300) { s.height = o.height; }
    if (["fit", "0.75", "1"].indexOf(o.zoom) !== -1) { s.zoom = o.zoom; }
    if (o.lang === "en" || o.lang === "id") { s.lang = o.lang; }
    return s;
  }

  /* Memeriksa dan membersihkan objek dokumen (dari localStorage maupun dari berkas impor). */
  function cleanDoc(o) {
    if (!o || typeof o !== "object" || !o.p || !Array.isArray(o.sections)) { return null; }
    var p = o.p;
    var doc = {
      id: CV.uid(), name: str(o.name, 60) || "CV Saya", updated: typeof o.updated === "number" ? o.updated : Date.now(),
      p: {
        nama: str(p.nama, 120), posisi: str(p.posisi, 120), email: str(p.email, 160), telepon: str(p.telepon, 60), lokasi: str(p.lokasi, 160),
        links: [], foto: "", showFoto: p.showFoto !== false, fotoShape: p.fotoShape === "square" ? "square" : "round"
      },
      sections: [], style: cleanStyle(o.style)
    };
    if (typeof o.id === "string" && /^[\w-]{3,40}$/.test(o.id)) { doc.id = o.id; }
    if (typeof p.foto === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(p.foto) && p.foto.length < 700000) { doc.p.foto = p.foto; }
    (Array.isArray(p.links) ? p.links : []).slice(0, 8).forEach(function (l) {
      if (l && typeof l === "object") { doc.p.links.push({ label: str(l.label, 30), url: str(l.url, 300) }); }
    });
    o.sections.slice(0, 40).forEach(function (s) {
      if (!s || !CV.KINDS[s.kind]) { return; }
      var k = CV.KINDS[s.kind], n = CV.newSection(s.kind, str(s.title, 60));
      if (typeof s.id === "string" && /^[\w-]{3,40}$/.test(s.id)) { n.id = s.id; }
      n.hidden = !!s.hidden;
      if (k.type === "text") { n.text = str(s.text, 3000); }
      else if (k.type === "tags") { n.items = (Array.isArray(s.items) ? s.items : []).slice(0, 60).map(function (t) { return str(t, 60).trim(); }).filter(Boolean); }
      else {
        n.items = (Array.isArray(s.items) ? s.items : []).slice(0, 40).map(function (e) {
          e = e || {};
          return { a: str(e.a, 200), b: str(e.b, 200), c: str(e.c, 100), desc: str(e.desc, 3000) };
        });
      }
      doc.sections.push(n);
    });
    return doc;
  }

  function splitComma(s) { return String(s || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean); }

  /* Mengubah data format lama (v2) menjadi dokumen baru. */
  function migrate() {
    try {
      var raw = localStorage.getItem(OLD_FORM);
      if (!raw) { return null; }
      var o = JSON.parse(raw), doc = CV.newDoc("CV Saya");
      ["nama", "posisi", "email", "telepon", "lokasi"].forEach(function (k) { doc.p[k] = str(o[k], 160); });
      doc.p.links = [{ label: "", url: str(o.web, 300) }];
      doc.sections.forEach(function (s) {
        if (s.kind === "ringkasan") { s.text = str(o.ringkasan, 3000); }
        else if (s.kind === "skill" || s.kind === "bahasa") { s.items = splitComma(o[s.kind]); }
        else if (Array.isArray(o[s.kind])) {
          s.items = o[s.kind].map(function (e) { return { a: str(e.a), b: str(e.b), c: str(e.c), desc: str(e.desc, 3000) }; });
        }
      });
      var st = null;
      try { st = JSON.parse(localStorage.getItem(OLD_STYLE) || "null"); } catch (e) {}
      doc.style = cleanStyle(st);
      return cleanDoc(doc);
    } catch (e) { return null; }
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw);
        (Array.isArray(o.docs) ? o.docs : []).forEach(function (d) { var c = cleanDoc(d); if (c) { S.docs.push(c); } });
        if (S.docs.some(function (d) { return d.id === o.active; })) { S.active = o.active; }
      }
    } catch (e) {}
    if (!S.docs.length) {
      var m = migrate();
      S.docs.push(m || CV.newDoc("CV Saya"));
    }
    if (!S.active) { S.active = S.docs[0].id; }
  }

  function writeNow() {
    clearTimeout(timer); timer = null;
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
    catch (e) { if (CV.onSaveError) { CV.onSaveError(e); } return false; }
  }

  CV.store = {
    load: load,
    doc: function () { for (var i = 0; i < S.docs.length; i++) { if (S.docs[i].id === S.active) { return S.docs[i]; } } return S.docs[0]; },
    list: function () { return S.docs; },
    touch: function () { CV.store.doc().updated = Date.now(); clearTimeout(timer); timer = setTimeout(writeNow, 350); },
    flush: writeNow,
    switchTo: function (id) { if (S.docs.some(function (d) { return d.id === id; })) { S.active = id; writeNow(); } },
    create: function (name) { var d = CV.newDoc(name || "CV " + (S.docs.length + 1)); S.docs.push(d); S.active = d.id; writeNow(); return d; },
    duplicate: function () {
      var src = CV.store.doc(), c = cleanDoc(JSON.parse(JSON.stringify(src)));
      c.id = CV.uid(); c.name = (src.name + " (salinan)").slice(0, 60); c.updated = Date.now();
      c.sections.forEach(function (s) { s.id = CV.uid(); });
      S.docs.push(c); S.active = c.id; writeNow(); return c;
    },
    rename: function (name) { CV.store.doc().name = str(name, 60).trim() || "CV Saya"; CV.store.touch(); },
    remove: function () {
      if (S.docs.length <= 1) { var f = CV.newDoc("CV Saya"); S.docs = [f]; S.active = f.id; }
      else { S.docs = S.docs.filter(function (d) { return d.id !== S.active; }); S.active = S.docs[0].id; }
      writeNow();
    },
    reset: function () {
      var d = CV.store.doc(), f = CV.newDoc(d.name);
      f.id = d.id; f.style = d.style;
      S.docs[S.docs.indexOf(d)] = f; writeNow();
    },
    exportJSON: function () { return JSON.stringify({ app: "cv-otomatis", version: 3, doc: CV.store.doc() }, null, 1); },
    importJSON: function (text) {
      var o = JSON.parse(text), src = o && o.doc ? o.doc : o, d = cleanDoc(src);
      if (!d) { throw new Error("format"); }
      d.id = CV.uid(); d.name = (d.name + " (impor)").slice(0, 60); d.updated = Date.now();
      S.docs.push(d); S.active = d.id; writeNow(); return d;
    }
  };
})(window.CV);
