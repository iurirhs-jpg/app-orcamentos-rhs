'use strict';
/* Orçamentos RHS — PWA sem dependências. Dados ficam só no aparelho (localStorage).
   Visual: Opção 4 “Cliente Primeiro” com a Régua milimetrada (escolha de Iuri, 16/12/2026). */

const CHAVE = 'rhs-orcamentos-v1';
const LOGO_PADRAO = 'logo-rhs.png';
const FONTE = '"Plus Jakarta Sans", Helvetica, Arial, sans-serif';
const C = {
  navy: '#07152D', amarelo: '#FDC300', amClaro: '#FFF8E1', amBorda: '#F7DE8A', amDiv: '#F1DC96', amRot: '#7A6320',
  verde: '#1C7C46', verdeSuave: '#E2F3E8', cinza: '#5B6472', texto: '#3D4656', linha: '#ECE6DA', papel: '#FFFDF9', bege: '#F4F1EA', begeTxt: '#6B5B3A',
};

const $ = (s, el = document) => el.querySelector(s);
const brl = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hojeISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const dataBR = iso => iso ? iso.split('-').reverse().join('/') : '';
const dataCurta = iso => { if (!iso) return ''; const d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', ''); };
const dataExtenso = iso => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + (Number(n) || 0)); return d.toISOString().slice(0, 10); };
const diasDesde = iso => iso ? Math.max(0, Math.round((new Date(hojeISO() + 'T12:00:00') - new Date(iso + 'T12:00:00')) / 864e5)) : 0;
const num = o => `${o.data.slice(0, 4)}-${String(o.numero).padStart(3, '0')}`;
const numPDF = o => (o.tipo === 'os' ? 'OS-' : 'RHS-') + num(o);
const validoAte = o => somaDias(o.data, o.validade);
const primeiroNome = s => String(s || '').trim().split(/\s+/)[0] || '';
const iniciais = s => { const p = String(s || '').trim().split(/\s+/).filter(Boolean); return ((p[0]?.[0] || '?') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); };
const STATUS = { rascunho: 'Rascunho', enviado: 'Enviado', aprovado: 'Aprovado', recusado: 'Recusado' };
const PLURAL = { ponto: 'pontos', un: 'un.', visita: 'visitas', m: 'm', h: 'h', conjunto: 'conjuntos', circuito: 'circuitos', 'm²': 'm²' };
const qtdTexto = (q, u = 'un') => {
  q = Number(q) || 0; u = u || 'un';
  const n = q.toLocaleString('pt-BR');
  return `${n} ${q === 1 ? (u === 'un' ? 'un.' : u) : (PLURAL[u] || u)}`;
};

/* Ícones de linha (24×24, traço 2). */
const ICONES = {
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  lua: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.500z"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  escada: '<path d="M8 3 5 21M16 3l3 18M7.500 7h9M6.800 12h10.400M6 17h12"/>', carro: '<path d="M5 16V11l2-5h10l2 5v5M3 11h18v6H3zM6 17v2M18 17v2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  building: '<path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1"/>',
  back: '<path d="m15 18-6-6 6-6"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-4-.9L3 20l1.1-4.6A8.4 8.4 0 0 1 3 11.5 8.6 8.6 0 0 1 12 3a8.6 8.6 0 0 1 9 8.5z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>', eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>', plug: '<path d="M12 22v-5M9 8V2M15 8V2M18 8v5a6 6 0 0 1-12 0V8z"/>',
  drop: '<path d="M12 2.7 6.3 8.3a8 8 0 1 0 11.4 0z"/>', toggle: '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="8" cy="12" r="2"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  ruler: '<path d="M21.3 15.3 8.7 2.7a1 1 0 0 0-1.4 0L2.7 7.3a1 1 0 0 0 0 1.4l12.6 12.6a1 1 0 0 0 1.4 0l4.6-4.6a1 1 0 0 0 0-1.4z"/><path d="m7.5 10.5 2-2M10.5 13.5l2-2M13.5 16.5l2-2"/>',
  clip: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M8.5 12l2 2 4-4M9 17.5h6"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7"/>', alerta: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
  sorri: '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2.5 4 2.5 4-2.5 4-2.5M9 9.5v.5M15 9.5v.5"/>', ajuste: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
  fone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10c0-4 1-7 4-7s2 5-2 7M14 12c4 0 7 1 7 4s-5 2-7-2M12 14c0 4-1 7-4 7s-2-5 2-7M10 12c-4 0-7-1-7-4s5-2 7 2"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n] || ICONES.zap}</svg>`;
function iconeServico(nome) {
  const n = String(nome || '').toLowerCase();
  if (/tomada|plug/.test(n)) return 'plug';
  if (/chuveiro|resist/.test(n)) return 'drop';
  if (/disjuntor|\bdr\b|dps|quadro/.test(n)) return 'toggle';
  if (/ventilador/.test(n)) return 'fan';
  if (/luz|lumin|led|lustre|arandela|spot|balizador|l[âa]mpada|ilumina/.test(n)) return 'bulb';
  if (/fia[çc][ãa]o|fio|cabo|passagem/.test(n)) return 'ruler';
  if (/visita|diagn/.test(n)) return 'eye';
  if (/manuten|emenda|reparo|conserto|contato|curto/.test(n)) return 'ajuste';
  return 'zap';
}

const CATALOGO_PADRAO = [
  ['Visita técnica / diagnóstico', 'visita'],
  ['Instalação de ponto de tomada', 'ponto'],
  ['Instalação de ponto de tomada tripla', 'ponto'],
  ['Troca de tomada ou interruptor', 'un'],
  ['Instalação de interruptor', 'ponto'],
  ['Instalação de ponto de luz', 'ponto'],
  ['Instalação de luminária / lustre', 'un'],
  ['Instalação de arandela', 'un'],
  ['Instalação de spot / balizador de jardim', 'un'],
  ['Instalação de fita de LED', 'm'],
  ['Instalação de ventilador de teto', 'un'],
  ['Instalação de chuveiro elétrico', 'un'],
  ['Troca de resistência de chuveiro', 'un'],
  ['Instalação ou troca de disjuntor', 'un'],
  ['Instalação de DR / DPS', 'un'],
  ['Montagem de quadro de distribuição', 'un'],
  ['Passagem de fiação', 'm'],
  ['Manutenção elétrica', 'h'],
  ['Refazer emenda elétrica', 'un'],
  ['Correção de mau contato', 'ponto'],
  ['Reparo de curto ou fuga elétrica', 'un'],
  ['Revisão com reaperto do quadro', 'un'],
  ['Troca de fiação danificada', 'm'],
];
const CATEGORIAS = ['Tomadas e interruptores', 'Iluminação', 'Chuveiro e ventilador', 'Quadro e disjuntores', 'Fiação', 'Manutenção elétrica', 'Visita técnica', 'Outros'];
const simples = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function categoriaDe(nome) {
  const n = simples(nome);
  if (/visita|diagnostico/.test(n)) return 'Visita técnica';
  if (/manuten|emenda|mau contato|curto|fuga/.test(n)) return 'Manutenção elétrica';
  if (/quadro|disjuntor|\bdr\b|\bidr\b|\bdps\b|padrao de entrada/.test(n)) return 'Quadro e disjuntores';
  if (/chuveiro|resistencia|ventilador|torneira|aquecedor|ar.condicionado|exaustor/.test(n)) return 'Chuveiro e ventilador';
  if (/tomada|interruptor/.test(n)) return 'Tomadas e interruptores';
  if (/\bluz\b|lumin|lustre|arandela|spot|balizador|\bled\b|lampada|ilumina|refletor|plafon|pendente|sensor de presenca/.test(n)) return 'Iluminação';
  if (/fiacao|\bfios?\b|\bcabos?\b|cabeamento|passagem|eletroduto|conduite|tubulacao/.test(n)) return 'Fiação';
  if (/reparo|conserto|correcao|revisao/.test(n)) return 'Manutenção elétrica';
  return 'Outros';
}
/* Uma vez por versão, em catálogo já salvo. 1: soma os serviços de manutenção que faltam.
   2: passa para as oito categorias da opção A. O que estava em Manutenção e o nome não explica continua lá. */
function categorizar(b) {
  const v = b.catVersao || 0;
  if (v >= 2) return;
  if (v < 1) {
    const tem = new Set(b.catalogo.map(c => simples(c.nome)));
    CATALOGO_PADRAO.slice(-6).forEach(([nome, unidade]) => { if (!tem.has(simples(nome))) b.catalogo.push({ id: uid(), nome, unidade, preco: 0 }); });
  }
  b.catalogo.forEach(c => { const k = categoriaDe(c.nome); c.cat = k === 'Outros' && c.cat === 'Manutenção elétrica' ? c.cat : k; c.id ||= uid(); });
  b.catVersao = 2;
}
// Condições do orçamento RHS-2026-001, usadas como padrão.
const OBS_PADRAO = [
  'O orçamento considera a infraestrutura elétrica existente em condições adequadas. Passagem de novos cabos, criação de circuito, adaptações ou reparos adicionais não estão inclusos e poderão ser avaliados e orçados separadamente.',
  'Data e horário da execução serão combinados previamente.',
].join('\n');

// Mensagens prontas do WhatsApp. Editáveis em Empresa; em branco, vale o texto daqui.
const MSGS_PADRAO = {
  msgOrc: 'Olá, {nome}! Segue o seu orçamento da {empresa}: {total}, válido até {validade}. Para aprovar, é só responder SIM aqui.',
  msgLembrete: 'Olá, {nome}! Passando para saber se conseguiu ver o orçamento de {total}. Para aprovar, é só responder SIM. Qualquer dúvida, estou à disposição.',
  msgOSAgenda: 'Olá, {nome}! Segue a ordem de serviço {numero} da {empresa}. Agendamento: {quando}. Qualquer mudança, é só me avisar por aqui.',
  msgOSFim: 'Olá, {nome}! Serviço concluído. Segue a ordem de serviço {numero} da {empresa}. Obrigado pela preferência!',
  msgPos1: 'Olá, {nome}! Aqui é da {empresa}. Passando para saber se ficou tudo certo com o serviço do dia {dia}. Se notar qualquer coisa, é só me chamar.',
  msgPos30: 'Olá, {nome}! Aqui é da {empresa}. Já faz um mês do serviço do dia {dia}. Continua tudo funcionando bem?',
  msgPosGarantia: 'Olá, {nome}! Aqui é da {empresa}. A garantia do serviço vai até {garantia}. Está tudo funcionando? Se precisar, dou uma olhada.',
  msgPosAno: 'Olá, {nome}! Aqui é da {empresa}. Faz um ano do serviço do dia {dia}. Quer agendar uma revisão da instalação?',
  msgPosAvulso: 'Olá, {nome}! Aqui é da {empresa}. Passando para saber se está tudo certo na parte elétrica por aí.',
  msgPosProblema: 'Olá, {nome}! Obrigado por avisar. Vou até aí verificar. Qual o melhor horário para você?',
  msgPosIndica: 'Que bom, {nome}! Se conhecer alguém que precise de eletricista, pode passar o meu contato. Obrigado pela confiança!',
};
const ROTULOS_MSG = { msgOrc: 'Ao enviar o orçamento', msgLembrete: 'Ao lembrar do orçamento', msgOSAgenda: 'Ao enviar o agendamento da OS', msgOSFim: 'Ao enviar a OS concluída' };

// Adicionais de dificuldade. Começam sem valor: quem diz quanto aumenta é o usuário.
const ADICIONAIS_PADRAO = [
  { id: 'noite', nome: 'Noite', icone: 'lua', desc: 'Depois do horário comercial', tipo: 'pct', v: 0 },
  { id: 'folga', nome: 'Fim de semana ou feriado', icone: 'cal', desc: 'Sábado, domingo ou feriado', tipo: 'pct', v: 0 },
  { id: 'altura', nome: 'Altura ou difícil acesso', icone: 'escada', desc: 'Escada alta, forro, telhado', tipo: 'pct', v: 0 },
  { id: 'fora', nome: 'Fora da cidade', icone: 'carro', desc: 'Deslocamento', tipo: 'valor', v: 0 },
];
function configPadrao() {
  return { nome: 'RHS Soluções Elétricas', responsavel: '', telefone: '', email: '', cnpj: '', regiao: 'Itapema e região', instagram: '@rhseletrica', logo: null, validade: 7, pagamento: '', obs: OBS_PADRAO, whats: 'business', pos1: true, pos30: true, posGarantia: true, posAno: false, adicionais: ADICIONAIS_PADRAO.map(a => ({ ...a })), precosPecas: {}, redeQuadro: '220', ...MSGS_PADRAO };
}
function bancoNovo() {
  return {
    config: configPadrao(),
    catalogo: CATALOGO_PADRAO.map(([nome, unidade]) => ({ id: uid(), nome, unidade, preco: 0 })),
    orcamentos: [],
    seq: 1,
  };
}

let db;
try { db = JSON.parse(localStorage.getItem(CHAVE)); } catch { db = null; }
if (!db || !db.config) db = bancoNovo();
const completar = b => { b.config = { ...configPadrao(), ...b.config }; b.ordens ||= []; b.seqOS ||= 1; b.retornos ||= []; b.fichas ||= []; b.catalogo ||= []; categorizar(b); return b; };
completar(db);
const salvar = () => {
  try { localStorage.setItem(CHAVE, JSON.stringify(db)); }
  catch { aviso('Não deu para salvar no aparelho (memória cheia?)'); }
};

let tela = 'lista', atualId = null, filtro = '', etapa = 1;

function aviso(msg) {
  const a = $('#aviso'); a.textContent = msg; a.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => (a.hidden = true), 2400);
}

