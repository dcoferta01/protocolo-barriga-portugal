/* ============================================================
   ROLETA DE DESCONTO · Protocolo Barriga das 18h
   ------------------------------------------------------------
   - 12 fatias: 5%, 8%, 10%, 12%, 15%, 18%, 20%, 25%,
     30%, 35%, 40% e 50% (50% é raro)
   - Giro com inércia, som de "clique", confete e preço com desconto
   - Um giro por sessão (sessionStorage)
   - Configuração rápida no objeto CONFIG abaixo
   ============================================================ */

(function () {
  'use strict';

  /* ------------------------- configuração ------------------------- */
  const CONFIG = {
    // Link do checkout Hotmart
    checkout: 'https://pay.hotmart.com/B108759190O?bid=1796179590303',

    // Preço original da oferta e preço mínimo (o valor nunca desce abaixo disto)
    offerPrice: 19.00,
    minPrice: 8.99,

    // Minutos que o preço fica "reservado" no popup
    timerMinutes: 15,

    // Número de voltas completas no giro
    turnsMin: 6,
    turnsMax: 8,

    // Chaves de armazenamento
    lockKey: 'rlt_desconto_v1',
    soundKey: 'rlt_som'
  };

  /*
    Cada prêmio tem um "peso": quanto maior, mais fácil de sair.
    A soma dos pesos é 100, então o número já é a chance em %.
    Ajuste à vontade — o sorteio continua honesto com os pesos.
  */
  const PRIZES = [
    { pct: 5,  weight: 8,    final: 8.99 },
    { pct: 8,  weight: 12,   final: 8.99 },
    { pct: 10, weight: 20,   final: 8.99 },
    { pct: 12, weight: 18,   final: 8.99 },
    { pct: 15, weight: 16,   final: 8.99 },
    { pct: 18, weight: 9,    final: 8.99 },
    { pct: 20, weight: 7,    final: 8.99 },
    { pct: 25, weight: 4,    final: 8.99 },
    { pct: 30, weight: 2.5,  final: 8.99 },
    { pct: 35, weight: 1.5,  final: 8.99 },
    { pct: 40, weight: 1.2,  final: 8.99 },
    { pct: 50, weight: 0.8,  final: 8.99 }
  ];

  // Ordem visual das fatias (mistura prêmios pequenos e grandes)
  const ORDER = [5, 20, 10, 40, 8, 30, 12, 50, 15, 35, 18, 25];

  const PRIZE_BY_PCT = {};
  PRIZES.forEach(function (p) { PRIZE_BY_PCT[p.pct] = p; });

  const N = ORDER.length;
  const SEG = (Math.PI * 2) / N;
  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------- markup ------------------------- */
  const TEMPLATE = `
<section class="rlt" id="roleta-desconto" aria-labelledby="rltTitle">
  <button class="rlt-sound" id="rltSound" type="button" aria-label="Desativar som" aria-pressed="true">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9.5h3L11.5 6v12L7 14.5H4z"/>
      <path d="M15.5 8.7a4.7 4.7 0 0 1 0 6.6"/>
      <path d="M18.2 6a8.4 8.4 0 0 1 0 12"/>
      <path class="rlt-slash" d="M3 3l18 18"/>
    </svg>
  </button>

  <div class="rlt-head">
    <span class="rlt-kicker">Oferta relâmpago</span>
    <h2 class="rlt-title" id="rltTitle">Rode e ganhe até <em>50%</em> de desconto</h2>
    <p class="rlt-sub">Um giro rápido e o seu desconto aparece de imediato. Válido apenas hoje.</p>
  </div>

  <div class="rlt-stage">
    <div class="rlt-wheel-wrap" id="rltWrap">
      <canvas class="rlt-canvas" id="rltCanvas" role="img" aria-label="Roleta com descontos de 5 a 50 por cento"></canvas>
      <div class="rlt-lights" id="rltLights" aria-hidden="true"></div>

      <div class="rlt-pointer" id="rltPointer" aria-hidden="true">
        <svg viewBox="0 0 46 60">
          <defs>
            <linearGradient id="rltPinGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#ffe9b0"/>
              <stop offset=".55" stop-color="#d9b45b"/>
              <stop offset="1" stop-color="#a9802f"/>
            </linearGradient>
          </defs>
          <path d="M11 27h24L23 57z" fill="url(#rltPinGrad)" stroke="#3a2a09" stroke-width="1.4" stroke-linejoin="round"/>
          <circle cx="23" cy="18" r="13" fill="url(#rltPinGrad)" stroke="#3a2a09" stroke-width="1.6"/>
          <circle cx="23" cy="18" r="6.2" fill="#241a06"/>
          <circle cx="20.8" cy="15.8" r="1.7" fill="#ffe9b0" opacity=".8"/>
        </svg>
      </div>

      <button class="rlt-spin" id="rltSpin" type="button" aria-label="Rodar a roleta">
        <span id="rltSpinLabel">RODAR</span>
        <small id="rltSpinHint">1 giro grátis</small>
      </button>

      <div class="rlt-flag" aria-hidden="true">ATÉ <b>50%</b> OFF</div>
    </div>
  </div>

  <p class="rlt-trust">🔒 Pagamento seguro na Hotmart · acesso imediato</p>

  <div class="rlt-steps" aria-hidden="true">
    <span><b>1</b> Rode</span><i></i>
    <span><b>2</b> Veja o preço</span><i></i>
    <span><b>3</b> Conclua</span>
  </div>

  <button class="rlt-reserved" id="rltReserved" type="button" hidden>
    <span>🔥 <b id="rltResPct">—</b> OFF · o seu preço: <b id="rltResPrice">—</b></span>
    <strong>Aproveitar →</strong>
  </button>

  <div class="rlt-overlay" id="rltOverlay" hidden>
    <div class="rlt-modal" role="dialog" aria-modal="true" aria-labelledby="rltModalTitle">
      <button class="rlt-close" id="rltClose" type="button" aria-label="Fechar">×</button>

      <div class="rlt-win-badge">🎉 Parabéns! <b><span id="rltWinPct">0</span>% de desconto</b></div>

      <div class="rlt-price">
        <span class="rlt-price-old">De <s id="rltOldPrice">19 €</s></span>
        <strong class="rlt-price-new" id="rltNewPrice">8,99 €</strong>
        <span class="rlt-save" id="rltSave">Poupa 10,01 €</span>
      </div>

      <h3 id="rltModalTitle">O seu novo preço</h3>
      <p class="rlt-win-text">Conclua a compra no pagamento seguro da Hotmart antes que o tempo termine.</p>

      <a class="rlt-cta" id="rltCta" href="#" target="_blank" rel="noopener">
        APROVEITAR POR <span id="rltCtaPrice">8,99 €</span> <span>→</span>
      </a>

      <p class="rlt-timer">Preço reservado durante <b id="rltTimer">15:00</b></p>
      <p class="rlt-fine">Oferta de utilização única · não acumulável com outras promoções</p>
      <button class="rlt-later" id="rltLater" type="button">Continuar a ver o guia</button>
    </div>
  </div>

  <div class="rlt-confetti" id="rltConfetti" aria-hidden="true"></div>
  <div class="rlt-live" id="rltLive" aria-live="polite"></div>
</section>`.trim();

  /* ------------------------- áudio ------------------------- */
  let actx = null;

  function ensureAudio() {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { /* sem áudio, segue o jogo */ }
  }

  function playTick() {
    if (!actx) return;
    try {
      const t = actx.currentTime;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(1500, t);
      o.frequency.exponentialRampToValueAtTime(820, t + 0.045);
      g.gain.setValueAtTime(0.045, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      o.connect(g);
      g.connect(actx.destination);
      o.start(t);
      o.stop(t + 0.07);
    } catch (e) { /* ignora */ }
  }

  function playWin() {
    if (!actx) return;
    try {
      const now = actx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, i) {
        const t = now + i * 0.085;
        const o = actx.createOscillator();
        const g = actx.createGain();
        o.type = 'sine';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        o.connect(g);
        g.connect(actx.destination);
        o.start(t);
        o.stop(t + 0.5);
      });
    } catch (e) { /* ignora */ }
  }

  /* ------------------------- utilidades ------------------------- */
  function pickPrize() {
    const total = PRIZES.reduce(function (s, p) { return s + p.weight; }, 0);
    let r = Math.random() * total;
    for (let i = 0; i < PRIZES.length; i++) {
      r -= PRIZES[i].weight;
      if (r <= 0) return PRIZES[i];
    }
    return PRIZES[0];
  }

  function buildUrl() {
    try {
      const u = new URL(CONFIG.checkout);
      u.searchParams.set('utm_source', 'roleta');
      u.searchParams.set('utm_medium', 'site');
      u.searchParams.set('utm_campaign', 'desconto');
      return u.href;
    } catch (e) {
      return CONFIG.checkout;
    }
  }

  const EUR = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' });
  const EUR_SHORT = new Intl.NumberFormat('pt-PT', {
    style: 'currency', currency: 'EUR', minimumFractionDigits: 0, maximumFractionDigits: 2
  });

  function money(value) {
    try { return EUR.format(value); }
    catch (e) { return value.toFixed(2).replace('.', ',') + ' €'; }
  }

  function moneyShort(value) {
    try { return EUR_SHORT.format(value); }
    catch (e) { return money(value); }
  }

  /*
    Cada prémio já tem o preço final definido em `final`.
    O preço nunca fica abaixo de CONFIG.minPrice.
  */
  function priceFor(pct) {
    const prize = PRIZE_BY_PCT[pct];
    const final = Math.max(CONFIG.minPrice, prize && typeof prize.final === 'number' ? prize.final : CONFIG.minPrice);
    return { final: final, saving: Math.max(0, CONFIG.offerPrice - final) };
  }

  function readSaved() {
    try {
      const raw = sessionStorage.getItem(CONFIG.lockKey);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !PRIZE_BY_PCT[data.pct] || !(data.deadline > Date.now())) {
        sessionStorage.removeItem(CONFIG.lockKey);
        return null;
      }
      return data;
    } catch (e) {
      return null;
    }
  }

  function writeSaved(data) {
    try { sessionStorage.setItem(CONFIG.lockKey, JSON.stringify(data)); } catch (e) { /* ignora */ }
  }

  function rotationForPct(pct) {
    const idx = ORDER.indexOf(Number(pct));
    if (idx < 0) return 0;
    return -(idx * SEG + SEG / 2);
  }

  /* ------------------------- montagem ------------------------- */
  function buildSection() {
    const box = document.createElement('div');
    box.innerHTML = TEMPLATE;
    return box.firstElementChild;
  }

  function mount(host) {
    host.innerHTML = TEMPLATE;
    const section = host.querySelector('.rlt');
    if (section) init(section);
  }

  function init(section) {
    const $ = function (id) { return section.querySelector('#' + id); };

    const wrap = $('rltWrap');
    const canvas = $('rltCanvas');
    const lights = $('rltLights');
    const pointer = $('rltPointer');
    const spinBtn = $('rltSpin');
    const spinLabel = $('rltSpinLabel');
    const spinHint = $('rltSpinHint');
    const soundBtn = $('rltSound');
    const reserved = $('rltReserved');
    const resPct = $('rltResPct');
    const resPrice = $('rltResPrice');
    const overlay = $('rltOverlay');
    const closeBtn = $('rltClose');
    const laterBtn = $('rltLater');
    const winPct = $('rltWinPct');
    const oldPriceEl = $('rltOldPrice');
    const newPriceEl = $('rltNewPrice');
    const saveEl = $('rltSave');
    const cta = $('rltCta');
    const timerEl = $('rltTimer');
    const live = $('rltLive');
    const confettiBox = $('rltConfetti');

    if (!wrap || !canvas || !spinBtn) return;

    /* estado local */
    let rotation = 0;
    let size = 0;
    let spinning = false;
    let lockedResult = null;
    let tickTimer = 0;
    let lastTickAt = 0;
    let timerInt = null;
    let lastFocus = null;
    let soundOn = true;

    try {
      const stored = localStorage.getItem(CONFIG.soundKey);
      if (stored === '0') soundOn = false;
    } catch (e) { /* ignora */ }

    function setSound(on) {
      soundOn = on;
      soundBtn.setAttribute('aria-pressed', String(on));
      soundBtn.setAttribute('aria-label', on ? 'Desativar som' : 'Ativar som');
      try { localStorage.setItem(CONFIG.soundKey, on ? '1' : '0'); } catch (e) { /* ignora */ }
      if (on) ensureAudio();
    }

    setSound(soundOn);

    /* ------------------- luzes da borda ------------------- */
    for (let i = 0; i < 24; i++) {
      const dot = document.createElement('i');
      const a = (i / 24) * Math.PI * 2;
      dot.style.left = (50 + 48.4 * Math.sin(a)).toFixed(2) + '%';
      dot.style.top = (50 - 48.4 * Math.cos(a)).toFixed(2) + '%';
      dot.style.setProperty('--d', (i * 0.085).toFixed(2) + 's');
      lights.appendChild(dot);
    }

    /* ------------------- desenho da roleta ------------------- */
    function drawWheel() {
      if (!size) return;
      const w = size;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(w * dpr);

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, w);

      const c = w / 2;
      const R = c - 2;
      const ring = Math.max(7, w * 0.028);
      const Ri = R - ring;

      /* aro dourado */
      const ringGrad = ctx.createLinearGradient(0, 0, w, w);
      ringGrad.addColorStop(0, '#f8e8b4');
      ringGrad.addColorStop(0.35, '#d9b45b');
      ringGrad.addColorStop(0.7, '#b98f3c');
      ringGrad.addColorStop(1, '#8f6b24');
      ctx.beginPath();
      ctx.arc(c, c, R, 0, Math.PI * 2);
      ctx.fillStyle = ringGrad;
      ctx.fill();

      /* base interna */
      ctx.beginPath();
      ctx.arc(c, c, Ri, 0, Math.PI * 2);
      ctx.fillStyle = '#0b120e';
      ctx.fill();

      /* fatias */
      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, Ri, 0, Math.PI * 2);
      ctx.clip();

      for (let i = 0; i < N; i++) {
        const a0 = -Math.PI / 2 + i * SEG;
        const a1 = a0 + SEG;
        ctx.beginPath();
        ctx.moveTo(c, c);
        ctx.arc(c, c, Ri, a0, a1);
        ctx.closePath();
        ctx.fillStyle = i % 2 ? '#d9b45b' : '#1a2b22';
        ctx.fill();
        ctx.strokeStyle = 'rgba(9, 15, 12, .35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      /* profundidade */
      const shade = ctx.createRadialGradient(c, c, Ri * 0.08, c, c, Ri);
      shade.addColorStop(0, 'rgba(255, 255, 255, .07)');
      shade.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
      shade.addColorStop(1, 'rgba(0, 0, 0, .32)');
      ctx.beginPath();
      ctx.arc(c, c, Ri, 0, Math.PI * 2);
      ctx.fillStyle = shade;
      ctx.fill();
      ctx.restore();

      /* textos */
      const rText = Ri * 0.655;
      for (let i = 0; i < N; i++) {
        const pct = ORDER[i];
        const a = i * SEG + SEG / 2;
        const x = c + Math.sin(a) * rText;
        const y = c - Math.cos(a) * rText;
        let rot = a;
        if (a > Math.PI / 2 && a < Math.PI * 1.5) rot += Math.PI;

        const goldSeg = i % 2 === 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = goldSeg ? '#241a06' : '#f0d79a';
        ctx.font = '800 ' + Math.round(Ri * 0.126) + 'px Georgia, "Times New Roman", serif';
        ctx.fillText(pct + '%', 0, -Ri * 0.018);

        ctx.fillStyle = goldSeg ? 'rgba(36, 26, 6, .62)' : 'rgba(240, 215, 154, .6)';
        ctx.font = '800 ' + Math.round(Ri * 0.045) + 'px -apple-system, "Segoe UI", sans-serif';
        ctx.fillText('OFF', 0, Ri * 0.095);

        ctx.restore();
      }

      /* acabamentos */
      ctx.beginPath();
      ctx.arc(c, c, Ri, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(13, 20, 17, .55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(c, c, R, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(9, 14, 11, .65)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    function resize() {
      const w = Math.round(wrap.clientWidth);
      if (!w || w === size) return;
      size = w;
      drawWheel();
    }

    if (window.ResizeObserver) {
      new ResizeObserver(resize).observe(wrap);
    } else {
      window.addEventListener('resize', resize);
    }
    requestAnimationFrame(function () {
      resize();
      if (!size) { size = 320; drawWheel(); }
    });

    function applyRotation(rad) {
      rotation = rad;
      canvas.style.transform = 'rotate(' + rad + 'rad)';
    }

    /* ------------------- som de clique do ponteiro ------------------- */
    function tick() {
      const now = performance.now();
      if (now - lastTickAt < 32) return;
      lastTickAt = now;
      pointer.classList.add('tick');
      clearTimeout(tickTimer);
      tickTimer = setTimeout(function () { pointer.classList.remove('tick'); }, 70);
      if (soundOn) { ensureAudio(); playTick(); }
    }

    /* ------------------- resultado travado ------------------- */
    function setLocked(result) {
      const price = priceFor(result.pct);
      lockedResult = result;
      section.classList.add('is-locked');
      spinBtn.disabled = false;
      spinBtn.setAttribute('aria-label', 'Ver o seu preço com desconto');
      spinLabel.textContent = 'VER PREÇO';
      spinHint.textContent = 'ver o preço';
      resPct.textContent = result.pct + '%';
      resPrice.textContent = money(price.final);
      reserved.hidden = false;
      live.textContent = 'Ganhou ' + result.pct + '% de desconto. De ' + moneyShort(CONFIG.offerPrice) + ' por ' + money(price.final) + '.';
    }

    /* ------------------- modal ------------------- */
    function onKey(e) {
      if (e.key === 'Escape') closeModal();
    }

    function animatePct(to) {
      if (REDUCED) { winPct.textContent = to; return; }
      const from = 0;
      const t0 = performance.now();
      const dur = 650;
      (function step(now) {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        winPct.textContent = Math.round(from + (to - from) * eased);
        if (p < 1) requestAnimationFrame(step);
      })(performance.now());
    }

    function startTimer(deadline) {
      clearInterval(timerInt);
      function renderTimer() {
        const ms = Math.max(0, deadline - Date.now());
        const m = Math.floor(ms / 60000);
        const s = Math.floor((ms % 60000) / 1000);
        timerEl.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
        timerEl.classList.toggle('rlt-expired', ms <= 0);
      }
      renderTimer();
      timerInt = setInterval(renderTimer, 1000);
    }

    function openModal(result) {
      if (!result) return;
      const price = priceFor(result.pct);
      winPct.textContent = '0';
      oldPriceEl.textContent = moneyShort(CONFIG.offerPrice);
      newPriceEl.textContent = money(price.final);
      saveEl.textContent = 'Poupa ' + money(price.saving);
      cta.innerHTML = 'APROVEITAR POR ' + money(price.final) + ' <span>→</span>';
      cta.setAttribute('aria-label', 'Aproveitar por ' + money(price.final));
      cta.href = buildUrl();
      overlay.hidden = false;
      document.body.classList.add('rlt-no-scroll');
      startTimer(result.deadline);
      animatePct(result.pct);
      lastFocus = document.activeElement;
      document.addEventListener('keydown', onKey);
      setTimeout(function () { try { closeBtn.focus(); } catch (e) { /* ignora */ } }, 60);
    }

    function closeModal() {
      overlay.hidden = true;
      document.body.classList.remove('rlt-no-scroll');
      document.removeEventListener('keydown', onKey);
      clearInterval(timerInt);
      if (lockedResult) reserved.hidden = false;
      if (lastFocus && typeof lastFocus.focus === 'function') {
        try { lastFocus.focus(); } catch (e) { /* ignora */ }
      }
    }

    /* ------------------- confete ------------------- */
    function confetti() {
      if (REDUCED) return;
      const colors = ['#d9b45b', '#f0d79a', '#2e6b4f', '#f3eee2', '#b98f3c', '#1a2b22'];
      for (let i = 0; i < 72; i++) {
        const piece = document.createElement('i');
        piece.style.setProperty('--x', (Math.random() * 100).toFixed(1) + 'vw');
        piece.style.setProperty('--w', (5 + Math.random() * 7).toFixed(1) + 'px');
        piece.style.setProperty('--h', (8 + Math.random() * 10).toFixed(1) + 'px');
        piece.style.setProperty('--c', colors[i % colors.length]);
        piece.style.setProperty('--r', Math.random() < 0.4 ? '50%' : '2px');
        piece.style.setProperty('--drift', ((Math.random() - 0.5) * 240).toFixed(0) + 'px');
        piece.style.setProperty('--spin', (Math.random() * 720 - 360).toFixed(0) + 'deg');
        piece.style.setProperty('--t', (2.3 + Math.random() * 1.8).toFixed(2) + 's');
        piece.style.setProperty('--d', (Math.random() * 0.5).toFixed(2) + 's');
        confettiBox.appendChild(piece);
      }
      setTimeout(function () { confettiBox.innerHTML = ''; }, 5600);
    }

    /* ------------------- giro ------------------- */
    function finish(prize, finalRotation) {
      spinning = false;
      const result = {
        pct: prize.pct,
        rotation: finalRotation,
        deadline: Date.now() + CONFIG.timerMinutes * 60000
      };
      writeSaved(result);
      section.classList.remove('is-spinning');
      spinBtn.disabled = false;
      setLocked(result);
      if (!section.isConnected) return;
      if (soundOn) { ensureAudio(); playWin(); }
      confetti();
      setTimeout(function () { if (section.isConnected) openModal(result); }, 380);
    }

    function spinNow() {
      if (spinning) return;
      spinning = true;
      ensureAudio();

      const prize = pickPrize();
      const idx = ORDER.indexOf(prize.pct);
      const target = idx * SEG + SEG / 2 + (Math.random() - 0.5) * SEG * 0.6;
      const base = rotation % (Math.PI * 2);
      let delta = (-target - base) % (Math.PI * 2);
      if (delta < 0) delta += Math.PI * 2;

      const turns = REDUCED ? 2 : CONFIG.turnsMin + Math.floor(Math.random() * (CONFIG.turnsMax - CONFIG.turnsMin + 1));
      const finalRotation = rotation + turns * Math.PI * 2 + delta;
      const dur = REDUCED ? 950 : 4600 + Math.random() * 900;

      spinBtn.disabled = true;
      section.classList.add('is-spinning');
      spinLabel.textContent = 'BOA SORTE';
      spinHint.textContent = 'a rodar…';

      const from = rotation;
      const t0 = performance.now();
      let lastSegIdx = Math.floor(from / SEG);
      lastTickAt = 0;

      function frame(now) {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 4);
        const r = from + (finalRotation - from) * eased;
        applyRotation(r);

        const segIdx = Math.floor(r / SEG);
        if (segIdx !== lastSegIdx) {
          lastSegIdx = segIdx;
          tick();
        }

        if (p < 1) {
          requestAnimationFrame(frame);
        } else {
          applyRotation(finalRotation);
          finish(prize, finalRotation);
        }
      }
      requestAnimationFrame(frame);
    }

    function handleSpin() {
      if (spinning) return;
      ensureAudio();
      if (lockedResult) {
        openModal(lockedResult);
        return;
      }
      spinNow();
    }

    /* ------------------- eventos ------------------- */
    spinBtn.addEventListener('click', handleSpin);
    reserved.addEventListener('click', function () { if (lockedResult) openModal(lockedResult); });
    soundBtn.addEventListener('click', function () { setSound(!soundOn); });
    closeBtn.addEventListener('click', closeModal);
    laterBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeModal(); });

    /* limpeza se a view for trocada com o modal aberto */
    let gone = false;
    if (window.MutationObserver) {
      const moGone = new MutationObserver(function () {
        if (gone || section.isConnected) return;
        gone = true;
        document.body.classList.remove('rlt-no-scroll');
        document.removeEventListener('keydown', onKey);
        clearInterval(timerInt);
        moGone.disconnect();
      });
      moGone.observe(document.body, { childList: true, subtree: true });
    }

    /* ------------------- estado salvo ------------------- */
    const saved = readSaved();
    if (saved) {
      const rad = typeof saved.rotation === 'number' && isFinite(saved.rotation)
        ? saved.rotation
        : rotationForPct(saved.pct);
      applyRotation(rad);
      setLocked(saved);
    }
  }

  /* ------------------------- injeção automática ------------------------- */
  function injectAuto() {
    if (!/^pt/i.test(document.documentElement.lang || '')) return false;
    if (!/\/principal\/pt(\/|$)/.test(location.pathname)) return false;
    const app = document.getElementById('app');
    if (!app) return false;
    if (app.querySelector('.rlt')) return false;
    if (!app.querySelector('.hero')) return false; // só na aba Início

    const section = buildSection();
    const anchor = app.querySelector('.author') || app.querySelector('.hero');
    if (anchor) anchor.insertAdjacentElement('afterend', section);
    else app.appendChild(section);

    init(section);
    return true;
  }

  /* Mantém a roleta viva quando o site redesenha a view (SPA) */
  function syncWidget() {
    const hosts = document.querySelectorAll('[data-roleta]');
    if (hosts.length) {
      for (let i = 0; i < hosts.length; i++) {
        if (!hosts[i].querySelector('.rlt')) mount(hosts[i]);
      }
      return;
    }
    injectAuto();
  }

  function watchApp() {
    const app = document.getElementById('app');
    if (!app) return;
    let scheduled = false;
    const mo = new MutationObserver(function () {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(function () {
        scheduled = false;
        syncWidget();
      });
    });
    mo.observe(app, { childList: true, subtree: true });
  }

  /* ------------------------- arranque ------------------------- */
  function boot() {
    // ?roleta=reset limpa o giro salvo (útil para testar)
    try {
      const params = new URLSearchParams(location.search);
      if (params.get('roleta') === 'reset') {
        sessionStorage.removeItem(CONFIG.lockKey);
        params.delete('roleta');
        const clean = location.pathname + (params.toString() ? '?' + params.toString() : '') + location.hash;
        history.replaceState(null, '', clean);
      }
    } catch (e) { /* ignora */ }

    const host = document.querySelector('[data-roleta]');
    if (host) {
      mount(host);
    } else {
      injectAuto();
    }
    watchApp();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  window.RoletaDesconto = {
    reset: function () {
      try { sessionStorage.removeItem(CONFIG.lockKey); } catch (e) { /* ignora */ }
      location.reload();
    },
    prizes: PRIZES
  };
})();
