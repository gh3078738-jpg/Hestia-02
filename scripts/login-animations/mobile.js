/* Phone-sized animations (360x540). Every visual is a pure function of time `t` (seconds), so a clip
   can be rendered frame by frame. Same idea as kit.js, with a phone layout (bottom bar, sheets, touch).
   Scenes live in mobile-scenes.js. */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const easeOut = (x) => 1 - (1 - x) ** 3;
/** Piecewise value over time: keys = [[t, value], ...], eased between neighbours. */
const K = (t, keys, ease = easeIO) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1] = keys[i];
      return v0 + (v1 - v0) * ease(clamp((t - t0) / (t1 - t0)));
    }
  }
  return keys[keys.length - 1][1];
};
const I = (n) => window.ICONS[n];
const $ = (html) => {
  const d = document.createElement('div');
  d.innerHTML = html.trim();
  return d.firstElementChild;
};
const at = (t, a) => t >= a;
/** 0 → 1 inside [a, b]. */
const ramp = (t, a, b, ease = easeIO) => ease(clamp((t - a) / (b - a)));

const LOGO = `<svg width="26" height="26" viewBox="0 0 512 512"><rect width="512" height="512" rx="116" fill="#294A3F"/><path d="M112 380V239c0-81 64-147 144-147s144 66 144 147v141" fill="none" stroke="#F7F4ED" stroke-width="22" stroke-linecap="round"/><path d="M174 380V251c0-47 36-86 82-86s82 39 82 86v129" fill="none" stroke="#F7F4ED" stroke-width="16" stroke-linecap="round" opacity=".6"/><path d="M256 214c15 26 38 44 38 74a38 38 0 0 1-76 0c0-15 7-26 16-36 3 12 9 18 15 19-5-20-3-38 7-57z" fill="#E0A468"/></svg>`;

const SCENES = {};
window.SCENES = SCENES;

const MENU_ICONS = {
  Moradores: 'Users', 'Funcionários': 'UserCog', Blocos: 'Building2', Unidades: 'DoorOpen',
  'Espaços': 'Trees', Reservas: 'CalendarDays', Visitantes: 'UserCheck', Encomendas: 'Package',
  'Manutenção': 'Wrench', 'Veículos': 'Car', Avisos: 'Megaphone', 'Notificações': 'Bell',
  Administradores: 'ShieldCheck', Auditoria: 'ScrollText',
};
const MENUS = {
  resident: [['Gestão', ['Espaços']], ['Operação', ['Reservas', 'Encomendas', 'Veículos']], ['Comunicação', ['Avisos', 'Notificações']]],
  staff: [['Gestão', ['Blocos', 'Unidades', 'Espaços']], ['Operação', ['Reservas', 'Visitantes', 'Encomendas', 'Manutenção', 'Veículos']], ['Comunicação', ['Avisos', 'Notificações']]],
  admin: [['Gestão', ['Moradores', 'Funcionários', 'Blocos', 'Unidades', 'Espaços']], ['Operação', ['Reservas', 'Visitantes', 'Encomendas', 'Manutenção', 'Veículos']], ['Comunicação', ['Avisos', 'Notificações']], ['Sistema', ['Administradores', 'Auditoria']]],
};
const TABS = {
  resident: [['LayoutDashboard', 'Painel'], ['CalendarDays', 'Reservas'], ['Package', 'Encomendas'], ['LayoutGrid', 'Menu']],
  staff: [['LayoutDashboard', 'Painel'], ['UserCheck', 'Visitantes'], ['Package', 'Encomendas'], ['LayoutGrid', 'Menu']],
};
TABS.admin = TABS.staff;
const PILLS = {
  ok: 'background:#dce9df;border-color:#bcd4c2;color:#294a3f',
  wait: 'background:#fffbeb;border-color:#fde68a;color:#92400e',
  info: 'background:#e9eff5;border-color:#c9d6e2;color:#2d4a63',
  done: 'background:#efe9dc;border-color:#ded7c8;color:#43524a',
  bad: 'background:#fbece3;border-color:#e5c9b4;color:#7a4527',
};

