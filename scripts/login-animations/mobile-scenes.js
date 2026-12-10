/* ---- Morador · Reservas ---- */
SCENES['morador-reservas'] = {
  duration: 13,
  caption: {
    tag: 'Morador · Reservas',
    title: 'Escolha o espaço, o dia e o horário.',
    body: 'A confirmação chega na hora, com aviso no seu celular.',
  },
  build(root) {
    const h = (s) => root.appendChild($(s));
    h(`<div class="abs hdr"></div>`);
    h(`<div class="abs" style="left:14px;top:13px">${LOGO}</div>`);
    h(`<div class="abs serif" style="left:46px;top:13px;font-size:19px;font-weight:600">Héstia</div>`);
    h(`<div class="abs circle" style="left:272px;top:9px;border:1px solid var(--line);background:var(--paper-soft);color:var(--ink-soft)">${I('Bell')}</div>`);
    const badge = h(`<div class="abs" style="left:296px;top:5px;min-width:17px;height:17px;border-radius:9px;background:var(--m700);color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center">1</div>`);
    h(`<div class="abs circle" style="left:312px;top:9px;background:var(--m100);color:var(--m800);font-size:11px;font-weight:700;border:1px solid var(--line)">AB</div>`);
    h(`<div class="abs serif" style="left:14px;top:64px;font-size:28px;font-weight:600;line-height:1.1">Reservas</div>`);
    h(`<div class="abs" style="left:14px;top:100px;font-size:13.5px;color:var(--muted)">Salões e áreas comuns do condomínio.</div>`);
    const newBtn = h(`<div class="abs" style="left:14px;top:126px;width:332px;height:46px;border-radius:13px;background:var(--m800);color:#fff;font-size:15px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:8px">${I('Plus')}Nova reserva</div>`);
    h(`<div class="abs serif" style="left:14px;top:188px;font-size:17px;font-weight:600">Próximas reservas</div>`);
    const cardA = h(`<div class="abs card"><div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:14.5px;font-weight:600">Churrasqueira</span><span class="pill ok">Confirmada</span></div><div style="margin-top:4px;font-size:12.5px;color:var(--muted)">12/12 · 12:00–16:00</div></div>`);
    const cardB = h(`<div class="abs card"><div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:14.5px;font-weight:600">Quadra de tênis</span><span class="pill ok">Confirmada</span></div><div style="margin-top:4px;font-size:12.5px;color:var(--muted)">15/12 · 08:00–09:00</div></div>`);
    const cardN = h(`<div class="abs card" style="border-color:var(--m200)"><div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:14.5px;font-weight:600">Salão de festas</span><span class="pill wait" id="npill">Pendente</span></div><div style="margin-top:4px;font-size:12.5px;color:var(--muted)">09/12 · 18:00–22:00</div></div>`);
    const tabs = [['LayoutDashboard','Painel'],['CalendarDays','Reservas'],['Package','Encomendas'],['LayoutGrid','Menu']];
    h(`<div class="abs" style="left:0;top:476px;width:360px;height:64px;border-top:1px solid var(--line);background:var(--paper-soft);display:flex;padding:0 0">${tabs.map(([ic,l])=>`<div class="tab ${l==='Reservas'?'on':''}"><span class="ic">${I(ic)}</span>${l}</div>`).join('')}</div>`);
    const scrim = h(`<div class="abs" style="inset:0;top:52px;background:rgba(27,38,32,.45)"></div>`);
    const sheet = h(`<div class="abs" style="left:0;top:200px;width:360px;height:340px;border-radius:22px 22px 0 0;background:var(--paper-soft);box-shadow:0 -20px 50px -22px rgba(27,38,32,.5)">
      <div class="abs" style="left:164px;top:8px;width:32px;height:4px;border-radius:2px;background:var(--line-strong)"></div>
      <div class="abs serif" style="left:14px;top:18px;font-size:20px;font-weight:600">Nova reserva</div>
      <div class="abs lbl" style="left:14px;top:56px">Espaço</div>
      <div class="abs chip" id="c0" style="left:14px;top:76px">Salão de festas</div>
      <div class="abs chip" style="left:136px;top:76px">Churrasqueira</div>
      <div class="abs chip" style="left:250px;top:76px">Quadra</div>
      <div class="abs lbl" style="left:14px;top:122px">Dia</div>
      ${[['Seg',7],['Ter',8],['Qua',9],['Qui',10],['Sex',11]].map(([d,n],i)=>`<div class="abs day" id="d${i}" style="left:${14+i*67.6}px;top:142px;width:62px">${d}<b>${n}</b></div>`).join('')}
      <div class="abs lbl" style="left:14px;top:202px">Horário</div>
      <div class="abs" id="tf" style="left:14px;top:222px;width:332px;height:42px;border:1px solid var(--line-strong);border-radius:11px;background:var(--paper-soft);padding:0 14px;display:flex;align-items:center;font-size:14px;color:var(--muted)">Escolha o horário</div>
      <div class="abs" id="go" style="left:14px;top:276px;width:332px;height:46px;border-radius:13px;background:var(--m800);color:#fff;font-size:15px;font-weight:600;display:flex;align-items:center;justify-content:center">Reservar</div>
    </div>`);
    const toast = h(`<div class="abs" id="toast" style="left:14px;top:426px;width:332px;height:44px;border-radius:12px;border:1px solid #bcd4c2;background:#e8f4ec;color:#1f5a35;font-size:13.5px;font-weight:600;display:flex;align-items:center;gap:8px;padding:0 14px;box-shadow:0 12px 28px -14px rgba(0,0,0,.45);z-index:40"><span style="display:flex">${I('CircleCheck')}</span><span id="tt"></span></div>`);
    const touch = h(`<div class="abs" id="touch"></div>`);
    const veil = h(`<div class="abs" style="inset:0;background:var(--paper);z-index:60"></div>`);
    return { badge, newBtn, cardA, cardB, cardN, scrim, sheet, toast, touch, veil };
  },
  update(t, r, q) {
    const D = this.duration;
    r.veil.style.opacity = K(t, [[0, 1], [0.5, 0], [D - 0.6, 0], [D, 1]]);
    // sheet
    const sheetY = K(t, [[1.5, 340], [2.1, 0], [8.0, 0], [8.7, 340]], easeOut);
    r.sheet.style.transform = `translateY(${sheetY}px)`;
    r.scrim.style.opacity = K(t, [[1.5, 0], [2.1, 1], [8.0, 1], [8.7, 0]]);
    r.scrim.style.pointerEvents = 'none';
    r.newBtn.style.transform = `scale(${K(t, [[1.3, 1], [1.4, 0.97], [1.6, 1]])})`;
    // selections
    const sel = (node, on) => { node.style.background = on ? '#294a3f' : ''; node.style.color = on ? '#fff' : ''; node.style.borderColor = on ? '#294a3f' : ''; };
    sel(q('#c0'), at(t, 3.0));
    const d2 = q('#d2'); d2.style.background = at(t, 4.8) ? '#dce9df' : ''; d2.style.borderColor = at(t, 4.8) ? '#294a3f' : '';
    const tf = q('#tf'); tf.textContent = at(t, 6.2) ? '18:00 – 22:00' : 'Escolha o horário';
    tf.style.color = at(t, 6.2) ? '#1b2620' : '#5e6c64'; tf.style.borderColor = at(t, 6.2) ? '#294a3f' : '';
    q('#go').style.transform = `scale(${K(t, [[7.7, 1], [7.8, 0.97], [8.0, 1]])})`;
    // list: new card enters, others move down
    const enter = K(t, [[8.7, 0], [9.4, 1]], easeOut);
    r.cardN.style.top = '212px'; r.cardN.style.opacity = enter; r.cardN.style.transform = `translateY(${(1 - enter) * -10}px)`;
    r.cardA.style.top = `${212 + 72 * enter}px`; r.cardB.style.top = `${284 + 72 * enter}px`;
    const confirmed = at(t, 10.6);
    const np = q('#npill'); np.textContent = confirmed ? 'Confirmada' : 'Pendente'; np.className = `pill ${confirmed ? 'ok' : 'wait'}`;
    r.cardN.style.boxShadow = confirmed && t < 11.4 ? '0 0 0 3px rgba(55,95,76,.25)' : '';
    r.badge.style.opacity = at(t, 10.8) ? 1 : 0;
    // toast
    const msg = t >= 10.8 ? 'Reserva confirmada' : 'Reserva enviada';
    q('#tt').textContent = msg;
    const show = (t >= 8.7 && t < 10.5) || (t >= 10.8 && t < 12.3);
    r.toast.style.opacity = K(t, show ? [[0, 1]] : [[0, 0]]);
    r.toast.style.transform = `translateY(${show ? 0 : 8}px)`;
    // touch
    const P = [[0.5, 300, 320], [1.2, 180, 150], [1.4, 180, 148], [2.6, 70, 292], [3.0, 70, 293], [4.4, 180, 366], [4.8, 180, 366], [5.8, 180, 443], [6.2, 180, 443], [7.4, 180, 500], [7.8, 180, 500], [9.0, 300, 430]];
    const xs = P.map((p) => [p[0], p[1]]), ys = P.map((p) => [p[0], p[2]]);
    r.touch.style.left = `${K(t, xs)}px`; r.touch.style.top = `${K(t, ys)}px`;
    const taps = [1.4, 3.0, 4.8, 6.2, 7.8];
    const press = Math.max(...taps.map((a) => K(t, [[a - 0.12, 0], [a, 1], [a + 0.3, 0]], (x) => x)));
    r.touch.style.transform = `scale(${1 - 0.25 * press})`;
    r.touch.style.opacity = K(t, [[0.5, 0], [0.8, 1], [8.6, 1], [9.3, 0]]);
  },
};