function totais(o) {
  const soma = l => l.reduce((s, i) => s + (Number(i.qtd) || 0) * (Number(i.preco) || 0), 0);
  const serv = soma(o.servicos), mat = soma(o.materiais);
  // Porcentagem conta só sobre a mão de obra; uma não incide sobre a outra.
  const adics = (o.adicionais || []).map(a => ({ ...a, valor: Math.round((a.tipo === 'pct' ? serv * (Number(a.v) || 0) / 100 : Number(a.v) || 0) * 100) / 100 }));
  const adic = adics.reduce((s, a) => s + a.valor, 0), sub = serv + adic + mat;
  let desc = o.desconto.tipo === 'pct' ? sub * (Number(o.desconto.v) || 0) / 100 : (Number(o.desconto.v) || 0);
  desc = Math.min(Math.max(desc, 0), sub);
  return { serv, mat, adic, adics, sub, desc, total: sub - desc };
}

function novoOrcamento() {
  const o = {
    id: uid(), numero: db.seq++, data: hojeISO(), status: 'rascunho',
    cliente: { nome: '', telefone: '', endereco: '', cidade: '' },
    servicos: [], materiais: [], adicionais: [], mostrarAdic: true, fotos: [], quadro: null,
    desconto: { tipo: 'valor', v: 0 },
    prazo: '', validade: db.config.validade || 7,
    pagamento: db.config.pagamento || '', obs: db.config.obs || '',
  };
  db.orcamentos.unshift(o); salvar();
  return o;
}
const achar = id => db.orcamentos.find(o => o.id === id) || db.ordens.find(o => o.id === id);
const ordemDe = o => db.ordens.find(x => x.orcamentoId === o.id);

function preencher(chave, o, extra) {
  const v = {
    empresa: db.config.nome || 'RHS', total: brl(totais(o).total), numero: numPDF(o),
    validade: o.tipo === 'os' ? '' : dataBR(validoAte(o)).slice(0, 5), quando: o.agendaData ? agendaTexto(o) : 'data a combinar', ...extra,
  };
  const nome = primeiroNome(o.cliente.nome), modelo = String(db.config[chave] || '').trim() || MSGS_PADRAO[chave];
  return modelo.replace(/,?[ ]?\{nome\}/g, m => nome ? m.replace('{nome}', () => nome) : '').replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
}
const mensagemPadrao = o => preencher(o.tipo !== 'os' ? 'msgOrc' : o.status === 'concluida' ? 'msgOSFim' : 'msgOSAgenda', o);
const foneWhats = t => { let d = String(t || '').replace(/\D/g, ''); if (d.length === 10 || d.length === 11) d = '55' + d; return d; };
/* Abre a conversa do cliente já com o texto. No Android dá para escolher o aplicativo (Business ou comum);
   se ele não estiver instalado, o Chrome cai no link wa.me. */
function linkConversa(tel, texto) {
  const web = linkWhats(tel, texto);
  const fone = foneWhats(tel), pacote = db.config.whats === 'comum' ? 'com.whatsapp' : 'com.whatsapp.w4b';
  return `intent://send?${fone ? `phone=${fone}&` : ''}text=${encodeURIComponent(texto)}#Intent;scheme=whatsapp;package=${pacote};S.browser_fallback_url=${encodeURIComponent(web)};end`;
}
function abrirWhats(tel, texto) {
  if (/Android/i.test(navigator.userAgent)) location.href = linkConversa(tel, texto);
  else window.open(linkWhats(tel, texto), '_blank');
}
const linkWhats = (tel, texto) => `https://wa.me/${foneWhats(tel)}?text=${encodeURIComponent(texto)}`;

/* ---------- navegação ---------- */
function ir(t, id) {
  if (t === 'novo') { atualId = novoOrcamento().id; t = 'editar'; etapa = 1; }
  else if (id) { atualId = id; const o = achar(id); etapa = o && o.status !== 'rascunho' ? 4 : (o && (o.servicos.length || o.materiais.length) ? 2 : 1); }
  tela = t;
  if (location.hash !== '#' + t) history.pushState(null, '', '#' + t);
  render();
  window.scrollTo(0, 0);
}
window.addEventListener('popstate', () => {
  if (voltaCatalogo()) return;
  const t = location.hash.slice(1) || 'lista';
  const at = achar(atualId);
  if (['clientes', 'cliente', 'retorno', 'pos'].includes(t)) { tela = (t === 'cliente' && !acharCliente(cliChave)) || (t === 'retorno' && !db.retornos.some(r => r.id === retId)) ? 'clientes' : t; fecharModal(); return render(); }
  if (t === 'precos') { tela = catPreco ? 'precos' : 'catalogo'; fecharModal(); return render(); }
  tela = (['editar', 'quadro'].includes(t) && (!at || at.tipo === 'os')) ? 'lista' : (t === 'os' && at?.tipo !== 'os') ? 'ordens' : (['lista', 'editar', 'quadro', 'ordens', 'os', 'catalogo', 'adicionais', 'config'].includes(t) ? t : 'lista');
  fecharModal(); render();
});

