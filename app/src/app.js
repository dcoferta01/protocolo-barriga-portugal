(() => {
  const C = window.CONTENT || {};
  const app = document.getElementById('app');
  const tabbar = document.getElementById('tabbar');
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const head = (t) => `<h2 class="sectitle display">${esc(t)}</h2>`;

  const I = {
    home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7"/><path d="M5 10v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9"/></svg>',
    days: '<svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9h18M8 2.5v4M16 2.5v4"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M5 3v8a3 3 0 0 0 6 0V3M8 11v10"/><path d="M17 3c-1.5 0-2.5 2-2.5 5s1 4 2.5 4m0-9v18"/></svg>',
    swaps: '<svg viewBox="0 0 24 24"><path d="M4 7h13l-3-3M20 17H7l3 3"/></svg>',
    progress: '<svg viewBox="0 0 24 24"><path d="M12 3C9 7 6 10 6 14a6 6 0 0 0 12 0c0-4-3-7-6-11Z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>',
    bulb: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 1 4 10c-1 1-1 1.5-1 3H9c0-1.5 0-2-1-3a6 6 0 0 1 4-10Z"/></svg>',
    chev: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    arrow: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  };
  const mealIcon = {
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/></svg>',
    plate: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/></svg>',
    cup: '<svg viewBox="0 0 24 24"><path d="M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z"/><path d="M17 9h2.5a2.5 2.5 0 0 1 0 5H17"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/></svg>',
  };

  // ---------- secções ----------
  function home() {
    const h = C.home || {};
    const cov = C.cover || { kicker: C.brand, title: h.title, sub: h.subtitle, badges: [] };
    const badges = (cov.badges || []).map((b) => `<span class="badge">${esc(b)}</span>`).join('');
    const steps = (h.how?.steps || []).map((s) => `
      <div class="step"><div class="ic">${I[s.icon] || I.bulb}</div>
      <div><b>${esc(s.title)}</b><span>${esc(s.text)}</span></div></div>`).join('');
    const wins = (C.wins?.items || []).map((w, i) => `
      <div class="win"><div class="wtag">${esc(w.tag)}</div>
      <div class="wrow"><div class="wnum">0${i + 1}</div><div><b>${esc(w.title)}</b><span>${esc(w.text)}</span></div></div></div>`).join('');
    return `
      <div class="hero">
        <img class="logo" src="icon-192.png" alt="" />
        <div class="kicker">${esc(cov.kicker || '')}</div>
        <h1 class="display">${esc(cov.title || '')}</h1>
        <div class="rule"></div>
        <p>${esc(cov.sub || '')}</p>
        ${badges ? `<div class="badges">${badges}</div>` : ''}
      </div>
      ${C.author ? `<div class="author"><img src="${esc(C.author.photo || 'monica.webp')}" alt="" /><div class="ainfo"><span class="alabel">${esc(C.author.label || '')}</span><b>${esc(C.author.name || '')}</b><span class="arole">${esc(C.author.role || '')}</span></div></div>` : ''}
      ${C.wins ? `${head(C.wins.title)}${C.wins.lead ? `<p class="lead">${esc(C.wins.lead)}</p>` : ''}<div class="wins">${wins}</div>` : ''}
      ${h.welcome ? `<div class="card" style="margin-top:14px"><h3>${esc(h.welcome.title)}</h3><p>${esc(h.welcome.text)}</p></div>` : ''}
      ${head(h.how?.title || '')}
      <div class="steps">${steps}</div>
      ${h.promise ? `<div class="card" style="margin-top:14px"><h3>${esc(h.promise.title)}</h3><p>${esc(h.promise.text)}</p></div>` : ''}`;
  }

  function days() {
    const d = C.days || {};
    const items = (d.items || []).map((day, i) => {
      const blocks = (day.blocks || []).map((b) => `
        <div class="block"><div class="bh"><i></i>${esc(b.label)}</div>
        <ul>${(b.items || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
      return `<details class="day fade" ${i === 0 ? 'open' : ''}>
        <summary><div class="dnum"><small>${esc(d.dayWord || 'DIA')}</small><b>${i + 1}</b></div>
        <div class="dttl"><b>${esc(day.title)}</b><span>${esc(day.focus || '')}</span></div>
        <span class="chev">${I.chev}</span></summary>
        <div class="body">${blocks}${day.tip ? `<div class="tip">${I.bulb}<span>${esc(day.tip)}</span></div>` : ''}</div>
      </details>`;
    }).join('');
    return `${head(d.title || '')}
      ${d.lead ? `<p class="lead">${esc(d.lead)}</p>` : ''}${items}`;
  }

  function menu() {
    const m = C.menu || {};
    const meals = (m.meals || []).map((meal) => `
      <div class="meal fade"><div class="mh"><div class="ic">${mealIcon[meal.icon] || mealIcon.plate}</div>
      <div><b>${esc(meal.name)}</b><span>${esc(meal.time || '')}</span></div></div>
      ${(meal.options || []).map((o) => `<div class="opt"><em>•</em><span>${esc(o)}</span></div>`).join('')}</div>`).join('');
    return `${head(m.title || '')}
      ${m.lead ? `<p class="lead">${esc(m.lead)}</p>` : ''}${meals}`;
  }

  function swaps() {
    const s = C.swaps || {};
    const items = (s.items || []).map((x) => `
      <div class="swap fade"><div class="from">${esc(x.from)}</div><div class="arrow">${I.arrow}</div><div class="to">${esc(x.to)}</div></div>`).join('');
    return `${head(s.title || '')}
      ${s.lead ? `<p class="lead">${esc(s.lead)}</p>` : ''}${items}`;
  }

  function progress() {
    const p = C.progress || {};
    const today = new Date().toISOString().slice(0, 10);
    const key = (k) => `pb_${k}_${today}`;
    const get = (k, def) => { try { const v = localStorage.getItem(key(k)); return v == null ? def : JSON.parse(v); } catch { return def; } };
    const set = (k, v) => { try { localStorage.setItem(key(k), JSON.stringify(v)); } catch {} };
    const goal = p.water?.goal || 8;
    let water = Math.min(get('water', 0), goal);
    const checks = get('checks', {});

    const wrap = el(`<div>
      ${head(p.title || '')}
      ${p.lead ? `<p class="lead">${esc(p.lead)}</p>` : ''}
      <div class="water"><div class="big"><span class="wn">${water}</span> / ${goal}</div>
        <div style="color:var(--ink-2);font-size:13px">${esc(p.water?.label || '')}</div>
        <div class="cups"></div></div>
      ${head(p.checklist?.title || '')}
      <div class="checks"></div>
      ${C.note ? `<p class="note">${esc(C.note)}</p>` : ''}
      <div class="brandfoot"><img src="icon-192.png" alt="" />${esc(C.brand || '')}</div></div>`);

    const cups = wrap.querySelector('.cups');
    const wn = wrap.querySelector('.wn');
    const draw = () => { cups.innerHTML = ''; for (let i = 0; i < goal; i++) { const b = el(`<button class="cup ${i < water ? 'on' : ''}" aria-label="copo ${i + 1}"></button>`); b.onclick = () => { water = (i + 1 === water) ? i : i + 1; set('water', water); wn.textContent = water; draw(); }; cups.appendChild(b); } };
    draw();

    const cc = wrap.querySelector('.checks');
    (p.checklist?.items || []).forEach((label, i) => {
      const on = !!checks[i];
      const row = el(`<div class="check ${on ? 'on' : ''}"><div class="box">${I.check}</div><span>${esc(label)}</span></div>`);
      row.onclick = () => { checks[i] = !checks[i]; set('checks', checks); row.classList.toggle('on', checks[i]); };
      cc.appendChild(row);
    });
    return wrap;
  }

  // ---------- navegação ----------
  const views = { home, days, menu, swaps, progress };
  const order = ['home', 'days', 'menu', 'swaps', 'progress'];
  const labels = C.tabs || {};
  let current = 'home';

  function render(name) {
    current = name;
    app.innerHTML = '';
    const out = views[name]();
    if (typeof out === 'string') app.innerHTML = `<div class="fade">${out}</div>`;
    else app.appendChild(out);
    window.scrollTo(0, 0);
    [...tabbar.children].forEach((b) => b.classList.toggle('on', b.dataset.v === name));
    try { history.replaceState(null, '', '#' + name); } catch {}
  }

  order.forEach((name) => {
    const b = el(`<button data-v="${name}">${I[name]}<span>${esc(labels[name] || name)}</span></button>`);
    b.onclick = () => render(name);
    tabbar.appendChild(b);
  });

  const start = (location.hash || '').replace('#', '');
  render(order.includes(start) ? start : 'home');

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
