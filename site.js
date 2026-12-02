/* Indoor Golf Ribe: sidens egen JS. Engine'en (scrollcraft.js) røres ikke. */
(function () {
  'use strict';

  // Kontakt pinnes kun, når formularen kan stå på én skærm. Ellers bliver den
  // en almindelig sektion, så intet klippes af på telefoner og lave vinduer.
  var close = document.getElementById('kontakt');
  if (window.matchMedia('(max-width: 860px), (max-height: 760px)').matches) {
    close.setAttribute('data-sc-act', 'flow');
    close.removeAttribute('data-sc-span');
    close.classList.add('close--flow');
  }
  // Railens ekstra-rejse (data-sc-pan) skubber sidste kort ud over venstre kant på smalle skærme.
  if (window.matchMedia('(max-width: 860px)').matches) {
    var rail = document.querySelector('.rail[data-sc-pan]');
    if (rail) rail.setAttribute('data-sc-pan', '0');
    // Drikke & snacks på telefonen er en sekvens i stedet for side om side:
    // loungeteksten → produkterne samles stort midt på skærmen → de glider op,
    // og prislisten kommer ind under dem (CSS i site.css, styret af --sc-p).
    // Længere akt, så de 68 frames får ~700 px scroll i stedet for ~400.
    // Kortere tur på telefonen: de låste akter får mindre scroll (cues er relative, så alt
    // sker i samme rækkefølge, bare hurtigere). Fra ~27 til ~20 skærmhøjder. Desktop uændret.
    var shorter = { facts: '2.3', simulatorerne: '2', hush: '2.2', peak: '2.6', baner: '3.4' };
    Object.keys(shorter).forEach(function (k) {
      var s = document.getElementById(k) || document.querySelector('section.' + k);
      if (s) s.setAttribute('data-sc-span', shorter[k]);
    });
    // Peak-videoen findes i 9:16 til telefonen (Higgsfield reframe); slutbilledet er dens sidste frame.
    var peakEnd = document.querySelector('.peak__end');
    if (peakEnd) peakEnd.setAttribute(peakEnd.hasAttribute('data-src') ? 'data-src' : 'src', 'assets/peak-end-p.webp');
    var hero = document.querySelector('section.hero');
    if (hero) hero.setAttribute('data-sc-span', '1.2');
    var lounge = document.getElementById('loungen');
    if (lounge) {
      lounge.setAttribute('data-sc-span', '3.4');
      lounge.querySelector('.lounge__copy').setAttribute('data-sc-cue', '0.2 0.52 0.1 0.15');
      // Fotoet skal være trukket helt for, før teksten toner ind (ellers står sidste ord oven på banebilledet).
      lounge.querySelector('.lounge__photo').setAttribute('data-sc-reveal-at', '0.02 0.2');
      lounge.querySelector('.menu').setAttribute('data-sc-cue', '0.84 1.01 0.25 0');
      lounge.querySelector('.snacks__canvas').setAttribute('data-window', '0.58 0.82');
    }
  }

  ScrollCraft.mount(document.body);

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------------------------------------------------------------------
     Signaturen: jeres scroll er et slag. Sidens scroll-position er boldens
     flugt. Tallene er en leg, ikke målinger, og bolden lander 0,4 m fra
     pinden, når man når kontaktformularen.
     ------------------------------------------------------------------- */
  var hud = document.querySelector('.hud');
  var path = document.getElementById('hudPath');
  var ball = document.getElementById('hudBall');
  var carryEl = document.getElementById('hudCarry');
  var apexEl = document.getElementById('hudApex');
  var pinEl = document.getElementById('hudPin');
  var HOLE = 142;   // meter til pinden
  var APEX = 31;    // toppunkt i meter
  var LEFT = 0.4;   // bolden lander 0,4 m kort
  var len = path.getTotalLength();
  path.style.strokeDasharray = len;
  var ticking = false;

  function landedLine() {
    var r = close.getBoundingClientRect();
    return r.top < window.innerHeight * 0.55;
  }

  function fmt(n, d) { return n.toFixed(d).replace('.', ','); }

  function frame() {
    ticking = false;
    var max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    var top = close.offsetTop;
    // Flugten slutter, når kontaktsektionen står på skærmen.
    var end = Math.min(max, top);
    var s = Math.min(Math.max(window.scrollY / Math.max(end, 1), 0), 1);
    var landed = s >= 0.995 || landedLine();
    if (landed) s = 1;

    // Når "Bliv medlem" glider op mod toppen, toner HUD'en ud, så formularen kan læses;
    // scroller man op igen, kommer den tilbage og flyver baglæns.
    var past = close.getBoundingClientRect().top < window.innerHeight * 0.2;
    hud.classList.toggle('is-on', window.scrollY > window.innerHeight * 0.35 && !past);
    hud.classList.toggle('is-landed', landed);

    var t = 1 - Math.pow(1 - s, 1.6);          // hurtig start, blød landing
    var carry = (HOLE - LEFT) * t;
    var height = 4 * APEX * t * (1 - t);
    path.style.strokeDashoffset = len * (1 - t);
    var pt = path.getPointAtLength(len * t);
    ball.setAttribute('cx', pt.x.toFixed(1));
    ball.setAttribute('cy', pt.y.toFixed(1));
    carryEl.textContent = Math.round(carry);
    apexEl.textContent = Math.round(height);
    pinEl.textContent = landed ? fmt(LEFT, 1) : Math.max(Math.round(HOLE - carry), 1);
  }

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(frame); }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  frame();

  /* ---------------------------------------------------------------------
     Logobolden på forsiden. Den ligger klar på højre side, og når man
     scroller, bliver den slået: kort sammentrykning ved slaget, så en bue
     op og væk ind i båsene med spin, og et lime-spor tegnes efter den.
     ------------------------------------------------------------------- */
  (function heroBall() {
    var hero = document.querySelector('.hero');
    var ball = hero && hero.querySelector('.ball');
    if (!ball) return;
    var body = ball.querySelector('.ball__body');
    var svg = ball.querySelector('.ball__trace');
    var path = document.getElementById('ballTrace');
    var grad = document.getElementById('traceGrad');
    var img = ball.querySelector('.ball__img');
    var cue = hero.querySelector('.scrollcue');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W, H, size, x0, y0, rise, queued = false;

    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

    function layout() {
      W = window.innerWidth; H = window.innerHeight;
      var narrow = W <= 860;
      size = narrow ? Math.min(W * 0.46, 240) : Math.min(W * 0.27, H * 0.46, 440);
      // Hvilepositionen: midten af bolden.
      x0 = narrow ? W * 0.7 : W * 0.71;
      y0 = narrow ? H * 0.3 : H * 0.55;
      var wideLow = narrow && W > H * 1.2;   // telefon på langs
      if (wideLow) {
        // Ingen plads over teksten: bolden står til højre for den, fri af bjælken.
        size = Math.max(90, Math.min(H * 0.42, 190));
        x0 = W * 0.8;
        y0 = Math.max(H * 0.58, 72 + 12 + size / 2);
      } else if (narrow) {
        // På lave telefoner skal bolden stå mellem bjælken og teksten, ikke oven på kickeren.
        var stage = hero.querySelector('[data-sc-stage]');
        var copyTop = hero.querySelector('.hero__copy').getBoundingClientRect().top - stage.getBoundingClientRect().top;
        var barB = 72, pad = 14;
        size = Math.max(110, Math.min(size, copyTop - barB - 2 * pad));
        y0 = Math.min(y0, copyTop - pad - size / 2);
      }
      rise = narrow ? 0.16 : 0.34;   // hvor højt den stiger, før den forsvinder ind i båsene
      ball.style.setProperty('--ball-size', size + 'px');
      if (cue) {
        // Under bolden; er der ikke plads (lave telefoner), så nederst i billedet.
        var cy = y0 + size / 2 + (narrow ? 12 : 26);
        var cueH = cue.offsetHeight || 80;
        if (narrow) {
          var copy = hero.querySelector('.hero__copy').getBoundingClientRect();
          var stageTop = hero.querySelector('[data-sc-stage]').getBoundingClientRect().top;
          if (cy + cueH > copy.top - stageTop - 8) cy = -1;
        }
        if (cy < 0) {
          // Nederst, men aldrig oven i knappen; er der slet ikke plads, skjules hinten.
          var copyBottom = hero.querySelector('.hero__copy').getBoundingClientRect().bottom - hero.querySelector('[data-sc-stage]').getBoundingClientRect().top;
          var low = Math.max(H - cueH - 30, copyBottom + 14);
          cue.style.left = (W / 2) + 'px'; cue.style.top = low + 'px';
          cue.style.display = low + cueH > H - 4 ? 'none' : '';
          cue.classList.add('scrollcue--low');
        }
        else { cue.style.left = x0 + 'px'; cue.style.top = cy + 'px'; cue.style.display = ''; cue.classList.remove('scrollcue--low'); }
      }
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    }

    // Boldens bane som funktion af u (0..1): en bue mod højre, ind i dybden
    // mod båsenes skærme, og aldrig op i menuen.
    function pos(u) {
      return {
        x: x0 + u * W * 0.13,
        y: y0 - u * H * (rise + 0.14) + u * u * H * 0.14,
        s: 1 - 0.95 * u
      };
    }

    function render() {
      queued = false;
      var travel = Math.max(hero.offsetHeight - H, 1);
      var p = clamp(window.scrollY / travel);
      if (cue && window.scrollY > 12) cue.classList.add('is-gone', 'is-seen');
      else if (cue) cue.classList.remove('is-gone');
      if (reduce) {
        var c = pos(0);
        body.style.transform = 'translate(' + (c.x - size / 2) + 'px,' + (c.y - size / 2) + 'px)';
        ball.style.opacity = clamp(1 - p * 2.5);
        return;
      }
      var t = clamp((p - 0.02) / 0.6);
      ball.classList.toggle('is-idle', t === 0);
      var u = 1 - Math.pow(1 - t, 2.2);            // hurtig fra køllen, blød i dybden
      var q = pos(u);
      // Sammentrykning i selve slaget.
      var hit = t < 0.07 ? Math.sin(Math.PI * t / 0.07) : 0;
      var sx = q.s * (1 + 0.12 * hit), sy = q.s * (1 - 0.1 * hit);
      body.style.transform = 'translate(' + (q.x - size / 2).toFixed(1) + 'px,' + (q.y - size / 2).toFixed(1) + 'px) rotate(' + (u * -150).toFixed(1) + 'deg) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')';
      ball.style.setProperty('--ball-shadow', (0.7 * clamp(1 - u * 5)).toFixed(3));
      body.style.opacity = clamp((1 - u) / 0.14).toFixed(3);

      // Sporet: fra tee til bolden, toner ud når bolden er væk.
      if (t > 0) {
        var d = '', n = 28;
        for (var i = 0; i <= n; i++) {
          var pt = pos(u * i / n);
          d += (i ? ' L ' : 'M ') + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1);
        }
        path.setAttribute('d', d);
        grad.setAttribute('x1', x0); grad.setAttribute('y1', y0);
        grad.setAttribute('x2', q.x.toFixed(1)); grad.setAttribute('y2', q.y.toFixed(1));
        path.style.opacity = clamp((1 - p) * 2.2).toFixed(3);
      } else {
        path.setAttribute('d', '');
      }
    }

    function onScroll() { if (!queued) { queued = true; requestAnimationFrame(render); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { layout(); onScroll(); });
    layout(); render();
    function enter() { requestAnimationFrame(function () { ball.classList.add('is-in'); if (cue) cue.classList.add('is-in'); }); }
    if (img.complete) enter(); else img.addEventListener('load', enter);
  })();

  /* Skifter skærmen mellem telefon- og computer-layout (fx en tablet der drejes), passer
     akternes længde og billedkilder ikke længere. Indlæs siden igen, medmindre nogen er
     i gang med at udfylde formularen. */
  (function () {
    var mq = window.matchMedia('(max-width: 860px)');
    function swap() {
      var dirty = ['contactForm', 'sponsorForm', 'greenfeeForm'].some(function (id) {
        var f = document.getElementById(id);
        return f && Array.prototype.some.call(f.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select'), function (i) { return i.value; });
      });
      if (!dirty) window.location.reload();
    }
    if (mq.addEventListener) mq.addEventListener('change', swap); else if (mq.addListener) mq.addListener(swap);
  })();

  /* Menulinks til "Baner" og "Loungen": scenerne overlapper den forrige, så selve ankeret
     lander på forrige scenes slutbillede uden tekst. Land i stedet et stykke inde i akten,
     hvor første bane hhv. lounge-teksten står fremme. Gælder også links udefra (#baner). */
  (function () {
    var LAND = { baner: 0.115, loungen: window.matchMedia('(max-width: 860px)').matches ? 0.4 : 0.44 };
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function landY(id) {
      var s = LAND.hasOwnProperty(id) && document.getElementById(id);
      return s ? Math.round(s.offsetTop + LAND[id] * Math.max(s.offsetHeight - window.innerHeight, 1)) : null;
    }
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented) return;
      var id = a.getAttribute('href').slice(1), y = landY(id);
      if (y === null) return;
      e.preventDefault();
      window.scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' });
      if (history.pushState) history.pushState(null, '', '#' + id);
    });
    var first = landY(window.location.hash.slice(1));
    if (first !== null) requestAnimationFrame(function () { window.scrollTo({ top: first, behavior: 'instant' }); });
  })();

  /* Scener der overlapper den forrige: synlige først når de låser fast. */
  var overlaps = Array.prototype.slice.call(document.querySelectorAll('.dest, .lounge'));
  function overlapTick() {
    overlaps.forEach(function (s) { s.classList.toggle('is-on', window.scrollY >= s.offsetTop - 1); });
  }
  window.addEventListener('scroll', overlapTick, { passive: true });
  window.addEventListener('resize', overlapTick);
  overlapTick();

  /* ---------------------------------------------------------------------
     Destinationer: banerne drejer ind som træ-lameller (som WoodUpp-panelerne
     i loungen), og navnet bladrer på plads som en afgangstavle. Drevet af
     sektionens egen scroll-position.
     ------------------------------------------------------------------- */
  (function destinations() {
    var sec = document.querySelector('.dest');
    if (!sec) return;
    var data = JSON.parse(document.getElementById('destData').textContent);
    var layers = Array.prototype.slice.call(sec.querySelectorAll('.dest__layer'));
    var buttons = Array.prototype.slice.call(sec.querySelectorAll('.dest__index button'));
    var nameEl = document.getElementById('destName');
    var placeEl = document.getElementById('destPlace');
    var parEl = document.getElementById('destPar');
    var lineEl = document.getElementById('destLine');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var narrow = window.matchMedia('(max-width: 860px)').matches;
    var N = narrow ? 6 : 9;            // antal lameller
    var FIRST = 0.03, STEP = 0.155, DUR = 0.075;
    var current = -1;
    var swapTimer = null;
    var board = sec.querySelector('.dest__board');

    layers.forEach(function (layer) {
      var src = narrow ? layer.getAttribute('data-img-m') : layer.getAttribute('data-img');
      for (var i = 0; i < N; i++) {
        var slat = document.createElement('div');
        slat.className = 'slat';
        slat.style.left = (i * 100 / N) + '%';
        slat.style.width = 'calc(' + (100 / N) + '% + 1px)';
        var img = document.createElement('img');
        img.loading = 'lazy'; img.src = src; img.alt = ''; img.decoding = 'async';
        img.style.width = (N * 100) + '%';
        img.style.left = (-i * 100) + '%';
        slat.appendChild(img);
        layer.appendChild(slat);
      }
    });
    var slats = layers.map(function (l) { return Array.prototype.slice.call(l.children); });

    function ease(t) { return 1 - Math.pow(1 - t, 3); }
    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

    // Ægte crossfade: det gamle og det nye navn ligger oven på hinanden i samme
    // grid-celle. Det gamle opløses i blødt fokus, det nye toner frem af det,
    // så der aldrig er et tomt øjeblik, og hurtig scroll bare blander roligt.
    function nameLayer(text) {
      var s = document.createElement('span');
      s.className = 'swap__n';
      s.textContent = text;
      return s;
    }

    function fillDetails(d) {
      placeEl.textContent = d.place;
      parEl.textContent = d.par;
      lineEl.textContent = d.line;
    }

    var LEAVE_MS = 900, DETAIL_OUT_MS = 280;
    function swapTo(d, first) {
      if (reduce || first) {
        nameEl.textContent = '';
        nameEl.appendChild(nameLayer(d.name));
        fillDetails(d);
        return;
      }
      Array.prototype.forEach.call(nameEl.querySelectorAll('.swap__n:not(.is-leaving)'), function (old) {
        old.classList.add('is-leaving');
        setTimeout(function () { old.remove(); }, LEAVE_MS);
      });
      var next = nameLayer(d.name);
      next.classList.add('is-entering');
      nameEl.appendChild(next);
      void next.offsetWidth;   // start fra den skjulte tilstand
      next.classList.remove('is-entering');

      // Sted, par og linje dykker kort og kommer tilbage med det nye indhold.
      clearTimeout(swapTimer);
      board.classList.add('is-swapping');
      swapTimer = setTimeout(function () {
        fillDetails(d);
        board.classList.remove('is-swapping');
      }, DETAIL_OUT_MS);
    }

    function show(k) {
      if (k === current) return;
      var first = current === -1;
      current = k;
      var d = data[k];
      document.getElementById('destTitle').setAttribute('aria-label', d.name);
      swapTo(d, first);
      buttons.forEach(function (b, i) { b.setAttribute('aria-current', i === k ? 'true' : 'false'); });
    }

    function progress() {
      var travel = Math.max(sec.offsetHeight - window.innerHeight, 1);
      return clamp((window.scrollY - sec.offsetTop) / travel);
    }

    function render() {
      var p = progress();
      var active = 0;
      layers.forEach(function (layer, k) {
        var start = FIRST + k * STEP;
        var t = clamp((p - start) / DUR);
        var nextT = k + 1 < layers.length ? clamp((p - (start + STEP)) / DUR) : 0;
        var live = t > 0 && nextT < 1;
        layer.classList.toggle('is-live', live);
        layer.style.zIndex = k + 1;
        if (t >= 0.5) active = k;  // navnet skifter halvvejs i overgangen
        if (!live) return;
        // Langsom Ken Burns, mens banen står fremme. Den sidste lander på 1,
        // så loungens bund (samme billede) overtager uden spring.
        var span = k === layers.length - 1 ? 1 - start : STEP + DUR;
        var hold = clamp((p - start) / span);
        if (!reduce) layer.style.transform = 'scale(' + (1.1 - 0.1 * hold).toFixed(4) + ')';
        slats[k].forEach(function (s, i) {
          if (reduce) { s.style.opacity = t; return; }
          var delay = (i / (N - 1)) * 0.45;
          var lt = ease(clamp((t - delay) / 0.55));
          s.style.transform = 'perspective(1600px) rotateY(' + ((1 - lt) * -88).toFixed(2) + 'deg)';
          s.style.opacity = clamp(lt * 3).toFixed(3);
          s.style.setProperty('--shade', (1 - lt).toFixed(3));
        });
      });
      show(active);
    }

    buttons.forEach(function (b, k) {
      b.addEventListener('click', function () {
        var travel = Math.max(sec.offsetHeight - window.innerHeight, 1);
        window.scrollTo({ top: sec.offsetTop + (FIRST + k * STEP + DUR + 0.01) * travel, behavior: reduce ? 'auto' : 'smooth' });
      });
    });

    var queued = false;
    function onScroll() { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; render(); }); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    render();
  })();

  /* ---------------------------------------------------------------------
     Drikke & snacks: en golfbold tegner neon-ringen, og produkterne falder
     på plads frame for frame (Higgsfield-video, skåret til en sekvens).
     Styres af loungens egen --sc-p, så den følger scroll begge veje. Uden
     bevægelse vises kun det færdige billede.
     ------------------------------------------------------------------- */
  /* Billedsekvens på canvas, scrubbet af aktens --sc-p inden for data-window.
     Bruges til drikke & snacks i loungen og til Trackman-tegningen ved neonskiltet. */
  function frameScrub(cv) {
    if (!cv || getComputedStyle(cv.parentNode).display === 'none') return;
    var act = cv.closest('[data-sc-act]');
    var mobile = window.matchMedia('(max-width: 860px)').matches;
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var tpl = cv.getAttribute(mobile ? 'data-src-mobile' : 'data-src');
    var count = parseInt(cv.getAttribute('data-frames'), 10);
    var win = cv.getAttribute('data-window').split(' ').map(parseFloat);
    var ctx = cv.getContext('2d', { alpha: false });
    var frames = [], cur = 0, drawn = -1, live = false, raf = 0;

    function load() {
      if (frames.length) return;
      // Kun sidste frame ved reduceret bevægelse; ellers hele sekvensen.
      for (var i = still ? count - 1 : 0; i < count; i++) {
        var img = new Image();
        img.decoding = 'async';
        img.onload = function () { drawn = -1; };
        // Sekvensen er 70-80 hurtige requests; svarer serveren med en forbigående fejl på en
        // enkelt frame, prøves den én gang til (ellers ville den frame mangle resten af besøget).
        img.onerror = function () {
          var im = this;
          if (im.__retried) return;
          im.__retried = true;
          setTimeout(function () { im.src = im.src + (im.src.indexOf('?') < 0 ? '?r=1' : '&r=1'); }, 1500);
        };
        img.src = tpl.replace('{ii}', String(i).padStart(2, '0'));
        frames[i] = img;
      }
    }
    function size() {
      var box = cv.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(box.width * dpr);
      cv.height = Math.round(box.height * dpr);
      drawn = -1;
    }
    function draw(idx) {
      // Ikke hentet endnu: vis nærmeste færdige frame bagud.
      for (var i = idx; i >= 0; i--) {
        var img = frames[i];
        if (img && img.complete && img.naturalWidth) {
          if (i === drawn) return;
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
          drawn = i;
          return;
        }
      }
    }
    function tick() {
      raf = live ? requestAnimationFrame(tick) : 0;
      var p = parseFloat(act.style.getPropertyValue('--sc-p')) || 0;
      var t = Math.min(Math.max((p - win[0]) / (win[1] - win[0]), 0), 1);
      cur += (t - cur) * 0.2;
      if (Math.abs(t - cur) < 0.001) cur = t;
      draw(still ? count - 1 : Math.round(cur * (count - 1)));
    }

    size();
    window.addEventListener('resize', size);
    // Hent frames i god tid (3 skærme før), så de er klar når akten nås, også
    // på mobilnet. Tegn kun mens akten er tæt på.
    new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) load();
    }, { rootMargin: '300% 0px' }).observe(act);
    new IntersectionObserver(function (es) {
      live = es[0].isIntersecting;
      if (live) { load(); if (!raf) tick(); }
    }, { rootMargin: '100% 0px' }).observe(act);
  }
  frameScrub(document.querySelector('.snacks__canvas'));
  frameScrub(document.querySelector('.tm__canvas'));

  /* ---------------------------------------------------------------------
     Kontaktformular. Sendes via Web3Forms, når access_key er sat. Indtil da
     åbnes en færdigudfyldt mail til indoorgolfribe@gmail.com.
     ------------------------------------------------------------------- */
  var form = document.getElementById('contactForm');
  var status = document.getElementById('formStatus');
  var MAIL = 'indoorgolfribe@gmail.com';

  function setErr(input, errId, msg) {
    var e = document.getElementById(errId);
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) input.setAttribute('aria-describedby', errId); else input.removeAttribute('aria-describedby');
    e.textContent = msg || '';
    return !msg;
  }

  // Felt → fejltekst. Alle felter i medlemsblanketten er påkrævet.
  var RULES = [
    ['navn', 'e-name', function (v) { return v ? '' : 'Skriv jeres navn.'; }],
    ['adresse', 'e-adr', function (v) { return v ? '' : 'Skriv jeres adresse.'; }],
    ['postnummer', 'e-zip', function (v) { return !v ? 'Skriv postnummer.' : (/^\d{4}$/.test(v) ? '' : 'Postnummer er 4 cifre.'); }],
    ['by', 'e-city', function (v) { return v ? '' : 'Skriv by.'; }],
    ['telefon', 'e-phone', function (v) { return !v ? 'Skriv et telefonnummer.' : (v.replace(/[\s+-]/g, '').length >= 8 ? '' : 'Tjek telefonnummeret.'); }],
    ['email', 'e-mail', function (v) { return !v ? 'Skriv en mail, vi kan svare på.' : (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Tjek mailadressen.'); }],
    ['foedselsdato', 'e-dob', function (v) {
      if (!v) return 'Skriv fødselsdato.';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Tjek fødselsdatoen.';
      var d = new Date(v + 'T00:00:00');
      if (isNaN(d.getTime()) || v < '1900-01-01' || d > new Date()) return 'Tjek fødselsdatoen.';
      return '';
    }],
    ['dgu', 'e-dgu', function (v) { return v ? '' : 'Skriv jeres DGU-nummer.'; }],
    ['medlemskab', 'e-type', function (v) { return v ? '' : 'Vælg medlemskabstype.'; }]
  ];

  function validate() {
    var ok = true;
    RULES.forEach(function (r) {
      var input = form.elements[r[0]];
      ok = setErr(input, r[1], r[2](input.value.trim())) && ok;
    });
    return ok;
  }

  // Et felt med fejl tjekkes igen, mens man retter det (kun det ene felt). Før skete det
  // på blur for hele formularen: fejlteksterne forsvandt, layoutet rykkede, og klikket på
  // knappen eller næste felt ramte ved siden af.
  RULES.forEach(function (r) {
    var input = form.elements[r[0]];
    function recheck() {
      if (input.getAttribute('aria-invalid') === 'true') setErr(input, r[1], r[2](input.value.trim()));
    }
    input.addEventListener('input', recheck);
    input.addEventListener('change', recheck);
  });

  // Datofeltet giver åååå-mm-dd; mailen skal have dd-mm-åååå.
  function dkDate(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? m[3] + '-' + m[2] + '-' + m[1] : v; }

  function mailtoFallback(data) {
    var lines = [
      'Navn: ' + data.get('navn'),
      'Adresse: ' + data.get('adresse'),
      'Postnummer og by: ' + data.get('postnummer') + ' ' + data.get('by'),
      'Telefon: ' + data.get('telefon'),
      'Mail: ' + data.get('email'),
      'Fødselsdato: ' + dkDate(data.get('foedselsdato')),
      'DGU-nummer: ' + data.get('dgu'),
      'Medlemskab: ' + data.get('medlemskab')
    ];
    window.location.href = 'mailto:' + MAIL +
      '?subject=' + encodeURIComponent('Medlemstilmelding · ' + data.get('navn')) +
      '&body=' + encodeURIComponent(lines.join('\n'));
    status.className = 'form__status is-ok';
    status.textContent = 'Jeres mailprogram åbner nu med tilmeldingen klar til at sende.';
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    status.className = 'form__status';
    status.textContent = '';
    if (!validate()) {
      var first = form.querySelector('[aria-invalid="true"]');
      if (first) first.focus();
      return;
    }
    if (form.elements.botcheck.checked) return;
    var data = new FormData(form);
    data.set('foedselsdato', dkDate(data.get('foedselsdato')));
    var key = data.get('access_key');
    if (!key || key.indexOf('DIN_') === 0) { mailtoFallback(data); return; }

    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    status.textContent = 'Sender...';
    fetch('https://api.web3forms.com/submit', { method: 'POST', body: data, headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (json) {
        if (!json.success) throw new Error(json.message || 'fejl');
        form.reset();
        status.className = 'form__status is-ok';
        status.textContent = 'Tak! Vi har fået jeres tilmelding og vender tilbage hurtigst muligt.';
      })
      .catch(function () {
        status.className = 'form__status is-err';
        status.innerHTML = 'Tilmeldingen kunne ikke sendes. Skriv i stedet til <a href="mailto:' + MAIL + '">' + MAIL + '</a>.';
      })
      .then(function () { btn.disabled = false; });
  });

  /* ---------------------------------------------------------------------
     Sponsortilmelding (under "Bliv sponsor"). Valgt pakke sætter data-tier på
     formularen (bronze/sølv/guld-farven ligger i CSS) og viser 0, 1 eller 2
     medlemskabsgrupper. Skjulte grupper er disabled, så de hverken valideres
     eller sendes; det man har skrevet, bliver stående, hvis man skifter frem
     og tilbage. Medlemsfelterne er valgfrie ("kan udfyldes senere").
     ------------------------------------------------------------------- */
  (function sponsorForm() {
    var sf = document.getElementById('sponsorForm');
    if (!sf) return;
    var sStatus = document.getElementById('sFormStatus');
    var tiles = document.getElementById('s-pakke');
    var membersBox = document.getElementById('sMembers');
    var groups = sf.querySelectorAll('.sform__member');
    var radios = sf.querySelectorAll('input[name="sponsorpakke"]');

    // Fold ud/ind. Formularen er foldet sammen som standard; kroppen er inert, når den er lukket.
    // Den folder aldrig selv sammen igen (heller ikke efter afsendelse), så indtastning og takketekst bliver stående.
    var toggle = sf.querySelector('.sform__toggle');
    var body = document.getElementById('sBody');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    function setOpen(open, viaKeyboard) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!reduce.matches) sf.classList.add('is-anim');   // klip indholdet, mens højden ændres
      sf.classList.toggle('is-open', open);
      body.inert = !open;
      if (open && viaKeyboard) radios[0].focus({ preventScroll: true });
      if (reduce.matches) { sf.classList.remove('is-anim'); faqRelayout(); }
    }
    body.addEventListener('transitionend', function (e) {
      if (e.target !== body || e.propertyName !== 'grid-template-rows') return;
      sf.classList.remove('is-anim');
      faqRelayout();   // højden er på plads: mål kontakt-akten igen
    });
    // Lyset under musen: position i forhold til panelet.
    toggle.addEventListener('pointermove', function (e) {
      var r = sf.getBoundingClientRect();
      sf.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      sf.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
    // event.detail === 0: aktiveret med Enter/mellemrum, ikke med et klik.
    toggle.addEventListener('click', function (e) { setOpen(toggle.getAttribute('aria-expanded') !== 'true', e.detail === 0); });

    function applyTier() {
      var picked = sf.querySelector('input[name="sponsorpakke"]:checked');
      var n = picked ? +picked.getAttribute('data-members') : 0;
      sf.setAttribute('data-tier', picked ? picked.getAttribute('data-tier') : '');
      membersBox.hidden = n === 0;
      Array.prototype.forEach.call(groups, function (g) {
        var on = +g.getAttribute('data-member') <= n;
        g.hidden = !on;
        g.disabled = !on;
      });
    }
    Array.prototype.forEach.call(radios, function (r) {
      r.addEventListener('change', function () {
        applyTier();
        if (tiles.getAttribute('aria-invalid') === 'true') setErr(tiles, 'se-pakke', '');
        faqRelayout();   // medlemsfelterne ændrer højden
      });
    });

    function dobRule(v) {
      if (!v) return '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Tjek fødselsdatoen.';
      var d = new Date(v + 'T00:00:00');
      return (isNaN(d.getTime()) || v < '1900-01-01' || d > new Date()) ? 'Tjek fødselsdatoen.' : '';
    }
    var S_RULES = [
      ['cvr', 'se-cvr', function (v) { v = v.replace(/^DK/i, '').replace(/[\s-]/g, ''); return !v ? 'Skriv CVR-nummer.' : (/^\d{8}$/.test(v) ? '' : 'CVR-nummer er 8 cifre.'); }],
      ['firmanavn', 'se-firma', function (v) { return v ? '' : 'Skriv firmanavn.'; }],
      ['adresse', 'se-adr', function (v) { return v ? '' : 'Skriv adresse.'; }],
      ['postnummer', 'se-zip', function (v) { return !v ? 'Skriv postnummer.' : (/^\d{4}$/.test(v) ? '' : 'Postnummer er 4 cifre.'); }],
      ['by', 'se-city', function (v) { return v ? '' : 'Skriv by.'; }],
      ['telefon', 'se-phone', function (v) { return !v ? 'Skriv et telefonnummer.' : (v.replace(/[\s+-]/g, '').length >= 8 ? '' : 'Tjek telefonnummeret.'); }],
      ['email', 'se-mail', function (v) { return !v ? 'Skriv en mail, vi kan svare på.' : (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Tjek mailadressen.'); }],
      ['medlem1_foedselsdato', 'se-m1-dob', dobRule],
      ['medlem2_foedselsdato', 'se-m2-dob', dobRule]
    ];

    function sValidate() {
      var ok = true;
      S_RULES.forEach(function (r) {
        var input = sf.elements[r[0]];
        if (input.disabled) { setErr(input, r[1], ''); return; }
        ok = setErr(input, r[1], r[2](input.value.trim())) && ok;
      });
      var picked = sf.querySelector('input[name="sponsorpakke"]:checked');
      ok = setErr(tiles, 'se-pakke', picked ? '' : 'Vælg en sponsorpakke.') && ok;
      return ok;
    }

    S_RULES.forEach(function (r) {
      var input = sf.elements[r[0]];
      function recheck() {
        if (input.getAttribute('aria-invalid') === 'true') setErr(input, r[1], r[2](input.value.trim()));
      }
      input.addEventListener('input', recheck);
      input.addEventListener('change', recheck);
    });

    sf.addEventListener('submit', function (ev) {
      ev.preventDefault();
      sStatus.className = 'form__status';
      sStatus.textContent = '';
      if (!sValidate()) {
        var first = sf.querySelector('[aria-invalid="true"]');
        if (first === tiles) first = radios[0];
        if (first) first.focus();
        faqRelayout();
        return;
      }
      if (sf.elements.botcheck.checked) return;
      var data = new FormData(sf);
      data.set('cvr', data.get('cvr').replace(/^DK/i, '').replace(/[\s-]/g, ''));
      [1, 2].forEach(function (i) {
        if (!data.has('medlem' + i + '_navn')) return;   // gruppen hører ikke til pakken
        ['navn', 'dgu', 'foedselsdato'].forEach(function (k) {
          var key = 'medlem' + i + '_' + k;
          var v = (data.get(key) || '').trim();
          data.set(key, v ? (k === 'foedselsdato' ? dkDate(v) : v) : 'Udfyldes senere');
        });
      });

      var btn = sf.querySelector('button[type="submit"]');
      btn.disabled = true;
      sStatus.textContent = 'Sender...';
      fetch('https://api.web3forms.com/submit', { method: 'POST', body: data, headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (json) {
          if (!json.success) throw new Error(json.message || 'fejl');
          sf.reset();
          applyTier();
          sStatus.className = 'form__status is-ok';
          sStatus.textContent = 'Tak! Vi kontakter jer snarest om sponsoratet.';
        })
        .catch(function () {
          sStatus.className = 'form__status is-err';
          sStatus.innerHTML = 'Tilmeldingen kunne ikke sendes. Skriv i stedet til <a href="mailto:' + MAIL + '">' + MAIL + '</a>.';
        })
        .then(function () { btn.disabled = false; faqRelayout(); });
    });

    applyTier();   // fx hvis browseren har husket et valg ved genindlæsning
  })();

  /* ---------------------------------------------------------------------
     Greenfee-booking: <dialog>, der åbnes fra toppen ([data-gf-open]) og fra linket
     /#greenfee. Vokser ud af den knap, man trykkede på, og tilbage i den igen; det
     indtastede bliver stående, hvis man lukker. Sendes til sin egen formular i Web3Forms.
     ------------------------------------------------------------------- */
  (function greenfeeForm() {
    var gf = document.getElementById('greenfeeForm');
    if (!gf) return;
    var dlg = document.getElementById('greenfee');
    var gStatus = document.getElementById('gFormStatus');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var date = gf.elements.dato, time = gf.elements.tid;

    Array.prototype.forEach.call(gf.querySelectorAll('.field, .form__foot'), function (el, i) { el.style.setProperty('--i', i); });
    // Døgnåbent: alle hele timer. En liste i stedet for type="time", så det altid vises som 24 timer.
    for (var h = 0; h < 24; h++) {
      var t = ('0' + h).slice(-2) + ':00';
      time.add(new Option('Kl. ' + t.replace(':', '.'), t));
    }
    // Lokal dato (toISOString er UTC og giver i går lige efter midnat).
    function today() {
      var d = new Date();
      return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    }
    date.min = today();

    var timer = 0, opener = null, downOnBackdrop = false;
    function aim() {   // knappens midte set fra panelets (midten af skærmen)
      var r = opener && opener.getBoundingClientRect();
      var ok = r && r.width && r.bottom > 0 && r.top < window.innerHeight;
      dlg.style.setProperty('--dx', (ok ? r.left + r.width / 2 - window.innerWidth / 2 : 0) + 'px');
      dlg.style.setProperty('--dy', (ok ? r.top + r.height / 2 - window.innerHeight / 2 : 0) + 'px');
    }
    function open(from, toField) {
      clearTimeout(timer);
      opener = from || null;
      date.min = today();
      dlg.classList.remove('is-holed');
      if (!dlg.open) {
        gStatus.className = 'form__status';
        gStatus.textContent = '';
        aim();
        dlg.showModal();
        document.documentElement.classList.add('is-gfd');
      }
      dlg.offsetHeight;   // start fra knappen, så overgangen kører
      dlg.classList.add('is-open');
      // Telefon: intet felt i fokus, ellers springer tastaturet op midt i åbningen.
      (toField ? gf.elements.medlem : dlg).focus({ preventScroll: true });
    }
    function close() {
      if (!dlg.open || !dlg.classList.contains('is-open')) return;
      aim();
      dlg.classList.remove('is-open');
      timer = setTimeout(function () {
        dlg.close();
        document.documentElement.classList.remove('is-gfd');
      }, reduce.matches ? 160 : 320);
    }
    var mouse = window.matchMedia('(hover: hover) and (pointer: fine)');
    Array.prototype.forEach.call(document.querySelectorAll('[data-gf-open]'), function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        open(b, e.detail === 0 || mouse.matches);
      });
    });
    dlg.querySelector('.gfd__close').addEventListener('click', close);
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });   // Escape
    // Browseren kan lukke uden om os (fx Escape to gange): ryd altid op.
    dlg.addEventListener('close', function () {
      clearTimeout(timer);
      dlg.classList.remove('is-open');
      document.documentElement.classList.remove('is-gfd');
    });
    // Klik ved siden af lukker, men ikke hvis man markerer tekst og slipper udenfor.
    dlg.addEventListener('pointerdown', function (e) { downOnBackdrop = e.target === dlg; });
    dlg.addEventListener('click', function (e) { if (e.target === dlg && downOnBackdrop) close(); });
    function fromHash() { if (location.hash === '#greenfee') open(null, mouse.matches); }
    window.addEventListener('hashchange', fromHash);
    fromHash();

    var G_RULES = [
      ['medlem', 'ge-medlem', function (v) { return v ? '' : 'Skriv medlemmets navn.'; }],
      ['gaest', 'ge-gaest', function (v) { return v ? '' : 'Skriv greenfeespillerens navn.'; }],
      ['gaest_telefon', 'ge-tlf', function (v) {
        if (!v) return 'Skriv greenfeespillerens telefonnummer.';
        var n = v.replace(/\D/g, '').length;
        return /^\+?[\d\s().-]+$/.test(v) && n >= 8 && n <= 15 ? '' : 'Tjek telefonnummeret.';
      }],
      ['dato', 'ge-dato', function (v) {
        if (!v) return 'Vælg en dato.';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Tjek datoen.';
        return v < today() ? 'Datoen er allerede gået.' : '';
      }],
      ['tid', 'ge-tid', function (v) { return v ? '' : 'Vælg et tidspunkt.'; }]
    ];
    G_RULES.forEach(function (r) {
      var input = gf.elements[r[0]];
      function recheck() {
        if (input.getAttribute('aria-invalid') === 'true') setErr(input, r[1], r[2](input.value.trim()));
      }
      input.addEventListener('input', recheck);
      input.addEventListener('change', recheck);
    });

    gf.addEventListener('submit', function (ev) {
      ev.preventDefault();
      gStatus.className = 'form__status';
      gStatus.textContent = '';
      var ok = true;
      G_RULES.forEach(function (r) {
        var input = gf.elements[r[0]];
        ok = setErr(input, r[1], r[2](input.value.trim())) && ok;
      });
      if (!ok) { gf.querySelector('[aria-invalid="true"]').focus(); return; }
      if (gf.elements.botcheck.checked) return;

      var val = function (k) { return gf.elements[k].value.trim(); };
      var data = new FormData();
      data.append('access_key', gf.elements.access_key.value);
      data.append('subject', 'Greenfee-booking · ' + val('medlem'));
      data.append('from_name', 'Indoor Golf Ribe');
      data.append('Medlemmets navn', val('medlem'));
      data.append('Greenfeespillerens navn', val('gaest'));
      data.append('Greenfeespillerens telefonnummer', val('gaest_telefon'));
      data.append('Dato', dkDate(val('dato')));
      data.append('Starttidspunkt', 'Kl. ' + val('tid').replace(':', '.'));

      var btn = gf.querySelector('button[type="submit"]');
      btn.disabled = true;
      gStatus.textContent = 'Sender...';
      fetch('https://api.web3forms.com/submit', { method: 'POST', body: data, headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (json) {
          if (!json.success) throw new Error(json.message || 'fejl');
          gf.reset();
          gStatus.className = 'form__status is-ok';
          gStatus.textContent = 'Tak! Vi har modtaget jeres greenfee-booking.';
          dlg.classList.add('is-holed');   // bolden går i hul
        })
        .catch(function () {
          gStatus.className = 'form__status is-err';
          gStatus.innerHTML = 'Bookingen kunne ikke sendes. Skriv i stedet til <a href="mailto:' + MAIL + '">' + MAIL + '</a>.';
        })
        .then(function () { btn.disabled = false; gStatus.scrollIntoView({ block: 'nearest' }); });
    });
  })();

  /* ---------------------------------------------------------------------
     Neonskiltet "Oplev vores simulator.": Trackman-strålen rammer skiltet, og bogstaverne tænder ét for ét fra
     venstre, med et kort neon-flimmer, mens man scroller gennem akten. Så
     vokser lyspølen bag, røret under trækkes ud, og skiltet zoomer let ind
     mod peak'en (zoomet ligger i CSS på --sc-p). Alt følger scroll begge veje.
     ------------------------------------------------------------------- */
  (function hushNeon() {
    var sec = document.querySelector('.hush');
    var line = sec && sec.querySelector('.hush__line');
    var stage = sec && sec.querySelector('.hush__stage');   // --glow/--tube her, ikke på sektionen, som observeren lytter på
    if (!line || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // I aktens fremdrift: Trackman tegnes 0.02-0.42 (frameScrub), strålen skyder ned 0.36-0.5,
    // bogstaverne tænder 0.44-0.8, røret trækkes ud 0.76-0.88, og alt zoomer mod peak'en fra 0.86 (CSS).
    var IGNITE_FROM = 0.44, IGNITE_TO = 0.8, CHAR_W = 0.1;
    var TUBE_FROM = 0.76, TUBE_TO = 0.88;
    var BEAM_FROM = 0.36, BEAM_TO = 0.5;
    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
    function ease(t) { return 1 - Math.pow(1 - t, 3); }
    // Lysstyrke gennem ét bogstavs tænding: svag summen, tænd, dyk, tænd, lille blink, fast lys.
    function flicker(t, calm) {
      if (t <= 0) return 0;
      if (t < 0.25) return 0.12 * t / 0.25;
      if (t < 0.38) return 1;
      if (t < 0.5) return 0.22;
      if (t < 0.6 || calm) return 1;
      if (t < 0.68) return 0.55;
      return 1;
    }

    var chars = [];
    line.textContent = '';
    line.getAttribute('aria-label').split(' ').forEach(function (word, w) {
      if (w) line.appendChild(document.createTextNode(' '));
      var wEl = document.createElement('span');
      wEl.className = 'hush__w';
      wEl.setAttribute('aria-hidden', 'true');
      word.split('').forEach(function (ch) {
        var c = document.createElement('span');
        c.className = 'hush__c';
        c.textContent = ch;
        wEl.appendChild(c);
        c.style.setProperty('--lit', '0');
        chars.push({ el: c, last: 0 });
      });
      line.appendChild(wEl);
    });
    var n = chars.length;
    stage.style.setProperty('--glow', '0');
    stage.style.setProperty('--tube', '0');
    stage.style.setProperty('--beam', '0');
    var span = IGNITE_TO - IGNITE_FROM - CHAR_W;

    function render() {
      var p = parseFloat(sec.style.getPropertyValue('--sc-p'));
      if (isNaN(p)) return;
      var sum = 0;
      chars.forEach(function (c, i) {
        var start = IGNITE_FROM + (n > 1 ? i / (n - 1) : 0) * span;
        var lit = flicker(clamp((p - start) / CHAR_W), i % 3 !== 1);
        sum += lit;
        if (lit !== c.last) { c.last = lit; c.el.style.setProperty('--lit', lit.toFixed(3)); }
      });
      stage.style.setProperty('--glow', (sum / n).toFixed(3));
      stage.style.setProperty('--tube', ease(clamp((p - TUBE_FROM) / (TUBE_TO - TUBE_FROM))).toFixed(3));
      // Strålen: skyder ned fra linsen, og falder til et roligt skær, når skiltet lyser selv.
      var b = ease(clamp((p - BEAM_FROM) / (BEAM_TO - BEAM_FROM)));
      stage.style.setProperty('--beam', (b * (1 - 0.45 * sum / n)).toFixed(3));
      stage.style.setProperty('--beam-y', b.toFixed(3));
    }
    new MutationObserver(render).observe(sec, { attributes: true, attributeFilter: ['style'] });
    render();
  })();

  /* ---------------------------------------------------------------------
     Fakta-ikonerne tegnes af scroll. Engine'en skriver aktens fremdrift som
     --sc-p på sektionen; hvert punkt har sit eget udsnit (data-draw), og
     ikonets streger tegnes i DOM-rækkefølge, let overlappende, inden for det.
     Scroller man tilbage, viskes de ud igen i samme tempo.
     ------------------------------------------------------------------- */
  (function factIcons() {
    var sec = document.querySelector('.facts');
    var list = sec && sec.querySelector('.facts__list');
    if (!list) return;
    list.classList.add('js-draw');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var OVERLAP = 0.5;   // hver streg bruger halvdelen af ikonets udsnit; de næste starter undervejs
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

    var icons = Array.prototype.map.call(list.querySelectorAll('[data-draw]'), function (item) {
      var r = item.getAttribute('data-draw').split(/\s+/).map(parseFloat);
      var parts = Array.prototype.slice.call(item.querySelectorAll('.ic-draw, .ic-fade'));
      var m = parts.length;
      return {
        from: r[0], to: r[1],
        parts: parts.map(function (el, j) {
          var start = m > 1 ? j * (1 - OVERLAP) / (m - 1) : 0;
          return {
            el: el, start: start, len: m > 1 ? OVERLAP : 1,
            fade: el.classList.contains('ic-fade'),
            o: parseFloat(el.style.getPropertyValue('--o')) || 1,
            last: -1
          };
        })
      };
    });

    function render() {
      var p = parseFloat(sec.style.getPropertyValue('--sc-p'));
      if (isNaN(p)) return;
      icons.forEach(function (ic) {
        var t = clamp((p - ic.from) / (ic.to - ic.from));
        ic.parts.forEach(function (pt) {
          var k = ease(clamp((t - pt.start) / pt.len));
          if (Math.abs(k - pt.last) < 0.001) return;
          pt.last = k;
          if (pt.fade) pt.el.style.opacity = (k * pt.o).toFixed(3);
          else pt.el.style.strokeDashoffset = (1 - k).toFixed(4);
        });
      });
    }
    new MutationObserver(render).observe(sec, { attributes: true, attributeFilter: ['style'] });
    render();
  })();

  /* FAQ: når et svar foldes ud, flytter kontakt-akten sig. Mål siden igen,
     ellers pinner kontakt og HUD'ens landing ud fra den gamle højde.
     Højden animeres her (details kan ikke transitione selv); fortryder man
     midt i, vender animationen fra den aktuelle højde. */
  var faqCalm = window.matchMedia('(prefers-reduced-motion: reduce)');
  function faqRelayout() {
    if (window.ScrollCraft) window.ScrollCraft.instances.forEach(function (sc) { sc.layout(); });
    window.dispatchEvent(new Event('resize'));
  }
  document.querySelectorAll('.faq details').forEach(function (d) {
    var body = d.querySelector('.faq__a'), anim = null;
    d.querySelector('summary').addEventListener('click', function (e) {
      if (faqCalm.matches || !body.animate) return;
      e.preventDefault();
      var opening = !d.classList.contains('is-open');
      var from = d.open ? body.getBoundingClientRect().height : 0;
      if (anim) anim.cancel();
      if (opening) d.open = true;
      /* Mål tekstens egen højde (translateY flytter den uden at ændre højden),
         ikke scrollHeight, som tæller forskydningen med; ellers åbner kortet
         for langt og hopper tilbage, når animationen slutter. */
      var to = opening ? body.firstElementChild.getBoundingClientRect().height : 0;
      d.classList.toggle('is-open', opening);
      anim = body.animate([{ height: from + 'px' }, { height: to + 'px' }], {
        duration: opening ? 650 : 450, easing: 'cubic-bezier(0.23, 1, 0.32, 1)'
      });
      anim.onfinish = function () {
        anim = null;
        if (!opening) d.open = false;
        faqRelayout();
      };
    });
    d.addEventListener('toggle', function () {
      d.classList.toggle('is-open', d.open);
      faqRelayout();
    });
  });

  /* Kontakt os: telefonlisten folder sig ud fra knappen i bjælken som en
     cirkel med centrum i knappen. Lukker på knappen, krydset, Escape og klik udenfor. */
  (function () {
    var btn = document.querySelector('.callbtn'), panel = document.getElementById('telefon');
    if (!btn || !panel) return;
    var timer = 0;
    function origin() {
      var b = btn.getBoundingClientRect(), p = panel.getBoundingClientRect();
      panel.style.setProperty('--ox', (b.left + b.width / 2 - p.left) + 'px');
      panel.style.setProperty('--oy', (b.top + b.height / 2 - p.top) + 'px');
    }
    function set(open) {
      clearTimeout(timer);
      btn.setAttribute('aria-expanded', String(open));
      if (open) {
        var menuBtn = document.querySelector('.bar__menu[aria-expanded="true"]');
        if (menuBtn) menuBtn.click();
        panel.hidden = false;
        panel.scrollTop = 0;
        origin();
        panel.offsetHeight; // start fra lukket cirkel, så overgangen kører
        panel.classList.add('is-open');
        panel.querySelector('.callpanel__close').focus({ preventScroll: true });
      } else {
        origin();
        panel.classList.remove('is-open');
        timer = setTimeout(function () { panel.hidden = true; }, 450);
      }
    }
    function isOpen() { return btn.getAttribute('aria-expanded') === 'true'; }
    btn.addEventListener('click', function () { set(!isOpen()); });
    panel.querySelector('.callpanel__close').addEventListener('click', function () { set(false); btn.focus({ preventScroll: true }); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) { set(false); btn.focus({ preventScroll: true }); }
    });
    document.addEventListener('click', function (e) {
      if (isOpen() && !panel.contains(e.target) && !btn.contains(e.target)) set(false);
    });
    window.addEventListener('resize', function () { if (isOpen()) origin(); });
  })();

  /* Mobilmenu: knappen ved siden af "Bliv medlem" åbner sektionslisten.
     Lukker på link, Escape og når skærmen bliver bred nok til bjælkens nav. */
  (function () {
    var btn = document.querySelector('.bar__menu'), menu = document.getElementById('mnav');
    if (!btn || !menu) return;
    var wide = window.matchMedia('(min-width: 861px)'), timer = 0;
    function set(open) {
      clearTimeout(timer);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Luk menu' : 'Åbn menu');
      document.documentElement.style.overflow = open ? 'hidden' : '';
      if (open) {
        menu.hidden = false;
        menu.offsetHeight; // start fra lukket tilstand, så overgangen kører
        menu.classList.add('is-open');
        menu.querySelector('a').focus({ preventScroll: true });
      } else {
        menu.classList.remove('is-open');
        timer = setTimeout(function () { menu.hidden = true; }, 400);
      }
    }
    btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true'); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { set(false); btn.focus(); }
    });
    wide.addEventListener('change', function () { if (wide.matches) set(false); });
  })();

  /* Scroll-fade: alt fra prissektionen og ned toner stille frem, jo længere man scroller.
     Hvert element går fra usynligt (top i bunden af skærmen) til fuldt synligt (top ved 55 %).
     Søskende i samme række forskydes lidt, og værdien glider mod målet, så det føles roligt.
     Værdien går kun op: er noget tonet ind, bliver det stående indtil siden genindlæses. */
  (function () {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var root = document.getElementById('priser');
    if (!root) return;
    var els = Array.prototype.slice.call(root.querySelectorAll('[data-sc-in]:not([data-sc-stagger]), [data-sc-stagger] > *, .prices__cta, .events__photo'));
    var items = els.map(function (el) {
      var parent = el.parentElement, idx = 0;
      if (parent && parent.hasAttribute('data-sc-stagger')) idx = Array.prototype.indexOf.call(parent.children, el);
      el.classList.add('rv', 'sc-in');
      el.style.transitionDelay = '';
      return { el: el, off: Math.min(idx, 4) * 0.04, cur: -1 };
    });
    var raf = 0;
    function target(it, vh) {
      var top = it.el.getBoundingClientRect().top;
      var t = (vh * (1 - it.off) - top) / (vh * 0.45);
      t = Math.max(0, Math.min(1, t));
      return t * t * (3 - 2 * t);
    }
    function tick() {
      raf = 0;
      var vh = window.innerHeight, moving = false;
      items.forEach(function (it) {
        var goal = target(it, vh);
        if (it.cur < 0) it.cur = goal;
        goal = Math.max(goal, it.cur); // tonet ind = bliver stående, også når man scroller op
        var next = it.cur + (goal - it.cur) * 0.14;
        if (Math.abs(goal - next) < 0.002) next = goal; else moving = true;
        if (next !== it.cur || !it.set) { it.el.style.setProperty('--rv', next.toFixed(3)); it.cur = next; it.set = true; }
      });
      if (moving) raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(tick); }
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick);
    tick();
  })();
})();