function render() {
  const app = $('#app');
  const nav = $('#nav');
  const editando = ['editar', 'quadro', 'os', 'retorno'].includes(tela), aba = tela === 'cliente' || tela === 'pos' ? 'clientes' : tela === 'precos' || tela === 'adicionais' ? 'catalogo' : tela;
  nav.hidden = editando;
  document.body.classList.toggle('sem-nav', editando);
  nav.querySelectorAll('button').forEach(b => {
    b.classList.toggle('on', b.dataset.ir === aba);
    b.querySelector('.ib').innerHTML = ic({ lista: 'file', ordens: 'clip', clientes: 'user', catalogo: 'zap', config: 'building' }[b.dataset.ir]);
  });
  const tarefas = tarefasRetorno();
  if (tarefas) $('[data-ir="clientes"] .ib', nav).insertAdjacentHTML('beforeend', `<em class="bd">${tarefas}</em>`);
  if (tela === 'editar') { const o = achar(atualId); if (!o) return ir('lista'); app.innerHTML = vEditar(o); if (etapa === 3) mostrarFotos(); if (etapa === 4) miniatura(o); }
  else if (tela === 'quadro') { const o = achar(atualId); if (!o) return ir('lista'); app.innerHTML = vQuadro(o); }
  else if (tela === 'os') { app.innerHTML = vOS(achar(atualId)); prepararAssinatura(); }
  else if (tela === 'ordens') app.innerHTML = vOrdens();
  else if (tela === 'clientes') app.innerHTML = vClientes();
  else if (tela === 'cliente') { const c = acharCliente(cliChave); if (!c) return ir('clientes'); app.innerHTML = vCliente(c); }
  else if (tela === 'retorno') app.innerHTML = vRetorno(db.retornos.find(r => r.id === retId));
  else if (tela === 'pos') app.innerHTML = vPos();
  else if (tela === 'catalogo') app.innerHTML = vCatalogo();
  else if (tela === 'precos') app.innerHTML = vPrecos();
  else if (tela === 'adicionais') app.innerHTML = vAdicionais();
  else if (tela === 'config') app.innerHTML = vConfig();
  else app.innerHTML = vLista();
  if (tela === 'quadro') qdDepois(); else document.body.style.paddingBottom = '';
}

/* ---------- telas ---------- */
function saudacao() {
  const h = new Date().getHours();
  const s = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const n = primeiroNome(db.config.responsavel);
  return n ? `${s}, ${n}` : s;
}
function cartao(o) {
  const t = totais(o);
  const sub = o.status === 'enviado' && o.enviadoEm ? 'Enviado ' + (diasDesde(o.enviadoEm) === 0 ? 'hoje' : diasDesde(o.enviadoEm) === 1 ? 'ontem' : 'em ' + dataCurta(o.enviadoEm))
    : (o.data === hojeISO() ? 'Hoje' : dataCurta(o.data)) + ' · ' + numPDF(o);
  const dias = diasDesde(o.enviadoEm);
  return `<div class="card sh">
    <button class="row" data-abrir="${o.id}" style="all:unset;display:flex;align-items:center;gap:12px;cursor:pointer">
      <span class="ava ${o.status}">${esc(iniciais(o.cliente.nome))}</span>
      <span class="md"><b>${esc(o.cliente.nome || 'Sem cliente')}</b><small>${sub}</small></span>
      <span class="rt"><b>${brl(t.total)}</b>${o.status === 'enviado' ? '' : `<span class="pill ${o.status}">${o.status === 'aprovado' ? ic('check') : o.status === 'rascunho' ? ic('edit') : ''}${STATUS[o.status]}</span>`}</span>
    </button>
    ${o.status === 'enviado' ? `<div class="lembrar">${ic('clock')}${dias ? `Sem resposta há ${dias} dia${dias > 1 ? 's' : ''}` : 'Aguardando resposta'}<button class="bt" data-lembrar="${o.id}">${ic('chat')}Lembrar</button></div>` : ''}
    ${o.status === 'aprovado' && !ordemDe(o) ? `<div class="lembrar">${ic('clip')}Próximo passo<button class="bt" data-os="gerar" data-id="${o.id}">${ic('clip')}Gerar OS</button></div>` : ''}
  </div>`;
}
function vLista() {
  const f = filtro.trim().toLowerCase();
  const todos = db.orcamentos.filter(o => !f || (o.cliente.nome + ' ' + num(o)).toLowerCase().includes(f));
  const esperando = todos.filter(o => o.status === 'enviado');
  const outros = todos.filter(o => o.status !== 'enviado');
  const mes = hojeISO().slice(0, 7);
  const aprov = db.orcamentos.filter(o => o.status === 'aprovado' && o.data.startsWith(mes));
  const rasc = db.orcamentos.filter(ehRascunho).length;
  const semPreco = db.catalogo.every(c => !Number(c.preco));
  return `
    <div class="top"><img src="${db.config.logo || LOGO_PADRAO}" alt=""><span>${esc(db.config.nome)}</span></div>
    <div class="regua" style="margin-top:12px"></div>
    <div class="hi"><small>${esc(saudacao())}</small><h1>Seus orçamentos</h1></div>
    <button class="novo sh" data-acao="novo"><span><b>Novo orçamento</b><small>Leva uns 2 minutos</small></span><svg class="fio" viewBox="0 0 328 86" preserveAspectRatio="none" aria-hidden="true"><path d="M-300 75H204C234 75 226 43 258 43"/><path class="luz" pathLength="100" d="M-6 75H204C234 75 226 43 258 43"/></svg><span class="go">${ic('plus')}</span></button>
    <button class="voz-ini sh" data-voz="abrir"><span class="mi">${ic('mic')}</span><span><b>Falar o orçamento</b><small>Diga o cliente e os serviços</small></span></button>
    ${semPreco ? `<p class="dica-ini">Primeiro passo: coloque seus preços em <b>Serviços</b> e seus dados em <b>Empresa</b>.</p>` : ''}
    ${aprov.length || esperando.length ? `<div class="chips">
      ${aprov.length ? `<span class="chip ok">${ic('check')}${aprov.length} aprovado${aprov.length > 1 ? 's' : ''} no mês · ${brl(aprov.reduce((s, o) => s + totais(o).total, 0))}</span>` : ''}
      ${esperando.length ? `<span class="chip esp">${ic('clock')}${esperando.length} aguardando</span>` : ''}
    </div>` : ''}
    ${db.orcamentos.length > 4 ? `<input class="busca" type="search" placeholder="Buscar cliente ou número" value="${esc(filtro)}" data-filtro>` : ''}
    ${esperando.length ? `<div class="grp">Aguardando resposta<span>${esperando.length}</span></div><div class="cards">${esperando.map(cartao).join('')}</div>` : ''}
    ${outros.length ? `<div class="grp">Recentes${rasc ? `<button class="lnk" data-acao="rascunhos">${ic('trash')}Excluir rascunhos (${rasc})</button>` : `<span>${outros.length}</span>`}</div><div class="cards">${outros.map(cartao).join('')}</div>` : ''}
    ${!todos.length ? `<div class="vazio">${f ? 'Nada encontrado.' : 'Nenhum orçamento ainda.'}</div>` : ''}`;
}

function vSteps() {
  const p = (n, rot) => `<button class="st ${etapa > n ? 'done' : etapa === n ? 'now' : ''}" data-etapa="${n}"><span class="n">${etapa > n ? ic('check') : n}</span>${rot}</button>`;
  return `<div class="steps quatro">${p(1, 'Cliente')}<span class="ln ${etapa > 1 ? 'done' : ''}"></span>${p(2, 'Serviços')}<span class="ln ${etapa > 2 ? 'done' : ''}"></span>${p(3, 'Local')}<span class="ln ${etapa > 3 ? 'done' : ''}"></span>${p(4, 'Enviar')}</div>`;
}

