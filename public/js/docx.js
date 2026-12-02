/* Ekspor dan impor Word (.docx) tanpa library.
   File Word berisi CV yang bisa dibaca dan diedit di Word, plus salinan data CV yang tersembunyi (customXml).
   Saat file dibuka lagi di web ini, data tersembunyi itu dipakai, jadi isi form kembali persis seperti semula. */
window.CV = window.CV || {};
(function (CV) {
  "use strict";

  var enc = new TextEncoder(), dec = new TextDecoder();
  var DATA_NS = "urn:cv-otomatis";
  var MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  /* ---------- ZIP (tanpa kompresi untuk menulis, deflate atau tanpa kompresi untuk membaca) ---------- */
  var crcTable = (function () {
    var t = [], c, n, k;
    for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) { c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); } t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b) {
    var c = 0xFFFFFFFF, i;
    for (i = 0; i < b.length; i++) { c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8); }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function concat(list) {
    var n = 0, i, o, p = 0;
    for (i = 0; i < list.length; i++) { n += list[i].length; }
    o = new Uint8Array(n);
    for (i = 0; i < list.length; i++) { o.set(list[i], p); p += list[i].length; }
    return o;
  }
  function zip(files) {
    var parts = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = f.data, crc = crc32(data);
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var csize = 0;
    central.forEach(function (c) { csize += c.length; });
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    return concat(parts.concat(central, [new Uint8Array(end.buffer)]));
  }

  var MAX_PART = 40 * 1024 * 1024;
  function inflate(comp) {
    if (typeof DecompressionStream === "undefined") { return Promise.reject(new Error("browser")); }
    var s = new Blob([comp]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Response(s).arrayBuffer().then(function (ab) {
      if (ab.byteLength > MAX_PART) { throw new Error("besar"); }
      return new Uint8Array(ab);
    });
  }
  /* Hanya mengambil bagian customXml/item*.xml, bagian lain tidak dibuka. */
  function tagName(nm, pr) { return pr.then(function (data) { return { name: nm, data: data }; }); }
  function unzipData(buf, filter) {
    filter = filter || /^customXml\/item\d*\.xml$/i;
    var dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), i = buf.length - 22;
    while (i >= 0 && dv.getUint32(i, true) !== 0x06054b50) { i--; }
    if (i < 0) { return Promise.reject(new Error("zip")); }
    var n = dv.getUint16(i + 10, true), p = dv.getUint32(i + 16, true), jobs = [], k;
    for (k = 0; k < n; k++) {
      if (p + 46 > buf.length || dv.getUint32(p, true) !== 0x02014b50) { return Promise.reject(new Error("zip")); }
      var method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true),
        xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      var name = dec.decode(buf.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + xlen + clen;
      if (filter.test(name)) {
        var start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
        var comp = buf.subarray(start, start + csize);
        jobs.push(tagName(name, method === 0 ? Promise.resolve(comp) : method === 8 ? inflate(comp) : Promise.reject(new Error("metode"))));
      }
    }
    return Promise.all(jobs);
  }

  function b64enc(bytes) {
    var s = "", i, chunk = 0x8000;
    for (i = 0; i < bytes.length; i += chunk) { s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk)); }
    return btoa(s);
  }
  function b64dec(str) {
    var s = atob(str), b = new Uint8Array(s.length), i;
    for (i = 0; i < s.length; i++) { b[i] = s.charCodeAt(i); }
    return b;
  }

  /* ---------- XML Word ---------- */
  function esc(t) {
    return String(t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function run(t, o) {
    o = o || {};
    var rp = "";
    if (o.b) { rp += "<w:b/>"; }
    if (o.i) { rp += "<w:i/>"; }
    if (o.caps) { rp += "<w:caps/>"; }
    if (o.color) { rp += '<w:color w:val="' + o.color + '"/>'; }
    if (o.sz) { rp += '<w:sz w:val="' + o.sz + '"/><w:szCs w:val="' + o.sz + '"/>'; }
    return "<w:r>" + (rp ? "<w:rPr>" + rp + "</w:rPr>" : "") + '<w:t xml:space="preserve">' + esc(t) + "</w:t></w:r>";
  }
  var TAB = "<w:r><w:tab/></w:r>";
  function para(inner, o) {
    o = o || {};
    var pp = "";
    if (o.style) { pp += '<w:pStyle w:val="' + o.style + '"/>'; }
    if (o.keepNext) { pp += "<w:keepNext/>"; }
    if (o.border) { pp += '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="' + o.border + '"/></w:pBdr>'; }
    if (o.tabs) { pp += "<w:tabs>" + o.tabs + "</w:tabs>"; }
    pp += '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after || 0) + '"/>';
    if (o.left) { pp += '<w:ind w:left="' + o.left + '" w:hanging="' + (o.hanging || 0) + '"/>'; }
    if (o.jc) { pp += '<w:jc w:val="' + o.jc + '"/>'; }
    return "<w:p><w:pPr>" + pp + "</w:pPr>" + inner + "</w:p>";
  }

  var TEXT_W = 9638; /* lebar teks A4 dengan margin 2 cm, dalam twip */

  function bodyXml(doc) {
    var v = CV.toView(doc), st = doc.style || {}, accent = String(st.accent || "#1f4e8c").replace("#", "").toUpperCase();
    if (!/^[0-9A-F]{6}$/.test(accent)) { accent = "1F4E8C"; }
    var jc = st.align === "center" ? "center" : null, out = [], base = Math.round(21 * (Number(st.size) || 100) / 100);
    var right = '<w:tab w:val="right" w:pos="' + TEXT_W + '"/>';

    if (v.p.nama) { out.push(para(run(v.p.nama, { b: true, sz: base * 2 + 4, color: "1D2430" }), { after: 40, jc: jc })); }
    if (v.p.posisi) { out.push(para(run(v.p.posisi, { sz: base + 6, color: accent }), { after: 60, jc: jc })); }
    var contact = [v.p.email, v.p.telepon, v.p.lokasi].filter(Boolean);
    v.links.forEach(function (l) { contact.push((l.label ? l.label + ": " : "") + l.url); });
    if (contact.length) { out.push(para(run(contact.join("  |  "), { sz: base - 1, color: "444B57" }), { after: 80, jc: jc })); }

    v.secs.forEach(function (s) {
      out.push(para(run(s.title, { b: true, caps: true, sz: base + 3, color: accent }), { style: "Heading1", keepNext: true, border: accent, before: 220, after: 80 }));
      if (s.type === "text") {
        out.push(para(run(s.text), { after: 40 }));
      } else if (s.type === "tags") {
        out.push(para(run(s.tags.join("  \u00B7  ")), { after: 40 }));
      } else {
        s.entries.forEach(function (e, idx) {
          var title = e.a || e.b, sub = e.a ? e.b : "";
          out.push(para(run(title, { b: true }) + (e.c ? TAB + run(e.c, { color: "444B57" }) : ""), { keepNext: !!(sub || e.bullets.length), tabs: right, before: idx ? 120 : 0 }));
          if (sub) { out.push(para(run(sub, { i: true, color: "444B57" }), { keepNext: !!e.bullets.length })); }
          e.bullets.forEach(function (b) {
            out.push(para(run("\u2022") + TAB + run(b), { tabs: '<w:tab w:val="left" w:pos="360"/>', left: 360, hanging: 360, before: 20 }));
          });
        });
      }
    });
    if (!out.length) { out.push(para(run(""), {})); }
    return out.join("");
  }

  var XMLH = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  var W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  var REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

  function build(doc) {
    var st = doc.style || {}, font = st.font === "serif" ? "Cambria" : "Calibri", base = Math.round(21 * (Number(st.size) || 100) / 100);
    var payload = JSON.stringify({ app: "cv-otomatis", version: 3, doc: doc });
    var files = [
      ["[Content_Types].xml", XMLH + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '<Override PartName="/customXml/itemProps1.xml" ContentType="application/vnd.openxmlformats-officedocument.customXmlProperties+xml"/></Types>'],
      ["_rels/.rels", XMLH + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="' + REL + '/officeDocument" Target="word/document.xml"/></Relationships>'],
      ["word/document.xml", XMLH + "<w:document " + W_NS + "><w:body>" + bodyXml(doc) +
        '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>'],
      ["word/styles.xml", XMLH + "<w:styles " + W_NS + "><w:docDefaults><w:rPrDefault><w:rPr>" +
        '<w:rFonts w:ascii="' + font + '" w:hAnsi="' + font + '" w:eastAsia="' + font + '" w:cs="' + font + '"/>' +
        '<w:sz w:val="' + base + '"/><w:szCs w:val="' + base + '"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault>' +
        '<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
        '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
        '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>' +
        '<w:pPr><w:keepNext/><w:outlineLvl w:val="0"/></w:pPr></w:style></w:styles>'],
      ["word/_rels/document.xml.rels", XMLH + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="' + REL + '/styles" Target="styles.xml"/>' +
        '<Relationship Id="rId2" Type="' + REL + '/customXml" Target="../customXml/item1.xml"/></Relationships>'],
      ["customXml/item1.xml", XMLH + '<cvotomatis xmlns="' + DATA_NS + '">' + b64enc(enc.encode(payload)) + "</cvotomatis>"],
      ["customXml/itemProps1.xml", XMLH + '<ds:datastoreItem ds:itemID="{6E2B1F0A-3C4D-4E5F-8A9B-0C1D2E3F4A5B}" xmlns:ds="' + REL.replace("/relationships", "/customXml") + '">' +
        '<ds:schemaRefs><ds:schemaRef ds:uri="' + DATA_NS + '"/></ds:schemaRefs></ds:datastoreItem>'],
      ["customXml/_rels/item1.xml.rels", XMLH + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="' + REL + '/customXmlProps" Target="itemProps1.xml"/></Relationships>']
    ].map(function (f) { return { name: f[0], data: enc.encode(f[1]) }; });
    return zip(files);
  }

  /* Mengembalikan teks JSON data CV dari file Word buatan web ini, atau null bila tidak ada. */
  function extract(bytes) {
    return unzipData(bytes).then(function (parts) {
      var i, t, m;
      for (i = 0; i < parts.length; i++) {
        t = dec.decode(parts[i].data);
        if (t.indexOf(DATA_NS) === -1) { continue; }
        m = /<cvotomatis[^>]*>([A-Za-z0-9+\/=\s]*)<\/cvotomatis>/.exec(t);
        if (m) { return dec.decode(b64dec(m[1].replace(/\s+/g, ""))); }
      }
      return null;
    });
  }


  /* ---------- Word untuk portofolio: teks + gambar bukti, plus salinan data tersembunyi ---------- */
  function lines(t) { return String(t || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean); }
  var NS_WP = 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';

  function pfBody(S, imgs, order) {
    var pr = S.profil, out = [], rels = [], k = 0, acc = "1F4E8C", contact = [];
    function head(t) { out.push(para(run(t, { b: 1, caps: 1, color: acc, sz: 22 }), { style: "Heading1", before: 280, after: 80, border: acc, keepNext: 1 })); }
    out.push(para(run(pr.nama || "Portofolio", { b: 1, sz: 44 }), { after: 40 }));
    if (pr.posisi) { out.push(para(run(pr.posisi, { color: acc, sz: 26 }), { after: 80 })); }
    if (pr.email) { contact.push(pr.email); }
    lines(pr.tautan).forEach(function (l) { contact.push(l); });
    if (contact.length) { out.push(para(run(contact.join("  |  "), { color: "555555", sz: 19 }), { after: 120 })); }
    if (lines(pr.tentang).length) { head("Tentang saya"); lines(pr.tentang).forEach(function (l) { out.push(para(run(l), { after: 60 })); }); }
    if (S.proyek.length) { head("Proyek"); }
    S.proyek.forEach(function (p) {
      out.push(para(run(p.judul || "Proyek tanpa judul", { b: 1, sz: 26 }), { before: 240, after: 20, keepNext: 1 }));
      var meta = [p.peran, p.periode].filter(Boolean).join("  \u00B7  ");
      if (meta) { out.push(para(run(meta, { i: 1, color: "555555", sz: 19 }), { after: 20 })); }
      if (p.alat.trim()) { out.push(para(run("Alat: ", { b: 1, sz: 19 }) + run(p.alat.trim(), { color: acc, sz: 19 }), { after: 40 })); }
      var d = lines(p.deskripsi).map(function (l) { return l.replace(/^[-\u2022*]\s*/, ""); });
      if (d.length === 1) { out.push(para(run(d[0]), { after: 40 })); }
      else { d.forEach(function (l) { out.push(para(run("\u2022") + TAB + run(l), { left: 360, hanging: 260, after: 20, tabs: '<w:tab w:val="left" w:pos="360"/>' })); }); }
      if (p.hasil.trim()) { out.push(para(run("Hasil: ", { b: 1 }) + run(p.hasil.trim()), { before: 40, after: 40 })); }
      lines(p.tautan).forEach(function (l) { out.push(para(run(l, { color: acc, sz: 19 }), { after: 20 })); });
      p.bukti.forEach(function (b) {
        var im = imgs[b.id];
        if (!im) { out.push(para(run("Berkas: ", { b: 1, sz: 19 }) + run(b.nama, { sz: 19 }), { after: 20 })); return; }
        var w = im.w * 9525, h = im.h * 9525, sc = Math.min(1, 5040000 / w, 3240000 / h), cx = Math.max(1, Math.round(w * sc)), cy = Math.max(1, Math.round(h * sc)), rid = "rIdImg" + (++k);
        rels.push('<Relationship Id="' + rid + '" Type="' + REL + '/image" Target="media/' + b.id + "." + im.ext + '"/>');
        order.push(b.id);
        out.push(para('<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/><wp:docPr id="' + k + '" name="Gambar ' + k + '" descr="' + esc(b.nama).replace(/"/g, "&quot;") + '"/>' +
          '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
          '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="' + k + '" name="' + b.id + "." + im.ext + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
          '<pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
          '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>', { before: 60, after: 80 }));
      });
    });
    return { xml: out.join(""), rels: rels };
  }

  /* o: { profil, proyek, imgs: {id: {ext, bytes, w, h}}, extra: {id: {type, b64}} } */
  function buildPf(o) {
    var order = [], body = pfBody({ profil: o.profil, proyek: o.proyek }, o.imgs, order);
    var payload = JSON.stringify({ app: "cv-otomatis-portofolio", version: 1, profil: o.profil, proyek: o.proyek, extra: o.extra || {}, order: order });
    var exts = {}, media = [];
    Object.keys(o.imgs).forEach(function (id) { var im = o.imgs[id]; exts[im.ext] = 1; media.push({ name: "word/media/" + id + "." + im.ext, data: im.bytes }); });
    var defs = (exts.png ? '<Default Extension="png" ContentType="image/png"/>' : "") + (exts.jpg ? '<Default Extension="jpg" ContentType="image/jpeg"/>' : "");
    var files = [
      ["[Content_Types].xml", XMLH + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + defs +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '<Override PartName="/customXml/itemProps1.xml" ContentType="application/vnd.openxmlformats-officedocument.customXmlProperties+xml"/></Types>'],
      ["_rels/.rels", XMLH + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + REL + '/officeDocument" Target="word/document.xml"/></Relationships>'],
      ["word/document.xml", XMLH + "<w:document " + W_NS + " " + NS_WP + "><w:body>" + body.xml +
        '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>'],
      ["word/styles.xml", XMLH + "<w:styles " + W_NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>' +
        '<w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
        '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
        '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="0"/></w:pPr></w:style></w:styles>'],
      ["word/_rels/document.xml.rels", XMLH + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="' + REL + '/styles" Target="styles.xml"/><Relationship Id="rId2" Type="' + REL + '/customXml" Target="../customXml/item1.xml"/>' + body.rels.join("") + "</Relationships>"],
      ["customXml/item1.xml", XMLH + '<cvotomatis xmlns="' + DATA_NS + '">' + b64enc(enc.encode(payload)) + "</cvotomatis>"],
      ["customXml/itemProps1.xml", XMLH + '<ds:datastoreItem ds:itemID="{6E2B1F0A-3C4D-4E5F-8A9B-0C1D2E3F4A5C}" xmlns:ds="' + REL.replace("/relationships", "/customXml") + '"><ds:schemaRefs><ds:schemaRef ds:uri="' + DATA_NS + '"/></ds:schemaRefs></ds:datastoreItem>'],
      ["customXml/_rels/item1.xml.rels", XMLH + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + REL + '/customXmlProps" Target="itemProps1.xml"/></Relationships>']
    ].map(function (f) { return { name: f[0], data: enc.encode(f[1]) }; });
    return zip(files.concat(media));
  }

  /* Hasil: { json: teks data, media: [{name, id, bytes}] } atau null bila bukan file buatan web ini. */
  function extractPf(bytes) {
    return unzipData(bytes, /^(customXml\/item\d*\.xml|word\/media\/[^\/]+\.(png|jpe?g))$/i).then(function (parts) {
      var json = null, media = [], i, t, m;
      for (i = 0; i < parts.length; i++) {
        if (/^word\/media\//i.test(parts[i].name)) { media.push({ name: parts[i].name.split("/").pop(), bytes: parts[i].data }); continue; }
        t = dec.decode(parts[i].data);
        if (json === null && t.indexOf(DATA_NS) !== -1) { m = /<cvotomatis[^>]*>([A-Za-z0-9+\/=\s]*)<\/cvotomatis>/.exec(t); if (m) { json = dec.decode(b64dec(m[1].replace(/\s+/g, ""))); } }
      }
      return json === null ? null : { json: json, media: media };
    });
  }

  CV.docx = { build: build, extract: extract, buildPf: buildPf, extractPf: extractPf, mime: MIME };

})(window.CV);
