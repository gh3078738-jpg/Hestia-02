/* Small timeline engine: every visual is a pure function of time `t` (seconds), so a clip can be
   rendered frame by frame without jitter. Scenes (scenes.js) describe what happens and when. */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const I = (n) => window.ICONS[n];
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
const pill = (text, tone) => `<span class="pill ${tone}">${text}</span>`;
const btn = (text, icon, cls = '') => `<span class="btn ${cls}">${icon ? I(icon) : ''}${text}</span>`;

const ROLES = {
  admin: { name: 'Administração Héstia', role: 'Super administrador', ini: 'AH', badge: 0 },
  porter: { name: 'Roberto Silva', role: 'Portaria', ini: 'RS', badge: 0 },
  resident: { name: 'Ana Beatriz Lima', role: 'Morador', ini: 'AB', badge: 1 },
};
const NAV = [
  ['Visão geral', [['Painel', 'LayoutDashboard', 'ars']]],
  ['Gestão', [['Moradores', 'Users', 'a'], ['Funcionários', 'UserCog', 'as'], ['Blocos', 'Building2', 'as'], ['Unidades', 'DoorOpen', 'as'], ['Espaços', 'Trees', 'ars']]],
  ['Operação', [['Reservas', 'CalendarDays', 'ars'], ['Visitantes', 'UserCheck', 'as'], ['Encomendas', 'Package', 'ars'], ['Manutenção', 'Wrench', 'as'], ['Veículos', 'Car', 'ars']]],
  ['Comunicação', [['Avisos', 'Megaphone', 'ars'], ['Notificações', 'Bell', 'ars']]],
  ['Sistema', [['Administradores', 'ShieldCheck', 'a'], ['Auditoria', 'ScrollText', 'a']]],
];
const roleKey = { admin: 'a', porter: 's', resident: 'r' };

function table(cols, head, rows) {
  const g = `grid-template-columns:${cols}`;
  return `<div class="card tbl"><div class="th" style="${g}">${head.map((h) => `<span>${h}</span>`).join('')}</div>${rows
    .map((r) => `<div class="tr" data-id="${r.id || ''}" style="${g}">${r.cells.map((c) => `<div>${c}</div>`).join('')}</div>`)
    .join('')}</div>`;
}
const two = (a, b) => `<b>${a}</b>${b ? `<small>${b}</small>` : ''}`;
const dots = () => `<span class="dots">${I('Ellipsis')}</span>`;
const header = (title, desc, action) => `<div class="hd"><div><h1>${title}</h1><p>${desc}</p></div>${action || ''}</div>`;
function dialogHTML({ title, desc, fields, submit }) {
  const f = (x) =>
    `<div class="fld" data-k="${x.k}"><label>${x.label}</label><div class="inp ${x.kind || ''}"><span class="v">${
      x.ph ? `<span class="ph">${x.ph}</span>` : ''
    }</span><i class="caret"></i>${x.kind === 'select' ? I('ChevronDown') : ''}${
      x.kind === 'select' ? `<div class="opts">${x.options.map((o) => `<div>${o}</div>`).join('')}</div>` : ''
    }</div></div>`;
  const body = [];
  for (let i = 0; i < fields.length; i++) {
    if (fields[i].half && fields[i + 1] && fields[i + 1].half) { body.push(`<div class="row2">${f(fields[i])}${f(fields[i + 1])}</div>`); i++; }
    else body.push(f(fields[i]));
  }
  return `<div class="dlg"><h2>${title}</h2><p>${desc}</p>${body.join('')}<div data-id="err"></div><div class="acts">${btn('Cancelar', '', 'ghost')}<span class="btn" data-id="submit">${submit}</span></div></div>`;
}