function vItens(o, lista) {
  const os = o.tipo === 'os', semValor = os && !o.mostrarValores;
  return o[lista].map((it, i) => `
    <div class="svc sh">
      <div class="r1">
        <span class="ico">${ic(lista === 'materiais' ? 'box' : iconeServico(it.nome))}</span>
        <div class="txt">
          <input data-l="${lista}" data-i="${i}" data-k="nome" value="${esc(it.nome)}" placeholder="${lista === 'materiais' ? 'Material (ex.: cabo 2,5 mm²)' : 'Descrição do serviço'}">
          <input class="det" data-l="${lista}" data-i="${i}" data-k="descricao" value="${esc(it.descricao)}" placeholder="Detalhe (opcional), ex.: dois conjuntos na cozinha">
        </div>
        <button class="x" data-remover="${lista}" data-i="${i}" aria-label="Remover">${ic('x')}</button>
      </div>
      <div class="r2">
        <div class="qty"><button class="b" data-qtd="-1" data-l="${lista}" data-i="${i}" aria-label="Menos">${ic('minus')}</button><input data-l="${lista}" data-i="${i}" data-k="qtd" type="number" inputmode="decimal" min="0" step="any" value="${it.qtd}" aria-label="Quantidade"><button class="b p" data-qtd="1" data-l="${lista}" data-i="${i}" aria-label="Mais">${ic('plus')}</button></div>
        ${semValor ? '' : `<span class="un">× R$<input data-l="${lista}" data-i="${i}" data-k="preco" type="number" inputmode="decimal" min="0" step="0.01" value="${it.preco}" aria-label="Valor unitário"></span>
        <span class="t" data-tot="${lista}-${i}">${brl(it.qtd * it.preco)}</span>`}
      </div>
    </div>`).join('');
}

function vEditar(o) {
  const t = totais(o);
  const topo = `<div class="bar"><button class="bk sh" id="voltar" aria-label="Voltar">${ic('back')}</button><b>${o.cliente.nome ? 'Orçamento para ' + esc(primeiroNome(o.cliente.nome)) : 'Novo orçamento'}</b><span class="salvo">${ic('check')}Salvo</span></div>${vSteps()}`;
  const nItens = o.servicos.length + o.materiais.length;
  const rodape = (rotulo, acao) => `<div class="foot"><div class="in"><div><small>Total · ${nItens} ${nItens === 1 ? 'item' : 'itens'}</small><b data-total>${brl(t.total)}</b></div><button class="go" data-etapa="${acao}">${rotulo}${ic('arrow')}</button></div></div>`;

  if (etapa === 1) {
    const clientes = [...new Map(db.orcamentos.filter(x => x.cliente.nome).map(x => [x.cliente.nome, x])).keys()];
    return `${topo}
      <div class="ask"><h2>Para quem é?</h2><p>Nome e endereço aparecem no PDF. O telefone serve para mandar pelo WhatsApp.</p></div>
      <div class="bloco sh">
        <label>Nome do cliente</label><input data-f="cliente.nome" value="${esc(o.cliente.nome)}" list="lista-clientes" autocomplete="off" placeholder="ex.: Marina Souza">
        <datalist id="lista-clientes">${clientes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
        <label>WhatsApp</label><input data-f="cliente.telefone" value="${esc(o.cliente.telefone)}" type="tel" inputmode="tel" placeholder="(00) 00000-0000">
        <label>Endereço do serviço</label><input data-f="cliente.endereco" value="${esc(o.cliente.endereco)}" placeholder="Rua, número, bairro">
        <label>Cidade/UF</label><input data-f="cliente.cidade" value="${esc(o.cliente.cidade)}" placeholder="Itapema/SC">
      </div>
      ${rodape('Continuar', 2)}`;
  }

  if (etapa === 2) {
    return `${topo}
      <div class="ask"><h2>O que vai ser feito?</h2><p>Toque em + para somar. O total atualiza sozinho.</p></div>
      <div class="sv" id="lst-servicos">${vItens(o, 'servicos')}</div>
      <div class="addv"><button class="addc" data-acao="catalogo">${ic('plus')}Adicionar serviço</button><button class="addc falar" data-voz="abrir">${ic('mic')}Falar</button></div>
      <div class="sub">Materiais<span data-sub="mat">${o.materiais.length ? brl(t.mat) : 'Por conta do cliente'}</span></div>
      <div class="sv" id="lst-materiais">${vItens(o, 'materiais')}</div>
      <button class="addc" data-add="materiais">${ic('box')}Adicionar material</button>
      ${qdAvisoPreco(o)}${qdCartao(o)}
      <div class="bloco sh">
        <h3>Condições</h3><p>Aparecem no resumo do PDF.</p>
        <div class="grade2">
          <div><label>Prazo de execução</label><input data-f="prazo" value="${esc(o.prazo)}" placeholder="ex.: 1 dia útil"></div>
          <div><label>Validade (dias)</label><input data-f="validade" type="number" inputmode="numeric" min="1" value="${o.validade}"></div>
        </div>
        <label>Forma de pagamento</label><textarea data-f="pagamento" rows="2" placeholder="ex.: Pix na conclusão">${esc(o.pagamento)}</textarea>
        <label>Desconto</label>
        <div class="grade2">
          <select data-f="desconto.tipo"><option value="valor"${o.desconto.tipo === 'valor' ? ' selected' : ''}>em R$</option><option value="pct"${o.desconto.tipo === 'pct' ? ' selected' : ''}>em %</option></select>
          <input data-f="desconto.v" type="number" inputmode="decimal" min="0" step="0.01" value="${o.desconto.v}">
        </div>
        <label>Observações (uma por linha)</label><textarea data-f="obs" rows="5" placeholder="Garantia, o que não está incluso…">${esc(o.obs)}</textarea>
        <label>Data do orçamento</label><input data-f="data" type="date" value="${o.data}">
      </div>
      ${rodape('Continuar', 3)}`;
  }

  if (etapa === 3) return `${topo}${vLocal(o)}
    <div class="foot"><div class="in"><div><small data-rot>${rotuloTotal(o)}</small><b data-total>${brl(t.total)}</b></div><button class="go" data-etapa="4">Continuar${ic('arrow')}</button></div></div>`;

  if (o.mensagem == null) o.mensagem = mensagemPadrao(o);
  return `${topo}
    <div class="okhead"><div class="ok">${ic('check')}</div><div><h2>Tudo pronto!</h2><p>Veja como ${esc(primeiroNome(o.cliente.nome) || 'o cliente')} vai receber:</p></div></div>
    ${qdAvisoPreco(o)}
    <div class="chat">
      <div class="who"><span class="ava">${esc(iniciais(o.cliente.nome))}</span>${esc(o.cliente.nome || 'Cliente')} · WhatsApp</div>
      <div class="bub">
        <button class="doc" data-acao="ver"><div class="thumb" id="thumb"></div>
          <div class="meta"><span class="pdf">PDF</span><div><b>${esc(nomeArquivo(o))}</b><small>Toque para ver · ${brl(t.total)}</small></div></div></button>
        <textarea data-f="mensagem" rows="4" aria-label="Mensagem que vai junto">${esc(o.mensagem)}</textarea>
        <span class="hr">${o.cliente.telefone ? esc(o.cliente.telefone) : 'sem telefone'}</span>
      </div>
    </div>
    <button class="zap" data-acao="compartilhar">${ic('share')}Enviar PDF com a mensagem</button>
    <button class="btn sh larga" data-acao="conversa">${ic('chat')}Abrir conversa só com a mensagem</button>
    <div class="sec2"><button class="btn sh" data-acao="ver">${ic('eye')}Ver PDF</button><button class="btn sh" data-acao="baixar">${ic('download')}Baixar PDF</button></div>
    <div class="bloco sh">
      <h3>Situação</h3><p>Marque quando o cliente responder.</p>
      <div class="status">${Object.entries(STATUS).map(([k, v]) => `<button class="${o.status === k ? 'on' : ''}" data-status="${k}">${v}</button>`).join('')}</div>
    </div>
    <button class="btn sh gera-os" data-os="gerar" data-id="${o.id}">${ic('clip')}${ordemDe(o) ? 'Abrir ordem de serviço' : 'Gerar ordem de serviço'}</button>
    <div class="linha-btns"><button class="btn sh" data-acao="duplicar">${ic('copy')}Duplicar</button><button class="btn sh perigo" data-acao="excluir">${ic('trash')}Excluir</button></div>`;
}

