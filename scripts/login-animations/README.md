# Animações do painel de login

Os clipes em `public/login/*.mp4` são animações desenhadas (não gravações do sistema) que
mostram como o Héstia funciona. Cada quadro é uma função do tempo `t`, então a saída é
sempre idêntica.

- `scenes.js`: roteiro de cada clipe (legendas, cursor, janelas, toasts).
- `kit.js`: motor da linha do tempo. `style.css`: aparência do sistema (fontes e cores).
- `build-icons.mjs`: gera `icons.js` com os ícones lucide usados.
- `preview.cjs <cena> <t1,t2,...>`: salva quadros soltos para conferir o layout.

## Gerar de novo

Precisa de `ffmpeg` e do Chromium do Playwright.

    pnpm animations:login                      # todos os clipes + poster.jpg
    pnpm animations:login -- --only=reservas   # só um

Refaça os clipes quando a interface mudar. A ordem de reprodução fica em `CLIPS`, em
`src/features/auth/login-video.tsx`. Cada clipe mede 1040×1115 px, com uma faixa de 96 px
no topo para a marca.

## Celular (vertical)

`mobile.html`, `mobile.css` e `mobile.js` têm as cenas em formato de celular (360×540). Gere com
`pnpm animations:login:mobile`; os clipes e as legendas (`captions.json`) vão para `public/login/m/`.
