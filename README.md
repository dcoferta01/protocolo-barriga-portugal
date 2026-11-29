# Quiz Protocolo Barriga das 18h — versões por país

Quiz da Dra. Mônica Dalmacio adaptado para outros países (uso autorizado pela parceria).

| Pasta | O que é |
|---|---|
| `base-pt-BR.json` | Conteúdo original (Brasil) |
| `strings/<país>.json` | Tradução de cada texto (291 textos, pelo número) |
| `locales/<país>.json` | Preço, checkout, pixel, textos da interface e ajustes do país |
| `site/` | Motor do quiz (`app.js`), estilo e imagens |
| `build.cjs` | Gera o site de um país |

## Gerar um país
```bash
node ids.cjs apply pt-PT    # aplica a tradução
node build.cjs pt-PT        # gera dist/
```

## Vercel (um projeto por país)
- Build Command: `node build.cjs pt-PT` (ou `it`, `fr`)
- Output Directory: `dist`
- Variáveis: `CHECKOUT_URL`, `META_PIXEL_ID`, `PRIVACY_URL`, `LEAD_WEBHOOK` (opcional), `DASHBOARD_URL` (opcional)