function vConfig() {
  const c = db.config;
  const campo = (k, rot, extra = '') => `<label>${rot}</label><input data-cfg="${k}" value="${esc(c[k])}" ${extra}>`;
  return `
    <div class="top"><img src="${c.logo || LOGO_PADRAO}" alt=""><span>${esc(c.nome)}</span></div>
    <div class="regua" style="margin-top:12px"></div>
    <div class="hi"><small>Aparece no PDF</small><h1>Dados da empresa</h1></div>
    <div class="bloco sh">
      ${campo('nome', 'Nome da empresa')}
      ${campo('responsavel', 'Seu nome')}
      ${campo('telefone', 'Telefone / WhatsApp', 'type="tel" inputmode="tel"')}
      ${campo('email', 'E-mail', 'type="email" inputmode="email"')}
      ${campo('cnpj', 'CNPJ (opcional)', 'inputmode="numeric"')}
      ${campo('regiao', 'Região de atendimento')}
      ${campo('instagram', 'Instagram')}
      <label>Logo</label>
      <img class="logo-prev" src="${c.logo || LOGO_PADRAO}" alt="Logo">
      <input type="file" accept="image/*" data-logo>
      ${c.logo ? `<div class="linha-btns"><button class="btn" data-acao="semlogo">Voltar à logo RHS</button></div>` : '<p class="dica">Usando a logo da RHS. Escolha outra imagem só se quiser trocar.</p>'}
      <p class="dica">Esses dados ficam só neste celular.</p>
    </div>
    <div class="bloco sh">
      <h3>Padrões de novos orçamentos</h3>
      <label>Validade (dias)</label><input data-cfg="validade" type="number" inputmode="numeric" min="1" value="${c.validade}">
      <label>Forma de pagamento</label><textarea data-cfg="pagamento" rows="2" placeholder="ex.: Pix na conclusão">${esc(c.pagamento)}</textarea>
      <label>Observações (uma por linha)</label><textarea data-cfg="obs" rows="6" placeholder="ex.: Garantia de 90 dias na mão de obra.">${esc(c.obs)}</textarea>
    </div>
    <div class="bloco sh">
      <h3>WhatsApp e mensagens prontas</h3>
      <label>Abrir as conversas no</label>
      <select data-cfg="whats"><option value="business"${c.whats !== 'comum' ? ' selected' : ''}>WhatsApp Business</option><option value="comum"${c.whats === 'comum' ? ' selected' : ''}>WhatsApp comum</option></select>
      ${Object.entries(ROTULOS_MSG).map(([k, r]) => `<label>${r}</label><textarea data-cfg="${k}" rows="4">${esc(c[k])}</textarea>`).join('')}
      <p class="dica">O app troca sozinho: {nome}, {total}, {numero}, {validade}, {quando} e {empresa}. Para voltar ao texto original, apague tudo.</p>
    </div>
    <div class="bloco sh">
      <h3>Cópia de segurança</h3>
      <p>Os orçamentos ficam guardados no navegador do celular. Faça uma cópia de vez em quando.</p>
      <div class="linha-btns">
        <button class="btn prim" data-acao="exportar">${ic('download')}Salvar cópia</button>
        <label class="btn" style="margin:0;border:1.5px solid var(--linha)">Restaurar<input type="file" accept="application/json,.json" data-importar hidden></label>
      </div>
    </div>`;
}

/* Rascunhos parados: marca vários e exclui de uma vez. Só mexe em orçamento com situação "rascunho". */
const ehRascunho = o => o.status === 'rascunho';
function abrirRascunhos() {
  const m = $('#modal'), l = db.orcamentos.filter(ehRascunho);
  if (!l.length) return;
  m.innerHTML = `<div class="folha"><header><h3>Excluir rascunhos</h3><button class="btn" data-fechar>Fechar</button></header><div class="corpo">
    <label class="rasc todos"><input type="checkbox" data-rasctodos><span class="md"><b>Selecionar todos</b></span></label>
    ${l.map(o => { const n = o.servicos.length + o.materiais.length; return `<label class="rasc"><input type="checkbox" data-rasc="${o.id}"><span class="md"><b>${esc(o.cliente.nome || 'Sem cliente')}</b><small>${o.data === hojeISO() ? 'Hoje' : dataCurta(o.data)} · ${num(o)} · ${n ? `${n} ${n === 1 ? 'item' : 'itens'}` : 'sem serviços'}${ordemDe(o) ? ' · tem OS' : ''}</small></span><b>${brl(totais(o).total)}</b></label>`; }).join('')}
    </div><div class="rasc-pe"><button class="btn perigo-cheio" data-acao="excluir-rascunhos" disabled>Escolha os rascunhos</button></div></div>`;
  m.hidden = false;
}
const rascMarcados = () => [...document.querySelectorAll('[data-rasc]:checked')].map(x => x.dataset.rasc);
function contarRascunhos() {
  const n = rascMarcados().length, b = $('[data-acao="excluir-rascunhos"]');
  $('[data-rasctodos]').checked = n === document.querySelectorAll('[data-rasc]').length;
  b.disabled = !n; b.innerHTML = n ? `${ic('trash')}Excluir ${n} rascunho${n > 1 ? 's' : ''}` : 'Escolha os rascunhos';
}
function excluirRascunhos() {
  const ids = new Set(rascMarcados()), n = ids.size;
  if (!n || !confirm(`Excluir ${n === 1 ? 'este rascunho' : `estes ${n} rascunhos`}? Não dá para desfazer.`)) return;
  db.orcamentos = db.orcamentos.filter(o => !(ids.has(o.id) && ehRascunho(o)));
  salvar(); limparFotos(); fecharModal(); render(); aviso(n === 1 ? 'Rascunho excluído' : `${n} rascunhos excluídos`);
}

function fecharModal() { sairCatalogo(); const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }

/* ---------- eventos ---------- */
function setCaminho(obj, caminho, v) { const p = caminho.split('.'); const ult = p.pop(); p.reduce((a, k) => a[k], obj)[ult] = v; }

function atualizarTotais(o) {
  const t = totais(o);
  ['servicos', 'materiais'].forEach(l => o[l].forEach((it, i) => { const e = $(`[data-tot="${l}-${i}"]`); if (e) e.textContent = brl(it.qtd * it.preco); }));
  const mt = $('[data-sub="mat"]'); if (mt) mt.textContent = o.materiais.length ? brl(t.mat) : 'Por conta do cliente';
  const tt = $('[data-total]'); if (tt) tt.textContent = brl(t.total);
}

document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  const numerico = el.type === 'number';
  const val = numerico ? (el.value === '' ? 0 : Number(el.value)) : el.value;
  if (d.filtro !== undefined) { filtro = el.value; const pos = el.selectionStart; render(); const b = $('[data-filtro]'); if (b) { b.focus(); b.setSelectionRange(pos, pos); } return; }
  if (d.cfg) { db.config[d.cfg] = val; return salvar(); }
  if (d.c !== undefined) { db.catalogo[d.c][d.k] = val; salvar(); if (d.k === 'cat') { render(); aviso('Movido para ' + val); } return; }
  const o = achar(atualId); if (!o) return;
  if (d.l) { const it = o[d.l][d.i]; it[d.k] = val; if (it.qd && d.k === 'preco') db.config.precosPecas[it.qd] = val; salvar(); return atualizarTotais(o); } // preço de peça do quadro vale para os próximos
  if (d.f) {
    setCaminho(o, d.f, val);
    if (d.f === 'cliente.nome') {
      const ant = db.orcamentos.find(x => x !== o && x.cliente.nome === val);
      if (ant) ['telefone', 'endereco', 'cidade'].forEach(k => { o.cliente[k] ||= ant.cliente[k] || ''; $(`[data-f="cliente.${k}"]`).value = o.cliente[k]; });
    }
    salvar(); atualizarTotais(o);
  }
});

document.addEventListener('change', async e => {
  const el = e.target;
  if (el.matches('[data-rasctodos]')) { document.querySelectorAll('[data-rasc]').forEach(x => (x.checked = el.checked)); return contarRascunhos(); }
  if (el.matches('[data-rasc]')) return contarRascunhos();
  if (el.matches('[data-logo]') && el.files[0]) {
    db.config.logo = await reduzirImagem(el.files[0], 500); salvar(); render(); aviso('Logo salva');
  }
  if (el.matches('[data-importar]') && el.files[0]) {
    try {
      const novo = JSON.parse(await el.files[0].text());
      if (!novo.config || !Array.isArray(novo.orcamentos)) throw new Error();
      if (!confirm(`Restaurar a cópia com ${novo.orcamentos.length} orçamento(s)? Os dados atuais serão substituídos.`)) return;
      const falhas = await importarFotos(novo);
      db = completar(novo); salvar(); render(); aviso(falhas ? `Cópia restaurada, mas ${falhas} foto(s) não couberam` : 'Cópia restaurada');
    } catch { aviso('Arquivo inválido'); }
  }
});

