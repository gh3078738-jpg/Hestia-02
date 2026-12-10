const nav = (n) => window.S.root.querySelector(`.nv[data-n="${n}"]`);
const k = (t, e, o = {}) => ({ t, el: e, ...o });
const pk = (id, d, s, unit, when, st, tone) => ({ id, cells: [two(d, s), unit, when, pill(st, tone), dots()] });
const PKH = ['Encomenda', 'Unidade', 'Recebida em', 'Situação', ''];
const PKC = '1.7fr 1fr 1.05fr 1.25fr 40px';
const tagOf = (r, p) => `${{ admin: 'Administração', porter: 'Portaria', resident: 'Morador' }[r]} · ${p}`;
const OLD = () => [pk('', 'Pacote — Shopee', 'Retirada por Paulo', 'Bloco A · 403', '03/12 · 18:22', 'Retirada', 'neutral'), pk('', 'Caixa média — Mercado Livre', 'Retirada por Carlos', 'Bloco B · 204', '03/12 · 09:14', 'Retirada', 'neutral'), pk('', 'Envelope — Correios', 'Retirada por Juliana', 'Bloco B · 102', '02/12 · 14:50', 'Retirada', 'neutral')];
const stats = (a) => `<div class="grid4" style="margin-top:16px;grid-template-columns:repeat(3,1fr)">${a.map(([x, y, z]) => `<div class="card mc"><small>${x}</small><b>${y}</b><span>${z}</span></div>`).join('')}</div>`;
const NEW = (cells, id = 'new') => ({ id, cells });
const hidRow = (S, t, id = 'new', h = 66) => { const e = S.content.querySelector(`.tr[data-id="${id}"]`); e.style.height = '0px'; S.insert(e, t, h); S.flash(e, t); return e; };