class Phone {
  constructor(root, role) {
    this.root = root;
    this.role = role;
    root.innerHTML = '';
    const user = { resident: 'AB', staff: 'RS', admin: 'AH' }[role];
    this.content = this.el(root, 'inset:0;z-index:1');
    const chrome = this.el(root, 'inset:0;z-index:10;pointer-events:none');
    this.el(chrome, 'left:0;top:0;width:360px;height:52px;border-bottom:1px solid var(--line);background:var(--paper)');
    this.el(chrome, 'left:14px;top:13px', LOGO);
    this.el(chrome, 'left:46px;top:13px;font-size:19px;font-weight:600', 'Héstia', 'serif');
    this.el(chrome, 'left:272px;top:9px;border:1px solid var(--line);background:var(--paper-soft);color:var(--ink-soft)', I('Bell'), 'abs circle');
    this.badge = this.el(chrome, 'left:296px;top:5px;min-width:17px;height:17px;border-radius:9px;background:var(--m700);color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;opacity:0', '1');
    this.el(chrome, `left:312px;top:9px;background:var(--m100);color:var(--m800);font-size:11px;font-weight:700;border:1px solid var(--line)`, user, 'abs circle');
    const bar = this.el(chrome, 'left:0;top:476px;width:360px;height:64px;border-top:1px solid var(--line);background:var(--paper-soft);display:flex');
    this.tabEls = {};
    for (const [icon, label] of TABS[role]) {
      const d = document.createElement('div');
      d.className = 'tab';
      d.innerHTML = `<span class="ic">${I(icon)}</span>${label}`;
      bar.appendChild(d);
      this.tabEls[label] = d;
    }
    this.toastEl = this.el(root, 'left:14px;top:426px;width:332px;height:44px;border-radius:12px;border:1px solid #bcd4c2;background:#e8f4ec;color:#1f5a35;font-size:13.5px;font-weight:600;display:flex;align-items:center;gap:8px;padding:0 14px;box-shadow:0 12px 28px -14px rgba(0,0,0,.45);z-index:40;opacity:0',
      `<span style="display:flex">${I('CircleCheck')}</span><span class="tt"></span>`);
    this.touchEl = this.el(root, 'z-index:50;opacity:0', '', '');
    this.touchEl.id = 'touch';
    this.veil = this.el(root, 'inset:0;background:var(--paper);z-index:60');
  }

  el(parent, css, html = '', cls = 'abs') {
    const d = document.createElement('div');
    if (cls) d.className = cls;
    d.style.cssText = css;
    d.innerHTML = html;
    parent.appendChild(d);
    return d;
  }

  q(sel) { return this.root.querySelector(sel); }
  group() { return this.el(this.content, 'inset:0'); }

  /** Page heading: serif title and a muted line under it. */
  head(g, title, sub) {
    this.el(g, 'left:14px;top:64px;font-size:28px;font-weight:600;line-height:1.1', title, 'abs serif');
    this.el(g, 'left:14px;top:100px;font-size:13.5px;color:var(--muted)', sub);
  }

  pillHtml(text, kind) { return `<span class="pill" style="${PILLS[kind]}">${text}</span>`; }

  /** A list card. Returns the node; `.querySelector('.p')` is the pill, `.m` the meta line. */
  card(g, y, title, meta, pill, kind = 'ok', h = 64) {
    const c = this.el(g, `top:${y}px;height:${h}px`,
      `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="t" style="font-size:14.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${title}</span><span class="p">${pill ? this.pillHtml(pill, kind) : ''}</span></div><div class="m" style="margin-top:4px;font-size:12.5px;color:var(--muted)">${meta}</div>`, 'abs card');
    return c;
  }

  setPill(card, text, kind) { card.querySelector('.p').innerHTML = this.pillHtml(text, kind); }

  btn(g, css, label, kind = 'primary', icon = '') {
    const primary = kind === 'primary';
    return this.el(g, `${css};height:46px;border-radius:13px;font-size:15px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:8px;${primary ? 'background:var(--m800);color:#fff' : 'background:var(--paper-soft);color:var(--ink);border:1px solid var(--line-strong)'}`, `${icon ? I(icon) : ''}${label}`);
  }

  chip(parent, css, label) { return this.el(parent, css, label, 'abs chip'); }

  /** Labelled input box; fill() sets its text. */
  field(parent, top, label, h = 42) {
    this.el(parent, `left:14px;top:${top}px`, label, 'abs lbl');
    return this.el(parent, `left:14px;top:${top + 20}px;width:332px;height:${h}px;border:1px solid var(--line-strong);border-radius:11px;background:var(--paper-soft);padding:${h > 42 ? 11 : 0}px 14px;display:flex;align-items:${h > 42 ? 'flex-start' : 'center'};font-size:14px;line-height:1.35`);
  }