document.addEventListener('click', async e => {
  if (e.target === $('#modal')) { fecharModal(); return render(); }
  const b = e.target.closest('button, [data-fechar]');
  if (!b) return;
  const d = b.dataset;
  if (b.id === 'voltar') return history.back();
  if (d.ir) return ir(d.ir);
  if (d.abrir) return ir('editar', d.abrir);
  if (d.fechar !== undefined) { fecharModal(); return render(); }
  if (d.lembrar) {
    const o = achar(d.lembrar);
    return abrirWhats(o.cliente.telefone, preencher('msgLembrete', o));
  }
  const o = achar(atualId);
  if (d.etapa && o) {
    const n = Number(d.etapa);
    if (n >= 3 && !o.servicos.length && !o.materiais.length) { etapa = 2; render(); return aviso('Adicione pelo menos um serviço'); }
    if (n === 4 && etapa !== 4) o.mensagem = mensagemPadrao(o);
    etapa = n; render(); return window.scrollTo(0, 0);
  }
  if (d.qtd && o) {
    const it = o[d.l][d.i]; it.qtd = Math.max(0, (Number(it.qtd) || 0) + Number(d.qtd)); salvar();
    const inp = $(`input[data-l="${d.l}"][data-i="${d.i}"][data-k="qtd"]`); if (inp) inp.value = it.qtd;
    return atualizarTotais(o);
  }
  if (d.add && o) {
    fecharModal();
    o[d.add].push({ nome: '', descricao: '', unidade: 'un', qtd: 1, preco: 0 }); salvar(); render();
    const ins = document.querySelectorAll(`[data-l="${d.add}"][data-k="nome"]`); ins[ins.length - 1]?.focus(); return;
  }
  if (d.remover && o) { o[d.remover].splice(d.i, 1); salvar(); return render(); }
  if (d.status && o) { o.status = d.status; if (d.status === 'enviado' && !o.enviadoEm) o.enviadoEm = hojeISO(); salvar(); return render(); }
  if (d.remcat !== undefined) { if (confirm(`Remover "${db.catalogo[d.remcat].nome}" do catálogo?`)) { db.catalogo.splice(d.remcat, 1); salvar(); render(); } return; }
  switch (d.acao) {
    case 'novo': return raioNovo(b, () => ir('novo'));
    case 'catalogo': return abrirCatalogo();
    case 'rascunhos': return abrirRascunhos();
    case 'excluir-rascunhos': return excluirRascunhos();
    case 'addcat': return novoServico();
    case 'semlogo': db.config.logo = null; salvar(); return render();
    case 'exportar': return comBotao(b, exportarCopia);
    case 'duplicar': {
      const c = JSON.parse(JSON.stringify(o)); Object.assign(c, { id: uid(), numero: db.seq++, data: hojeISO(), status: 'rascunho', enviadoEm: null, mensagem: null, fotos: [] }); // as fotos são do local do outro cliente
      db.orcamentos.unshift(c); salvar(); aviso('Cópia criada'); return ir('editar', c.id);
    }
    case 'excluir': if (confirm('Excluir este orçamento?')) { db.orcamentos = db.orcamentos.filter(x => x !== o); salvar(); limparFotos(); history.back(); } return;
    case 'ver': return verPDF(o, b);
    case 'baixar': return comBotao(b, async () => baixar(await gerarPDF(o), nomeArquivo(o)));
    case 'compartilhar': return compartilhar(o, b);
    case 'conversa': return abrirWhats(o.cliente.telefone, o.mensagem || mensagemPadrao(o));
  }
});

/* A luz corre pelo fio (orçamento) ou pelo circuito (ordem de serviço), o "+" vira um raio e só então abre: 1,25 s, calmo, a pedido de Iuri (20/12/2026). */
function raioNovo(b, abre) {
  if (b.classList.contains('raio')) return; // toque duplo não cria dois
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return abre();
  b.classList.add('raio'); $('.go', b).insertAdjacentHTML('beforeend', ic('zap'));
  setTimeout(() => {
    if (!b.isConnected) return; // saiu da tela antes: não abre
    b.classList.remove('raio'); $('.go .i:last-child', b).remove(); abre();
  }, 1250);
}

/* ---------- utilidades ---------- */
function baixar(blob, nome) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function carregarImg(src) { return new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; }); }
async function reduzirImagem(arquivo, max) {
  const url = URL.createObjectURL(arquivo); const img = await carregarImg(url); URL.revokeObjectURL(url);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
const nomeArquivo = o => `${o.tipo === 'os' ? 'Ordem-de-Servico' : 'Orcamento'}-RHS-${num(o)}${o.cliente.nome ? '-' + o.cliente.nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') : ''}.pdf`;

function validar(o) {
  if (o.tipo === 'os') return true;
  if (!o.servicos.length && !o.materiais.length) { aviso('Adicione pelo menos um serviço'); return false; }
  return true;
}

async function comBotao(b, fn) {
  const html = b.innerHTML; b.disabled = true; b.textContent = 'Gerando…';
  try { return await fn(); } finally { b.disabled = false; b.innerHTML = html; }
}

async function verPDF(o, b) {
  if (!validar(o)) return;
  const blob = await comBotao(b, () => gerarPDF(o));
  const url = URL.createObjectURL(blob);
  const w = window.open(url, '_blank');
  if (!w) baixar(blob, nomeArquivo(o));
}

async function compartilhar(o, b) {
  if (!validar(o)) return;
  const blob = await comBotao(b, () => gerarPDF(o));
  const arquivo = new File([blob], nomeArquivo(o), { type: 'application/pdf' });
  const texto = o.mensagem || mensagemPadrao(o);
  const marcarEnviado = () => { if (o.status === 'rascunho') { o.status = 'enviado'; o.enviadoEm = hojeISO(); salvar(); render(); } };
  // O WhatsApp nem sempre aproveita o texto que vai junto com um PDF. A cópia deixa a mensagem pronta para colar.
  try { navigator.clipboard.writeText(texto).then(() => aviso('Mensagem copiada: se não aparecer, é só colar'), () => {}); } catch { }
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], text: texto }); marcarEnviado(); }
    catch (err) { if (err.name !== 'AbortError') { baixar(blob, arquivo.name); aviso('PDF baixado'); } }
  } else {
    baixar(blob, arquivo.name); aviso('PDF baixado — anexe no WhatsApp');
    if (o.cliente.telefone) abrirWhats(o.cliente.telefone, texto);
    marcarEnviado();
  }
}

// Miniatura da primeira página na tela de envio.
let miniCache = { chave: '', url: '' };
async function miniatura(o) {
  const box = $('#thumb'); if (!box) return;
  const chave = JSON.stringify([o, db.config.nome, db.config.regiao, db.config.instagram, db.config.telefone, !!db.config.logo]);
  if (miniCache.chave !== chave) {
    const [pg] = await desenharPaginas(o);
    const c = document.createElement('canvas'); c.width = 560; c.height = Math.round(560 * pg.height / pg.width);
    c.getContext('2d').drawImage(pg, 0, 0, c.width, c.height);
    miniCache = { chave, url: c.toDataURL('image/jpeg', 0.8) };
  }
  const atual = $('#thumb'); if (atual) atual.innerHTML = `<img src="${miniCache.url}" alt="Primeira página do PDF">`;
}

/* ---------- PDF: desenha em canvas e embala como PDF (JPEG por página) ----------
   Opção 4 com a Régua: cabeçalho com logo e número, régua milimetrada, “Olá, cliente!”,
   resumo amarelo com valor, validade, prazo e pagamento, faixa “é só responder SIM”,
   seções numeradas (o que vamos fazer, o que está incluído, próximos passos) e rodapé.
   As medidas são em pontos de uma página A4 de 794 de largura; o canvas é 1,56× maior. */