/* ---------- Scenes made with the Phone kit ---------- */
const lerp = (a, b, k) => a + (b - a) * k;
const sheetTitle = (P, s, text) => P.el(s.node, 'left:14px;top:18px;font-size:20px;font-weight:600', text, 'abs serif');
const sectionLabel = (P, g, y, text) => P.el(g, `left:14px;top:${y}px;font-size:17px;font-weight:600`, text, 'abs serif');
const pillOf = (P, text, kind) => P.pillHtml(text, kind);

/* ---- Morador · Encomendas ---- */
SCENES['morador-encomendas'] = {
  duration: 14,
  role: 'resident',
  caption: { tag: 'Morador · Encomendas', title: 'Avise a portaria e saiba quando chegar.', body: 'Você é avisado assim que a encomenda é recebida.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Encomendas', 'Suas encomendas na portaria.');
    const btn = P.btn(g, 'left:14px;top:126px;width:332px', 'Estou esperando uma encomenda', 'ghost', 'Plus');
    sectionLabel(P, g, 188, 'Recentes');
    const old = P.card(g, 212, 'Envelope — Correios', 'Retirada em 02/12 · 10:15', 'Retirada', 'done');
    const fresh = P.card(g, 212, 'Caixa pequena — Amazon', 'Esperada · a portaria foi avisada', 'Esperada', 'info');
    const s = P.sheet(272); sheetTitle(P, s, 'Estou esperando');
    const f1 = P.field(s.node, 56, 'Loja ou remetente'); const f2 = P.field(s.node, 128, 'Descrição');
    P.btn(s.node, 'left:14px;top:208px;width:332px', 'Avisar a portaria');
    return { home, g, btn, old, fresh, s, f1, f2, plan: P.plan('tab', 'Encomendas', 1.2) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    P.press(S.btn, t, 3.0);
    P.sheetAt(t, S.s, [3.1, 3.7, 7.3, 7.9]);
    P.fill(S.f1, P.typed(t, 4.0, 'Amazon', 10), 'Ex.: Mercado Livre', t > 3.8);
    P.fill(S.f2, P.typed(t, 5.0, 'Caixa pequena', 14), 'O que é', t > 4.8);
    const enter = ramp(t, 8.0, 8.6, easeOut);
    S.fresh.style.opacity = enter; S.fresh.style.transform = `translateY(${(1 - enter) * -10}px)`;
    S.old.style.top = `${212 + 72 * enter}px`;
    if (t >= 10.8) { P.setPill(S.fresh, 'Aguardando', 'wait'); S.fresh.querySelector('.m').textContent = 'Recebida agora na portaria'; }
    P.badge.style.opacity = t >= 10.8 ? 1 : 0;
    P.toastAt(t, [[8.0, 9.8, 'Portaria avisada'], [10.8, 12.6, 'Chegou a sua encomenda']]);
    P.touchAt(t, [...S.plan.pts, [2.8, 180, 149], [3.0, 180, 149], [3.9, 180, 365], [4.0, 180, 365], [4.8, 180, 437], [5.0, 180, 437], [6.8, 180, 499], [7.0, 180, 499]],
      [...S.plan.taps, 3.0, 4.0, 5.0, 7.0]);
  },
};