/* 1 · Encomendas ------------------------------------------------------------------------ */
scene('encomendas', 22, (S) => {
  const dash = S.act({ a: 0, b: 4.0, role: 'porter', nav: 'Painel', crumb: 'Visão geral' },
    `${header('Olá, Roberto.', 'O condomínio em um só olhar.')}
     <div class="grid4">${[['Encomendas', '2', 'aguardando retirada'], ['Visitantes', '1', 'dentro do condomínio'], ['Chamados', '2', 'em aberto ou andamento'], ['Espaços', '3', 'áreas compartilhadas']].map(([a, b, c]) => `<div class="card mc"><small>${a}</small><b>${b}</b><span>${c}</span></div>`).join('')}</div>
     <div class="card" style="padding:18px 20px"><h3 class="serif" style="font-size:21px;margin-bottom:10px">Encomendas aguardando</h3>
       ${[['Envelope Sedex', 'Bloco B · 101'], ['Caixa pequena — Amazon', 'Bloco C · 302']].map(([a, b]) => `<div style="display:flex;justify-content:space-between;padding:12px 0;border-top:1px solid var(--line)"><span><b style="font-weight:600">${a}</b><br><small style="color:var(--muted)">${b}</small></span>${pill('Aguardando retirada', 'amber')}</div>`).join('')}</div>`);
  const p1 = S.act({ a: 3.8, b: 12.2, role: 'porter', nav: 'Encomendas', crumb: 'Operação' },
    `${header('Encomendas', 'Recebimento e retirada de encomendas na portaria.', `<span data-id="open">${btn('Receber encomenda', 'Plus')}</span>`)}
     ${table(PKC, PKH, [NEW(['', '', '', '', ''], 'new'), pk('', 'Envelope — Correios', 'Recebida às 16:40', 'Bloco B · 204', '04/12 · 16:40', 'Aguardando retirada', 'amber'), pk('', 'Caixa pequena — Amazon', 'Recebida às 11:05', 'Bloco C · 302', '04/12 · 11:05', 'Aguardando retirada', 'amber'), pk('', 'Pacote — Shopee', 'Retirada por Paulo', 'Bloco A · 403', '03/12 · 18:22', 'Retirada', 'neutral'), ...OLD().slice(1)])}`);
  const row1 = S.content.querySelector('.tr[data-id="new"]'); row1.innerHTML = `<div>${two('Caixa grande — Loggi', 'Recebida agora')}</div><div>Bloco A · 101</div><div>05/12 · 09:14</div><div>${pill('Aguardando retirada', 'amber')}</div><div>${dots()}</div>`;
  row1.style.height = '0px'; S.insert(row1, 9.9); S.flash(row1, 9.9);
  const d1 = S.dialog({ title: 'Receber encomenda', desc: 'O horário de recebimento é gravado automaticamente. O morador verá a encomenda aguardando retirada.', fields: [{ k: 'd', label: 'Descrição', ph: 'Caixa, envelope, transportadora…' }, { k: 'b', label: 'Bloco', kind: 'select', ph: 'Selecione…', options: ['Bloco A', 'Bloco B'] }, { k: 'u', label: 'Unidade', kind: 'select', ph: 'Selecione…', options: ['101', '102', '403'] }], submit: 'Registrar recebimento' }, 5.3, 9.9);
  S.type(d1.f('d'), 'Caixa grande — Loggi', 6.0, 7.2); S.pick(d1.f('b'), 'Bloco A', 7.5); S.pick(d1.f('u'), '101', 8.45);
  S.toast('Encomenda registrada', 10.0, 11.9);
  const p2 = S.act({ a: 11.9, b: 16.2, role: 'resident', nav: 'Encomendas', crumb: 'Operação' },
    `${header('Encomendas', 'Encomendas recebidas na portaria para as suas unidades.')}
     ${table(PKC, PKH, [{ id: 'mine', cells: [two('Caixa grande — Loggi', 'Recebida agora'), 'Bloco A · 101', '05/12 · 09:14', pill('Aguardando retirada', 'amber'), ''] }, pk('', 'Envelope — Sedex', 'Retirada por Ana', 'Bloco A · 101', '03/12 · 15:02', 'Retirada', 'neutral'), pk('', 'Caixa pequena — Amazon', 'Retirada por Ana', 'Bloco A · 101', '28/11 · 10:30', 'Retirada', 'neutral'), pk('', 'Pacote — Shopee', 'Retirada por Ana', 'Bloco A · 101', '21/11 · 17:45', 'Retirada', 'neutral')])}`);
  S.badge(2, 12.3);
  const p3 = S.act({ a: 15.9, b: 22, role: 'porter', nav: 'Encomendas', crumb: 'Operação' },
    `${header('Encomendas', 'Recebimento e retirada de encomendas na portaria.')}
     ${table(PKC, PKH, [{ id: 'row', cells: [two('Caixa grande — Loggi', 'Recebida agora'), 'Bloco A · 101', '05/12 · 09:14', `<span data-id="st">${pill('Aguardando retirada', 'amber')}</span>`, `<span data-id="dots">${dots()}</span>`] }, pk('', 'Envelope — Correios', 'Recebida às 16:40', 'Bloco B · 204', '04/12 · 16:40', 'Aguardando retirada', 'amber'), pk('', 'Caixa pequena — Amazon', 'Recebida às 11:05', 'Bloco C · 302', '04/12 · 11:05', 'Aguardando retirada', 'amber'), ...OLD().slice(0, 3)])}`);
  const m1 = S.pop(() => p3.q('dots'), `<div data-hi>Marcar como retirada</div><div>Ver detalhes</div>`, 17.3, 18.6);
  const d2 = S.dialog({ title: 'Confirmar retirada?', desc: 'Caixa grande — Loggi será marcada como retirada agora.', fields: [], submit: 'Registrar retirada' }, 18.7, 21.0);
  S.swap(p3.q('st'), pill('Retirada', 'neutral'), 20.5); S.flash(p3.q('row'), 20.5); S.toast('Retirada registrada', 20.6, 22);
  S.go(k(0.2, null, { xy: [830, 620] }), k(3.4, nav('Encomendas'), { click: true }), k(5.0, p1.q('open'), { click: true }), k(6.0, d1.f('d')), k(7.5, d1.f('b')), k(8.45, d1.f('u')), k(9.4, d1.q('submit'), { click: true }),
    k(12.8, p2.q('mine'), { ax: 0.35 }), k(14.9, p2.q('mine'), { ax: 0.4, ay: 0.7 }),
    k(16.8, p3.q('dots'), { click: true }), k(18.1, m1.firstElementChild, { click: true }), k(19.9, d2.q('submit'), { click: true }), k(21.3, null, { xy: [820, 520] }));
  S.cap(0.4, 3.7, tagOf('porter', 'Painel'), 'Cada pessoa entra com o acesso que o condomínio criou.');
  S.cap(4.2, 9.7, tagOf('porter', 'Encomendas'), 'Chegou uma entrega para o apartamento 101: a portaria registra em segundos.');
  S.cap(10.2, 11.8, tagOf('porter', 'Encomendas'), 'O horário é gravado sozinho.');
  S.cap(12.2, 15.8, tagOf('resident', 'Encomendas'), 'O morador vê a encomenda na hora, só as da própria unidade.');
  S.cap(16.3, 21.9, tagOf('porter', 'Encomendas'), 'Quando ele vem buscar, um clique registra a retirada.');
});

