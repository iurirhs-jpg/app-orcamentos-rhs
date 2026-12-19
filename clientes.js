'use strict';
/* Clientes e pós-atendimento: mescla das opções B (lista de retornos) e C (ficha do cliente), escolha de Iuri em 19/12/2026.
   O app só lembra e deixa a mensagem pronta; quem envia é sempre o Iuri.
   - Cliente não é cadastro: sai dos orçamentos e das ordens, juntando pelo telefone (ou pelo nome, sem telefone).
   - db.retornos guarda os contatos; db.fichas guarda as anotações sobre a casa.
   - Os retornos nascem quando a OS é concluída, conforme os prazos ligados em "Quando perguntar". */

const TIPOS_RET = {
  pos1: { rot: '1 dia depois', perg: 'Está tudo certo com o serviço?', msg: 'msgPos1' },
  pos30: { rot: '30 dias depois', perg: 'Continua tudo funcionando?', msg: 'msgPos30' },
  posGarantia: { rot: 'Antes de a garantia acabar', perg: '7 dias antes, se a OS tiver garantia', msg: 'msgPosGarantia' },
  posAno: { rot: 'Um ano depois', perg: 'Quer uma revisão da instalação?', msg: 'msgPosAno' },
  avulso: { rot: 'Lembrete seu', perg: '', msg: 'msgPosAvulso' },
};
const ROTULOS_POS = { msgPos1: '1 dia depois', msgPos30: '30 dias depois', msgPosGarantia: 'Antes de a garantia acabar', msgPosAno: 'Um ano depois', msgPosAvulso: 'Lembrete seu', msgPosProblema: 'Se tiver problema', msgPosIndica: 'Para pedir indicação' };
const ATRASO_MAX = 15; // ordem antiga não gera retorno vencido há mais dias que isto

let abaCli = 'retornos', cliChave = null, retId = null, filtroCli = '';

/* ---------- datas e garantia ---------- */
function somaMeses(iso, n) {
  const [a, m, d] = iso.split('-').map(Number), alvo = new Date(a, m - 1 + n, 1, 12), ult = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  return `${alvo.getFullYear()}-${String(alvo.getMonth() + 1).padStart(2, '0')}-${String(Math.min(d, ult)).padStart(2, '0')}`;
}
const fimServico = o => (o.termino || o.data).slice(0, 10);
/* Lê o prazo no texto livre da garantia: "90 dias", "3 meses", "1 (um) ano". Sem prazo legível, devolve ''. */
function fimGarantia(o) {
  const n = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, seis: 6, doze: 12, noventa: 90, trinta: 30 };
  const m = nomeLimpo(o.garantia).match(/(\d+|noventa|trinta|uma?|dois|duas|tres|seis|doze)\s*(?:\([^)]*\)\s*)?(dia|semana|mes|ano)/);
  if (!m || o.status !== 'concluida') return '';
  const q = Number(m[1]) || n[m[1]], base = fimServico(o);
  if (!q || q > 3650) return '';
  return m[2] === 'dia' ? somaDias(base, q) : m[2] === 'semana' ? somaDias(base, q * 7) : somaMeses(base, m[2] === 'ano' ? q * 12 : q);
}
function quando(iso) {
  const d = Math.round((new Date(iso + 'T12:00:00') - new Date(hojeISO() + 'T12:00:00')) / 864e5);
  if (d === 0) return 'hoje'; if (d === 1) return 'amanhã'; if (d === -1) return 'ontem';
  return d < 0 && d > -30 ? `há ${-d} dias` : iso.slice(0, 4) === hojeISO().slice(0, 4) || Math.abs(d) < 60 ? dataBR(iso).slice(0, 5) : dataBR(iso);
}
const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- clientes ---------- */
function nomeLimpo(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' '); }
function fonesPorNome() {
  const m = new Map();
  [...db.orcamentos, ...db.ordens, ...db.retornos].forEach(({ cliente: c }) => { const n = nomeLimpo(c.nome), f = foneWhats(c.telefone); if (n && f) m.set(n, (m.get(n) || new Set()).add(f)); });
  return m;
}
function chaveDe(c, fones = fonesPorNome()) {
  const f = foneWhats(c.telefone), n = nomeLimpo(c.nome), s = fones.get(n);
  return f ? f : s && s.size === 1 ? [...s][0] : n ? 'n:' + n : '';
}
function listaClientes() {
  const fones = fonesPorNome(), m = new Map();
  const pegar = c => { const k = chaveDe(c, fones); if (!k) return null; if (!m.has(k)) m.set(k, { chave: k, orcamentos: [], ordens: [], retornos: [], ultima: '', cliente: {} }); return m.get(k); };
  const juntar = (lista, campo, dia) => lista.forEach(x => {
    const g = pegar(x.cliente); if (!g) return; g[campo].push(x);
    const d = dia(x), novo = d >= g.ultima; if (novo) g.ultima = d;
    ['nome', 'telefone', 'endereco', 'cidade'].forEach(k => { if (x.cliente[k] && (novo || !g.cliente[k])) g.cliente[k] = x.cliente[k]; });
  });
  juntar(db.orcamentos, 'orcamentos', o => o.data);
  juntar(db.ordens, 'ordens', o => o.status === 'concluida' ? fimServico(o) : o.data);
  juntar(db.retornos, 'retornos', r => r.respondidoEm || r.perguntadoEm || '');
  return [...m.values()].sort((a, b) => b.ultima.localeCompare(a.ultima));
}
const acharCliente = k => listaClientes().find(c => c.chave === k);
function fichaDe(c, criar) {
  const fones = fonesPorNome();
  let f = db.fichas.find(x => chaveDe(x, fones) === c.chave);
  if (!f && criar) { f = { casa: '' }; db.fichas.push(f); }
  if (f && criar) { f.nome = c.cliente.nome || ''; f.telefone = c.cliente.telefone || ''; }
  return f;
}

