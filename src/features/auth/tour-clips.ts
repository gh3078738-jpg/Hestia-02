/* Captions of the phone clips. Generated from public/login/m/captions.json by `pnpm animations:login:mobile`; keep both in step. */

export type TourGroup = 'morador' | 'portaria' | 'admin';

export interface TourClip {
  id: string;
  group: TourGroup;
  seconds: number;
  tag: string;
  title: string;
  body: string;
}

export const TOUR_CLIPS: readonly TourClip[] = [
  {
    id: 'morador-reservas',
    group: 'morador',
    seconds: 13,
    tag: 'Morador · Reservas',
    title: 'Escolha o espaço, o dia e o horário.',
    body: 'A confirmação chega na hora, com aviso no seu celular.',
  },
  {
    id: 'morador-encomendas',
    group: 'morador',
    seconds: 14,
    tag: 'Morador · Encomendas',
    title: 'Avise a portaria e saiba quando chegar.',
    body: 'Você é avisado assim que a encomenda é recebida.',
  },
  {
    id: 'morador-avisos',
    group: 'morador',
    seconds: 14,
    tag: 'Morador · Avisos',
    title: 'Os avisos do condomínio na palma da mão.',
    body: 'Cada aviso novo chega como notificação.',
  },
  {
    id: 'morador-veiculos',
    group: 'morador',
    seconds: 15,
    tag: 'Morador · Veículos',
    title: 'Cadastre seus veículos em segundos.',
    body: 'A portaria reconhece a placa na entrada.',
  },
  {
    id: 'portaria-encomendas',
    group: 'portaria',
    seconds: 14,
    tag: 'Portaria · Encomendas',
    title: 'Receba e entregue encomendas sem papel.',
    body: 'O morador é avisado na hora, e a retirada fica registrada.',
  },
  {
    id: 'portaria-visitantes',
    group: 'portaria',
    seconds: 14,
    tag: 'Portaria · Visitantes',
    title: 'Confira quem está marcado e libere a entrada.',
    body: 'Entradas e saídas ficam registradas.',
  },
  {
    id: 'portaria-veiculos',
    group: 'portaria',
    seconds: 13,
    tag: 'Portaria · Veículos',
    title: 'Digite a placa e veja de quem é o veículo.',
    body: 'Placa desconhecida? Trate como visitante.',
  },
  {
    id: 'portaria-reservas',
    group: 'portaria',
    seconds: 12,
    tag: 'Portaria · Reservas',
    title: 'Saiba o que está reservado hoje.',
    body: 'Veja o dia ou a semana, sem perguntar a ninguém.',
  },
  {
    id: 'admin-moradores',
    group: 'admin',
    seconds: 15,
    tag: 'Administração · Moradores',
    title: 'Quem entra é quem o condomínio cadastra.',
    body: 'Ninguém cria conta sozinho: o acesso nasce aqui.',
  },
  {
    id: 'admin-reservas',
    group: 'admin',
    seconds: 12,
    tag: 'Administração · Reservas',
    title: 'Aprove ou recuse os pedidos de reserva.',
    body: 'O morador é avisado da decisão na hora.',
  },
  {
    id: 'admin-avisos',
    group: 'admin',
    seconds: 14,
    tag: 'Administração · Avisos',
    title: 'Publique um aviso para todos de uma vez.',
    body: 'Escolha a categoria e o aviso chega às notificações.',
  },
  {
    id: 'admin-manutencao',
    group: 'admin',
    seconds: 13,
    tag: 'Administração · Manutenção',
    title: 'Acompanhe cada chamado até o fim.',
    body: 'Quando a situação muda, quem abriu é avisado.',
  },
  {
    id: 'admin-auditoria',
    group: 'admin',
    seconds: 12,
    tag: 'Administração · Auditoria',
    title: 'Tudo o que acontece fica registrado.',
    body: 'Busque no histórico para saber quem fez o quê.',
  },
];