/* 2 · Reservas -------------------------------------------------------------------------- */
const RVH = ['Espaço', 'Quando', 'Unidade', 'Situação', ''];
const RVC = '1.5fr 1.35fr 1fr 1.15fr 40px';
const rv = (id, sp, who, when, unit, st, tone) => ({ id, cells: [two(sp, who), when, unit, `<span data-id="${id ? id + '-st' : ''}">${pill(st, tone)}</span>`, `<span data-id="${id ? id + '-dots' : ''}">${dots()}</span>`] });
scene('reservas', 21, (S) => {
  const a = S.act({ a: 0, b: 12.4, role: 'resident', nav: 'Reservas', crumb: 'Operação' },
    `${header('Reservas', 'Espaços compartilhados, horários e responsáveis.', `<span data-id="open">${btn('Nova reserva', 'Plus')}</span>`)}
     ${table(RVC, RVH, [rv('new', 'Salão de festas', 'Ana Beatriz Lima', '19/12 · 18:00 – 21:00', 'Bloco A · 101', 'Pendente', 'amber'), rv('', 'Churrasqueira', 'Mariana Alves', '13/12 · 12:00 – 16:00', 'Bloco B · 101', 'Confirmada', 'green'), rv('', 'Salão de festas', 'Paulo Henrique Dias', '12/12 · 18:00 – 22:00', 'Bloco A · 403', 'Confirmada', 'green'), rv('', 'Quadra esportiva', 'Carlos Rocha', '14/12 · 09:00 – 11:00', 'Bloco B · 204', 'Confirmada', 'green'), rv('', 'Sala de reuniões', 'Fernanda Souza', '15/12 · 14:00 – 15:00', 'Bloco C · 302', 'Cancelada', 'red'), rv('', 'Churrasqueira', 'Juliana Prado', '07/12 · 12:00 – 15:00', 'Bloco B · 102', 'Concluída', 'neutral')])}`);
  const r = a.q('new'); r.style.height = '0px'; S.insert(r, 10.3); S.flash(r, 10.3);
  const d = S.dialog({ title: 'Nova reserva', desc: 'O horário fica bloqueado assim que a reserva é confirmada. Escolha com atenção.', fields: [{ k: 's', label: 'Espaço', kind: 'select', ph: 'Selecione…', options: ['Churrasqueira', 'Salão de festas', 'Quadra esportiva'] }, { k: 'd', label: 'Data', ph: 'dd/mm/aaaa' }, { k: 'i', label: 'Início', ph: '--:--', half: true }, { k: 'f', label: 'Término', ph: '--:--', half: true }], submit: 'Confirmar reserva' }, 2.4, 10.3);
  S.pick(d.f('s'), 'Salão de festas', 3.1); S.type(d.f('d'), '12/12/2026', 4.2, 5.1); S.type(d.f('i'), '18:00', 5.5, 6.0); S.type(d.f('f'), '21:00', 6.3, 6.8);
  S.window(d.q('err'), `<div class="err">${I('TriangleAlert')}Este horário já está reservado para o espaço.</div>`, 7.7, 9.2);
  S.type(d.f('d'), '19/12/2026', 9.0, 9.7, 0.3, true);
  S.toast('Reserva solicitada', 10.4, 12.3);
  const b = S.act({ a: 12.0, b: 21, role: 'admin', nav: 'Reservas', crumb: 'Operação' },
    `${header('Reservas', 'Espaços compartilhados, horários e responsáveis.')}
     ${table(RVC, RVH, [rv('x', 'Salão de festas', 'Ana Beatriz Lima', '19/12 · 18:00 – 21:00', 'Bloco A · 101', 'Pendente', 'amber'), rv('', 'Churrasqueira', 'Mariana Alves', '13/12 · 12:00 – 16:00', 'Bloco B · 101', 'Confirmada', 'green'), rv('', 'Salão de festas', 'Paulo Henrique Dias', '12/12 · 18:00 – 22:00', 'Bloco A · 403', 'Confirmada', 'green'), rv('', 'Quadra esportiva', 'Carlos Rocha', '14/12 · 09:00 – 11:00', 'Bloco B · 204', 'Confirmada', 'green'), rv('', 'Sala de reuniões', 'Fernanda Souza', '15/12 · 14:00 – 15:00', 'Bloco C · 302', 'Cancelada', 'red'), rv('', 'Churrasqueira', 'Juliana Prado', '07/12 · 12:00 – 15:00', 'Bloco B · 102', 'Concluída', 'neutral')])}`);
  const m = S.pop(() => b.q('x-dots'), `<div data-hi>Confirmar reserva</div><div>Cancelar reserva</div>`, 14.6, 16.0);
  S.swap(b.q('x-st'), pill('Confirmada', 'green'), 16.1); S.flash(b.q('x'), 16.1); S.toast('Reserva confirmada', 16.2, 18.4);
  S.go(k(0.3, null, { xy: [830, 640] }), k(2.0, a.q('open'), { click: true }), k(3.0, d.f('s')), k(4.0, d.f('d')), k(5.4, d.f('i')), k(6.2, d.f('f')), k(7.3, d.q('submit'), { click: true }), k(8.7, d.f('d')), k(9.9, d.q('submit'), { click: true }), k(11.2, null, { xy: [780, 560] }),
    k(13.6, b.q('x-dots'), { click: true }), k(15.1, m.firstElementChild, { click: true }), k(17.6, null, { xy: [760, 560] }));
  S.cap(0.4, 4.4, tagOf('resident', 'Reservas'), 'Quer usar o salão de festas? A reserva é feita pelo próprio morador.');
  S.cap(4.8, 9.2, tagOf('resident', 'Reservas'), 'O sistema confere se o horário está livre antes de aceitar.');
  S.cap(9.5, 11.8, tagOf('resident', 'Reservas'), 'Horário livre: a reserva fica pendente.');
  S.cap(12.6, 20.6, tagOf('admin', 'Reservas'), 'A administração confirma, e o horário fica bloqueado para os outros moradores.');
});