/* ---------- retornos ---------- */
const ordemRet = r => db.ordens.find(o => o.id === r.ordemId);
function dataRetorno(tipo, o) {
  const b = fimServico(o);
  if (tipo === 'pos1') return somaDias(b, 1);
  if (o.retornoDe) return ''; // volta de garantia: só a pergunta do dia seguinte
  if (tipo === 'pos30') return somaDias(b, 30);
  if (tipo === 'posAno') return somaMeses(b, 12);
  const g = fimGarantia(o), d = g && somaDias(g, -7);
  return d && d > somaDias(b, 2) ? d : '';
}
/* Deixa os retornos iguais às ordens: cria os que faltam, corrige datas e tira os que perderam o motivo. */
function sincronizarRetornos() {
  const antes = JSON.stringify(db.retornos), porId = new Map(db.ordens.map(o => [o.id, o]));
  db.retornos = db.retornos.filter(r => {
    if (r.tipo === 'avulso') return true;
    const o = porId.get(r.ordemId); if (!o) return false;
    r.cliente = { ...o.cliente };
    if (r.status !== 'pendente' || r.tentativas) return true;
    const d = o.status === 'concluida' && db.config[r.tipo] ? dataRetorno(r.tipo, o) : '';
    if (d && !r.adiado) r.data = d;
    return !!d;
  });
  const tem = new Set(db.retornos.map(r => r.ordemId + r.tipo)), limite = somaDias(hojeISO(), -ATRASO_MAX);
  db.ordens.filter(o => o.status === 'concluida').forEach(o => ['pos1', 'pos30', 'posGarantia', 'posAno'].forEach(tipo => {
    if (!db.config[tipo] || tem.has(o.id + tipo)) return;
    const d = dataRetorno(tipo, o);
    if (d && d >= limite) db.retornos.push({ id: uid(), tipo, ordemId: o.id, cliente: { ...o.cliente }, data: d, status: 'pendente', nota: '' });
  }));
  if (JSON.stringify(db.retornos) !== antes) salvar();
}
const problemaAberto = r => r.status === 'problema' && !r.resolvido && porResolver(r);
const porResolver = r => { const v = r.voltaId && db.ordens.find(o => o.id === r.voltaId); return !v || v.status !== 'concluida'; };
const paraHoje = () => db.retornos.filter(r => r.status === 'pendente' && r.data <= hojeISO()).sort((a, b) => a.data.localeCompare(b.data));
const tarefasRetorno = () => { sincronizarRetornos(); return paraHoje().length + db.retornos.filter(problemaAberto).length; };