/* ---- Morador · Avisos ---- */
SCENES['morador-avisos'] = {
  duration: 14,
  role: 'resident',
  caption: { tag: 'Morador · Avisos', title: 'Os avisos do condomínio na palma da mão.', body: 'Cada aviso novo chega como notificação.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Avisos', 'Murais do condomínio.');
    const c1 = P.card(g, 128, 'Manutenção programada do elevador', 'Manutenção · há 5 horas', '', 'ok', 70);
    const c2 = P.card(g, 206, 'Assembleia ordinária', 'Assembleia · há 21 horas', '', 'ok', 70);
    const c3 = P.card(g, 284, 'Regras de uso da churrasqueira', 'Convivência · há 4 dias', '', 'ok', 70);
    const fresh = P.card(g, 128, 'Limpeza da caixa d’água', 'Manutenção · agora', 'Novo', 'info', 70);
    const menu = P.menu();
    const d = P.sheet(330);
    P.el(d.node, 'left:14px;top:26px', pillOf(P, 'Manutenção', 'done'));
    P.el(d.node, 'left:14px;top:54px;width:332px;font-size:20px;font-weight:600;line-height:1.2', 'Manutenção programada do elevador', 'abs serif');
    P.el(d.node, 'left:14px;top:120px;width:332px;font-size:14px;line-height:1.5;color:var(--ink-soft)', 'O elevador do Bloco A passará por manutenção preventiva na próxima terça-feira, das 9h às 12h. Pedimos a colaboração de todos e o uso das escadas nesse período.');
    P.el(d.node, 'left:14px;top:236px;font-size:12px;color:var(--muted)', 'Síndico Héstia · há 5 horas');
    P.btn(d.node, 'left:14px;top:264px;width:332px', 'Fechar', 'ghost');
    return { home, g, c1, c2, c3, fresh, menu, d, plan: P.plan('menu', 'Avisos', 1.2, menu) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    P.press(S.c1, t, 5.5);
    P.sheetAt(t, S.d, [5.6, 6.2, 9.6, 10.2]);
    const enter = ramp(t, 11.1, 11.7, easeOut);
    S.fresh.style.opacity = enter; S.fresh.style.transform = `translateY(${(1 - enter) * -10}px)`;
    [S.c1, S.c2, S.c3].forEach((c, i) => { c.style.top = `${128 + i * 78 + 78 * enter}px`; });
    P.badge.style.opacity = t >= 11.0 ? 1 : 0;
    P.toastAt(t, [[11.0, 12.8, 'Novo aviso: limpeza da caixa d’água']]);
    P.touchAt(t, [...S.plan.pts, [5.2, 180, 163], [5.5, 180, 163], [9.2, 180, 493], [9.4, 180, 493]], [...S.plan.taps, 5.5, 9.4]);
  },
};