/* Udskudte billeder (hastighed). Billeder under folden står med data-src/data-srcset
   i HTML'en og hentes først, når deres sektion er halvanden skærm fra at komme ind.
   Native loading="lazy" virkede ikke her: scrollcraft sætter sektionernes højde i JS,
   så ved første layout lå alt tæt sammen, og browseren hentede ~1 MB for tidligt på mobil.
   Vi observerer sektionen (normal flow), ikke billedet, fordi billederne sidder i
   sticky/absolutte scener. */
(function () {
  var imgs = Array.prototype.slice.call(document.querySelectorAll('img[data-src]'));
  if (!imgs.length) return;
  function load(img) {
    var pic = img.parentElement;
    if (pic && pic.tagName === 'PICTURE') {
      Array.prototype.forEach.call(pic.querySelectorAll('source[data-srcset]'), function (s) {
        s.srcset = s.getAttribute('data-srcset'); s.removeAttribute('data-srcset');
      });
    }
    // Timingen styres her, så native lazy slås fra: i sticky-scenerne udløser Chrome den ellers aldrig.
    img.loading = 'eager';
    if (img.hasAttribute('data-src')) { img.src = img.getAttribute('data-src'); img.removeAttribute('data-src'); }
  }
  if (!('IntersectionObserver' in window)) { imgs.forEach(load); return; }
  var groups = new Map();
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      (groups.get(e.target) || []).forEach(load);
      groups.delete(e.target);
    });
  }, { rootMargin: '150% 0px 150% 0px' });
  // Vent én frame, så scrollcraft har sat sektionshøjderne, før vi måler.
  requestAnimationFrame(function () {
    imgs.forEach(function (img) {
      var sec = img.closest('section, footer') || img.parentElement;
      if (!groups.has(sec)) { groups.set(sec, []); io.observe(sec); }
      groups.get(sec).push(img);
    });
  });
})();