/* 3 · Visitantes e veículos ------------------------------------------------------------- */
scene('visitantes', 21, (S) => {
  const VH = ['Visitante', 'Unidade visitada', 'Entrada', 'Situação', '']; const VC = '1.7fr 1.2fr 1.1fr 1.25fr 40px';
  const vr = (id, n, s, u, w, st, tone) => ({ id, cells: [two(n, s), u, w, `<span data-id="${id ? id + '-st' : ''}">${pill(st, tone)}</span>`, `<span data-id="${id ? id + '-dots' : ''}">${dots()}</span>`] });
  const a = S.act({ a: 0, b: 12.4, role: 'porter', nav: 'Visitantes', crumb: 'Operação' },
    `${header('Visitantes', 'Entradas, saídas e prestadores de serviço no condomínio.', `<span data-id="open">${btn('Registrar entrada', 'Plus')}</span>`)}
     ${table(VC, VH, [vr('new', 'Cláudia Menezes', 'Visitante', 'Bloco B · 102', '05/12 · 09:31', 'No condomínio', 'green'), vr('', 'Rafael Nogueira', 'Prestador · Eletricista', 'Bloco C · 302', '04/12 · 14:02', 'No condomínio', 'green'), vr('', 'Helena Barros', 'Visitante', 'Bloco B · 204', '04/12 · 12:30', 'Encerrada', 'neutral'), vr('', 'Tiago Fontes', 'Visitante', 'Bloco A · 403', '03/12 · 20:10', 'Encerrada', 'neutral'), vr('', 'Bianca Leal', 'Prestadora · Diarista', 'Bloco A · 101', '03/12 · 08:05', 'Encerrada', 'neutral'), vr('', 'Otávio Reis', 'Visitante', 'Bloco B · 101', '02/12 · 19:40', 'Encerrada', 'neutral')])}`);
  const r = a.q('new'); r.style.height = '0px'; S.insert(r, 7.0); S.flash(r, 7.0);
  const d = S.dialog({ title: 'Registrar entrada', desc: 'Registre quem está entrando. O horário de entrada é gravado automaticamente.', fields: [{ k: 'n', label: 'Nome', ph: 'Nome do visitante' }, { k: 'b', label: 'Bloco', kind: 'select', ph: 'Selecione…', options: ['Bloco A', 'Bloco B'] }, { k: 'u', label: 'Unidade visitada', kind: 'select', ph: 'Selecione…', options: ['101', '102', '204'] }], submit: 'Registrar entrada' }, 2.2, 7.0);
  S.type(d.f('n'), 'Cláudia Menezes', 2.9, 4.0); S.pick(d.f('b'), 'Bloco B', 4.4); S.pick(d.f('u'), '102', 5.3);
  S.toast('Entrada registrada', 7.1, 8.9);
  const m = S.pop(() => a.q('new-dots'), `<div data-hi>Registrar saída</div><div>Ver detalhes</div>`, 9.3, 10.8);
  S.swap(a.q('new-st'), pill('Encerrada', 'neutral'), 10.9); S.flash(a.q('new'), 10.9); S.toast('Saída registrada', 11.0, 12.5);
  const VEH = ['Placa', 'Veículo', 'Unidade', 'Cadastrado em']; const VEC = '1.2fr 1.6fr 1fr 1.2fr';
  const b = S.act({ a: 12.2, b: 21, role: 'resident', nav: 'Veículos', crumb: 'Operação' },
    `${header('Veículos', 'Os veículos das suas unidades.', `<span data-id="open">${btn('Novo veículo', 'Plus')}</span>`)}
     ${table(VEC, VEH, [{ id: 'nv', cells: [`<span class="plate">BRA2E19</span>`, two('Fiat Argo', 'Vermelho'), 'Bloco A · 101', '05/12/2026'] }, { id: '', cells: [`<span class="plate">QRS1A23</span>`, two('Honda Civic', 'Prata'), 'Bloco A · 101', '10/09/2026'] }])}${stats([['Veículos', '2', 'da sua unidade'], ['Vagas', '2', 'de garagem'], ['Cadastro', 'Hoje', 'última atualização']])}`);
  const nv = b.q('nv'); nv.style.height = '0px'; S.insert(nv, 18.4); S.flash(nv, 18.4);
  const d2 = S.dialog({ title: 'Novo veículo', desc: 'A portaria consulta a placa para liberar a entrada.', fields: [{ k: 'p', label: 'Placa', ph: 'ABC1D23' }, { k: 'm', label: 'Marca', half: true, ph: 'Ex.: Fiat' }, { k: 'o', label: 'Modelo', half: true, ph: 'Ex.: Argo' }, { k: 'c', label: 'Cor', ph: 'Ex.: Vermelho' }], submit: 'Cadastrar veículo' }, 14.0, 18.4);
  S.type(d2.f('p'), 'BRA2E19', 14.6, 15.4); S.type(d2.f('m'), 'Fiat', 15.7, 16.1); S.type(d2.f('o'), 'Argo', 16.3, 16.7); S.type(d2.f('c'), 'Vermelho', 16.9, 17.5);
  S.toast('Veículo cadastrado', 18.5, 20.4);
  S.go(k(0.3, null, { xy: [820, 660] }), k(1.9, a.q('open'), { click: true }), k(2.9, d.f('n')), k(4.4, d.f('b')), k(5.3, d.f('u')), k(6.5, d.q('submit'), { click: true }),
    k(8.9, a.q('new-dots'), { click: true }), k(10.0, m.firstElementChild, { click: true }), k(11.8, null, { xy: [700, 600] }),
    k(13.7, b.q('open'), { click: true }), k(14.6, d2.f('p')), k(15.7, d2.f('m')), k(16.3, d2.f('o')), k(16.9, d2.f('c')), k(17.8, d2.q('submit'), { click: true }), k(19.4, null, { xy: [780, 520] }));
  S.cap(0.4, 4.4, tagOf('porter', 'Visitantes'), 'Quem chega à portaria é registrado: nome e unidade visitada.');
  S.cap(4.8, 8.8, tagOf('porter', 'Visitantes'), 'A hora de entrada é gravada sozinha.');
  S.cap(9.0, 12.2, tagOf('porter', 'Visitantes'), 'Na saída, um clique encerra a visita.');
  S.cap(12.8, 16.6, tagOf('resident', 'Veículos'), 'O morador também cadastra os veículos da própria unidade.');
  S.cap(17.0, 20.6, tagOf('resident', 'Veículos'), 'Com a placa cadastrada, a portaria libera a garagem mais rápido.');
});