function Scene(root, duration) {
  const S = { root, duration, fx: [], acts: [], caps: [], cur: [], rect: (e) => { const r = e.getBoundingClientRect(), f = root.getBoundingClientRect(); return { x: r.left - f.left, y: r.top - f.top, w: r.width, h: r.height }; } };
  root.innerHTML = `
    <div class="arc" style="width:520px;height:520px;right:-170px;top:-190px"></div><div class="arc" style="width:330px;height:330px;right:-60px;top:-110px;opacity:.6"></div>
    <div class="arc" style="width:560px;height:560px;left:-260px;bottom:-330px;opacity:.7"></div>
    <div id="win"><aside id="side"><div class="brand"><img src="../../public/hestia-logo.svg"><div><b>Héstia</b><small>Gestão de condomínio</small></div></div>${NAV.map(
      ([g, items]) => `<div class="grp" data-g>${g}</div>${items.map(([n, ic, who]) => `<div class="nv" data-n="${n}" data-who="${who}">${I(ic)}${n}</div>`).join('')}`).join('')}</aside>
      <div id="main"><div id="top"><div id="crumb"></div><div class="who"><div class="bell">${I('Bell')}<i></i></div><div class="chip"><span class="av"></span><div><b></b><small></small></div></div></div></div><div id="content"></div></div></div>
    <div id="cap"><span class="tag"></span><div class="txt"></div></div>
    <div id="cur"><div id="ring"></div><svg width="40" height="40" viewBox="0 0 24 24"><path d="M2 1.5l0 17 4.6-4.1 3 6.6 3-1.4-3-6.4 6.2-.1z" fill="#fff" stroke="#1b2620" stroke-width="1.4" stroke-linejoin="round"/></svg></div>`;
  S.win = root.querySelector('#win'); S.content = root.querySelector('#content');

  S.act = (o, html) => {
    const a = el(`<div class="act">${html}</div>`); S.content.appendChild(a); S.acts.push({ ...o, el: a });
    a.q = (id) => a.querySelector(`[data-id="${id}"]`); return a;
  };
  S.layer = (html, a, b) => { // overlay on the window (dialogs)
    const e = el(html); S.win.appendChild(e); e.q = (id) => e.querySelector(`[data-id="${id}"]`);
    S.fx.push((t) => { e.style.opacity = prog(t, a, a + 0.3) * (1 - prog(t, b - 0.28, b)); });
    return e;
  };
  S.dialog = (o, a, b) => {
    const e = S.layer(`<div class="ov">${dialogHTML(o)}</div>`, a, b);
    e.f = (k) => e.querySelector(`.fld[data-k="${k}"]`); return e;
  };
  S.show = (e, a, b, o = {}) => S.fx.push((t) => { const p = prog(t, a, a + (o.d || 0.35)) * (b ? 1 - prog(t, b - 0.3, b) : 1); e.style.opacity = p; e.style.transform = o.dy ? `translateY(${(1 - easeOut(prog(t, a, a + 0.45))) * o.dy}px)` : ''; });
  S.insert = (row, a, h = 66) => S.fx.push((t) => { const p = easeOut(prog(t, a, a + 0.5)); row.style.height = h * p + 'px'; row.style.opacity = clamp(p * 1.4); row.style.borderBottomWidth = p > 0 ? '1px' : '0'; });
  S.flash = (row, a) => S.fx.push((t) => { const p = 1 - prog(t, a, a + 1.6); row.style.background = p > 0 && t >= a ? `rgba(147,183,158,${0.38 * p})` : ''; });
  S.swap = (e, html, a) => { const orig = e.innerHTML; S.fx.push((t) => { const h = t >= a ? html : orig; if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; } }); };
  S.toast = (text, a, b) => { const e = el(`<div class="toast">${I('CircleCheck')}${text}</div>`); S.win.appendChild(e); S.fx.push((t) => { e.style.opacity = prog(t, a, a + 0.25) * (1 - prog(t, b - 0.3, b)); e.style.transform = `translateX(${(1 - easeOut(prog(t, a, a + 0.4))) * 40}px)`; }); };
  S.badge = (n, a) => S.fx.push((t) => { S.root.querySelector('.bell i').dataset.n = t >= a ? n : ''; });
  S.type = (fld, text, a, b, hold = 0.35, cont = false) => { const v = fld.querySelector('.v'), inp = fld.querySelector('.inp'), c = fld.querySelector('.caret'); const ph = v.innerHTML;
    S.fx.push((t) => { if (cont && t < a - 0.1) return; const p = prog(t, a, b), n = Math.round(text.length * p), on = t >= a - 0.1 && t < b + hold; inp.classList.toggle('focus', on);
      v.innerHTML = t < a ? ph : text.slice(0, n).replace(/ /g, '&nbsp;'); c.style.opacity = on && Math.floor(t * 2.4) % 2 === 0 ? 1 : 0; }); };
  S.pick = (fld, text, a) => { const v = fld.querySelector('.v'), inp = fld.querySelector('.inp'), o = fld.querySelector('.opts'); const ph = v.innerHTML;
    [...o.children].forEach((d) => d.classList.toggle('hi', false));
    S.fx.push((t) => { const open = t >= a && t < a + 0.95; inp.classList.toggle('focus', t >= a && t < a + 1.2); o.style.opacity = open ? prog(t, a, a + 0.15) : 0;
      [...o.children].forEach((d) => d.classList.toggle('hi', t >= a + 0.45 && d.textContent === text)); v.innerHTML = t >= a + 0.95 ? text : ph; }); };
  S.pop = (anchorGet, html, a, b) => { const p = el(`<div class="pop">${html}</div>`); S.win.appendChild(p);
    S.fx.push((t) => { const r = S.rect(anchorGet()), w = S.rect(S.win); p.style.left = r.x - w.x + r.w - 210 + 'px'; p.style.top = r.y - w.y + r.h + 4 + 'px'; p.style.opacity = prog(t, a, a + 0.2) * (1 - prog(t, b - 0.2, b));
      [...p.children].forEach((d) => d.classList.toggle('hi', t >= a + 0.7 && d.dataset.hi !== undefined)); }); return p; };
  S.window = (e, html, a, b) => S.fx.push((t) => { const h = t >= a && t < b ? html : ''; if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; } });
  S.cap = (a, b, tag, text) => S.caps.push({ a, b, tag, text });
  S.go = (...keys) => S.cur.push(...keys);

  S.update = (t) => {
    // chrome (nav, user, breadcrumb) follows the current act
    let cur = S.acts[0]; for (const x of S.acts) if (t >= x.a) cur = x;
    const r = ROLES[cur.role], k = roleKey[cur.role];
    S.root.querySelectorAll('.nv').forEach((n) => { n.classList.toggle('off', !n.dataset.who.includes(k)); n.classList.toggle('on', n.dataset.n === cur.nav); });
    S.root.querySelectorAll('.grp').forEach((g) => { let nx = g.nextElementSibling, any = false; while (nx && nx.classList.contains('nv')) { if (!nx.classList.contains('off')) any = true; nx = nx.nextElementSibling; } g.classList.toggle('off', !any); });
    S.root.querySelector('.chip .av').textContent = r.ini; S.root.querySelector('.chip b').textContent = r.name; S.root.querySelector('.chip small').textContent = r.role;
    S.root.querySelector('#crumb').innerHTML = `HÉSTIA &nbsp;/&nbsp; <b>${cur.crumb}</b>`;
    const bell = S.root.querySelector('.bell i'); const n = r.badge ? (bell.dataset.n || r.badge) : ''; bell.textContent = n; bell.style.display = n ? '' : 'none';
    S.acts.forEach((x, i) => { const last = i === S.acts.length - 1; x.el.style.opacity = prog(t, x.a, x.a + 0.35) * (last ? 1 : 1 - prog(t, x.b - 0.3, x.b)); x.el.style.pointerEvents = 'none'; });
    S.fx.forEach((f) => f(t));
    // captions
    const c = S.caps.find((x) => t >= x.a && t < x.b); const cap = S.root.querySelector('#cap');
    if (c) { const o = prog(t, c.a, c.a + 0.3) * (1 - prog(t, c.b - 0.3, c.b)); cap.style.opacity = o; cap.querySelector('.tag').textContent = c.tag; cap.querySelector('.txt').textContent = c.text; } else cap.style.opacity = 0;
    // cursor
    const cu = S.root.querySelector('#cur'), ring = S.root.querySelector('#ring'), ks = S.cur;
    const pos = (k) => { if (k.xy) return { x: k.xy[0], y: k.xy[1] }; const r2 = S.rect(k.el), ax = k.ax ?? 0.5, ay = k.ay ?? 0.5; return { x: r2.x + r2.w * ax, y: r2.y + r2.h * ay }; };
    if (ks.length) {
      let i = 0; while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
      const a0 = ks[i], a1 = ks[Math.min(i + 1, ks.length - 1)], p0 = pos(a0), p1 = pos(a1);
      const q = t < a0.t ? 0 : a1 === a0 ? 0 : easeIO(prog(t, a0.t + (a0.dwell || 0.18), a1.t));
      const x = p0.x + (p1.x - p0.x) * q, y = p0.y + (p1.y - p0.y) * q;
      let press = 0, rp = 2; for (const k of ks) if (k.click) { const d = t - k.t; if (d > -0.08 && d < 0.14) press = 1; if (d >= 0 && d < 0.6) rp = d / 0.6; }
      cu.style.opacity = prog(t, ks[0].t - 0.2, ks[0].t + 0.2) * (1 - prog(t, S.duration - 0.6, S.duration - 0.2));
      cu.style.transform = `translate(${x}px,${y}px) scale(${press ? 0.88 : 1})`;
      ring.style.opacity = rp < 1 ? 0.9 * (1 - rp) : 0; ring.style.transform = `scale(${0.4 + rp * 1.4})`;
    } else cu.style.opacity = 0;
    // fade the whole frame in/out so loops join smoothly
    S.root.style.opacity = prog(t, 0, 0.5) * (1 - prog(t, S.duration - 0.5, S.duration));
  };
  return S;
}
window.SCENES = {};
window.scene = (id, duration, def) => { window.SCENES[id] = { duration, def }; };
window.load = (id) => { const s = window.SCENES[id]; const root = document.getElementById('frame'); root.innerHTML = ''; window.S = Scene(root, s.duration); s.def(window.S); window.S.update(0); return s.duration; };
window.seek = (t) => window.S.update(t);