/* ---- Morador · Veículos ---- */
SCENES['morador-veiculos'] = {
  duration: 15,
  role: 'resident',
  caption: { tag: 'Morador · Veículos', title: 'Cadastre seus veículos em segundos.', body: 'A portaria reconhece a placa na entrada.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Veículos', 'Os veículos da sua unidade.');
    const btn = P.btn(g, 'left:14px;top:126px;width:332px', 'Cadastrar veículo', 'primary', 'Plus');
    sectionLabel(P, g, 188, 'Cadastrados');
    const old = P.card(g, 212, 'Fiat Argo · prata', 'ABC-1D23', 'Ativo', 'ok');
    const fresh = P.card(g, 212, 'VW Polo · preto', 'ABC-4E56', 'Ativo', 'ok');
    const menu = P.menu();
    const s = P.sheet(336); sheetTitle(P, s, 'Novo veículo');
    const f1 = P.field(s.node, 52, 'Placa'); const f2 = P.field(s.node, 124, 'Modelo');
    P.el(s.node, 'left:14px;top:196px', 'Cor', 'abs lbl');
    const chips = [['Prata', 14, 72], ['Preto', 92, 70], ['Branco', 168, 76]].map(([l, x, w]) => P.chip(s.node, `left:${x}px;top:216px;width:${w}px;justify-content:center`, l));
    P.btn(s.node, 'left:14px;top:268px;width:332px', 'Cadastrar');
    return { home, g, btn, old, fresh, menu, s, f1, f2, chips, plan: P.plan('menu', 'Veículos', 1.2, menu) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    P.press(S.btn, t, 4.4);
    P.sheetAt(t, S.s, [4.5, 5.1, 10.8, 11.4]);
    P.fill(S.f1, P.typed(t, 5.8, 'ABC-4E56', 12), 'ABC-1D23', t > 5.6);
    P.fill(S.f2, P.typed(t, 7.0, 'VW Polo', 12), 'Ex.: Fiat Argo', t > 6.8);
    S.chips[1].classList.toggle('sel', t >= 8.8);
    const enter = ramp(t, 11.5, 12.1, easeOut);
    S.fresh.style.opacity = enter; S.fresh.style.transform = `translateY(${(1 - enter) * -10}px)`;
    S.old.style.top = `${212 + 72 * enter}px`;
    P.toastAt(t, [[11.5, 13.3, 'Veículo cadastrado']]);
    // sheet top = 540 - 336 = 204
    P.touchAt(t, [...S.plan.pts, [4.1, 180, 149], [4.4, 180, 149], [5.6, 180, 301], [5.8, 180, 301], [6.8, 180, 373], [7.0, 180, 373], [8.5, 127, 437], [8.8, 127, 437], [10.3, 180, 499], [10.6, 180, 499]],
      [...S.plan.taps, 4.4, 5.8, 7.0, 8.8, 10.6]);
  },
};

/* ---- Portaria · Encomendas ---- */
SCENES['portaria-encomendas'] = {
  duration: 14,
  role: 'staff',
  caption: { tag: 'Portaria · Encomendas', title: 'Receba e entregue encomendas sem papel.', body: 'O morador é avisado na hora, e a retirada fica registrada.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Encomendas', 'Recebimento e retirada na portaria.');
    const btn = P.btn(g, 'left:14px;top:126px;width:332px', 'Receber encomenda', 'primary', 'Plus');
    sectionLabel(P, g, 188, 'Recentes');
    const amazon = P.card(g, 212, 'Caixa pequena — Amazon', 'Bloco C · 302 · recebida em 04/12', 'Aguardando', 'wait');
    const shopee = P.card(g, 284, 'Pacote — Shopee', 'Bloco A · 403 · retirada em 03/12', 'Retirada', 'done');
    const fresh = P.card(g, 212, 'Envelope — Correios', 'Bloco B · 204 · agora', 'Aguardando', 'wait');
    const s = P.sheet(272); sheetTitle(P, s, 'Receber encomenda');
    const f1 = P.field(s.node, 56, 'Unidade'); const f2 = P.field(s.node, 128, 'Descrição');
    P.btn(s.node, 'left:14px;top:208px;width:332px', 'Registrar chegada');
    return { home, g, btn, amazon, shopee, fresh, s, f1, f2, plan: P.plan('tab', 'Encomendas', 1.2) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    P.press(S.btn, t, 3.0);
    P.sheetAt(t, S.s, [3.1, 3.7, 7.3, 7.9]);
    P.fill(S.f1, P.typed(t, 4.0, 'Bloco B · 204', 14), 'Bloco e unidade', t > 3.8);
    P.fill(S.f2, P.typed(t, 5.0, 'Envelope — Correios', 15), 'O que é', t > 4.8);
    const enter = ramp(t, 8.0, 8.6, easeOut);
    S.fresh.style.opacity = enter; S.fresh.style.transform = `translateY(${(1 - enter) * -10}px)`;
    S.amazon.style.top = `${212 + 72 * enter}px`; S.shopee.style.top = `${284 + 72 * enter}px`;
    if (t >= 10.5) { P.setPill(S.amazon, 'Retirada', 'done'); S.amazon.querySelector('.m').textContent = 'Bloco C · 302 · retirada agora'; }
    P.press(S.amazon, t, 10.4);
    P.toastAt(t, [[8.0, 9.8, 'Morador avisado'], [10.5, 12.3, 'Retirada registrada']]);
    P.touchAt(t, [...S.plan.pts, [2.8, 180, 149], [3.0, 180, 149], [3.9, 180, 365], [4.0, 180, 365], [4.8, 180, 437], [5.0, 180, 437], [6.8, 180, 499], [7.0, 180, 499], [10.1, 180, 316], [10.4, 180, 316]],
      [...S.plan.taps, 3.0, 4.0, 5.0, 7.0, 10.4]);
  },
};