function servicosTexto(o) {
  if (!o || !o.servicos.length) return '';
  const n = o.servicos.map(s => s.nome).filter(Boolean);
  return n.length > 2 ? `${n[0]} e mais ${n.length - 1}` : n.join(' e ');
}
function msgRetorno(r, chave = TIPOS_RET[r.tipo].msg) {
  const o = ordemRet(r), g = o && fimGarantia(o);
  return preencher(chave, o || { tipo: 'os', numero: 0, data: hojeISO(), cliente: r.cliente, servicos: [], materiais: [], desconto: { tipo: 'valor', v: 0 } },
    { dia: o ? dataBR(fimServico(o)).slice(0, 5) : '', garantia: g ? dataBR(g) : '' });
}
const textoRet = r => r.mensagem || msgRetorno(r);
function perguntar(r) {
  const texto = textoRet(r);
  if (r.status === 'pendente') r.status = 'perguntado';
  r.perguntadoEm = hojeISO(); salvar(); render();
  abrirWhats(r.cliente.telefone, texto);
}

/* ---------- telas ---------- */
const topoCli = () => `<div class="top"><img src="${db.config.logo || LOGO_PADRAO}" alt=""><span>${esc(db.config.nome)}</span></div><div class="regua" style="margin-top:12px"></div>`;

function cartaoRet(r, modo) {
  const o = ordemRet(r), tag = modo === 'problema' ? '<span class="tag n">Com problema</span>' : modo === 'espera' ? '<span class="tag z">Anotar resposta</span>' : modo === 'prox' ? `<span class="tag c">${quando(r.data)}</span>` : `<span class="tag a">${TIPOS_RET[r.tipo].rot === TIPOS_RET.posGarantia.rot ? 'Garantia' : TIPOS_RET[r.tipo].rot}</span>`;
  const sub = modo === 'problema' ? r.nota || 'Ver o que aconteceu' : modo === 'espera' ? `Perguntado ${quando(r.perguntadoEm)}` : servicosTexto(o) || r.nota || 'Falar com o cliente';
  return `<div class="card sh"><button class="abre" data-cl="retorno" data-rid="${r.id}"><span class="ava ${modo === 'problema' ? 'recusado' : modo === 'espera' ? 'enviado' : ''}">${esc(iniciais(r.cliente.nome))}</span><span class="md"><b>${esc(r.cliente.nome || 'Sem nome')}</b><small>${esc(sub)}</small></span>${tag}</button>
    ${modo === 'hoje' ? `<div class="bt2"><button class="z" data-cl="perguntar" data-rid="${r.id}">${ic('chat')}Perguntar</button><button data-cl="adiar" data-rid="${r.id}">Adiar 1 dia</button></div>` : ''}</div>`;
}
function vClientes() {
  const n = tarefasRetorno(), abas = `<div class="seg"><button class="${abaCli === 'retornos' ? 'on' : ''}" data-cl="aba" data-n="retornos">Retornos${n ? ` <em>${n}</em>` : ''}</button><button class="${abaCli === 'todos' ? 'on' : ''}" data-cl="aba" data-n="todos">Todos</button></div>`;
  const grupo = (t, l, modo) => l.length ? `<div class="grp">${t}<span>${l.length}</span></div><div class="cards">${l.map(r => cartaoRet(r, modo)).join('')}</div>` : '';
  const topo = `${topoCli()}<div class="hi"><small>${abaCli === 'todos' ? 'Quem você já atendeu' : 'Com quem falar hoje'}</small><h1>Clientes</h1></div>${abas}`;
  if (abaCli === 'todos') return `${topo}<input class="busca" type="search" placeholder="Procurar cliente" value="${esc(filtroCli)}" data-filtrocli><div id="cli-lista">${cartoesClientes()}</div>`;
  const hoje = paraHoje(), prox = db.retornos.filter(r => r.status === 'pendente' && r.data > hojeISO()).sort((a, b) => a.data.localeCompare(b.data));
  const espera = db.retornos.filter(r => r.status === 'perguntado'), prob = db.retornos.filter(problemaAberto);
  return `${topo}${grupo('Com problema', prob, 'problema')}${grupo('Para hoje', hoje, 'hoje')}${grupo('Esperando resposta', espera, 'espera')}${grupo('Próximos', prox, 'prox')}
    ${prob.length + hoje.length + espera.length + prox.length ? '' : '<div class="vazio">Nenhum retorno ainda. Quando você terminar uma ordem de serviço, o cliente aparece aqui no dia seguinte.</div>'}
    <button class="btn sh larga" data-ir="pos">${ic('ajuste')}Quando perguntar</button>`;
}
function cartoesClientes() {
  const f = nomeLimpo(filtroCli), hoje = hojeISO();
  const l = listaClientes().filter(c => !f || nomeLimpo(c.cliente.nome).includes(f) || (/\d/.test(f) && c.chave.includes(f.replace(/\D/g, ''))));
  return l.length ? `<div class="cards" style="margin-top:14px">${l.map(c => {
    const feitos = c.ordens.filter(o => o.status === 'concluida').length, ult = c.retornos.filter(r => r.respondidoEm).sort((a, b) => b.respondidoEm.localeCompare(a.respondidoEm))[0];
    const [cor, rot] = c.retornos.some(problemaAberto) ? ['n', 'Problema'] : c.retornos.some(r => r.status === 'pendente' && r.data <= hoje) ? ['a', 'Perguntar'] : ult?.status === 'ok' ? ['v', 'Satisfeito'] : feitos ? ['c', 'Atendido'] : ['z', 'Novo'];
    return `<div class="card sh"><button class="abre" data-cl="ficha" data-ch="${esc(c.chave)}"><span class="ava ${{ n: 'recusado', v: 'aprovado', z: 'enviado' }[cor] || ''}">${esc(iniciais(c.cliente.nome))}</span><span class="md"><b>${esc(c.cliente.nome || c.cliente.telefone)}</b><small>${feitos ? `${feitos} serviço${feitos > 1 ? 's' : ''}` : 'Nenhum serviço concluído'}${c.ultima ? ' · ' + quando(c.ultima) : ''}</small></span><span class="tag ${cor}">${rot}</span></button></div>`;
  }).join('')}</div>` : `<div class="vazio">${f ? 'Nada encontrado.' : 'Os clientes aparecem aqui a partir dos orçamentos e das ordens.'}</div>`;
}

