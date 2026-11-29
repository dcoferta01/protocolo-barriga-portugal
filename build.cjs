// node build.cjs pt-PT|it|fr  -> dist/ pronto para publicar (uma pasta por idioma)
// node build.cjs all          -> dist-pt-PT/, dist-it/, dist-fr/
const fs = require('fs');
const path = require('path');

function build(loc, outDir) {
  const content = JSON.parse(fs.readFileSync(path.join(__dirname, 'content', `${loc}.json`), 'utf8'));
  const locale = JSON.parse(fs.readFileSync(path.join(__dirname, 'locales', `${loc}.json`), 'utf8'));
  // Ajustes específicos do país: "caminho.com.pontos" ou "steps.@chave.campo" (etapa pela chave).
  for (const [p, val] of Object.entries(locale.overrides || {})) {
    const parts = p.split('.');
    let cur = content;
    for (let i = 0; i < parts.length - 1; i++) {
      const k = parts[i];
      if (k.startsWith('@')) cur = cur.find((s) => s.key === k.slice(1));
      else cur = cur[/^\d+$/.test(k) ? Number(k) : k];
      if (cur == null) throw new Error(`override inválido: ${p}`);
    }
    cur[parts.at(-1)] = val;
  }
  const settings = { ...locale.settings, locale: loc };
  // Variáveis de ambiente da Vercel sobrescrevem as configurações (checkout, pixel, etc.)
  const env = { checkoutUrl: 'CHECKOUT_URL', checkoutUrlAfter: 'CHECKOUT_URL_DEPOIS', pixelId: 'META_PIXEL_ID', leadWebhook: 'LEAD_WEBHOOK', privacyUrl: 'PRIVACY_URL', dashboardUrl: 'DASHBOARD_URL' };
  for (const [k, v] of Object.entries(env)) if (process.env[v]) settings[k] = process.env[v];

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
  for (const f of fs.readdirSync(path.join(__dirname, 'site', 'assets'))) {
    fs.copyFileSync(path.join(__dirname, 'site', 'assets', f), path.join(outDir, 'assets', f));
  }
  fs.copyFileSync(path.join(__dirname, 'site', 'app.js'), path.join(outDir, 'app.js'));
  fs.copyFileSync(path.join(__dirname, 'site', 'style.css'), path.join(outDir, 'style.css'));

  const data = JSON.stringify({ content, settings, ui: locale.ui }).replace(/</g, '\\u003c');
  const pixel = settings.pixelId && /^\d{5,20}$/.test(settings.pixelId)
    ? `<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${settings.pixelId}');fbq('track','PageView');</script>`
    : '';
  const dash = settings.dashboardUrl ? `<script src="${settings.dashboardUrl.replace(/\/$/, '')}/t.js" data-versao="${loc}-v1" defer></script>` : '';
  const html = `<!doctype html>
<html lang="${locale.htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#ef476f">
<title>${locale.title}</title>
<meta name="description" content="${locale.description}">
<meta property="og:title" content="${locale.title}">
<meta property="og:description" content="${locale.description}">
<meta name="robots" content="noindex">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="style.css">
${pixel}
</head>
<body>
<div id="app"></div>
<script>window.QUIZ=${data};</script>
<script src="app.js"></script>
${dash}
</body>
</html>
`;
  fs.writeFileSync(path.join(outDir, 'index.html'), html);
  console.log(`ok ${loc} -> ${outDir}`);
}

const arg = process.argv[2];
if (arg === 'all') for (const l of ['pt-PT', 'it', 'fr']) build(l, path.join(__dirname, `dist-${l}`));
else build(arg, path.join(__dirname, 'dist'));
