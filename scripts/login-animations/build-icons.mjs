// Turns the lucide icons the app uses into plain SVG strings for the animation page.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as L from 'lucide-react';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const names = ['Bell','Building2','CalendarDays','Car','DoorOpen','LayoutDashboard','Megaphone','Package','ScrollText','ShieldCheck','Trees','UserCheck','UserCog','Users','Wrench','Plus','Check','X','Ellipsis','Search','ChevronDown','CircleCheck','TriangleAlert','LayoutGrid'];
const out = {};
for (const n of names) out[n] = renderToStaticMarkup(createElement(L[n], { size: 18, strokeWidth: 1.9 }));
writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'icons.js'), `window.ICONS = ${JSON.stringify(out)};\n`);
console.log(Object.keys(out).length, 'ícones');
