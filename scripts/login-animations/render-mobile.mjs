// Renders the phone-sized scenes of mobile.html to small portrait mp4 clips. See README.md.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.HA_OUT ?? path.resolve(here, '../../public/login/m');
const FPS = 24;
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7)?.split(',');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 360, height: 540 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => { console.error('Erro na página:', e.message); process.exit(1); });
await page.goto(pathToFileURL(path.join(here, 'mobile.html')).href);
const scenes = await page.evaluate(() => Object.fromEntries(Object.entries(window.SCENES).map(([k, v]) => [k, v.caption])));

for (const id of Object.keys(scenes)) {
  if (only && !only.includes(id)) continue;
  const duration = await page.evaluate((i) => load(i), id);
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(OUT, `${id}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-an', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '27', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve) => ff.on('close', resolve));
  const frames = Math.round(duration * FPS);
  for (let i = 0; i < frames; i++) {
    await page.evaluate((t) => seek(t), i / FPS);
    const jpg = await page.screenshot({ type: 'jpeg', quality: 93 });
    if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await done;
  await page.evaluate(() => seek(2.6));
  await page.screenshot({ path: path.join(OUT, `${id}.jpg`), type: 'jpeg', quality: 80, scale: 'css' });
  console.log('✓', id, `${duration}s`);
}
writeFileSync(path.join(OUT, 'captions.json'), `${JSON.stringify(scenes, null, 2)}\n`);
await browser.close();