function vCliente(c) {
  const hoje = hojeISO(), feitas = c.ordens.filter(o => o.status === 'concluida');
  const garantia = feitas.map(fimGarantia).filter(g => g >= hoje).sort().pop(), total = feitas.reduce((s, o) => s + totais(o).total, 0);
  const ev = [];
  c.orcamentos.forEach(o => ev.push({ d: o.data, cor: '', t: o.status === 'rascunho' ? 'Orçamento em rascunho' : `Orçamento ${STATUS[o.status].toLowerCase()}`, s: `${numPDF(o)} · ${brl(totais(o).total)}`, id: o.id }));
  c.ordens.forEach(o => ev.push(o.status === 'concluida' ? { d: fimServico(o), t: servicosTexto(o) || 'Serviço concluído', s: `${numPDF(o)} · concluída`, id: o.id }
    : { d: o.agendaData || o.data, cor: 'q', t: o.retornoDe ? 'Volta para resolver' : servicosTexto(o) || 'Ordem de serviço', s: `${numPDF(o)} · ${rotuloOS(o).toLowerCase()}`, id: o.id }));
  c.retornos.forEach(r => {
    if (r.status === 'pulado') return;
    const base = { rid: r.id }, rot = TIPOS_RET[r.tipo].rot;
    if (r.status === 'pendente') ev.push({ ...base, d: r.data, cor: r.data <= hoje ? 'h' : 'q', t: r.data <= hoje ? 'Falar com o cliente' : 'Próximo contato', s: rot + (r.nota ? ' · ' + r.nota : ''), bt: r.data <= hoje });
    else if (r.status === 'perguntado') ev.push({ ...base, d: r.perguntadoEm, cor: 'h', t: 'Esperando resposta', s: rot });
    else ev.push({ ...base, d: r.respondidoEm, cor: r.status === 'problema' ? 'n' : '', t: r.status === 'ok' ? 'Cliente satisfeito' : problemaAberto(r) ? 'Teve problema' : 'Problema resolvido', s: r.nota || rot });
  });
  ev.sort((a, b) => b.d.localeCompare(a.d));
  return `<div class="cab"><div class="tp"><button class="bk2" id="voltar" aria-label="Voltar">${ic('back')}</button><span class="ava">${esc(iniciais(c.cliente.nome))}</span><span class="md"><b>${esc(c.cliente.nome || c.cliente.telefone)}</b><small>${esc([c.cliente.endereco, c.cliente.cidade].filter(Boolean).join(' · ') || c.cliente.telefone || 'Sem endereço')}</small></span></div>
      <div class="tr"><span>Serviços<b>${feitas.length}</b></span><span>Total<b>${brl(total)}</b></span><span>Garantia até<b>${garantia ? dataBR(garantia).slice(0, 5) + (garantia.slice(0, 4) !== hoje.slice(0, 4) ? '/' + garantia.slice(2, 4) : '') : '—'}</b></span></div></div>
    <div class="acoes"><button class="btn sh" data-cl="zap">${ic('chat')}WhatsApp</button>${c.cliente.telefone ? `<a class="btn sh" href="tel:+${foneWhats(c.cliente.telefone)}">${ic('fone')}Ligar</a>` : ''}<button class="btn sh" data-cl="orcamento">${ic('file')}Orçar</button></div>
    <label for="casa">Sobre a casa (só você vê)</label><textarea id="casa" data-casa rows="2" placeholder="ex.: quadro antigo, sem DR, rede 220 V">${esc(fichaDe(c)?.casa)}</textarea>
    <div class="rot">Lembrar de falar em</div><div class="chips" style="padding-top:0">${[['7', '7 dias'], ['30', '30 dias'], ['180', '6 meses']].map(([n, t]) => `<button class="chip sh lemb" data-cl="lembrar" data-n="${n}">${t}</button>`).join('')}</div>
    <div class="sub">Linha do tempo</div>
    <div class="lin">${ev.map(e => `<div class="ev ${e.cor || ''}"><button class="evb" ${e.id ? `data-cl="doc" data-id="${e.id}"` : `data-cl="retorno" data-rid="${e.rid}"`}><small>${maiuscula(quando(e.d))}</small><b>${esc(e.t)}</b><span>${esc(e.s)}</span></button>${e.bt ? `<div class="bt2"><button class="z" data-cl="perguntar" data-rid="${e.rid}">${ic('chat')}Perguntar no WhatsApp</button></div>` : ''}</div>`).join('')}</div>`;
}

