# Testes de ponta a ponta (Playwright)

Rodam o sistema de verdade no navegador. Cobrem o login, as permissões de cada perfil
e os quatro fluxos do dia a dia que o vídeo do login mostra (encomenda, reserva, visitante, aviso).

## Antes de rodar

1. Banco de desenvolvimento com os dados de demonstração (`SEED_DEMO=true`).
   **Não rode contra um banco com dados reais:** os testes criam encomendas, reservas,
   visitas e avisos.
2. Passwords das contas de demonstração, como variáveis de ambiente:

   | Variável | O que é |
   | --- | --- |
   | `E2E_ADMIN_PASSWORD` | senha do síndico (`SUPER_ADMIN_PASSWORD`) |
   | `E2E_DEMO_PASSWORD` | senha do porteiro e do morador de demonstração (`DEMO_PASSWORD`) |
   | `E2E_ADMIN_EMAIL`, `E2E_PORTER_EMAIL`, `E2E_RESIDENT_EMAIL` | opcionais; padrão `admin@`, `portaria@` e `ana@hestia.local` |
   | `E2E_BASE_URL` | opcional; use para testar um servidor já no ar |

3. Primeira vez: `pnpm exec playwright install chromium`.

## Rodar

```bash
E2E_ADMIN_PASSWORD=... E2E_DEMO_PASSWORD=... pnpm test:e2e
pnpm test:e2e --project=mobile        # só celular
pnpm test:e2e:ui                       # modo interativo
pnpm exec playwright show-report       # relatório do último run
```

Sem as senhas, os testes que precisam de login são pulados e o resto roda.

## As animações do login e estes testes

O painel da tela de login toca animações desenhadas que mostram o sistema
(`scripts/login-animations`). `core-flows.e2e.ts` repete os fluxos principais dele com os
mesmos textos. Se alguém renomear um botão ou campo, o teste falha; ajuste
`scripts/login-animations/scenes.js` e gere os clipes de novo (`pnpm animations:login`).