/* ---- Portaria · Visitantes ---- */
SCENES['portaria-visitantes'] = {
  duration: 14,
  role: 'staff',
  caption: { tag: 'Portaria · Visitantes', title: 'Confira quem está marcado e libere a entrada.', body: 'Entradas e saídas ficam registradas.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Visitantes', 'Quem entra hoje.');
    sectionLabel(P, g, 128, 'Esperados hoje');
    const carlos = P.card(g, 158, 'Carlos Mendes', 'Bloco A · 101 · visita', 'Esperado', 'info');
    const luz = P.card(g, 230, 'Luz & Cia · eletricista', 'Bloco B · 204 · prestador', 'Esperado', 'info');
    const mk = (title, line, label) => {
      const s = P.sheet(170);
      P.el(s.node, 'left:14px;top:20px;font-size:20px;font-weight:600', title, 'abs serif');
      P.el(s.node, 'left:14px;top:56px;font-size:13.5px;color:var(--ink-soft)', line);
      P.btn(s.node, 'left:14px;top:100px;width:332px', label);
      return s;
    };
    const enterSheet = mk('Carlos Mendes', 'Marcado para hoje · Bloco A · 101', 'Liberar entrada');
    const exitSheet = mk('Carlos Mendes', 'No condomínio desde 14:05', 'Registrar saída');
    return { home, g, carlos, luz, enterSheet, exitSheet, plan: P.plan('tab', 'Visitantes', 1.2) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    P.press(S.carlos, t, 3.2);
    P.sheetAt(t, S.enterSheet, [3.3, 3.9, 5.9, 6.5]);
    P.sheetAt(t, S.exitSheet, [9.0, 9.6, 11.4, 12.0]);
    if (t >= 5.5) { P.setPill(S.carlos, 'No condomínio', 'ok'); }
    if (t >= 11.0) { P.setPill(S.carlos, 'Saiu', 'done'); }
    P.toastAt(t, [[6.6, 8.4, 'Entrada liberada'], [12.0, 13.6, 'Saída registrada']]);
    // sheet top = 540 - 170 = 370; button centre y = 370 + 100 + 23
    P.touchAt(t, [...S.plan.pts, [2.9, 180, 190], [3.2, 180, 190], [5.2, 180, 493], [5.5, 180, 493], [8.7, 180, 190], [9.0, 180, 190], [11.0, 180, 493], [11.3, 180, 493]],
      [...S.plan.taps, 3.2, 5.5, 9.0, 11.3]);
    if (t >= 11.3) { P.setPill(S.carlos, 'Saiu', 'done'); }
  },
};

/* ---- Portaria · Veículos ---- */
SCENES['portaria-veiculos'] = {
  duration: 13,
  role: 'staff',
  caption: { tag: 'Portaria · Veículos', title: 'Digite a placa e veja de quem é o veículo.', body: 'Placa desconhecida? Trate como visitante.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Veículos', 'Consulte pela placa.');
    const box = P.el(g, 'left:14px;top:126px;width:332px;height:46px;border:1px solid var(--line-strong);border-radius:12px;background:var(--paper-soft);padding:0 14px;display:flex;align-items:center;gap:10px;font-size:15px', `<span style="display:flex;color:var(--muted)">${I('Search')}</span><span class="v"></span>`);
    const found = P.card(g, 190, 'Fiat Argo · prata', 'Bloco A · 101 · Ana Beatriz Lima', 'Cadastrado', 'ok', 70);
    const unknown = P.card(g, 190, 'Placa não cadastrada', 'Visitante? Registre em Visitantes.', 'Visitante', 'wait', 70);
    const menu = P.menu();
    return { home, g, box, found, unknown, menu, plan: P.plan('menu', 'Veículos', 1.2, menu) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    const text = t < 8.2 ? P.typed(t, 4.4, 'ABC-1D23', 10) : P.typed(t, 8.6, 'XYZ-9K87', 10);
    const v = S.box.querySelector('.v');
    v.textContent = text || 'Digite a placa';
    v.style.color = text ? 'var(--ink)' : 'var(--muted)';
    S.box.style.borderColor = t > 4.2 ? 'var(--m800)' : '';
    S.found.style.opacity = ramp(t, 5.4, 5.9) * (1 - ramp(t, 8.0, 8.3));
    S.unknown.style.opacity = ramp(t, 9.7, 10.2);
    P.touchAt(t, [...S.plan.pts, [3.9, 180, 149], [4.2, 180, 149], [8.2, 180, 149], [8.4, 180, 149]], [...S.plan.taps, 4.2, 8.4]);
  },
};