  fill(box, text, placeholder, focus = false) {
    box.textContent = text || placeholder;
    box.style.color = text ? 'var(--ink)' : 'var(--muted)';
    box.style.borderColor = focus || text ? 'var(--m800)' : '';
  }

  /** Bottom sheet of height H. Opens/closes with sheetAt. */
  sheet(H, html = '') {
    const scrim = this.el(this.root, 'inset:0;top:52px;background:rgba(27,38,32,.45);z-index:24;opacity:0;pointer-events:none');
    const node = this.el(this.root, `left:0;top:${540 - H}px;width:360px;height:${H}px;border-radius:22px 22px 0 0;background:var(--paper-soft);box-shadow:0 -20px 50px -22px rgba(27,38,32,.5);z-index:25;transform:translateY(${H}px)`,
      `<div class="abs" style="left:164px;top:8px;width:32px;height:4px;border-radius:2px;background:var(--line-strong)"></div>${html}`);
    return { node, scrim, H, top: 540 - H };
  }

  sheetAt(t, s, [o0, o1, c0, c1]) {
    const y = K(t, [[o0, s.H], [o1, 0], [c0, 0], [c1, s.H]], easeOut);
    s.node.style.transform = `translateY(${y}px)`;
    s.scrim.style.opacity = K(t, [[o0, 0], [o1, 1], [c0, 1], [c1, 0]]);
  }

  /** Menu sheet listing the pages of the role, grouped like the real one. */
  menu() {
    const sections = MENUS[this.role];
    const T = 50, G = 6, L = 20, SG = 8;
    let y = 22;
    const pos = {};
    let html = '';
    for (const [name, items] of sections) {
      html += `<div class="abs lbl" style="left:14px;top:${y}px">${name}</div>`;
      y += L;
      const cols = items.length === 2 ? 2 : 3;
      const w = (332 - (cols - 1) * G) / cols;
      items.forEach((label, i) => {
        const x = 14 + (i % cols) * (w + G);
        const yy = y + Math.floor(i / cols) * (T + G);
        pos[label] = { x: x + w / 2, y: yy + T / 2, id: `mt-${label}` };
        html += `<div class="abs mtile" id="mt-${label}" style="left:${x}px;top:${yy}px;width:${w}px;height:${T}px"><span class="mi">${I(MENU_ICONS[label])}</span>${label}</div>`;
      });
      y += Math.ceil(items.length / (items.length === 2 ? 2 : 3)) * (T + G) - G + SG + 6;
    }
    const H = y + 14;
    const s = this.sheet(H, html);
    s.tiles = pos;
    for (const p of Object.values(pos)) p.y += s.top;
    return s;
  }

  tabCenter(label) {
    const i = TABS[this.role].findIndex((x) => x[1] === label);
    return { x: 45 + i * 90, y: 494 };
  }

  setTab(label) {
    for (const [k, node] of Object.entries(this.tabEls)) node.classList.toggle('on', k === label);
  }

  /** Plan for moving from one page to another. `via` is 'tab' or 'menu'. Returns touch points, taps and end time. */
  plan(via, label, T, menu) {
    if (via === 'tab') {
      const c = this.tabCenter(label);
      return { via, label, T, pts: [[T - 0.4, c.x, c.y], [T, c.x, c.y]], taps: [T], end: T + 0.6 };
    }
    const m = this.tabCenter('Menu');
    const tile = menu.tiles[label];
    return { via, label, T, menu, pts: [[T - 0.4, m.x, m.y], [T, m.x, m.y], [T + 1.3, tile.x, tile.y], [T + 1.7, tile.x, tile.y]], taps: [T, T + 1.7], end: T + 2.7 };
  }

  /** Applies a plan at time t: menu sheet, page cross-fade, active tab. */
  go(t, p, from, to) {
    const sw = p.via === 'tab' ? [p.T + 0.1, p.T + 0.5] : [p.T + 2.0, p.T + 2.5];
    const k = ramp(t, sw[0], sw[1]);
    from.style.opacity = 1 - k;
    to.style.opacity = k;
    from.style.pointerEvents = 'none';
    if (p.via === 'menu') {
      this.sheetAt(t, p.menu, [p.T + 0.1, p.T + 0.7, p.T + 2.0, p.T + 2.6]);
      for (const [label, info] of Object.entries(p.menu.tiles)) {
        const n = this.q(`[id="${info.id}"]`);
        const on = label === p.label && t >= p.T + 1.7;
        n.classList.toggle('sel', on);
      }
      this.setTab(t >= p.T + 0.1 ? 'Menu' : 'Painel');
    } else {
      this.setTab(t >= p.T + 0.1 ? p.label : 'Painel');
    }
  }