function vRetorno(r) {
  const o = ordemRet(r), nome = primeiroNome(r.cliente.nome), k = chaveDe(r.cliente), volta = r.voltaId && db.ordens.find(x => x.id === r.voltaId);
  const prox = db.retornos.filter(x => x !== r && x.status === 'pendente' && chaveDe(x.cliente) === k).sort((a, b) => a.data.localeCompare(b.data))[0];
  const op = (s, i, t, c) => `<button class="${c} ${r.status === s ? 'on' : ''}" data-cl="resposta" data-n="${s}" aria-pressed="${r.status === s}">${ic(i)}${t}</button>`;
  return `<div class="bar"><button class="bk sh" id="voltar" aria-label="Voltar">${ic('back')}</button><b>${nome ? 'Retorno de ' + esc(nome) : 'Retorno'}</b><span class="salvo">${ic('check')}Salvo</span></div>
    <div class="ask" style="padding-top:8px"><h2>${r.status === 'problema' ? 'Tem problema' : 'Como foi?'}</h2><p>${o ? `${numPDF(o)} · ${esc(servicosTexto(o) || 'serviço')} · feito ${quando(fimServico(o))}` : TIPOS_RET[r.tipo].rot}</p></div>
    <div class="msg"><textarea data-r="mensagem" rows="5" aria-label="Mensagem">${esc(textoRet(r))}</textarea></div>
    <button class="zap" style="margin-top:12px" data-cl="perguntar" data-rid="${r.id}">${ic('chat')}${r.perguntadoEm ? 'Perguntar de novo' : 'Perguntar no WhatsApp'}</button>
    ${r.perguntadoEm ? `<p class="dica">Última pergunta: ${quando(r.perguntadoEm)}.${r.tentativas ? ` Sem resposta ${r.tentativas} vez${r.tentativas > 1 ? 'es' : ''}.` : ''}</p>` : r.cliente.telefone ? '' : '<p class="dica">Este cliente está sem telefone: o WhatsApp vai pedir para você escolher a conversa.</p>'}
    <div class="sub">O que o cliente respondeu?</div>
    <div class="resp">${op('ok', 'sorri', 'Tudo certo', 'v')}${op('problema', 'alerta', 'Tem problema', 'p')}${op('sem', 'clock', 'Não respondeu', '')}</div>
    <label>${r.status === 'problema' ? 'O que aconteceu?' : 'Anotação'}</label><textarea data-r="nota" rows="3" placeholder="${r.status === 'problema' ? 'ex.: disjuntor da cozinha desarma com o forno' : 'ex.: gostou, quer orçamento para o quarto'}">${esc(r.nota)}</textarea>
    ${r.status === 'problema' ? `<div class="bloco sh"><h3>Resolver</h3>${o && fimGarantia(o) ? `<p>Garantia até ${dataBR(fimGarantia(o))}.</p>` : ''}
      <div class="linha-btns"><button class="btn prim" data-cl="volta">${ic('clip')}${volta ? `Abrir ${numPDF(volta)}` : 'Criar OS de retorno'}</button></div>
      <div class="linha-btns"><button class="btn borda" data-cl="responder">${ic('chat')}Responder</button><button class="btn borda" data-cl="resolvido">${ic('check')}${problemaAberto(r) ? 'Resolvido' : 'Reabrir'}</button></div></div>` : ''}
    ${r.status === 'ok' ? `<button class="btn sh larga" data-cl="indicar">${ic('sorri')}Pedir uma indicação</button>` : ''}
    <div class="linha-btns"><button class="btn sh" data-cl="ficha" data-ch="${esc(k)}">${ic('user')}Ver ficha</button><button class="btn sh perigo" data-cl="apagar">${ic('trash')}Não falar</button></div>
    <div class="foot"><div class="in"><div><small>Próximo contato</small><b class="peq">${prox ? maiuscula(quando(prox.data)) : 'Nenhum'}</b></div><button class="go" data-cl="pronto">Pronto${ic('check')}</button></div></div>`;
}