/* ---- Portaria · Reservas ---- */
SCENES['portaria-reservas'] = {
  duration: 12,
  role: 'staff',
  caption: { tag: 'Portaria · Reservas', title: 'Saiba o que está reservado hoje.', body: 'Veja o dia ou a semana, sem perguntar a ninguém.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Reservas', 'O que está marcado.');
    const today = P.chip(g, 'left:14px;top:126px;width:70px;justify-content:center', 'Hoje');
    const week = P.chip(g, 'left:92px;top:126px;width:84px;justify-content:center', 'Semana');
    const rows = [
      P.card(g, 178, 'Salão de festas', '18:00–22:00 · Bloco A · 101', 'Confirmada'),
      P.card(g, 250, 'Churrasqueira', '12:00–16:00 · Bloco B · 204', 'Confirmada'),
      P.card(g, 322, 'Quadra de tênis', '10/12 · 08:00–09:00 · Bloco C · 302', 'Confirmada'),
      P.card(g, 394, 'Salão de festas', '12/12 · 19:00–23:00 · Bloco B · 204', 'Confirmada'),
    ];
    const menu = P.menu();
    return { home, g, today, week, rows, menu, plan: P.plan('menu', 'Reservas', 1.2, menu) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    const wk = t >= 6.5;
    S.today.classList.toggle('sel', !wk); S.week.classList.toggle('sel', wk);
    S.rows[2].style.opacity = ramp(t, 6.8, 7.3); S.rows[3].style.opacity = ramp(t, 7.1, 7.6);
    P.press(S.rows[0], t, 4.6);
    P.touchAt(t, [...S.plan.pts, [4.3, 180, 210], [4.6, 180, 210], [6.2, 134, 143], [6.5, 134, 143]], [...S.plan.taps, 4.6, 6.5]);
  },
};

/* ---- Administração · Moradores ---- */
SCENES['admin-moradores'] = {
  duration: 15,
  role: 'admin',
  caption: { tag: 'Administração · Moradores', title: 'Quem entra é quem o condomínio cadastra.', body: 'Ninguém cria conta sozinho: o acesso nasce aqui.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Moradores', 'Quem tem acesso ao condomínio.');
    const btn = P.btn(g, 'left:14px;top:126px;width:332px', 'Novo morador', 'primary', 'Plus');
    sectionLabel(P, g, 188, 'Cadastrados');
    const a = P.card(g, 212, 'Ana Beatriz Lima', 'Bloco A · 101', 'Ativo', 'ok');
    const b = P.card(g, 284, 'Paulo Ribeiro', 'Bloco A · 403', 'Ativo', 'ok');
    const fresh = P.card(g, 212, 'Marina Costa', 'Bloco B · 204', 'Primeiro acesso', 'wait');
    const menu = P.menu();
    const s = P.sheet(332); sheetTitle(P, s, 'Novo morador');
    const f1 = P.field(s.node, 52, 'Nome'); const f2 = P.field(s.node, 124, 'E-mail'); const f3 = P.field(s.node, 196, 'Unidade');
    P.btn(s.node, 'left:14px;top:268px;width:332px', 'Criar acesso');
    return { home, g, btn, a, b, fresh, menu, s, f1, f2, f3, plan: P.plan('menu', 'Moradores', 1.2, menu) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    P.press(S.btn, t, 4.4);
    P.sheetAt(t, S.s, [4.5, 5.1, 10.4, 11.0]);
    P.fill(S.f1, P.typed(t, 5.7, 'Marina Costa', 14), 'Nome completo', t > 5.5);
    P.fill(S.f2, P.typed(t, 7.0, 'marina@email.com', 16), 'nome@email.com', t > 6.8);
    P.fill(S.f3, P.typed(t, 8.4, 'Bloco B · 204', 14), 'Bloco e unidade', t > 8.2);
    const enter = ramp(t, 11.1, 11.7, easeOut);
    S.fresh.style.opacity = enter; S.fresh.style.transform = `translateY(${(1 - enter) * -10}px)`;
    S.a.style.top = `${212 + 72 * enter}px`; S.b.style.top = `${284 + 72 * enter}px`;
    P.toastAt(t, [[11.1, 13.2, 'Acesso criado com senha temporária']]);
    // sheet top = 208; fields at 52/124/196 (+20 +21), button 268 (+23)
    P.touchAt(t, [...S.plan.pts, [4.1, 180, 149], [4.4, 180, 149], [5.5, 180, 301], [5.7, 180, 301], [6.8, 180, 373], [7.0, 180, 373], [8.2, 180, 445], [8.4, 180, 445], [10.1, 180, 499], [10.4, 180, 499]],
      [...S.plan.taps, 4.4, 5.7, 7.0, 8.4, 10.4]);
  },
};