  /** Starting page of a scene: a small dashboard. */
  dash(g) {
    const name = { resident: 'Ana', staff: 'Roberto', admin: 'Administração' }[this.role];
    this.el(g, 'left:14px;top:64px;font-size:28px;font-weight:600;line-height:1.1', `Olá, ${name}.`, 'abs serif');
    this.el(g, 'left:14px;top:100px;font-size:13.5px;color:var(--muted)', this.role === 'resident' ? 'Sua casa, em ordem.' : 'O condomínio em um só olhar.');
    if (this.role === 'resident') {
      const c = this.card(g, 140, 'Salão de festas', '09/12 · 18:00–22:00', 'Confirmada');
      this.el(g, 'left:14px;top:124px;font-size:12px;font-weight:600;color:var(--muted)', 'Próximas reservas').style.display = 'none';
      return c;
    }
    [['Encomendas', '2', 'aguardando retirada'], ['Visitantes agora', '1', 'dentro do condomínio']].forEach(([l, n, h], i) => {
      this.el(g, `left:${14 + i * 172}px;top:140px;width:160px;height:92px;border:1px solid var(--line);border-radius:14px;background:var(--paper-soft);padding:12px 12px`,
        `<div style="font-size:12px;font-weight:600;color:var(--muted)">${l}</div><div class="serif" style="font-size:30px;font-weight:600;margin-top:4px">${n}</div><div style="font-size:11.5px;color:var(--muted);margin-top:2px">${h}</div>`);
    });
    return null;
  }

  typed(t, t0, str, cps = 15) {
    return str.slice(0, Math.max(0, Math.min(str.length, Math.floor((t - t0) * cps))));
  }

  toastAt(t, wins) {
    const w = wins.find(([a, b]) => t >= a && t < b);
    if (w) this.toastEl.querySelector('.tt').textContent = w[2];
    this.toastEl.style.opacity = w ? ramp(t, w[0], w[0] + 0.25) * (1 - ramp(t, w[1] - 0.25, w[1])) : 0;
    this.toastEl.style.transform = `translateY(${w ? (1 - ramp(t, w[0], w[0] + 0.25)) * 8 : 8}px)`;
  }

  touchAt(t, pts, taps, D) {
    const e = this.touchEl;
    const first = [[pts[0][0] - 0.3, 300, 300], ...pts];
    e.style.left = `${K(t, first.map((p) => [p[0], p[1]]))}px`;
    e.style.top = `${K(t, first.map((p) => [p[0], p[2]]))}px`;
    const press = Math.max(0, ...taps.map((a) => K(t, [[a - 0.12, 0], [a, 1], [a + 0.3, 0]], (x) => x)));
    e.style.transform = `scale(${1 - 0.25 * press})`;
    const last = first[first.length - 1][0];
    e.style.opacity = K(t, [[first[0][0], 0], [first[0][0] + 0.3, 1], [last + 0.3, 1], [last + 0.9, 0]]);
  }

  press(node, t, tap) {
    node.style.transform = `scale(${K(t, [[tap - 0.1, 1], [tap, 0.97], [tap + 0.2, 1]])})`;
  }

  veilAt(t, D) {
    this.veil.style.opacity = K(t, [[0, 1], [0.5, 0], [D - 0.6, 0], [D, 1]]);
  }
}

let cur = null;
let phone = null;
let state = null;
window.load = (id) => {
  const root = document.getElementById('phone');
  cur = SCENES[id];
  if (cur.role) {
    phone = new Phone(root, cur.role);
    state = cur.build(phone);
  } else {
    root.innerHTML = '';
    state = cur.build(root);
  }
  window.seek(0);
  return cur.duration;
};
window.seek = (t) => {
  if (cur.role) {
    cur.update(t, phone, state);
    phone.veilAt(t, cur.duration);
    return;
  }
  const ph = document.getElementById('phone');
  cur.update(t, state, (s) => ph.querySelector(s));
};
