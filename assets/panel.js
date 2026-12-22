/* Panel: sol menü, durum filtresi ve Hata/Uyarı/Geçti etiketleri */
(function () {
  var header = document.querySelector('.wrap > header');
  if (!header) return;
  var wrap = header.parentNode;
  var duzen = document.createElement('div'); duzen.className = 'panel-duzen';
  var menu = document.createElement('nav'); menu.id = 'panel-menu';
  var ana = document.createElement('div'); ana.className = 'panel-ana';
  while (header.nextSibling) ana.appendChild(header.nextSibling);
  duzen.appendChild(menu); duzen.appendChild(ana); wrap.appendChild(duzen);

  // Tarama animasyonu ve sonuçlar arama kutusunun hemen altında açılsın
  var kutu = ana.querySelector('.input-section');
  if (kutu) ['results', 'loading'].forEach(function (id) { var el = document.getElementById(id); if (el) kutu.insertAdjacentElement('afterend', el); });

  // Ağır kontrollerde (puan ağırlığı 7+) başarısızlık "Hata", diğerleri "Uyarı"
  var AGIR = ['oaiSearchBot','aibots','llms','schema','bingbot','copilotReady','jsonld','faqPass','sitemap','title','desc','googlebot'];
  var M = {
    tr: { genel:'Genel bakış', crawl:'AI tarama', geo:'GEO ve içerik', seo:'Teknik SEO', trust:'Kalite ve güven', arac:'İçerik analizi', llms:'llms.txt', blog:'Rehber ve blog', sss:'Sık sorulanlar', hepsi:'Tümü', kotu:'Hata', orta:'Uyarı', iyi:'Geçti' },
    en: { genel:'Overview', crawl:'AI crawling', geo:'GEO & content', seo:'Technical SEO', trust:'Quality & trust', arac:'Content analyzer', llms:'llms.txt', blog:'Guides & blog', sss:'FAQ', hepsi:'All', kotu:'Error', orta:'Warning', iyi:'Passed' }
  };
  var bolum = 'genel', suz = 'hepsi', sonuc = false;
  function dil() { return window.currentLang === 'en' ? 'en' : 'tr'; }
  function durum(c) { return c.dataset.pass === '1' ? 'iyi' : (AGIR.indexOf(c.dataset.key) > -1 ? 'kotu' : 'orta'); }

  function ciz() {
    var t = M[dil()], en = dil() === 'en';
    var h = '';
    ['genel','crawl','geo','seo','trust'].forEach(function (k) {
      h += '<button type="button" data-b="' + k + '"' + (bolum === k ? ' aria-current="true"' : '') + (!sonuc && k !== 'genel' ? ' disabled' : '') + '>' + t[k] + '</button>';
    });
    h += '<hr><a href="/content-analyzer' + (en ? '-en' : '') + '.html">' + t.arac + '</a><a href="/llms-generator' + (en ? '-en' : '') + '.html">' + t.llms + '</a><a href="/blog.html">' + t.blog + '</a><a href="#faq-section">' + t.sss + '</a>';
    menu.innerHTML = h;

    var cards = [].slice.call(document.querySelectorAll('#checks-grid .check-card'));
    var bar = document.getElementById('panel-suz');
    if (!sonuc) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'panel-suz';
      var g = document.getElementById('checks-grid'); g.parentNode.insertBefore(bar, g);
    }
    cards.forEach(function (c) {
      var d = durum(c), s = c.querySelector('.check-status');
      s.textContent = t[d]; s.className = 'check-status d-' + d;
      c.classList.toggle('panel-gizli', suz !== 'hepsi' && suz !== d);
    });
    bar.innerHTML = ['hepsi','kotu','orta','iyi'].map(function (v) {
      var n = v === 'hepsi' ? cards.length : cards.filter(function (c) { return durum(c) === v; }).length;
      return '<button type="button" data-s="' + v + '" aria-pressed="' + (suz === v) + '">' + t[v] + ' ' + n + '</button>';
    }).join('');
    [].forEach.call(document.querySelectorAll('#checks-grid .cat-group'), function (g) {
      var bos = !g.querySelector('.check-card:not(.panel-gizli)');
      g.classList.toggle('panel-gizli', bos || (bolum !== 'genel' && g.dataset.cat !== bolum));
    });
  }

  duzen.addEventListener('click', function (e) {
    var b = e.target.closest('[data-b]'), s = e.target.closest('[data-s]');
    if (b) {
      bolum = b.dataset.b; ciz();
      if (sonuc) document.getElementById(bolum === 'genel' ? 'results' : 'panel-suz').scrollIntoView({ behavior: 'smooth' });
    }
    if (s) { suz = s.dataset.s; ciz(); }
  });
  document.addEventListener('scanliq:results', function () { sonuc = true; bolum = 'genel'; suz = 'hepsi'; document.body.classList.add('sonuc-var'); ciz(); });
  document.addEventListener('scanliq:reset', function () { sonuc = false; bolum = 'genel'; document.body.classList.remove('sonuc-var'); ciz(); });
  ['btn-tr','btn-en'].forEach(function (id) { var el = document.getElementById(id); if (el) el.addEventListener('click', function () { setTimeout(ciz, 0); }); });
  setTimeout(ciz, 0);
})();