/* ---- Administração · Reservas ---- */
SCENES['admin-reservas'] = {
  duration: 12,
  role: 'admin',
  caption: { tag: 'Administração · Reservas', title: 'Aprove ou recuse os pedidos de reserva.', body: 'O morador é avisado da decisão na hora.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Reservas', 'Aprove ou recuse os pedidos.');
    const mkPending = (y, title, meta) => {
      const c = P.card(g, y, title, meta, 'Pendente', 'wait', 112);
      const ok = P.btn(c, 'left:14px;top:62px;width:150px', 'Aprovar'); ok.style.height = '38px'; ok.style.fontSize = '14px';
      const no = P.btn(c, 'left:172px;top:62px;width:146px', 'Recusar', 'ghost'); no.style.height = '38px'; no.style.fontSize = '14px';
      return { c, ok, no };
    };
    const p1 = mkPending(128, 'Salão de festas', '09/12 · 18:00–22:00 · Bloco A · 101');
    const p2 = mkPending(248, 'Quadra de tênis', '11/12 · 07:00–08:00 · Bloco C · 302');
    const p3 = P.card(g, 368, 'Churrasqueira', '12/12 · 12:00–16:00 · Bloco B · 204', 'Confirmada', 'ok');
    const menu = P.menu();
    return { home, g, p1, p2, p3, menu, plan: P.plan('menu', 'Reservas', 1.2, menu) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    const k1 = ramp(t, 5.6, 6.2), k2 = ramp(t, 9.0, 9.6);
    if (t >= 5.2) P.setPill(S.p1.c, 'Confirmada', 'ok');
    if (t >= 8.6) P.setPill(S.p2.c, 'Recusada', 'bad');
    S.p1.ok.style.opacity = S.p1.no.style.opacity = 1 - ramp(t, 5.2, 5.5);
    S.p2.ok.style.opacity = S.p2.no.style.opacity = 1 - ramp(t, 8.6, 8.9);
    S.p1.c.style.height = `${lerp(112, 64, k1)}px`;
    S.p2.c.style.top = `${lerp(248, 200, k1)}px`; S.p2.c.style.height = `${lerp(112, 64, k2)}px`;
    S.p3.style.top = `${lerp(368, 320, k1) - 48 * k2}px`;
    P.press(S.p1.ok, t, 5.2); P.press(S.p2.no, t, 8.6);
    P.toastAt(t, [[5.4, 7.4, 'Reserva aprovada. Ana foi avisada.'], [8.8, 10.8, 'Pedido recusado. Morador avisado.']]);
    P.touchAt(t, [...S.plan.pts, [4.8, 103, 209], [5.2, 103, 209], [8.2, 259, 281], [8.6, 259, 281]], [...S.plan.taps, 5.2, 8.6]);
  },
};

/* ---- Administração · Avisos ---- */
SCENES['admin-avisos'] = {
  duration: 14,
  role: 'admin',
  caption: { tag: 'Administração · Avisos', title: 'Publique um aviso para todos de uma vez.', body: 'Escolha a categoria e o aviso chega às notificações.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Avisos', 'Murais do condomínio.');
    const btn = P.btn(g, 'left:14px;top:126px;width:332px', 'Novo aviso', 'primary', 'Plus');
    sectionLabel(P, g, 188, 'Publicados');
    const a = P.card(g, 212, 'Assembleia ordinária', 'Assembleia · há 21 horas', '', 'ok');
    const b = P.card(g, 284, 'Regras de uso da churrasqueira', 'Convivência · há 4 dias', '', 'ok');
    const fresh = P.card(g, 212, 'Limpeza da caixa d’água', 'Manutenção · agora', 'Novo', 'info');
    const menu = P.menu();
    const s = P.sheet(350); sheetTitle(P, s, 'Novo aviso');
    const f1 = P.field(s.node, 52, 'Título');
    P.el(s.node, 'left:14px;top:124px', 'Categoria', 'abs lbl');
    const chips = [['Manutenção', 14, 100], ['Assembleia', 120, 92], ['Convivência', 218, 100]].map(([l, x, w]) => P.chip(s.node, `left:${x}px;top:144px;width:${w}px;justify-content:center`, l));
    const f2 = P.field(s.node, 188, 'Mensagem', 64);
    P.btn(s.node, 'left:14px;top:288px;width:332px', 'Publicar');
    return { home, g, btn, a, b, fresh, menu, s, f1, f2, chips, plan: P.plan('menu', 'Avisos', 1.2, menu) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    P.press(S.btn, t, 4.4);
    P.sheetAt(t, S.s, [4.5, 5.1, 11.0, 11.6]);
    P.fill(S.f1, P.typed(t, 5.4, 'Limpeza da caixa d’água', 16), 'Resumo do aviso', t > 5.2);
    S.chips[0].classList.toggle('sel', t >= 6.9);
    P.fill(S.f2, P.typed(t, 7.6, 'Amanhã, das 9h às 12h, não haverá água nos blocos A e B.', 22), 'Escreva o aviso', t > 7.4);
    const enter = ramp(t, 11.7, 12.3, easeOut);
    S.fresh.style.opacity = enter; S.fresh.style.transform = `translateY(${(1 - enter) * -10}px)`;
    S.a.style.top = `${212 + 72 * enter}px`; S.b.style.top = `${284 + 72 * enter}px`;
    P.toastAt(t, [[11.7, 13.5, 'Aviso publicado para todos']]);
    // sheet top = 190
    P.touchAt(t, [...S.plan.pts, [4.1, 180, 149], [4.4, 180, 149], [5.2, 180, 283], [5.4, 180, 283], [6.6, 64, 351], [6.9, 64, 351], [7.4, 180, 410], [7.6, 180, 410], [10.5, 180, 501], [10.8, 180, 501]],
      [...S.plan.taps, 4.4, 5.4, 6.9, 7.6, 10.8]);
  },
};

