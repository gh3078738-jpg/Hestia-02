const { chromium } = require('/tmp/claude-0/-home-claude/02661e63-ddc3-500d-a3ff-b886330d0c0d/scratchpad/new/hestia-main/node_modules/@playwright/test');
const [,, id, ...ts] = process.argv;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1040, height: 1115 } });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type()==='error' && console.log('CON', m.text()));
  await p.goto('file:///tmp/claude-0/-home-claude/02661e63-ddc3-500d-a3ff-b886330d0c0d/scratchpad/new/hestia-main/scripts/login-animations/animations.html');
  await p.evaluate((id) => load(id), id); await p.evaluate(() => document.fonts.ready);
  for (const t of ts) { await p.evaluate((t) => seek(+t), t); await p.screenshot({ path: `/tmp/claude-0/-home-claude/02661e63-ddc3-500d-a3ff-b886330d0c0d/scratchpad/vf/an-${id}-${t}.png` }); }
  await b.close();
})();
