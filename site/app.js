/* Motor do quiz. Conteúdo em window.QUIZ (content + settings + ui), gerado pelo build. */
(function () {
  'use strict';
  var Q = window.QUIZ;
  var C = Q.content, S = Q.settings, UI = Q.ui;
  var app = document.getElementById('app');
  var state = load() || { screen: 'cover', idx: 0, answers: {}, multi: {}, data: {} };

  // ---------- utilidades ----------
  function save() { try { sessionStorage.setItem('quiz_state_' + S.locale, JSON.stringify(state)); } catch (e) {} }
  function load() { try { return JSON.parse(sessionStorage.getItem('quiz_state_' + S.locale)); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fill(s) {
    var lv = level();
    return String(s == null ? '' : s)
      .replace(/\{nome\}/g, state.data.name || UI.friend)
      .replace(/\{n\}/g, lv.number).replace(/\{level\}/g, lv.number)
      .replace(/\{price\}/g, S.price).replace(/\{struck\}/g, S.struck)
      .replace(/\{discount\}/g, S.discount).replace(/\{payment\}/g, S.payment);
  }
  function md(s) { return esc(fill(s)).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>'); }
  function h(html) { app.innerHTML = html; window.scrollTo(0, 0); }
  function track(ev, params) { try { if (window.fbq) window.fbq('track', ev, params || {}); } catch (e) {} }
  function dvid() {
    try { var v = localStorage.getItem('_dvid'); if (!v) { v = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('_dvid', v); } return v; }
    catch (e) { return 'anon'; }
  }
  function utmGet() {
    try {
      var saved = JSON.parse(localStorage.getItem('_dutm') || '{}');
      var q = new URLSearchParams(location.search), cur = {};
      ['utm_source', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'].forEach(function (k) { var v = q.get(k); if (v) cur[k] = v; });
      var merged = Object.assign({}, saved, cur);
      if (Object.keys(cur).length) localStorage.setItem('_dutm', JSON.stringify(merged));
      return merged;
    } catch (e) { return {}; }
  }
  function dash(type, data) {
    try {
      if (!S.dashboardUrl) return;
      var u = utmGet();
      var body = JSON.stringify(Object.assign({ v: dvid(), loc: S.locale, type: type, src: u.utm_source || null, cmp: u.utm_campaign || null, ad: u.utm_content || null }, data || {}));
      var url = S.dashboardUrl.replace(/\/$/, '') + '/api/collect';
      if (navigator.sendBeacon) navigator.sendBeacon(url, body);
      else fetch(url, { method: 'POST', body: body, keepalive: true, mode: 'no-cors' });
    } catch (e) {}
  }
  function stepEvent(name) { dash('step', { step: name }); }

  function visible(step) {
    if (!step.showIf) return true;
    var a = state.answers[step.showIf.key];
    return step.showIf.anyOf.indexOf(a) >= 0;
  }
  function steps() { return C.steps.filter(visible); }
  function points() {
    var total = 0;
    C.steps.forEach(function (st) {
      if (st.kind !== 'choice' || !st.options) return;
      var v = state.answers[st.key];
      st.options.forEach(function (o) { if (o.value === v && typeof o.points === 'number') total += o.points; });
    });
    return total;
  }
  function level() {
    var p = points();
    for (var i = 0; i < C.levels.length; i++) if (p <= C.levels[i].max) return C.levels[i];
    return C.levels[C.levels.length - 1];
  }

  function header(progress) {
    return '<header class="bar"><button class="back" type="button" aria-label="' + esc(UI.back) + '" data-back>‹</button>' +
      '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(progress * 100) + '"><span style="width:' + Math.max(2, progress * 100) + '%"></span></div></header>';
  }
  function cta(label, attrs) { return '<div class="cta-wrap"><button class="cta" type="button" ' + (attrs || 'data-next') + '>' + esc(fill(label)) + '</button></div>'; }
  function stars(n) { var s = ''; for (var i = 0; i < 5; i++) s += '<span class="' + (i < n ? 'on' : '') + '">★</span>'; return n ? '<div class="stars" aria-label="' + n + '/5">' + s + '</div>' : ''; }
  function testimonial(t) {
    if (!t) return '';
    return '<figure class="testi">' + (t.imageUrl ? '<img src="' + esc(t.imageUrl) + '" alt="" loading="lazy">' : '') +
      '<figcaption><strong>' + esc(t.name) + '</strong>' + stars(t.stars) + '<p>' + esc(t.text) + '</p>' +
      (UI.translatedNote ? '<small class="muted">' + esc(UI.translatedNote) + '</small>' : '') + '</figcaption></figure>';
  }

  // ---------- telas ----------
  function renderCover() {
    var c = C.cover;
    stepEvent('00|capa');
    h('<main class="cover">' +
      '<div class="cover-photo"><img src="' + esc(c.expertImageUrl) + '" alt="' + esc(c.expertImageAlt) + '"><span class="pill top">' + esc(c.topLine) + '</span><span class="pill cap">' + esc(c.expertCaption) + '</span></div>' +
      '<div class="cover-body"><h1>' + esc(c.titleLead) + ' <mark>' + esc(c.titleHighlight) + '</mark></h1>' +
      '<p class="lead">' + md(c.body).replace(/<strong>/g, '<strong class="hl">') + '</p></div>' +
      '<div class="cover-foot"><p class="alert-red">' + esc(c.alert) + '</p><p class="hint">↓ ' + esc(c.ctaHint) + ' ↓</p>' +
      '<button class="cta pulse" type="button" data-start>' + esc(c.cta) + '</button><p class="legal">' + esc(c.legal) + '</p></div></main>');
  }

  function renderStep() {
    var list = steps();
    if (state.idx >= list.length) { state.idx = list.length - 1; }
    var st = list[state.idx];
    var progress = (state.idx + 1) / list.length;
    stepEvent((state.idx + 1 < 10 ? '0' : '') + (state.idx + 1) + '|' + st.key);
    var body = '';
    if (st.kind === 'choice') body = choice(st);
    else if (st.kind === 'multi') body = multi(st);
    else if (st.kind === 'ruler') body = ruler(st);
    else if (st.kind === 'capture') body = capture(st);
    else if (st.kind === 'info') body = info(st);
    else if (st.kind === 'loading') body = loading(st);
    else if (st.kind === 'result') { state.screen = 'result'; save(); return render(); }
    h(header(progress) + '<main class="step step-' + st.kind + '">' + body + '</main>');
    if (st.kind === 'loading') runLoading(st);
    if (st.kind === 'ruler') bindRuler(st);
  }

  function choice(st) {
    var cls = st.layout === 'photos' ? 'opts photos' : st.layout === 'rows' ? 'opts rows' : 'opts';
    var o = st.options.map(function (op) {
      var sel = state.answers[st.key] === op.value ? ' selected' : '';
      if (st.layout === 'photos') return '<button type="button" class="opt photo' + sel + '" data-choice="' + esc(op.value) + '"><img src="' + esc(op.imageUrl) + '" alt="" loading="lazy"><span>' + esc(op.label) + '</span></button>';
      if (st.layout === 'rows') return '<button type="button" class="opt row' + sel + '" data-choice="' + esc(op.value) + '"><img src="' + esc(op.imageUrl) + '" alt="" loading="lazy"><span>' + esc(op.label) + '</span></button>';
      return '<button type="button" class="opt' + sel + '" data-choice="' + esc(op.value) + '">' + (op.icon ? '<i>' + esc(op.icon) + '</i>' : '') + '<span>' + esc(op.label) + '</span></button>';
    }).join('');
    return '<h2>' + md(st.title) + '</h2><div class="' + cls + '">' + o + '</div>';
  }

  function multi(st) {
    var chosen = state.multi[st.key] || [];
    var o = st.options.map(function (op) {
      var on = chosen.indexOf(op.value) >= 0;
      return '<button type="button" class="chip' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-multi="' + esc(op.value) + '">' + (on ? '✓ ' : '') + esc(op.label) + '</button>';
    }).join('');
    return '<h2>' + md(st.title) + '</h2>' + (st.imageUrl ? '<img class="step-img" src="' + esc(st.imageUrl) + '" alt="">' : '') +
      '<div class="chips">' + o + '</div><p class="err" id="err" hidden>' + esc(UI.pickOne) + '</p>' + cta(st.cta || UI.continue, 'data-multi-next');
  }

  function ruler(st) {
    var v = state.answers[st.key] || st.initial;
    return '<h2>' + md(st.title) + '</h2><div class="ruler"><output id="rv">' + v + '</output><span class="unit">' + esc(st.unit) + '</span>' +
      '<input type="range" id="rr" min="' + st.min + '" max="' + st.max + '" step="1" value="' + v + '" aria-label="' + esc(fill(st.title)) + '">' +
      '<div class="ruler-scale"><span>' + st.min + '</span><span>' + st.max + '</span></div></div>' + cta(st.cta || UI.continue, 'data-ruler-next');
  }
  function bindRuler(st) {
    var r = document.getElementById('rr'), o = document.getElementById('rv');
    r.addEventListener('input', function () { o.textContent = r.value; });
  }

  function capture(st) {
    var f = st.fields.map(function (name) {
      var conf = UI.fields[name];
      var val = state.data[name] || '';
      return '<label class="field"><span>' + esc(conf.label) + '</span><input name="' + name + '" type="' + conf.type + '" inputmode="' + (conf.inputmode || 'text') + '" autocomplete="' + (conf.autocomplete || 'off') + '" placeholder="' + esc(conf.placeholder || '') + '" value="' + esc(val) + '"' + (conf.max ? ' maxlength="' + conf.max + '"' : '') + '><small class="err" hidden>' + esc(conf.error) + '</small></label>';
    }).join('');
    var consent = st.fields.indexOf('email') >= 0 ? '<p class="consent">' + esc(UI.consent) + (S.privacyUrl ? ' <a href="' + esc(S.privacyUrl) + '" target="_blank" rel="noopener">' + esc(UI.privacy) + '</a>' : '') + '</p>' : '';
    return (st.eyebrow ? '<p class="eyebrow">' + esc(st.eyebrow) + '</p>' : '') + '<h2>' + md(st.title) + '</h2>' + (st.subtitle ? '<p class="sub">' + md(st.subtitle) + '</p>' : '') +
      '<form class="capture" novalidate>' + f + consent + '</form>' + cta(st.cta || UI.continue, 'data-capture-next');
  }
  var VALID = {
    name: function (v) { return v.trim().length >= 2; },
    age: function (v) { var n = Number(v); return n >= 16 && n <= 100; },
    email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); },
    whatsapp: function (v) { return v.replace(/\D/g, '').length >= 9; },
  };

  function info(st) {
    var parts = ['<h2>' + md(st.title) + '</h2>'];
    (st.body || []).forEach(function (p) { parts.push('<p>' + md(p) + '</p>'); });
    if (st.imageUrl) parts.push('<img class="step-img" src="' + esc(st.imageUrl) + '" alt="" loading="lazy">');
    if (st.caption) parts.push('<p class="caption">' + md(st.caption) + '</p>');
    if (st.alert) parts.push('<div class="note">' + md(st.alert) + '</div>');
    (st.closing || []).forEach(function (p) { parts.push('<p>' + md(p) + '</p>'); });
    if (st.highlight) parts.push('<p class="highlight">' + md(st.highlight) + '</p>');
    if (st.testimonial) parts.push((st.testimonialLead ? '<p class="lead-sm">' + md(st.testimonialLead) + '</p>' : '') + testimonial(st.testimonial));
    return parts.join('') + cta(st.cta || UI.continue);
  }

  function loading(st) {
    var proofs = (st.proofs || []).slice(0, st.proofCount || 1).map(testimonial).join('');
    var hasProof = proofs || st.proofImageUrl;
    return '<h2>' + md(st.title) + '</h2><div class="loader"><div class="loader-bar"><span id="lb"></span></div><output id="lp">0%</output></div>' +
      (st.alert ? '<div class="note">' + md(st.alert) + '</div>' : '') +
      (hasProof && st.proofTitle ? '<p class="lead-sm">' + md(st.proofTitle) + '</p>' : '') +
      (st.proofImageUrl ? '<img class="wa-print" src="' + esc(st.proofImageUrl) + '" alt="" loading="lazy">' : '') +
      proofs;
  }
  function runLoading(st) {
    var ms = (st.seconds || 4) * 1000, t0 = Date.now();
    var timer = setInterval(function () {
      var p = Math.min(1, (Date.now() - t0) / ms);
      var lb = document.getElementById('lb'), lp = document.getElementById('lp');
      if (!lb) return clearInterval(timer);
      lb.style.width = (p * 100) + '%'; lp.textContent = Math.round(p * 100) + '%';
      if (p >= 1) { clearInterval(timer); next(); }
    }, 80);
  }

  function renderResult() {
    var r = C.result, lv = level();
    track('ViewContent', { content_name: 'resultado', level: lv.number });
    dash('result', { level: lv.number });
    stepEvent('90|resultado');
    var scale = C.levels.map(function (l) {
      return '<div class="lvl' + (l.number === lv.number ? ' on' : '') + '" style="--c:' + l.color + '"><b>' + l.number + '</b><span>' + esc(l.name) + '</span></div>';
    }).join('');
    var days = r.days.map(function (d) {
      return '<li class="' + (d.day === lv.highlightDay ? 'hl' : '') + '"><b>' + esc(UI.day) + ' ' + d.day + '</b><span>' + esc(fill(d.text)) + '</span></li>';
    }).join('');
    h('<main class="result"><h1>' + md(r.headline) + '</h1><p class="badge">' + esc(r.alert) + '</p>' +
      '<div class="levels">' + scale + '</div><div class="card" style="border-color:' + lv.color + '"><h3 style="color:' + lv.color + '">' + esc(UI.level) + ' ' + lv.number + ': ' + esc(lv.name) + '</h3><p>' + md(lv.paragraph) + '</p></div>' +
      '<p>' + md(r.explanation) + '</p><p class="argument">' + md(r.argument) + '</p><ol class="days">' + days + '</ol>' +
      '<p class="lead-sm">' + md(r.proofLead) + '</p><img class="step-img" src="' + esc(r.beforeAfterUrl) + '" alt="" loading="lazy"><p class="caption">' + md(r.proofNote) + '</p>' +
      (r.proof ? '<p class="lead-sm">' + md(r.testimonialLead) + '</p>' + testimonial(r.proof) : '') + cta(r.cta, 'data-precheckout') + '</main>');
  }

  // ---------- página de oferta ----------
  var deadline = null;
  function renderPre() {
    var p = C.precheckout, pr = p.price;
    stepEvent('95|oferta');
    if (!state.deadline) { state.deadline = Date.now() + 15 * 60 * 1000; save(); }
    deadline = state.deadline;
    var deliver = p.deliverables.map(function (d) {
      return '<li class="deliv"><img src="' + esc(d.imageUrl) + '" alt="' + esc(fill(d.alt)) + '" loading="lazy"><div><h4>' + md(d.title) + '</h4><p>' + md(d.desc) + '</p></div></li>';
    }).join('');
    var faq = p.faq.map(function (f) { return '<details><summary>' + md(f.q) + '</summary><p>' + md(f.a) + '</p></details>'; }).join('');
    var proofs = p.authority.proofs.map(function (x) { return '<figure><img src="' + esc(x.imageUrl) + '" alt="" loading="lazy"><figcaption>' + esc(x.caption) + '</figcaption></figure>'; }).join('');
    var logos = p.ciencia.items.map(function (x) { return '<img src="' + esc(x.logoUrl) + '" alt="' + esc(x.name) + '" loading="lazy">'; }).join('');
    var ba = p.beforeAfters.map(function (u) { return '<img src="' + esc(u) + '" alt="" loading="lazy">'; }).join('');
    var testis = p.testimonials.map(testimonial).join('');
    var priceBox = '<section class="price" id="oferta"><h3>' + md(pr.title) + '</h3><img src="' + esc(pr.bundleImageUrl) + '" alt="' + esc(pr.bundleAlt) + '" loading="lazy">' +
      '<div id="pricebox"></div><p class="small">' + md(pr.reason) + '</p></section>';
    h('<main class="pre"><p class="eyebrow">' + esc(p.eyebrow) + '</p><h1>' + md(p.title) + '</h1><img class="step-img" src="' + esc(p.expertImageUrl) + '" alt="' + esc(p.expertAlt) + '">' +
      '<p class="hello">' + md(p.hello) + '</p><p>' + md(p.ready) + '</p><p>' + md(p.levelLine) + '</p>' +
      '<div class="timer" id="timer"></div>' + cta(p.cta, 'data-buy') +
      '<h2>' + md(p.deliverablesTitle) + '</h2><ul class="delivs">' + deliver + '</ul><p class="extra">✓ ' + md(p.deliverablesExtra) + '</p>' +
      '<div class="bonus"><span>' + esc(p.bonus.eyebrow) + '</span><img src="' + esc(p.bonus.imageUrl) + '" alt="' + esc(p.bonus.alt) + '" loading="lazy"><h4>' + md(p.bonus.title) + '</h4><p>' + md(p.bonus.desc) + '</p></div>' +
      priceBox + cta(p.cta, 'data-buy') + '<p class="secure">🔒 ' + md(p.secureLine) + '</p>' +
      '<div class="guarantee"><img src="' + esc(p.guarantee.imageUrl) + '" alt="" loading="lazy"><div><h3>' + md(p.guarantee.title) + '</h3><p>' + md(p.guarantee.text) + '</p></div></div>' +
      '<h2>' + md(p.authority.title) + '</h2><img class="step-img" src="' + esc(p.authority.imageUrl) + '" alt="' + esc(p.authority.imageAlt) + '" loading="lazy">' + (proofs ? '<div class="proofs">' + proofs + '</div>' : '') +
      '<div class="access"><h3>' + md(p.accessBox.title) + '</h3><p>' + md(p.accessBox.body) + '</p></div>' +
      '<p class="small center">' + md(p.ciencia.label) + '</p><div class="logos">' + logos + '</div>' +
      (S.hideBuyVideo ? '' : '<h3 class="center">' + md(p.buyVideo.label) + '</h3><video class="step-img" src="' + esc(p.buyVideo.videoUrl) + '" poster="' + esc(p.buyVideo.posterUrl) + '" controls playsinline preload="none"></video>') +
      '<h2>' + md(p.audience.title) + '</h2><ul class="checks">' + p.audience.items.map(function (i) { return '<li>' + md(i) + '</li>'; }).join('') + '</ul>' +
      '<h2>' + md(p.compare.heading) + '</h2><div class="compare"><div><img src="' + esc(p.compare.leftImageUrl) + '" alt="" loading="lazy"><h4>' + md(p.compare.leftTitle) + '</h4><ul class="xs">' + p.compare.left.map(function (i) { return '<li>' + md(i) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="good"><img src="' + esc(p.compare.rightImageUrl) + '" alt="" loading="lazy"><h4>' + md(p.compare.rightTitle) + '</h4><ul class="checks">' + p.compare.right.map(function (i) { return '<li>' + md(i) + '</li>'; }).join('') + '</ul></div></div><p class="caption">' + md(p.compare.disclaimer) + '</p>' +
      '<h2>' + md(p.faqTitle) + '</h2><div class="faq">' + faq + '</div>' +
      '<p class="band">' + esc(p.band) + '</p><div class="ba">' + ba + '</div><p class="caption">' + md(p.beforeAfterCaption) + '</p>' +
      '<h2>' + md(p.testimonialsTitle) + '</h2>' + testis +
      '<h2>' + md(p.closeTitle) + '</h2><p class="center">' + md(p.closeText) + '</p>' + cta(p.cta, 'data-buy') +
      '<ul class="trust">' + p.trust.map(function (t) { return '<li>✓ ' + esc(t) + '</li>'; }).join('') + '</ul>' +
      '<p class="legal">' + esc(C.cover.legal) + '</p></main>');
    tick();
  }
  function tick() {
    var box = document.getElementById('pricebox'), tm = document.getElementById('timer');
    if (!box) return;
    var pr = C.precheckout.price;
    if (!S.struck) {
      // Sem preço de referência: preço único, sem contagem regressiva nem "valor normal".
      tm.innerHTML = '';
      box.innerHTML = '<p>' + md(pr.todayLabel) + '</p><p class="big">' + esc(fill(pr.price)) + '</p><p class="small">' + md(pr.note) + '</p>';
      return;
    }
    var left = Math.max(0, deadline - Date.now());
    var mm = String(Math.floor(left / 60000)).padStart(2, '0'), ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
    if (left > 0) {
      tm.innerHTML = '⏳ ' + esc(fill(pr.timerLabel).replace('{mmss}', mm + ':' + ss));
      box.innerHTML = '<p class="small">' + md(pr.normalLabel) + '</p><p class="struck">' + esc(fill(pr.struck)) + '</p><p class="badge">' + esc(fill(pr.discountBadge)) + '</p>' +
        '<p>' + md(pr.offerLabel) + '</p><p class="big">' + esc(fill(pr.price)) + '</p><p class="small">' + md(pr.note) + '</p>';
      setTimeout(tick, 1000);
    } else {
      tm.innerHTML = '';
      box.innerHTML = '<h4>' + md(pr.afterTitle) + '</h4><p class="big">' + esc(fill(pr.afterPrice)) + '</p><p class="small">' + md(pr.afterNote) + '</p>';
    }
  }

  function buy() {
    track('InitiateCheckout', { currency: S.currency, value: S.priceValue });
    dash('checkout', { level: level().number });
    var url = S.checkoutUrl;
    if (!url) { alert(UI.noCheckout); return; }
    try {
      var u = new URL(url);
      var expired = state.deadline && Date.now() > state.deadline;
      if (expired && S.checkoutUrlAfter) u = new URL(S.checkoutUrlAfter);
      if (state.data.name) u.searchParams.set('name', state.data.name);
      if (state.data.email) u.searchParams.set('email', state.data.email);
      var vid = null; try { vid = localStorage.getItem('_dvid'); } catch (e) {}
      if (vid) u.searchParams.set('sck', vid);
      u.searchParams.set('src', S.locale);
      window.location.href = u.toString();
    } catch (e) { window.location.href = url; }
  }

  // ---------- navegação ----------
  function next() {
    var list = steps();
    state.idx++;
    if (state.idx >= list.length || list[state.idx].kind === 'result') { state.screen = 'result'; }
    save(); render();
  }
  function back() {
    if (state.screen === 'pre') { state.screen = 'result'; }
    else if (state.screen === 'result') { state.screen = 'steps'; state.idx = Math.max(0, steps().length - 2); }
    else if (state.idx > 0) { state.idx--; var st = steps()[state.idx]; while (state.idx > 0 && (st.kind === 'loading')) { state.idx--; st = steps()[state.idx]; } }
    else { state.screen = 'cover'; }
    save(); render();
  }
  function render() {
    if (state.screen === 'cover') return renderCover();
    if (state.screen === 'result') return renderResult();
    if (state.screen === 'pre') return renderPre();
    return renderStep();
  }

  app.addEventListener('click', function (ev) {
    var t = ev.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-start')) { state = { screen: 'steps', idx: 0, answers: {}, multi: {}, data: {} }; track('StartQuiz'); dash('start', {}); save(); return render(); }
    if (t.hasAttribute('data-back')) return back();
    var st = steps()[state.idx];
    if (t.hasAttribute('data-choice')) {
      state.answers[st.key] = t.getAttribute('data-choice');
      t.classList.add('selected');
      save(); setTimeout(next, 220); return;
    }
    if (t.hasAttribute('data-multi')) {
      var v = t.getAttribute('data-multi'), arr = state.multi[st.key] || [];
      var i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v);
      state.multi[st.key] = arr; save(); return renderStep();
    }
    if (t.hasAttribute('data-multi-next')) {
      if (!(state.multi[st.key] || []).length) { document.getElementById('err').hidden = false; return; }
      return next();
    }
    if (t.hasAttribute('data-ruler-next')) { state.answers[st.key] = Number(document.getElementById('rr').value); return next(); }
    if (t.hasAttribute('data-capture-next')) {
      var ok = true;
      app.querySelectorAll('.capture input').forEach(function (inp) {
        var good = VALID[inp.name] ? VALID[inp.name](inp.value) : true;
        inp.parentNode.querySelector('.err').hidden = good;
        inp.setAttribute('aria-invalid', good ? 'false' : 'true');
        if (good) state.data[inp.name] = inp.value.trim(); else ok = false;
      });
      if (!ok) return;
      if (state.data.email) {
        track('Lead');
        dash('lead', { name: state.data.name, email: state.data.email, whatsapp: state.data.whatsapp });
        if (S.leadWebhook) { try { fetch(S.leadWebhook, { method: 'POST', mode: 'no-cors', keepalive: true, body: JSON.stringify({ locale: S.locale, name: state.data.name, email: state.data.email, whatsapp: state.data.whatsapp, answers: state.answers }) }); } catch (e) {} }
      }
      return next();
    }
    if (t.hasAttribute('data-precheckout')) { state.screen = 'pre'; save(); return render(); }
    if (t.hasAttribute('data-buy')) return buy();
    if (t.hasAttribute('data-next')) return next();
  });

  dash('pageview', {});
  render();
})();