/* ---- Administração · Manutenção ---- */
SCENES['admin-manutencao'] = {
  duration: 13,
  role: 'admin',
  caption: { tag: 'Administração · Manutenção', title: 'Acompanhe cada chamado até o fim.', body: 'Quando a situação muda, quem abriu é avisado.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Manutenção', 'Chamados dos moradores.');
    [['Abertos', 14, 80, true], ['Em andamento', 100, 112], ['Resolvidos', 218, 96]].forEach(([l, x, w, on]) => { const c = P.chip(g, `left:${x}px;top:126px;width:${w}px;justify-content:center`, l); if (on) c.classList.add('sel'); });
    const c1 = P.card(g, 178, 'Vazamento no hall', 'Bloco C · aberto por Paulo · há 2 h', 'Aberto', 'bad');
    const c2 = P.card(g, 250, 'Lâmpada queimada', 'Garagem · aberto há 1 dia', 'Em andamento', 'wait');
    const c3 = P.card(g, 322, 'Portão da garagem lento', 'Garagem · aberto há 3 dias', 'Aberto', 'bad');
    const menu = P.menu();
    const s = P.sheet(290);
    P.el(s.node, 'left:14px;top:20px;font-size:20px;font-weight:600', 'Vazamento no hall', 'abs serif');
    P.el(s.node, 'left:14px;top:50px;font-size:12.5px;color:var(--muted)', 'Bloco C · aberto por Paulo · há 2 h');
    P.el(s.node, 'left:14px;top:76px;width:332px;font-size:14px;line-height:1.5;color:var(--ink-soft)', 'Há água escorrendo da parede perto do elevador.');
    P.el(s.node, 'left:14px;top:132px', 'Situação', 'abs lbl');
    const chips = [['Aberto', 14, 72], ['Em andamento', 92, 112], ['Resolvido', 210, 92]].map(([l, x, w], i) => { const c = P.chip(s.node, `left:${x}px;top:152px;width:${w}px;justify-content:center`, l); if (i === 0) c.classList.add('sel'); return c; });
    P.btn(s.node, 'left:14px;top:214px;width:332px', 'Salvar');
    return { home, g, c1, c2, c3, menu, s, chips, plan: P.plan('menu', 'Manutenção', 1.2, menu) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    P.press(S.c1, t, 4.6);
    P.sheetAt(t, S.s, [4.7, 5.3, 9.0, 9.6]);
    S.chips[0].classList.toggle('sel', t < 6.8); S.chips[1].classList.toggle('sel', t >= 6.8);
    if (t >= 9.0) P.setPill(S.c1, 'Em andamento', 'wait');
    P.toastAt(t, [[9.7, 11.7, 'Chamado atualizado. Paulo foi avisado.']]);
    // sheet top = 250; chips y = 250+152+17; button y = 250+214+23
    P.touchAt(t, [...S.plan.pts, [4.3, 180, 210], [4.6, 180, 210], [6.5, 148, 419], [6.8, 148, 419], [8.5, 180, 487], [8.8, 180, 487]], [...S.plan.taps, 4.6, 6.8, 8.8]);
  },
};

/* ---- Administração · Auditoria ---- */
SCENES['admin-auditoria'] = {
  duration: 12,
  role: 'admin',
  caption: { tag: 'Administração · Auditoria', title: 'Tudo o que acontece fica registrado.', body: 'Busque no histórico para saber quem fez o quê.' },
  build(P) {
    const home = P.group(); P.dash(home);
    const g = P.group();
    P.head(g, 'Auditoria', 'Tudo o que acontece fica registrado.');
    const box = P.el(g, 'left:14px;top:126px;width:332px;height:46px;border:1px solid var(--line-strong);border-radius:12px;background:var(--paper-soft);padding:0 14px;display:flex;align-items:center;gap:10px;font-size:15px', `<span style="display:flex;color:var(--muted)">${I('Search')}</span><span class="v"></span>`);
    const mk = (title, meta) => P.card(g, 182, title, meta, '', 'ok', 58);
    const fresh = mk('Chamado atualizado', 'Administração · agora'); fresh.style.borderColor = 'var(--m200)';
    const rows = [mk('Aviso publicado', 'Administração · hoje 14:02'), mk('Reserva aprovada', 'Administração · hoje 13:47'), mk('Acesso criado: Marina Costa', 'Administração · hoje 13:20'), mk('Entrada de visitante', 'Portaria · hoje 12:58')];
    const menu = P.menu();
    return { home, g, box, fresh, rows, menu, plan: P.plan('menu', 'Auditoria', 1.2, menu) };
  },
  update(t, P, S) {
    P.go(t, S.plan, S.home, S.g);
    const enter = ramp(t, 5.0, 5.6, easeOut);
    S.fresh.style.opacity = enter; S.fresh.style.transform = `translateY(${(1 - enter) * -10}px)`;
    S.fresh.style.boxShadow = t > 5.2 && t < 6.4 ? '0 0 0 3px rgba(55,95,76,.25)' : '';
    const f = ramp(t, 8.2, 8.8);
    const text = t >= 10.6 ? '' : P.typed(t, 7.4, 'reserva', 10);
    const v = S.box.querySelector('.v');
    v.textContent = text || 'Buscar no histórico';
    v.style.color = text ? 'var(--ink)' : 'var(--muted)';
    S.box.style.borderColor = t > 7.0 && t < 10.6 ? 'var(--m800)' : '';
    const back = ramp(t, 10.6, 11.2);
    S.rows.forEach((r, i) => {
      const base = 182 + 66 * (i + enter);
      const match = i === 1;
      const k = f * (1 - back);
      r.style.top = `${match ? lerp(base, 182, k) : base}px`;
      r.style.opacity = match ? 1 : 1 - k;
    });
    S.fresh.style.opacity = enter * (1 - f * (1 - back));
    P.touchAt(t, [...S.plan.pts, [6.7, 180, 149], [7.0, 180, 149]], [...S.plan.taps, 7.0]);
  },
};