async function desenharPaginas(o) {
  const U = 794, UH = 1123, K = 1240 / U, M = 52, CW = U - 2 * M;
  const cfg = db.config, t = totais(o), paginas = [];
  try { await Promise.all([400, 600, 700, 800].map(w => document.fonts.load(`${w} 16px "Plus Jakarta Sans"`))); } catch { }
  const logo = await carregarImg(cfg.logo || LOGO_PADRAO).catch(() => null);
  const rodapeLinhas = [cfg.email, cfg.cnpj && 'CNPJ ' + cfg.cnpj, cfg.responsavel && 'Responsável: ' + cfg.responsavel].filter(Boolean);
  const Y_ROD = UH - 34 - (rodapeLinhas.length ? 14 : 0) - 22; // linha do rodapé
  const FIM = Y_ROD - 14;
  let ctx, y;

  const fonte = (sz, w = 400) => (ctx.font = `${w} ${sz}px ${FONTE}`);
  const tx = (s, x, yy, { sz = 12, w = 400, cor = C.navy, al = 'left' } = {}) => { fonte(sz, w); ctx.fillStyle = cor; ctx.textAlign = al; ctx.fillText(String(s ?? ''), x, yy); };
  const larg = (s, sz, w = 400) => { fonte(sz, w); return ctx.measureText(String(s)).width; };
  const ret = (x, yy, w, h, cor) => { ctx.fillStyle = cor; ctx.fillRect(x, yy, w, h); };
  const caminhoRedondo = (x, yy, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, yy); ctx.arcTo(x + w, yy, x + w, yy + h, r); ctx.arcTo(x + w, yy + h, x, yy + h, r); ctx.arcTo(x, yy + h, x, yy, r); ctx.arcTo(x, yy, x + w, yy, r); ctx.closePath(); };
  const redondo = (x, yy, w, h, r, fill, stroke, lw = 1.5) => { caminhoRedondo(x, yy, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } };
  const linhaH = (x1, x2, yy, cor = C.linha, lw = 1) => { ctx.strokeStyle = cor; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x1, yy); ctx.lineTo(x2, yy); ctx.stroke(); };
  const circulo = (cx, cy, r, cor) => { ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); };
  const marca = (cx, cy, s, cor, lw = 1.8) => { ctx.strokeStyle = cor; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(cx - s, cy); ctx.lineTo(cx - s * .3, cy + s * .7); ctx.lineTo(cx + s, cy - s * .7); ctx.stroke(); };
  const quebrar = (s, largura, sz, w = 400) => {
    fonte(sz, w); const linhas = [];
    for (const par of String(s ?? '').split('\n')) {
      let l = '';
      for (const p of par.split(' ')) {
        const tentativa = l ? l + ' ' + p : p;
        if (ctx.measureText(tentativa).width > largura && l) { linhas.push(l); l = p; } else l = tentativa;
      }
      linhas.push(l);
    }
    return linhas;
  };
  // Régua milimetrada: linha cheia e traços a cada 1/100 da largura (médios a cada 5, longos a cada 10).
  const regua = (yy, x1 = 0, x2 = U, h = 26) => {
    linhaH(x1, x2, yy + 1, C.navy, 2);
    const passo = (x2 - x1) / 100;
    for (let i = 0; i <= 100; i++) {
      const x = x1 + i * passo, hh = i % 10 === 0 ? h * .6 : i % 5 === 0 ? h * .4 : h * .22;
      ctx.strokeStyle = C.navy; ctx.lineWidth = i % 10 === 0 ? 1.3 : .8; ctx.beginPath(); ctx.moveTo(x, yy + 1); ctx.lineTo(x, yy + 1 + hh); ctx.stroke();
    }
  };

  function novaPagina() {
    const c = document.createElement('canvas'); c.width = 1240; c.height = Math.round(UH * K);
    ctx = c.getContext('2d'); ctx.scale(K, K); ret(0, 0, U, UH, C.papel); paginas.push(c);
    const xt = logo ? M + 74 : M;
    if (logo) { ctx.save(); ctx.beginPath(); ctx.arc(M + 30, 76, 30, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(logo, M, 46, 60, 60); ctx.restore(); }
    tx(cfg.nome || 'RHS Soluções Elétricas', xt, 72, { sz: 15, w: 800 });
    tx([cfg.regiao, cfg.instagram && 'Instagram ' + cfg.instagram].filter(Boolean).join(' · '), xt, 90, { sz: 11, cor: C.cinza });
    tx(o.tipo === 'os' ? 'Ordem de serviço' : 'Orçamento', U - M, 62, { sz: 11, cor: C.cinza, al: 'right' });
    tx(numPDF(o), U - M, 79, { sz: 13, w: 800, al: 'right' });
    tx(dataExtenso(o.data), U - M, 95, { sz: 11, cor: C.cinza, al: 'right' });
    regua(122);
    y = 166;
  }
  const garantir = h => { if (y + h > FIM) { novaPagina(); return true; } return false; };
  const secao = (n, titulo) => {
    garantir(80); y += 22;
    redondo(M, y, 22, 22, 4, C.navy);
    tx(n, M + 11, y + 15, { sz: 11, w: 800, cor: C.amarelo, al: 'center' });
    tx(titulo, M + 32, y + 16, { sz: 15, w: 800 });
    y += 32;
  };

  const fotos = await fotosDoPDF(o), quadro = await quadroDoPDF(o);
  novaPagina();
  const folha = { get y() { return y; }, set y(v) { y = v; }, get ctx() { return ctx; }, U, M, CW, FIM, tx, larg, ret, redondo, linhaH, circulo, marca, quebrar, garantir, secao };
  if (o.tipo === 'os') await corpoOS(o, folha); else corpoOrcamento();

  function corpoOrcamento() {
  // Saudação
  const nome = primeiroNome(o.cliente.nome);
  tx(nome ? `Olá, ${nome}!` : 'Olá!', M, y + 30, { sz: 34, w: 800 });
  y += 46;
  const local = [o.cliente.endereco, o.cliente.cidade].map(s => String(s || '').trim()).filter(Boolean).join(' · ');
  const intro = local ? `Preparamos este orçamento para os serviços elétricos em ${local}. Está tudo resumido aqui embaixo.` : 'Preparamos este orçamento para os seus serviços elétricos. Está tudo resumido aqui embaixo.';
  quebrar(intro, 560, 13).forEach(l => { tx(l, M, y + 13, { sz: 13, cor: C.texto }); y += 20; });
  y += 16;

  // Resumo: valor, validade, prazo e pagamento + faixa “responda SIM”
  {
    const unid = (CW - 40) / 4.35, cols = [unid * 1.35, unid, unid, unid];
    const qtdServ = o.servicos.length;
    const subTot = o.materiais.length ? 'Serviços e materiais' : `Mão de obra · ${qtdServ} serviço${qtdServ === 1 ? '' : 's'}`;
    const outros = [['Válido até', dataBR(validoAte(o))], ['Prazo', String(o.prazo || '').trim() || 'A combinar'], ['Pagamento', String(o.pagamento || '').trim().replace(/\n+/g, ' ') || 'A combinar']]
      .map(([r, v], i) => [r, quebrar(v, cols[i + 1] - 20, 14, 800)]);
    const hGrade = 18 + Math.max(70, 19 + Math.max(...outros.map(([, l]) => l.length)) * 18) + 14;
    const hTot = hGrade + 44;
    garantir(hTot + 10);
    const top = y;
    ctx.save(); caminhoRedondo(M, top, CW, hTot, 20); ctx.clip();
    ret(M, top, CW, hTot, C.amClaro);
    let x = M + 20;
    tx('Valor total', x, top + 29, { sz: 10.5, w: 700, cor: C.amRot });
    tx(brl(t.total), x, top + 66, { sz: 32, w: 800 });
    tx(subTot, x, top + 82, { sz: 10.5, cor: C.amRot });
    x += cols[0];
    outros.forEach(([rot, linhas], i) => {
      ctx.strokeStyle = C.amDiv; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, top + 18); ctx.lineTo(x, top + hGrade - 14); ctx.stroke();
      tx(rot, x + 16, top + 29, { sz: 10.5, w: 700, cor: C.amRot });
      linhas.forEach((l, k) => tx(l, x + 16, top + 50 + k * 18, { sz: 14, w: 800 }));
      x += cols[i + 1];
    });
    ret(M, top + hGrade, CW, 44, C.navy);
    circulo(M + 32, top + hGrade + 22, 12, C.amarelo); marca(M + 32, top + hGrade + 22, 5, C.navy, 2);
    let xs = M + 54; const ys = top + hGrade + 26.5;
    const partes = [['Para aprovar, é só responder ', 400, '#FFFFFF'], ['SIM', 800, C.amarelo], [' na nossa conversa do WhatsApp.', 400, '#FFFFFF']];
    partes.forEach(([s, w, cor]) => { tx(s, xs, ys, { sz: 12.5, w, cor }); xs += larg(s, 12.5, w); });
    ctx.restore();
    redondo(M, top, CW, hTot, 20, null, C.amBorda, 1.5);
    y = top + hTot + 4;
  }

  // Lista de itens com check, quantidade e valor
  const X_NOME = M + 36, X_QTD = U - M - 96 - 10 - 80, LARG_NOME = X_QTD - 10 - X_NOME;
  const itens = (lista, titulo, n) => {
    secao(n, titulo);
    linhaH(M, U - M, y);
    lista.forEach(it => {
      const nomeL = quebrar(it.nome || '—', LARG_NOME, 12.5, 700);
      const detL = it.descricao ? quebrar(it.descricao, LARG_NOME, 10.5) : [];
      const q = Number(it.qtd) || 0;
      const h = Math.max(42, 10 + nomeL.length * 16 + detL.length * 14 + 10);
      if (garantir(h)) { tx(titulo + ' (continuação)', M, y + 16, { sz: 12.5, w: 800, cor: C.cinza }); y += 26; linhaH(M, U - M, y); }
      circulo(M + 10, y + 20, 10, C.verdeSuave); marca(M + 10, y + 20, 4.2, C.verde, 1.6);
      let yy = y + 10;
      nomeL.forEach(l => { tx(l, X_NOME, yy + 12, { sz: 12.5, w: 700 }); yy += 16; });
      detL.forEach(l => { tx(l, X_NOME, yy + 11, { sz: 10.5, cor: C.cinza }); yy += 14; });
      tx(qtdTexto(q, it.unidade), X_QTD, y + 23, { sz: 12, cor: C.texto });
      tx(it.qd && !Number(it.preco) ? 'A combinar' : brl(it.total ?? q * (Number(it.preco) || 0)), U - M, y + 23, { sz: 12, w: 800, al: 'right' });
      if (q !== 1 && !it.semUnit && !(it.qd && !Number(it.preco))) tx(brl(it.preco) + ' cada', U - M, y + 37, { sz: 10, cor: C.cinza, al: 'right' });
      y += h; linhaH(M, U - M, y);
    });
  };
  let n = 1;
  const adicionais = adicLinhas(o);
  if (o.servicos.length) itens(servicosPDF(o), 'O que vamos fazer', n++);
  adicionais.forEach(a => {
    garantir(32); ret(M, y + 1, CW, 30, C.amClaro);
    tx('+', M + 10, y + 21, { sz: 14, w: 800, al: 'center' });
    tx('Adicional: ' + quebrar(a.nome || 'outro', LARG_NOME, 12, 700)[0], X_NOME, y + 20, { sz: 12, w: 700 });
    tx(brl(a.valor), U - M, y + 20, { sz: 12, w: 800, al: 'right' });
    y += 32; linhaH(M, U - M, y);
  });
  if (o.materiais.length) itens(o.materiais, 'Materiais', n++);

  // Totais (só quando há materiais ou desconto; senão o total já está no resumo)
  if (o.materiais.length || t.desc) {
    const linhas = [];
    if (o.servicos.length) linhas.push(['Mão de obra', brl(adicionais.length ? t.serv : t.serv + t.adic)]);
    if (adicionais.length) linhas.push(['Adicionais', brl(t.adic)]);
    if (o.materiais.length) linhas.push(['Materiais', brl(t.mat)]);
    if (t.desc) linhas.push(['Desconto' + (o.desconto.tipo === 'pct' ? ` (${Number(o.desconto.v).toLocaleString('pt-BR')}%)` : ''), '− ' + brl(t.desc)]);
    garantir(linhas.length * 20 + 50); y += 12;
    linhas.forEach(([a, v]) => { tx(a, U - M - 170, y + 12, { sz: 11.5, cor: C.cinza, al: 'right' }); tx(v, U - M, y + 12, { sz: 11.5, w: 700, al: 'right' }); y += 20; });
    linhaH(U - M - 270, U - M, y + 4, C.navy, 1.5);
    ret(U - M - 270, y + 14, 4, 20, C.amarelo);
    tx('TOTAL', U - M - 258, y + 29, { sz: 10.5, w: 800 });
    tx(brl(t.total), U - M, y + 32, { sz: 22, w: 800, al: 'right' });
    y += 44;
  }

  // O que está incluído
  {
    const comMat = o.materiais.length > 0;
    const caixas = [
      ['Incluso', comMat ? 'Mão de obra dos serviços e os materiais listados acima.' : 'Mão de obra de todos os serviços acima.', C.verdeSuave, C.verde],
      ['Por conta do cliente', comMat ? 'O que não estiver listado neste orçamento.' : 'Materiais (fios, tomadas, disjuntores e afins), comprados pelo cliente.', C.bege, C.begeTxt],
    ];
    const lw = (CW - 12) / 2;
    const textos = caixas.map(([, s]) => quebrar(s, lw - 28, 11.5));
    const h = 13 + 18 + Math.max(...textos.map(l => l.length)) * 17 + 10;
    secao(n++, 'O que está incluído'); garantir(h);
    caixas.forEach(([tit, , fundo, cor], i) => {
      const x = M + i * (lw + 12);
      redondo(x, y, lw, h, 16, fundo);
      if (i === 0) marca(x + 20, y + 22, 4.5, cor, 1.8);
      else { ctx.strokeStyle = cor; ctx.lineWidth = 1.4; ctx.strokeRect(x + 15, y + 17, 10, 10); }
      tx(tit, x + 32, y + 26, { sz: 12, w: 800, cor });
      textos[i].forEach((l, k) => tx(l, x + 14, y + 47 + k * 17, { sz: 11.5, cor: '#323B4A' }));
    });
    y += h;
  }

  // Próximos passos, ligados pela régua
  {
    secao(n++, 'Próximos passos'); garantir(86);
    const passos = [['Você aprova', 'Responda SIM no WhatsApp.'], ['Combinamos o dia', 'Data e horário marcados com você.'], ['Serviço feito', 'Execução, testes e pagamento.']];
    const lw = (CW - 24) / 3, h = 82;
    passos.forEach((_, i) => redondo(M + i * (lw + 12), y, lw, h, 16, null, C.linha, 1.5));
    const cy = y + 12 + 13, x1 = M + 14 + 13, x3 = M + 2 * (lw + 12) + 14 + 13;
    linhaH(x1, x3, cy, C.navy, 2);
    for (let x = x1; x <= x3; x += 6) { ctx.strokeStyle = C.navy; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x, cy - 4); ctx.stroke(); }
    passos.forEach(([tit, txt], i) => {
      const x = M + i * (lw + 12), cx = x + 14 + 13;
      circulo(cx, cy, 17, C.papel); circulo(cx, cy, 13, C.amarelo);
      tx(i + 1, cx, cy + 4.5, { sz: 12, w: 800, al: 'center' });
      tx(tit, x + 14, y + 58, { sz: 12.5, w: 800 });
      tx(txt, x + 14, y + 73, { sz: 10.5, cor: C.cinza });
    });
    y += h + 6;
  }

  // Observações
  const obs = String(o.obs || '').split('\n').map(s => s.trim()).filter(Boolean);
  if (obs.length) {
    y += 8;
    obs.forEach(p => {
      const linhas = quebrar(p.replace(/\*\*/g, ''), CW, 10);
      garantir(linhas.length * 15.5 + 4);
      linhas.forEach(l => { tx(l, M, y + 10, { sz: 10, cor: C.cinza }); y += 15.5; });
      y += 4;
    });
  }

  if (quadro) corpoQuadro(quadro, n++, folha);

  // Fotos do local, duas por linha, inteiras (sem cortar)
  if (fotos.length) {
    const lw = (CW - 16) / 2, hf = 250, hl = hf + 26;
    garantir(54 + hl); secao(n++, 'Fotos do local');
    for (let i = 0; i < fotos.length; i += 2) {
      garantir(hl);
      fotos.slice(i, i + 2).forEach((f, j) => {
        const x = M + j * (lw + 16), k = Math.min(lw / f.img.width, hf / f.img.height), w = f.img.width * k, h = f.img.height * k;
        ctx.save(); caminhoRedondo(x, y, lw, hf, 14); ctx.clip(); ret(x, y, lw, hf, C.bege);
        ctx.drawImage(f.img, x + (lw - w) / 2, y + (hf - h) / 2, w, h); ctx.restore();
        tx(quebrar(f.legenda || `Foto ${i + j + 1}`, lw, 10.5)[0], x, y + hf + 15, { sz: 10.5, cor: C.cinza });
      });
      y += hl;
    }
  }

  }

  // Rodapé de todas as páginas
  paginas.forEach((c, i) => {
    ctx = c.getContext('2d');
    linhaH(M, U - M, Y_ROD);
    const base = Y_ROD + 20;
    let x = M;
    const nomeEmp = cfg.nome || 'RHS Soluções Elétricas';
    tx(nomeEmp, x, base, { sz: 10.5, w: 800 }); x += larg(nomeEmp, 10.5, 800);
    tx(' · ' + [cfg.regiao, cfg.telefone && 'WhatsApp ' + cfg.telefone, cfg.instagram].filter(Boolean).join(' · '), x, base, { sz: 10.5, cor: C.cinza });
    if (rodapeLinhas.length) tx(rodapeLinhas.join(' · '), M, base + 14, { sz: 10, cor: C.cinza });
    const ultima = i === paginas.length - 1;
    const dir = ultima ? 'Obrigado pela preferência!' : `Página ${i + 1} de ${paginas.length} · continua`;
    tx(dir, U - M, base, { sz: 11, w: 800, al: 'right' });
    if (ultima) {
      const bx = U - M - larg(dir, 11, 800) - 13;
      ctx.fillStyle = C.amarelo; ctx.beginPath();
      [[7, -10], [0, 1], [5, 1], [3, 9], [10, -2], [5, -2], [7, -10]].forEach(([dx, dy], k) => k ? ctx.lineTo(bx + dx, base + dy - 1) : ctx.moveTo(bx + dx, base + dy - 1));
      ctx.fill();
    }
    ret(0, UH - 10, U, 10, C.navy); ret(0, UH - 10, 254, 10, C.amarelo);
  });
  return paginas;
}