function vPos() {
  return `<div class="bar"><button class="bk sh" id="voltar" aria-label="Voltar">${ic('back')}</button><b>Seu pós-atendimento</b><span class="salvo">${ic('check')}Salvo</span></div>
    <div class="ask" style="padding-top:8px"><h2>Quando perguntar</h2><p>Vale para toda ordem concluída. O app lembra, e você envia.</p></div>
    <div class="bloco sh">${Object.entries(TIPOS_RET).filter(([k]) => k !== 'avulso').map(([k, t]) => `<label class="liga"><span><b>${t.rot}</b><small>${t.perg}</small></span><input type="checkbox" role="switch" data-pos="${k}"${db.config[k] ? ' checked' : ''}></label>`).join('')}</div>
    <p class="dica">A garantia é lida do passo Assinar da ordem, por exemplo “90 dias” ou “1 ano”.</p>
    <div class="bloco sh"><h3>Mensagens prontas</h3>${Object.entries(ROTULOS_POS).map(([k, r]) => `<label>${r}</label><textarea data-cfg="${k}" rows="4">${esc(db.config[k])}</textarea>`).join('')}
      <p class="dica">O app troca sozinho: {nome}, {empresa}, {dia} (dia do serviço), {garantia} e {numero}. Para voltar ao texto original, apague tudo.</p></div>`;
}
/* Linha que aparece no passo Assinar da OS. */
function dicaRetorno(o) {
  if (o.status !== 'concluida') return '';
  sincronizarRetornos();
  const r = db.retornos.filter(x => x.ordemId === o.id && x.status === 'pendente').sort((a, b) => a.data.localeCompare(b.data))[0];
  return r ? `<p class="dica">${r.data <= hojeISO() ? 'Já dá para perguntar como ficou o serviço: veja em Clientes.' : `O app lembra você de falar com o cliente ${r.data === somaDias(hojeISO(), 1) ? 'amanhã' : 'em ' + quando(r.data)}.`}</p>` : '';
}

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-cl]'); if (!b) return;
  const d = b.dataset, r = db.retornos.find(x => x.id === (d.rid || retId));
  switch (d.cl) {
    case 'aba': abaCli = d.n; return render();
    case 'ficha': cliChave = d.ch; return ir('cliente');
    case 'retorno': retId = d.rid; return ir('retorno');
    case 'doc': { const o = achar(d.id); if (o.tipo === 'os') etapaOS = passoDe(o); return ir(o.tipo === 'os' ? 'os' : 'editar', o.id); }
    case 'perguntar': return perguntar(r);
    case 'adiar': r.data = somaDias(hojeISO(), 1); r.adiado = true; salvar(); render(); return aviso('Adiado para amanhã');
    case 'resposta':
      if (d.n === 'sem') {
        Object.assign(r, { status: 'pendente', data: somaDias(hojeISO(), 3), adiado: true, tentativas: (r.tentativas || 0) + 1, perguntadoEm: r.perguntadoEm || hojeISO(), respondidoEm: '' });
        salvar(); history.back(); return aviso(`Lembro você de novo em ${dataBR(r.data).slice(0, 5)}`);
      }
      Object.assign(r, { status: d.n, respondidoEm: hojeISO(), resolvido: false }); salvar(); return render();
    case 'volta': {
      let v = r.voltaId && db.ordens.find(o => o.id === r.voltaId);
      if (!v) {
        const o = ordemRet(r); v = novaOS();
        Object.assign(v, { cliente: { nome: '', telefone: '', endereco: '', cidade: '', ...r.cliente }, problema: r.nota, retornoDe: o ? numPDF(o) : 'retorno', mostrarValores: false, servicos: o ? o.servicos.map(s => ({ ...s, preco: 0, feito: false })) : [] });
        r.voltaId = v.id; salvar();
      }
      etapaOS = passoDe(v); return ir('os', v.id);
    }
    case 'responder': return abrirWhats(r.cliente.telefone, msgRetorno(r, 'msgPosProblema'));
    case 'indicar': return abrirWhats(r.cliente.telefone, msgRetorno(r, 'msgPosIndica'));
    case 'resolvido': if (problemaAberto(r)) r.resolvido = true; else { r.resolvido = false; if (!porResolver(r)) r.voltaId = null; } salvar(); return render();
    case 'pronto': return history.back();
    case 'apagar':
      if (!confirm('Tirar este contato da lista?')) return;
      // Nos automáticos fica um registro, senão a sincronização criaria de novo.
      if (r.tipo === 'avulso') db.retornos = db.retornos.filter(x => x !== r); else Object.assign(r, { status: 'pulado', respondidoEm: '' });
      salvar(); return history.back();
    case 'lembrar': {
      const c = acharCliente(cliChave), data = d.n === '180' ? somaMeses(hojeISO(), 6) : somaDias(hojeISO(), d.n);
      db.retornos.push({ id: uid(), tipo: 'avulso', cliente: { nome: '', telefone: '', ...c.cliente }, data, status: 'pendente', nota: '' });
      salvar(); render(); return aviso(`Lembrete para ${dataBR(data)}`);
    }
    case 'zap': return abrirWhats(acharCliente(cliChave).cliente.telefone, '');
    case 'orcamento': { const c = acharCliente(cliChave).cliente, o = novoOrcamento(); Object.assign(o.cliente, c); salvar(); return ir('editar', o.id); }
  }
});
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  if (d.filtrocli !== undefined) { filtroCli = el.value; $('#cli-lista').innerHTML = cartoesClientes(); }
  if (d.casa !== undefined) { fichaDe(acharCliente(cliChave), true).casa = el.value; salvar(); }
  if (d.pos) { db.config[d.pos] = el.checked; salvar(); }
  if (d.r) { const r = db.retornos.find(x => x.id === retId); if (r) { r[d.r] = el.value; salvar(); } }
});