/* 4 · Avisos e notificações ------------------------------------------------------------ */
const notice = (id, cat, tone, title, text, meta, extra = '') => `<div class="card notice ${extra}" data-id="${id}">${pill(cat, tone)}<h3>${title}</h3><p>${text}</p><div class="meta">${meta}</div></div>`;
scene('avisos', 24, (S) => {
  const a = S.act({ a: 0, b: 10.8, role: 'admin', nav: 'Avisos', crumb: 'Comunicação' },
    `${header('Avisos', 'Comunicados do condomínio: rascunhos e publicações.', `<span data-id="open">${btn('Novo aviso', 'Plus')}</span>`)}
     ${notice('new', 'Assembleia', 'neutral', 'Assembleia ordinária', 'Sábado, às 19h, no salão de festas. Pauta: orçamento anual e taxa condominial.', 'Publicado agora · Administração Héstia')}
     ${notice('', 'Manutenção', 'amber', 'Manutenção do elevador', 'O elevador do Bloco A ficará parado na sexta, das 9h às 12h, para revisão preventiva.', 'Publicado há 1 dia')}
     ${notice('', 'Convivência', 'blue', 'Regras de uso da churrasqueira', 'Reservas até as 22h. A limpeza do espaço é de responsabilidade do morador.', 'Publicado há 5 dias')}`);
  const n = a.q('new'); n.style.height = '0px'; n.style.paddingTop = n.style.paddingBottom = '0px'; S.fx.push((t) => { const p = easeOut(prog(t, 9.0, 9.6)); n.style.height = 150 * p + 'px'; n.style.padding = `${18 * p}px 20px`; n.style.opacity = clamp(p * 1.5); n.style.marginBottom = 14 * p + 'px'; });
  const d = S.dialog({ title: 'Novo aviso', desc: 'Escreva o comunicado e escolha se já publica ou salva como rascunho.', fields: [{ k: 't', label: 'Título', ph: 'Título do aviso' }, { k: 'c', label: 'Categoria', kind: 'select', ph: 'Selecione…', options: ['Geral', 'Manutenção', 'Assembleia'] }, { k: 'b', label: 'Conteúdo', kind: 'area', ph: 'Escreva o comunicado' }], submit: 'Salvar aviso' }, 2.0, 9.0);
  S.type(d.f('t'), 'Assembleia ordinária', 2.6, 3.8); S.pick(d.f('c'), 'Assembleia', 4.2); S.type(d.f('b'), 'Sábado, às 19h, no salão de festas. Pauta: orçamento anual e taxa condominial.', 5.2, 7.6);
  S.toast('Aviso publicado', 9.1, 10.8);
  const b = S.act({ a: 10.5, b: 16.3, role: 'resident', nav: 'Painel', crumb: 'Visão geral' },
    `${header('Olá, Ana Beatriz.', 'O condomínio em um só olhar.')}
     <div class="card" style="padding:20px 22px"><h3 class="serif" style="font-size:23px;margin-bottom:12px">Avisos recentes</h3>
      ${[['Assembleia', 'neutral', 'Assembleia ordinária', 'Sábado, às 19h, no salão de festas. Pauta: orçamento anual…', 'agora', 'hl'], ['Manutenção', 'amber', 'Manutenção do elevador', 'O elevador do Bloco A ficará parado na sexta, das 9h às 12h…', 'há 1 dia', ''], ['Convivência', 'blue', 'Regras de uso da churrasqueira', 'Reservas até as 22h. A limpeza do espaço é de responsabilidade…', 'há 5 dias', '']].map(([c, tn, t, tx, w, h], i) => `<div ${i === 0 ? 'data-id="n1"' : ''} style="padding:14px 14px;margin:0 -14px;border-top:${i ? 1 : 0}px solid var(--line);border-radius:12px" class="${h}"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-weight:600;font-size:15.5px">${t}</b>${pill(c, tn)}</div><p style="font-size:13.5px;color:var(--ink-soft);margin-top:5px">${tx}</p><small style="color:var(--muted);font-size:12px">Síndico Héstia · ${w}</small></div>`).join('')}</div>
     <div class="grid4" style="margin-top:16px">${[['Reservas', '1', 'pendente'], ['Encomendas', '1', 'aguardando'], ['Veículos', '2', 'cadastrados'], ['Avisos', '3', 'no mural']].map(([x, y, z]) => `<div class="card mc"><small>${x}</small><b>${y}</b><span>${z}</span></div>`).join('')}</div>`);
  S.badge(2, 10.9);
  const c = S.act({ a: 16.0, b: 24, role: 'admin', nav: 'Notificações', crumb: 'Comunicação' },
    `${header('Notificações', 'Avisos diretos para você, com leitura e dispensa por pessoa.', `<span data-id="open">${btn('Nova notificação', 'Plus')}</span>`)}
     ${table('2fr 1.1fr 1fr', ['Notificação', 'Público', 'Enviada'], [{ id: 'nn', cells: [two('Limpeza da caixa d’água', 'Amanhã, das 8h às 12h, sem água no Bloco A.'), 'Moradores', 'agora'] }, { id: '', cells: [two('Reunião do conselho', 'Quinta, às 19h, na sala de reuniões.'), 'Administradores', 'há 2 dias'] }, { id: '', cells: [two('Água desligada hoje', 'Das 14h às 16h, no Bloco B.'), 'Todos', 'há 5 dias'] }, { id: '', cells: [two('Entrega na portaria', 'Há uma encomenda para você.'), 'Moradores', 'há 6 dias'] }])}${stats([['Enviadas', '4', 'neste mês'], ['Lidas', '82%', 'pelos moradores'], ['Dispensadas', '9', 'sem leitura']])}`);
  const nn = c.q('nn'); nn.style.height = '0px'; S.insert(nn, 22.0); S.flash(nn, 22.0);
  const d2 = S.dialog({ title: 'Nova notificação', desc: 'Escolha quem recebe e escreva a mensagem.', fields: [{ k: 't', label: 'Título', ph: 'Título' }, { k: 'm', label: 'Mensagem', kind: 'area', ph: 'Mensagem' }, { k: 'p', label: 'Público', kind: 'select', ph: 'Selecione…', options: ['Todos', 'Somente moradores', 'Somente funcionários'] }], submit: 'Enviar notificação' }, 17.4, 22.0);
  S.type(d2.f('t'), 'Limpeza da caixa d’água', 18.0, 19.2); S.type(d2.f('m'), 'Amanhã, das 8h às 12h, sem água no Bloco A.', 19.5, 20.8); S.pick(d2.f('p'), 'Somente moradores', 21.0 - 0.5);
  S.toast('Notificação enviada', 22.1, 23.8);
  S.go(k(0.3, null, { xy: [820, 640] }), k(1.7, a.q('open'), { click: true }), k(2.6, d.f('t')), k(4.2, d.f('c')), k(5.2, d.f('b')), k(8.4, d.q('submit'), { click: true }),
    k(11.7, document.querySelector('.bell'), { click: true }), k(13.4, b.q('n1'), { ax: 0.45 }), k(15.4, null, { xy: [760, 600] }),
    k(17.0, c.q('open'), { click: true }), k(18.0, d2.f('t')), k(19.5, d2.f('m')), k(20.5, d2.f('p')), k(21.6, d2.q('submit'), { click: true }), k(23.2, null, { xy: [780, 540] }));
  S.cap(0.4, 4.6, tagOf('admin', 'Avisos'), 'A administração escreve um comunicado para o condomínio inteiro.');
  S.cap(5.0, 10.2, tagOf('admin', 'Avisos'), 'Escolhe a categoria, publica, e pronto.');
  S.cap(11.0, 15.8, tagOf('resident', 'Painel'), 'Os moradores recebem o aviso no painel e no sino.');
  S.cap(16.6, 21.0, tagOf('admin', 'Notificações'), 'Para recados rápidos, a notificação vai direto a quem interessa.');
  S.cap(21.2, 23.7, tagOf('admin', 'Notificações'), 'Cada morador lê e dispensa a sua.');
});

/* 5 · Manutenção ----------------------------------------------------------------------- */
scene('manutencao', 20, (S) => {
  const MH = ['Chamado', 'Local', 'Aberto em', 'Situação', '']; const MC = '2fr 1fr 1.05fr 1.2fr 40px';
  const mr = (id, t, s, l, w, st, tone) => ({ id, cells: [two(t, s), l, w, `<span data-id="${id ? id + '-st' : ''}">${pill(st, tone)}</span>`, `<span data-id="${id ? id + '-dots' : ''}">${dots()}</span>`] });
  const rows = (first) => [first, mr('', 'Lâmpada queimada', 'Corredor do 3º andar', 'Bloco B', '03/12 · 08:40', 'Em andamento', 'blue'), mr('', 'Portão da garagem lento', 'Motor precisa de revisão', 'Garagem', '02/12 · 17:15', 'Aberto', 'amber'), mr('', 'Vazamento na cobertura', 'Infiltração perto da caixa d’água', 'Bloco A', '28/11 · 10:02', 'Concluído', 'green'), mr('', 'Porta do hall não fecha', 'Mola precisa de ajuste', 'Bloco C', '25/11 · 15:20', 'Concluído', 'green'), mr('', 'Jardim sem irrigação', 'Temporizador desregulado', 'Área externa', '20/11 · 09:00', 'Concluído', 'green')];
  const a = S.act({ a: 0, b: 9.8, role: 'porter', nav: 'Manutenção', crumb: 'Operação' },
    `${header('Manutenção', 'Chamados, andamento e conclusão dos reparos do condomínio.', `<span data-id="open">${btn('Novo chamado', 'Plus')}</span>`)}
     ${table(MC, MH, rows(mr('new', 'Interfone sem áudio', 'Sem som no interfone da unidade 204.', 'Bloco B', '05/12 · 09:50', 'Aberto', 'amber')))}`);
  const r = a.q('new'); r.style.height = '0px'; S.insert(r, 7.9); S.flash(r, 7.9);
  const d = S.dialog({ title: 'Novo chamado', desc: 'Descreva o problema para a equipe acompanhar.', fields: [{ k: 't', label: 'Título', ph: 'O que aconteceu?' }, { k: 'd', label: 'Descrição', kind: 'area', ph: 'Detalhes do problema' }, { k: 'l', label: 'Local', ph: 'Onde fica?' }], submit: 'Abrir chamado' }, 2.0, 7.9);
  S.type(d.f('t'), 'Interfone sem áudio', 2.6, 3.7); S.type(d.f('d'), 'Sem som no interfone da unidade 204.', 4.0, 5.4); S.type(d.f('l'), 'Bloco B', 5.7, 6.3);
  S.toast('Chamado aberto', 8.0, 9.8);
  const b = S.act({ a: 9.5, b: 20, role: 'admin', nav: 'Manutenção', crumb: 'Operação' },
    `${header('Manutenção', 'Chamados, andamento e conclusão dos reparos do condomínio.')}
     ${table(MC, MH, rows(mr('x', 'Interfone sem áudio', 'Sem som no interfone da unidade 204.', 'Bloco B', '05/12 · 09:50', 'Aberto', 'amber')))}`);
  const m1 = S.pop(() => b.q('x-dots'), `<div data-hi>Iniciar atendimento</div><div>Cancelar chamado</div>`, 10.9, 12.3);
  const m2 = S.pop(() => b.q('x-dots'), `<div data-hi>Concluir chamado</div><div>Cancelar chamado</div>`, 14.4, 15.8);
  S.swap(b.q('x-st'), pill('Em andamento', 'blue'), 12.4); S.flash(b.q('x'), 12.4); S.toast('Atendimento iniciado', 12.5, 14.2);
  S.fx.push((t) => { if (t >= 15.9) { const e = b.q('x-st'); if (e.dataset.h !== 'done') { e.dataset.h = 'done'; e.innerHTML = pill('Concluído', 'green'); } } else if (t >= 12.4) { const e = b.q('x-st'); if (e.dataset.h !== 'prog') { e.dataset.h = 'prog'; e.innerHTML = pill('Em andamento', 'blue'); } } });
  S.flash(b.q('x'), 15.9); S.toast('Chamado concluído', 16.0, 18.0);
  S.go(k(0.3, null, { xy: [820, 660] }), k(1.7, a.q('open'), { click: true }), k(2.6, d.f('t')), k(4.0, d.f('d')), k(5.7, d.f('l')), k(7.0, d.q('submit'), { click: true }), k(9.0, null, { xy: [720, 620] }),
    k(10.6, b.q('x-dots'), { click: true }), k(11.7, m1.firstElementChild, { click: true }), k(13.5, null, { xy: [700, 560] }), k(14.1, b.q('x-dots'), { click: true }), k(15.2, m2.firstElementChild, { click: true }), k(17.2, null, { xy: [740, 580] }));
  S.cap(0.4, 4.2, tagOf('porter', 'Manutenção'), 'Algo quebrou? O reparo vira um chamado.');
  S.cap(4.6, 9.2, tagOf('porter', 'Manutenção'), 'Com título, descrição e o local do problema.');
  S.cap(10.0, 14.0, tagOf('admin', 'Manutenção'), 'A administração acompanha cada etapa do reparo…');
  S.cap(14.3, 19.6, tagOf('admin', 'Manutenção'), '…até o chamado ser concluído.');
});

/* 6 · Cadastros e auditoria ------------------------------------------------------------ */
scene('cadastros', 26, (S) => {
  const RH = ['Morador', 'CPF', 'Unidade', 'Situação']; const RC = '2fr 1.2fr 1.2fr 1fr';
  const mo = (id, n, e, c, u, st, tone) => ({ id, cells: [two(n, e), c, u, pill(st, tone)] });
  const a = S.act({ a: 0, b: 11.4, role: 'admin', nav: 'Moradores', crumb: 'Gestão' },
    `${header('Moradores', 'Cadastros, unidades vinculadas e acesso ao aplicativo.', `<span data-id="open">${btn('Novo morador', 'Plus')}</span>`)}
     ${table(RC, RH, [mo('new', 'Marina Albuquerque', 'marina.albuquerque@email.com', '168.995.350-09', 'Bloco B · 102', 'Ativo', 'green'), mo('', 'Ana Beatriz Lima', 'ana.lima@email.com', '214.557.390-11', 'Bloco A · 101', 'Ativo', 'green'), mo('', 'Carlos Eduardo Rocha', 'carlos.rocha@email.com', '083.941.207-55', 'Bloco B · 204', 'Ativo', 'green'), mo('', 'Fernanda Souza', 'fernanda.souza@email.com', '392.118.640-02', 'Bloco C · 302', 'Ativo', 'green'), mo('', 'Paulo Henrique Dias', 'paulo.dias@email.com', '551.006.873-90', 'Bloco A · 403', 'Ativo', 'green'), mo('', 'Juliana Prado', 'juliana.prado@email.com', '107.332.915-48', 'Bloco B · 102', 'Inativo', 'neutral')])}`);
  const r = a.q('new'); r.style.height = '0px'; S.insert(r, 9.7); S.flash(r, 9.7);
  const d = S.dialog({ title: 'Novo morador', desc: 'Crie o acesso do morador e vincule a unidade onde ele mora.', fields: [{ k: 'n', label: 'Nome completo', ph: 'Nome do morador' }, { k: 'e', label: 'E-mail de acesso', ph: 'nome@email.com' }, { k: 'b', label: 'Bloco', kind: 'select', ph: 'Selecione…', options: ['Bloco A', 'Bloco B'], half: true }, { k: 'u', label: 'Unidade', kind: 'select', ph: 'Selecione…', options: ['101', '102', '204'], half: true }, { k: 'p', label: 'Senha inicial', ph: 'Mínimo de 10 caracteres' }], submit: 'Cadastrar morador' }, 2.0, 9.7);
  S.type(d.f('n'), 'Marina Albuquerque', 2.6, 3.7); S.type(d.f('e'), 'marina.albuquerque@email.com', 4.0, 5.5); S.pick(d.f('b'), 'Bloco B', 5.8); S.pick(d.f('u'), '102', 6.7); S.type(d.f('p'), '••••••••••', 7.6, 8.3);
  S.toast('Morador cadastrado', 9.8, 11.4);
  const STATS = { b: [['Blocos', '3', 'estruturas cadastradas'], ['Unidades', '48', 'no condomínio'], ['Moradores', '126', 'perfis ativos']], u: [['Unidades', '49', 'no condomínio'], ['Ocupadas', '46', 'com moradores'], ['Vagas', '3', 'disponíveis']], e: [['Espaços', '4', 'áreas compartilhadas'], ['Reservas', '12', 'neste mês'], ['Capacidade', '117', 'pessoas no total']] };
  const st = (id, role, nav, crumb, title, desc, head, cols, newCells, olds, a0, b0, btnText) => S.act({ a: a0, b: b0, role, nav, crumb },
    `${header(title, desc, `<span>${btn(btnText, 'Plus')}</span>`)}${table(cols, head, [{ id: 'n', cells: newCells }, ...olds.map((c) => ({ id: '', cells: c }))])}${stats(STATS[id])}`);
  const bl = st('b', 'admin', 'Blocos', 'Gestão', 'Blocos', 'A estrutura física do condomínio começa aqui.', ['Bloco', 'Unidades', 'Situação'], '2fr 1fr 1fr', [two('Bloco C', 'Rua das Acácias, 150'), '0', pill('Ativo', 'green')], [[two('Bloco A', 'Rua das Acácias, 120'), '16', pill('Ativo', 'green')], [two('Bloco B', 'Rua das Acácias, 130'), '16', pill('Ativo', 'green')]], 11.1, 14.4, 'Novo bloco');
  const un = st('u', 'admin', 'Unidades', 'Gestão', 'Unidades', 'Apartamentos, casas e salas vinculados aos blocos.', ['Unidade', 'Ocupação', 'Situação'], '2fr 1fr 1fr', [two('101', 'Bloco C'), pill('Vaga', 'neutral'), pill('Ativo', 'green')], [[two('101', 'Bloco A'), pill('Ocupada', 'green'), pill('Ativo', 'green')], [two('102', 'Bloco B'), pill('Ocupada', 'green'), pill('Ativo', 'green')], [two('204', 'Bloco B'), pill('Ocupada', 'green'), pill('Ativo', 'green')], [two('302', 'Bloco C'), pill('Ocupada', 'green'), pill('Ativo', 'green')]], 14.1, 17.4, 'Nova unidade');
  const es = st('e', 'admin', 'Espaços', 'Gestão', 'Espaços', 'Áreas compartilhadas disponíveis para reserva.', ['Espaço', 'Capacidade', 'Situação'], '2fr 1fr 1fr', [two('Espaço gourmet', 'Cobertura, Bloco B'), '25 pessoas', pill('Ativo', 'green')], [[two('Salão de festas', 'Térreo, Bloco A'), '60 pessoas', pill('Ativo', 'green')], [two('Churrasqueira', 'Área externa'), '20 pessoas', pill('Ativo', 'green')], [two('Quadra esportiva', 'Área externa'), '12 pessoas', pill('Ativo', 'green')]], 17.1, 20.4, 'Novo espaço');
  [[bl, 12.2], [un, 15.2], [es, 18.2]].forEach(([act, t]) => { const row = act.q('n'); row.style.height = '0px'; S.insert(row, t); S.flash(row, t); });
  const au = S.act({ a: 20.1, b: 26, role: 'admin', nav: 'Auditoria', crumb: 'Sistema' },
    `${header('Auditoria', 'Registro imutável das ações administrativas e operacionais do condomínio.')}
     ${table('1.2fr 1.6fr 1.6fr', ['Quando', 'Quem', 'Ação'], [['05/12 · 09:51', 'Administração Héstia', 'espaço · criou'], ['05/12 · 09:49', 'Administração Héstia', 'unidade · criou'], ['05/12 · 09:47', 'Administração Héstia', 'bloco · criou'], ['05/12 · 09:41', 'Administração Héstia', 'morador · criou'], ['05/12 · 09:31', 'Roberto Silva', 'visitante · criou'], ['05/12 · 09:14', 'Roberto Silva', 'encomenda · criou'], ['04/12 · 15:55', 'Ana Beatriz Lima', 'reserva · criou']].map((c, i) => ({ id: 'au' + i, cells: [c[0], `<b>${c[1]}</b>`, c[2]] })))}`);
  for (let i = 0; i < 7; i++) { const row = au.q('au' + i); row.style.height = '0px'; S.insert(row, 21.0 + i * 0.45); }
  S.go(k(0.3, null, { xy: [820, 660] }), k(1.7, a.q('open'), { click: true }), k(2.6, d.f('n')), k(4.0, d.f('e')), k(5.8, d.f('b')), k(6.7, d.f('u')), k(7.6, d.f('p')), k(8.9, d.q('submit'), { click: true }), k(10.4, nav('Blocos'), { click: true }),
    k(13.4, nav('Unidades'), { click: true }), k(16.4, nav('Espaços'), { click: true }), k(19.4, nav('Auditoria'), { click: true }), k(23.5, null, { xy: [760, 600] }));
  S.cap(0.4, 4.4, tagOf('admin', 'Moradores'), 'Ninguém cria conta sozinho: a administração cadastra cada morador.');
  S.cap(4.8, 9.2, tagOf('admin', 'Moradores'), 'Com e-mail de acesso, unidade e uma senha inicial.');
  S.cap(11.6, 19.8, tagOf('admin', 'Estrutura'), 'Blocos, unidades e espaços organizam o condomínio inteiro.');
  S.cap(20.5, 25.6, tagOf('admin', 'Auditoria'), 'E tudo fica registrado: quem fez, o quê e quando.');
});