async function gerarPDF(o) {
  const paginas = await desenharPaginas(o);
  const imgs = paginas.map(c => {
    const b64 = c.toDataURL('image/jpeg', 0.9).split(',')[1];
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { bytes, w: c.width, h: c.height };
  });
  return montarPDF(imgs);
}

function montarPDF(imgs) {
  const enc = new TextEncoder(), partes = [], ofs = [];
  let pos = 0;
  const add = d => { const b = typeof d === 'string' ? enc.encode(d) : d; partes.push(b); pos += b.length; };
  const abre = n => { ofs[n] = pos; add(`${n} 0 obj\n`); };
  const PW = 595.28, PH = 841.89, n = imgs.length, total = 2 + 3 * n;
  add('%PDF-1.4\n');
  abre(1); add('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  abre(2); add(`<< /Type /Pages /Count ${n} /Kids [${imgs.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] >>\nendobj\n`);
  imgs.forEach((im, i) => {
    const p = 3 + 3 * i, img = p + 1, cont = p + 2;
    abre(p); add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${cont} 0 R >>\nendobj\n`);
    abre(img); add(`<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.bytes.length} >>\nstream\n`);
    add(im.bytes); add('\nendstream\nendobj\n');
    const s = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
    abre(cont); add(`<< /Length ${s.length} >>\nstream\n${s}\nendstream\nendobj\n`);
  });
  const xref = pos;
  let x = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
  for (let k = 1; k <= total; k++) x += String(ofs[k]).padStart(10, '0') + ' 00000 n \n';
  add(x + `trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(partes, { type: 'application/pdf' });
}

/* ---------- início ---------- */
history.replaceState(null, '', '#lista');
document.addEventListener('DOMContentLoaded', render); // depois de os.js, clientes.js e voz.js
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
