/* Scanliq Time — ortak arayüz parçaları: biçimlendirme, tarih formu, hayat takvimi çizimi, paylaşım kartı.
   Kişisel girdiler yalnızca bu tarayıcıda işlenir; sunucuya veya analitiğe gönderilmez. */
(function () {
  'use strict';
  var E = window.STime;
  var NF = new Intl.NumberFormat('tr-TR');
  var NF1 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
  var NF2 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var DAYS = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'];
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function today() { var d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }; }
  function fmtDate(o) { return o.d + ' ' + MONTHS[o.m - 1] + ' ' + o.y; }
  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  // Oturum içi saklama (sayfalar arası geçişte doğum tarihini yeniden sormamak için). Hata verirse sessizce geçer.
  var store = {
    get: function (k) { try { return JSON.parse(sessionStorage.getItem('st:' + k)); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem('st:' + k, JSON.stringify(v)); } catch (e) {} }
  };

  // ── Doğum tarihi formu ──
  var BIRTH_ERRORS = {
    empty: 'Gün, ay ve yılın üçünü de gir.',
    invalid: 'Bu tarih takvimde yok. Günü ve ayı kontrol et.',
    future: 'Doğum tarihi bugünden sonra olamaz.',
    too_old: '1900 ve sonrası bir yıl gir.'
  };
  function readBirth(form) {
    var d = parseInt(form.querySelector('[name=gun]').value, 10);
    var m = parseInt(form.querySelector('[name=ay]').value, 10);
    var y = parseInt(form.querySelector('[name=yil]').value, 10);
    if (!d || !m || !y) return { error: 'empty' };
    var b = { y: y, m: m, d: d };
    var c = E.checkBirth(b, today());
    return c.ok ? { birth: b } : { error: c.error };
  }
  function fillBirth(form, b) {
    form.querySelector('[name=gun]').value = b.d;
    form.querySelector('[name=ay]').value = b.m;
    form.querySelector('[name=yil]').value = b.y;
  }
  function bindBirthForm(form, onOk) {
    var err = form.querySelector('.err');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var r = readBirth(form);
      if (r.error) {
        err.textContent = BIRTH_ERRORS[r.error];
        var bad = r.error === 'too_old' || r.error === 'future' ? 'yil' : (r.error === 'empty' ? null : 'gun');
        if (bad) form.querySelector('[name=' + bad + ']').setAttribute('aria-invalid', 'true');
        return;
      }
      err.textContent = '';
      form.querySelectorAll('[aria-invalid]').forEach(function (x) { x.removeAttribute('aria-invalid'); });
      store.set('birth', r.birth);
      onOk(r.birth);
    });
    var saved = store.get('birth');
    if (saved && E.checkBirth(saved, today()).ok) { fillBirth(form, saved); return saved; }
    return null;
  }

  // ── Hayat takvimi: satır = yıl, sütun = hafta (52) ──
  // opts: { years, lived, hover:{x,y}|null, progress 0..1, current:bool, proximity:bool, marks }
  function drawLife(canvas, opts) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cols = 52, rows = opts.years;
    var w = canvas.clientWidth;
    var cell = w / cols;
    var h = Math.round(cell * rows);
    if (canvas.height !== Math.round(h * dpr) || canvas.width !== Math.round(w * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + 'px';
    }
    var g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    var ink = css('--ink'), dust = css('--dust'), signal = css('--signal'), graphite = css('--graphite');
    var lived = opts.lived || 0;
    var shown = Math.floor(lived * (opts.progress == null ? 1 : opts.progress));
    var base = cell * 0.62;
    var hv = opts.hover;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var i = r * cols + c;
        var cx = c * cell + cell / 2, cy = r * cell + cell / 2;
        var s = base, col = dust;
        if (i < shown) col = signal;
        else if (opts.decade && c === 0 && r % 10 === 0) col = graphite;
        if (opts.current && i === lived && shown >= lived) { col = ink; s = cell * 0.9; }
        if (hv && opts.proximity) {
          var dx = cx - hv.x, dy = cy - hv.y, dist = Math.sqrt(dx * dx + dy * dy), rad = cell * 7;
          if (dist < rad) { var k = 1 - dist / rad; s = base + (cell * 0.95 - base) * k; if (i >= shown) col = k > 0.55 ? ink : graphite; }
        }
        g.fillStyle = col;
        g.fillRect(cx - s / 2, cy - s / 2, s, s);
      }
    }
    return { cell: cell, height: h };
  }

  function cellAt(canvas, years, clientX, clientY) {
    var rect = canvas.getBoundingClientRect(), cell = rect.width / 52;
    var c = Math.floor((clientX - rect.left) / cell), r = Math.floor((clientY - rect.top) / cell);
    if (c < 0 || c > 51 || r < 0 || r >= years) return null;
    return { row: r, col: c, x: clientX - rect.left, y: clientY - rect.top };
  }

  // Doldurma animasyonu (tek, kullanıcı eylemine yanıt olarak)
  function sweep(draw, ms) {
    if (reduced) { draw(1); return; }
    var t0 = null;
    function step(t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / ms);
      draw(1 - Math.pow(1 - p, 3));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ── Paylaşım kartı (1080 x 1920, Instagram hikâyesi) ──
  // card: { kicker, big, caption, lines:[...], grid:{years,lived}|null, bars:[{label,v,max}]|null }
  function shareCard(card) {
    var W = 1080, H = 1920, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    var paper = css('--paper'), ink = css('--ink'), signal = css('--signal'), dust = css('--dust'), gi = css('--graphite-ink');
    g.fillStyle = paper; g.fillRect(0, 0, W, H);
    var X = 88;
    g.fillStyle = ink; g.font = '700 44px "Space Grotesk"'; g.fillText('Scanliq', X, 150);
    var mw = g.measureText('Scanliq ').width;
    g.fillStyle = gi; g.font = '400 44px "Space Grotesk"'; g.fillText('Time', X + mw, 150);
    g.fillStyle = ink; g.fillRect(X, 190, W - X * 2, 3);
    g.fillStyle = gi; g.font = '500 38px Inter'; wrap(g, card.kicker, X, 290, W - X * 2, 50);
    // büyük sayı: sığana kadar küçült
    var size = 230; g.font = '500 ' + size + 'px "JetBrains Mono"';
    while (g.measureText(card.big).width > W - X * 2 && size > 90) { size -= 8; g.font = '500 ' + size + 'px "JetBrains Mono"'; }
    g.fillStyle = signal; g.fillText(card.big, X - 6, 300 + size);
    g.fillStyle = ink; g.font = '600 56px "Space Grotesk"';
    var y = wrap(g, card.caption, X, 400 + size, W - X * 2, 66);
    y += 30;
    g.font = '400 34px "JetBrains Mono"'; g.fillStyle = ink;
    (card.lines || []).forEach(function (l) { y += 56; g.fillText(l, X, y); });
    if (card.grid) {
      var top = y + 80, cols = 52, rows = card.grid.years, cell = Math.min((W - X * 2) / cols, (H - 210 - top) / rows);
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        var i = r * cols + c; g.fillStyle = i < card.grid.lived ? signal : (i === card.grid.lived ? ink : dust);
        g.fillRect(X + c * cell + cell * 0.18, top + r * cell + cell * 0.18, cell * 0.64, cell * 0.64);
      }
      var lx = X + cols * cell + 40;
      if (W - X - lx > 220) {
        g.fillStyle = gi; g.font = '400 30px Inter';
        wrap(g, 'Her kare bir hafta, her satır bir yıl. ' + rows + ' yıllık hayat takvimi.', lx, top + 24, W - X - lx, 42);
      }
    }
    if (card.bars) {
      var by = Math.max(y + 90, 1080), mx = Math.max.apply(null, card.bars.map(function (b) { return b.v; })) || 1;
      card.bars.slice(0, 6).forEach(function (b) {
        g.fillStyle = ink; g.font = '600 38px Inter'; g.fillText(b.label, X, by);
        g.font = '500 34px "JetBrains Mono"'; var t = b.text; g.fillText(t, W - X - g.measureText(t).width, by);
        g.fillStyle = dust; g.fillRect(X, by + 22, W - X * 2, 20);
        g.fillStyle = b.hi ? signal : ink; g.fillRect(X, by + 22, (W - X * 2) * (b.v / mx), 20);
        by += 120;
      });
    }
    g.fillStyle = ink; g.fillRect(X, H - 150, W - X * 2, 3);
    g.font = '500 40px "Space Grotesk"'; g.fillStyle = ink; g.fillText('scanliq.com', X, H - 88);
    g.font = '400 30px Inter'; g.fillStyle = gi; var tl = 'Zaman senin hikâyen.'; g.fillText(tl, W - X - g.measureText(tl).width, H - 90);
    return cv;
  }
  function wrap(g, text, x, y, maxW, lh) {
    var words = String(text).split(' '), line = '', yy = y;
    words.forEach(function (w) {
      var t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lh; } else line = t;
    });
    if (line) g.fillText(line, x, yy);
    return yy;
  }
  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load('700 44px "Space Grotesk"'), document.fonts.load('400 44px "Space Grotesk"'),
      document.fonts.load('500 200px "JetBrains Mono"'), document.fonts.load('500 38px Inter'), document.fonts.load('600 38px Inter')
    ]).catch(function () {});
  }
  // Kartı paylaş; paylaşım desteklenmiyorsa indir
  function shareOrSave(card, fileName, status) {
    return fontsReady().then(function () {
      var cv = shareCard(card);
      return new Promise(function (res) { cv.toBlob(res, 'image/png'); });
    }).then(function (blob) {
      var file = null;
      try { file = new File([blob], fileName, { type: 'image/png' }); } catch (e) {}
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && !window.SCANLIQ_IN_APP) {
        return navigator.share({ files: [file], text: 'scanliq.com' }).then(function () { status('Paylaşıldı.'); }, function () { status(''); });
      }
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = fileName;
      document.body.appendChild(a); a.click(); a.remove();
      status('Görsel kaydedildi. Hikâyene ekleyebilirsin.');
    });
  }

  window.STUI = {
    NF: NF, NF1: NF1, NF2: NF2, MONTHS: MONTHS, DAYS: DAYS, reduced: reduced, today: today, fmtDate: fmtDate,
    store: store, bindBirthForm: bindBirthForm, drawLife: drawLife, cellAt: cellAt, sweep: sweep,
    shareOrSave: shareOrSave, shareCard: shareCard, fontsReady: fontsReady
  };
})();