/* Priskortenes figurer på touch: popper op, når kortet står midt på skærmen,
   og dykker ned igen, når det forlader midten (ingen hover på telefoner). */
(function () {
  if (!('IntersectionObserver' in window) || matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var cards = document.querySelectorAll('.tiers > .tier:not(.tier--wide)');
  if (!cards.length) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { e.target.classList.toggle('is-seen', e.isIntersecting); });
  }, { rootMargin: '-30% 0px -30% 0px' });
  Array.prototype.forEach.call(cards, function (c) { io.observe(c); });
})();

/* 360° rundtur. Teaseren: panoramaet kører i en sømløs løkke (360° hænger sammen i enderne),
   lidt hurtigere når man scroller, og gradtallet/kompasbåndet følger med. Portalen: alle
   [data-tour360]-links åbner turen i fuld skærm som en blænde fra det, man trykkede på.
   Turen er tredjepart (tourmkr.com), så iframen oprettes først ved klik og fjernes ved luk.
   Kun Indoor Golf-turen F1jmIt9WMu; den anden tur fra Alpine Vision-mailen er Storgaard Biler. */
(function () {
  var TOUR = 'https://tourmkr.com/F1jmIt9WMu';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- teaser ----
  // Panoramaet står på simulatorerne (Lasses ønske 2026-11-20): billedets midte glider fra den
  // venstre simulatorskærm (SIM_A) til skærmen med golfspilleren (SIM_B), mens man scroller
  // gennem sektionen, og ånder en anelse, når man står stille. Det drejer aldrig rundt til
  // trævæggen. Tallene er brøkdele af panoramaets bredde (assets/rundtur-360.webp).
  var sec = document.getElementById('rundtur');
  if (sec) {
    var strip = sec.querySelector('.tour360__strip'), tape = sec.querySelector('.tour360__tape'), deg = document.getElementById('tourDeg');
    var SIM_A = 0.15, SIM_B = 0.29, ZONE_L = 0.0, ZONE_R = 0.40, DRIFT = 0.006;
    var cur = null, raf = 0, visible = false;
    function target(t) {
      var vh = window.innerHeight, r = sec.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      var tile = strip.offsetWidth / 2 || 1, vis = Math.min(1, sec.clientWidth / tile);
      var drift = reduce ? 0 : Math.sin(t / 2600) * DRIFT, pos;
      if (vis >= ZONE_R - ZONE_L) {
        // Bred skærm: hele simulator-zonen er i billedet. Skub den mod højre, væk fra teksten
        // i venstre side, og lad scroll trække den lidt mere frem.
        pos = ZONE_R - vis - 0.06 + 0.07 * p + drift;
      } else {
        // Smal skærm: midten glider fra den ene simulatorskærm til den anden, inden for zonen.
        pos = Math.min(ZONE_R - vis, Math.max(ZONE_L, SIM_A + (SIM_B - SIM_A) * p - vis / 2 + drift));
      }
      return { pos: pos, vis: vis, tile: tile };
    }
    function paint(t) {
      var g = target(t || 0);
      cur = cur === null || reduce ? g.pos : cur + (g.pos - cur) * 0.08;
      var x = ((cur % 1) + 1) % 1; // negativ → kig ind i anden kopi, så der aldrig er hul i venstre side
      strip.style.transform = 'translate3d(' + (-x * g.tile).toFixed(1) + 'px,0,0)';
      tape.style.setProperty('--tape', (-cur * 1440).toFixed(1) + 'px');
      deg.textContent = ('00' + Math.round((((cur + g.vis / 2) * 360 + 30) % 360 + 360) % 360)).slice(-3);
    }
    function frame(t) {
      raf = 0;
      if (!visible) return;
      paint(t);
      raf = requestAnimationFrame(frame);
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) sec.classList.add('is-near'); });
      }, { rootMargin: '150% 0px 150% 0px' }).observe(sec);
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (reduce) { paint(0); return; }
        if (visible && !raf) raf = requestAnimationFrame(frame);
      }).observe(sec);
    } else { sec.classList.add('is-near'); paint(0); }
    window.addEventListener('resize', function () { cur = null; paint(performance.now()); });
  }

  // ---- portal ----
  var portal = document.getElementById('portal360');
  if (!portal) return;
  var stage = portal.querySelector('.portal__stage'), closeBtn = portal.querySelector('.portal__close');
  var opener = null, frameEl = null, timers = [], isOpen = false;
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function open(from) {
    if (isOpen) return;
    isOpen = true; opener = from || null; clearTimers();
    var ox = window.innerWidth / 2, oy = window.innerHeight / 2;
    if (from && from.getBoundingClientRect) {
      var r = from.getBoundingClientRect();
      if (r.width) { ox = r.left + r.width / 2; oy = r.top + r.height / 2; }
    }
    portal.style.setProperty('--ox', ox + 'px');
    portal.style.setProperty('--oy', oy + 'px');
    portal.classList.remove('is-ready', 'is-hinted');
    portal.hidden = false;
    document.documentElement.classList.add('is-portal');
    portal.offsetHeight; // start fra lukket blænde, så overgangen kører
    portal.classList.add('is-open');
    closeBtn.focus({ preventScroll: true });
    if (!(history.state && history.state.tour360)) history.pushState({ tour360: true }, '', '#rundtur-360');
    var opened = Date.now();
    frameEl = document.createElement('iframe');
    frameEl.title = '360° rundtur i Indoor Golf Ribe';
    frameEl.allow = 'autoplay; fullscreen; gyroscope; accelerometer; xr-spatial-tracking';
    frameEl.setAttribute('allowfullscreen', '');
    function ready() {
      // Lad blænden og navnet stå et øjeblik, før turen toner frem.
      timers.push(setTimeout(function () {
        portal.classList.add('is-ready');
        timers.push(setTimeout(function () { portal.classList.add('is-hinted'); }, 6000));
      }, Math.max(0, 1100 - (Date.now() - opened))));
    }
    frameEl.addEventListener('load', ready, { once: true });
    timers.push(setTimeout(ready, 8000));
    // Iframen sættes ind efter blændens første del, så åbningen ikke hakker.
    timers.push(setTimeout(function () { if (isOpen && frameEl) { frameEl.src = TOUR; stage.appendChild(frameEl); } }, reduce ? 0 : 280));
  }
  function shut() {
    if (!isOpen) return;
    isOpen = false; clearTimers();
    portal.classList.remove('is-open');
    document.documentElement.classList.remove('is-portal');
    var f = frameEl; frameEl = null;
    timers.push(setTimeout(function () {
      portal.hidden = true; portal.classList.remove('is-ready', 'is-hinted');
      if (f && f.parentNode) f.parentNode.removeChild(f);
    }, reduce ? 220 : 540));
    if (opener && document.contains(opener) && opener.offsetParent !== null) opener.focus({ preventScroll: true });
    opener = null;
  }
  // Luk via historikken, så "Tilbage" og lukkeknappen gør det samme.
  function requestClose() {
    if (history.state && history.state.tour360) history.back(); else shut();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-tour360]');
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    open(a.closest('.mnav') ? null : a);
  });
  closeBtn.addEventListener('click', requestClose);
  window.addEventListener('popstate', function () {
    if (isOpen && !(history.state && history.state.tour360)) shut();
    else if (!isOpen && history.state && history.state.tour360) open(null);
  });
  document.addEventListener('keydown', function (e) {
    if (!isOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); requestClose(); return; }
    if (e.key === 'Tab') {
      var f = Array.prototype.filter.call(portal.querySelectorAll('iframe, a[href], button'), function (el) { return el.offsetParent !== null || el.tagName === 'IFRAME'; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // Delbart link: indoorgolfribe.dk/#rundtur-360 åbner turen direkte.
  if (location.hash === '#rundtur-360') {
    history.replaceState(null, '', location.pathname + location.search);
    requestAnimationFrame(function () { open(null); });
  }
})();

/* Kort: Google Maps indlæses først, når den besøgende trykker "Vis kort". */
(function () {
  var btn = document.querySelector('.close__mapbtn');
  if (!btn) return;
  btn.addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.title = 'Kort: Indoor Golf Ribe, Haderslevvej 65, 6760 Ribe';
    f.src = btn.getAttribute('data-map-src');
    f.referrerPolicy = 'no-referrer-when-downgrade';
    btn.replaceWith(f);
  });
})();
