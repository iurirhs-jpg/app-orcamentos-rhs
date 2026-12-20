'use strict';
/* Ordem de serviço (OS). Nasce de um orçamento ou em branco.
   Usa os mesmos campos de cliente, serviços, materiais e desconto do orçamento, então as telas,
   a voz e o PDF do app.js servem para os dois. Aqui ficam só as partes próprias da OS. */

const STATUS_OS = { aberta: 'Aberta', andamento: 'Em andamento', concluida: 'Concluída', cancelada: 'Cancelada' };
const agoraLocal = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const dataHora = s => { if (!s) return ''; const [d, h] = s.split('T'); return dataBR(d) + (h ? ' às ' + h : ''); };
const agendaTexto = o => o.agendaData ? dataBR(o.agendaData) + (o.agendaHora ? ' às ' + o.agendaHora : '') : '';

function novaOS(orc) {
  const copia = l => orc ? orc[l].map(i => ({ ...i, feito: false })) : [];
  const o = {
    id: uid(), tipo: 'os', numero: db.seqOS++, data: hojeISO(), status: 'aberta',
    orcamentoId: orc ? orc.id : null, orcamentoNum: orc ? numPDF(orc) : '',
    cliente: orc ? { ...orc.cliente } : { nome: '', telefone: '', endereco: '', cidade: '' },
    servicos: copia('servicos'), materiais: copia('materiais'),
    desconto: orc ? { ...orc.desconto } : { tipo: 'valor', v: 0 },
    adicionais: orc ? (orc.adicionais || []).map(a => ({ ...a })) : [], mostrarAdic: orc ? orc.mostrarAdic !== false : true,
    agendaData: '', agendaHora: '', tecnico: db.config.responsavel || '',
    problema: '', relatorio: '', inicio: '', termino: '', garantia: '',
    mostrarValores: !orc, assinatura: null,
  };
  db.ordens.unshift(o); salvar();
  return o;
}
/* A assinatura vale para o que estava escrito na hora. Se a OS mudar depois, precisa assinar de novo. */
const conteudoOS = o => JSON.stringify([o.cliente, o.servicos, o.materiais, o.desconto, o.agendaData, o.agendaHora, o.tecnico, o.problema, o.relatorio, o.inicio, o.termino, o.garantia, o.mostrarValores, ...(o.adicionais?.length ? [o.adicionais, o.mostrarAdic] : [])]); // sem adicional, igual ao que já foi assinado antes
const assinaturaVale = o => !!o.assinatura && o.assinatura.base === conteudoOS(o);

/* ---------- telas: opção B, passo a passo (escolha de Iuri, 19/12/2026) ----------
   1 Agendar, 2 Executar, 3 Assinar. Tocar no passo só navega; quem muda a situação são os
   botões "Começar" e "Terminar". */
let etapaOS = 1;
const passoDe = o => o.status === 'concluida' ? 3 : o.status === 'andamento' ? 2 : 1;
const rotuloOS = o => o.status === 'aberta' && o.agendaData ? 'Agendada' : STATUS_OS[o.status];
function duracao(o) {
  const min = Math.round((new Date(o.termino || agoraLocal()) - new Date(o.inicio)) / 6e4);
  if (!(min >= 0)) return '';
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}

function cartaoOS(o) {
  const ag = agendaTexto(o), assinada = assinaturaVale(o), n = assinada && o.status === 'concluida' ? 4 : passoDe(o);
  const rot = o.status === 'cancelada' ? 'Cancelada' : ['', ag ? 'Agendada' : 'Sem data', 'Executando', 'Falta assinar', 'Assinada'][n];
  return `<div class="card sh"><button data-os="abrir" data-id="${o.id}" style="all:unset;display:block;cursor:pointer">
    <span class="row"><span class="ava ${o.status}">${esc(iniciais(o.cliente.nome))}</span>
    <span class="md"><b>${esc(o.cliente.nome || 'Sem cliente')}</b><small>${ag ? esc(ag) : 'Sem data marcada'}</small></span></span>
    <span class="prog">${[1, 2, 3].map(i => `<i class="${o.status === 'cancelada' ? '' : i < n ? 'f' : i === n ? 'n' : ''}"></i>`).join('')}</span>
    <span class="passo"><b>${rot}</b><span>${numPDF(o)}</span></span>
  </button></div>`;
}
function vOrdens() {
  const chave = o => (o.agendaData || '9999') + (o.agendaHora || '99');
  const abertas = db.ordens.filter(o => o.status === 'aberta' || o.status === 'andamento').sort((a, b) => chave(a).localeCompare(chave(b)));
  const fim = db.ordens.filter(o => !abertas.includes(o));
  const grupo = (t, l) => l.length ? `<div class="grp">${t}<span>${l.length}</span></div><div class="cards">${l.map(cartaoOS).join('')}</div>` : '';
  return `
    <div class="top"><img src="${db.config.logo || LOGO_PADRAO}" alt=""><span>${esc(db.config.nome)}</span></div>
    <div class="regua" style="margin-top:12px"></div>
    <div class="hi"><small>Cada ordem mostra o passo em que está</small><h1>Ordens de serviço</h1></div>
    <button class="novo sh" data-os="nova"><span><b>Nova ordem de serviço</b><small>De um orçamento ou em branco</small></span><svg class="fio circ" viewBox="0 0 328 86" preserveAspectRatio="none" aria-hidden="true"><g class="tr"><path d="M158 11H236L262 35"/><path d="M128 75H236L262 51"/><path d="M286 -6V20"/><path d="M286 92V66"/><path d="M340 43H309"/><circle cx="154" cy="11" r="4"/><circle cx="124" cy="75" r="4"/></g><path class="luz" pathLength="100" d="M158 11H236L262 35"/><path class="luz" pathLength="100" d="M128 75H236L262 51"/><path class="luz" pathLength="100" d="M286 -6V20"/><path class="luz" pathLength="100" d="M286 92V66"/><path class="luz" pathLength="100" d="M340 43H309"/></svg><span class="go">${ic('plus')}</span></button>
    ${grupo('A fazer', abertas)}${grupo('Encerradas', fim)}
    ${db.ordens.length ? '' : '<div class="vazio">Nenhuma ordem de serviço ainda.</div>'}`;
}

function vOS(o) {
  const t = totais(o), feitos = o.servicos.filter(s => s.feito).length, nome = primeiroNome(o.cliente.nome), cancelada = o.status === 'cancelada';
  const campo = (f, rot, extra = '') => `<label>${rot}</label><input data-f="${f}" value="${esc(f.split('.').reduce((a, k) => a[k], o))}" ${extra}>`;
  const texto = (f, rot, ph) => `<label>${rot}</label><textarea data-f="${f}" rows="3" placeholder="${ph}">${esc(o[f])}</textarea>`;
  const feito = passoDe(o); // até onde a ordem já andou
  const p = (n, rot) => { const ok = n < feito || (n === 3 && assinaturaVale(o)); return `<button class="st ${etapaOS === n ? 'now' : ok ? 'done' : ''}" data-os="etapa" data-n="${n}"><span class="n">${ok && etapaOS !== n ? ic('check') : n}</span>${rot}</button>`; };
  const ln = n => `<span class="ln ${feito > n ? 'done' : ''}"></span>`;
  const topo = `<div class="bar"><button class="bk sh" id="voltar" aria-label="Voltar">${ic('back')}</button><b>${nome ? 'OS para ' + esc(nome) : numPDF(o)}</b><span class="salvo">${ic('check')}Salvo</span></div>
    <div class="steps">${p(1, 'Agendar')}${ln(1)}${p(2, 'Executar')}${ln(2)}${p(3, 'Assinar')}</div>
    ${cancelada ? '<p class="alerta">Esta ordem está cancelada. Para usar de novo, reabra no fim da tela Agendar.</p>' : ''}`;
  const rodape = (rot, val, bt, acao) => `<div class="foot"><div class="in"><div><small>${rot}</small><b class="peq">${val}</b></div><button class="go" data-os="${acao}">${bt}${ic('arrow')}</button></div></div>`;

  if (etapaOS === 1) return `${topo}
    <div class="ask"><h2>Quando e onde?</h2><p>${numPDF(o)}${o.retornoDe ? ' · volta da ' + esc(o.retornoDe) : ''}${o.orcamentoNum ? ' · feita a partir do orçamento ' + esc(o.orcamentoNum) : ''}</p></div>
    <div class="bloco sh"><h3>Agendamento</h3>
      <div class="grade2"><div>${campo('agendaData', 'Data', 'type="date"')}</div><div>${campo('agendaHora', 'Hora', 'type="time"')}</div></div>
      ${campo('tecnico', 'Responsável pelo serviço')}
    </div>
    <div class="bloco sh"><h3>Cliente e local</h3>
      ${campo('cliente.nome', 'Nome do cliente', 'autocomplete="off"')}
      ${campo('cliente.telefone', 'WhatsApp', 'type="tel" inputmode="tel"')}
      ${campo('cliente.endereco', 'Endereço do serviço')}
      ${campo('cliente.cidade', 'Cidade/UF')}
      ${texto('problema', 'Pedido ou problema relatado (opcional)', 'ex.: disjuntor do chuveiro desarma')}
    </div>
    <div class="sub" id="os-servicos">Serviços<span>${o.servicos.length || ''}</span></div>
    <div class="sv">${vItens(o, 'servicos')}</div>
    <div class="addv"><button class="addc" data-acao="catalogo">${ic('plus')}Adicionar serviço</button><button class="addc falar" data-voz="abrir">${ic('mic')}Falar</button></div>
    <button class="btn sh larga" data-acao="compartilhar">${ic('chat')}Enviar agendamento ao cliente</button>
    <div class="linha-btns">${cancelada ? `<button class="btn sh" data-os="reabrir">Reabrir</button>` : `<button class="btn sh" data-os="cancelar">${ic('x')}Cancelar OS</button>`}<button class="btn sh perigo" data-os="excluir">${ic('trash')}Excluir</button></div>
    ${cancelada ? '' : rodape('Agendado para', o.agendaData ? dataBR(o.agendaData).slice(0, 5) + (o.agendaHora ? ' às ' + o.agendaHora : '') : 'Sem data', feito > 1 ? 'Continuar' : 'Começar', 'comecar')}`;

  if (etapaOS === 2) return `${topo}
    ${o.inicio ? `<div class="cron">${ic('clock')}<span><small>${o.termino ? 'Das ' + o.inicio.slice(11) + ' às ' + o.termino.slice(11) : 'Começou às ' + o.inicio.slice(11)}</small><b>${duracao(o) || 'Confira os horários'}${o.termino || !duracao(o) ? '' : ' em serviço'}</b></span></div>` : ''}
    <div class="ask"><h2>O que já foi feito?</h2><p>Toque no serviço quando terminar.</p></div>
    ${o.servicos.map((s, i) => `<button class="chk sh ${s.feito ? 'f' : ''}" data-os="feito" data-i="${i}" aria-pressed="${!!s.feito}"><span class="q">${s.feito ? ic('check') : ''}</span><span class="nm"><b>${esc(s.nome || 'Serviço sem nome')}</b>${s.descricao ? `<small>${esc(s.descricao)}</small>` : ''}</span><span class="r">${qtdTexto(Number(s.qtd) || 0, s.unidade)}</span></button>`).join('') || '<div class="vazio">Nenhum serviço nesta ordem.</div>'}
    <button class="addc" data-os="extra">${ic('plus')}Serviço a mais</button>
    <div class="sub">Materiais usados<span>${o.materiais.length || ''}</span></div>
    <div class="sv">${vItens(o, 'materiais')}</div>
    <button class="addc" data-add="materiais">${ic('box')}Adicionar material usado</button>
    <div class="bloco sh"><h3>Anotações</h3>${texto('relatorio', 'O que foi feito (sai no PDF)', 'ex.: trocado o disjuntor, testado com carga')}</div>
    ${cancelada ? '' : feito === 1 ? rodape('Ainda não começou', o.servicos.length + (o.servicos.length === 1 ? ' serviço' : ' serviços'), 'Começar', 'comecar')
      : rodape('Serviços', `${feitos} de ${o.servicos.length} feitos`, feito === 3 ? 'Continuar' : 'Terminar', 'terminar')}`;

  const vale = assinaturaVale(o);
  return `${topo}
    <div class="ask"><h2>${nome ? `Tudo certo, ${esc(nome)}?` : 'Tudo certo?'}</h2><p>O cliente confere e assina com o dedo.</p></div>
    <div class="bloco sh"><h3>${feitos} de ${o.servicos.length} serviço${o.servicos.length === 1 ? '' : 's'} feito${feitos === 1 ? '' : 's'}</h3>
      ${servicosPDF(o).map(s => `<div class="res ${s.feito ? 'f' : ''}">${ic(s.feito ? 'check' : 'minus')}<span>${esc(s.nome || '—')}${s.feito ? '' : ' (não feito)'}</span><b>${o.mostrarValores ? brl(s.total) : qtdTexto(Number(s.qtd) || 0, s.unidade)}</b></div>`).join('')}
      ${o.mostrarValores ? adicLinhas(o).map(a => `<div class="res">${ic('plus')}<span>Adicional: ${esc(a.nome)}</span><b>${brl(a.valor)}</b></div>`).join('') : ''}
      ${o.mostrarValores ? `<div class="res tot"><span>Total${o.materiais.length ? ' com materiais' : ''}${t.desc ? ' e desconto' : ''}</span><b>${brl(t.total)}</b></div>` : ''}
      <label class="chave">Mostrar valores na OS<input type="checkbox" data-os-valores${o.mostrarValores ? ' checked' : ''}></label>
    </div>
    <div class="bloco sh"><h3>Horários e garantia</h3>
      ${campo('inicio', 'Início', 'type="datetime-local"')}
      ${campo('termino', 'Término', 'type="datetime-local"')}
      ${campo('garantia', 'Garantia (opcional)', 'placeholder="ex.: 90 dias na mão de obra"')}
    </div>
    <div class="bloco sh"><h3>Assinatura do cliente</h3>
      ${vale ? `<p>${esc(o.assinatura.nome || 'Cliente')} · ${dataHora(o.assinatura.em)}</p><img class="assin" src="${o.assinatura.img}" alt="Assinatura do cliente">
        <div class="linha-btns"><button class="btn" data-os="reassinar">${ic('edit')}Assinar de novo</button></div>`
      : `${o.assinatura ? '<p class="alerta">A OS mudou depois de assinada. Peça uma nova assinatura; a antiga não sai no PDF.</p>' : ''}
        <label>Nome de quem assina</label><input id="assin-nome" value="${esc(o.assinatura?.nome || o.cliente.nome)}">
        <div class="quadro"><canvas class="assin" id="assin-tela" aria-label="Área para assinar com o dedo"></canvas></div>
        <div class="linha-btns"><button class="btn borda" data-os="limpar">Limpar</button><button class="btn prim" data-os="salvar-assin">${ic('check')}Assinado</button></div>`}
    </div>
    <p class="assin-sit${vale ? ' ok' : ''}" id="assin-sit">${textoAssinatura(o)}</p>
    <button class="zap" data-acao="compartilhar">${ic('share')}Enviar PDF com a mensagem</button>
    <button class="btn sh larga" data-acao="conversa">${ic('chat')}Abrir conversa só com a mensagem</button>
    <div class="sec2"><button class="btn sh" data-acao="ver">${ic('eye')}Ver PDF</button><button class="btn sh" data-acao="baixar">${ic('download')}Baixar PDF</button></div>
    ${dicaRetorno(o)}`;
}

function escolherOrigem() {
  const m = $('#modal');
  const lista = db.orcamentos.filter(o => o.status !== 'recusado' && !ordemDe(o)).sort((a, b) => (b.status === 'aprovado') - (a.status === 'aprovado'));
  m.innerHTML = `<div class="folha"><header><h3>Nova ordem de serviço</h3><button class="btn" data-fechar>Fechar</button></header><div class="corpo">
    <button class="escolha" data-os="branco"><span>${ic('plus')} Em branco</span><span class="sem">preencher</span></button>
    ${lista.length ? '<div class="grp">A partir de um orçamento</div>' : ''}
    ${lista.map(o => `<button class="escolha" data-os="gerar" data-id="${o.id}"><span>${esc(o.cliente.nome || 'Sem cliente')} · ${num(o)}</span><span class="sem">${STATUS[o.status]}</span></button>`).join('')}
  </div></div>`;
  m.hidden = false;
}

/* ---------- assinatura na tela (chamada pelo render, quando o quadro existe) ---------- */
let traco = null;
function prepararAssinatura() {
  const c = $('#assin-tela'); traco = null; if (!c) return;
  const r = c.getBoundingClientRect(), k = 2;
  c.width = Math.round(r.width * k); c.height = Math.round(r.height * k);
  const x = c.getContext('2d'); x.lineWidth = 2.6 * k; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = C.navy;
  traco = { c, x, desenhou: false, ativo: false, caixa: null };
  const ponto = e => { const q = c.getBoundingClientRect(); return [(e.clientX - q.left) * c.width / q.width, (e.clientY - q.top) * c.height / q.height]; };
  const marcaCaixa = (a, b) => { const q = traco.caixa ||= [a, b, a, b]; q[0] = Math.min(q[0], a); q[1] = Math.min(q[1], b); q[2] = Math.max(q[2], a); q[3] = Math.max(q[3], b); };
  c.onpointerdown = e => { traco.ativo = true; try { c.setPointerCapture(e.pointerId); } catch { } const [a, b] = ponto(e); x.beginPath(); x.moveTo(a, b); marcaCaixa(a, b); };
  c.onpointermove = e => { if (!traco.ativo) return; const [a, b] = ponto(e); x.lineTo(a, b); x.stroke(); traco.desenhou = true; marcaCaixa(a, b); };
  // Levantou o dedo: já fica guardada e vai para o PDF. O botão "Assinado" só fecha o quadro.
  c.onpointerup = c.onpointercancel = () => { traco.ativo = false; if (traco.desenhou) { guardarAssinatura(achar(atualId)); situacaoAssinatura(); } };
}
function guardarAssinatura(o) {
  // Guarda só o pedaço desenhado, menor, para não encher a memória do aparelho.
  const f = 14, [x1, y1, x2, y2] = traco.caixa, w = x2 - x1 + 2 * f, h = y2 - y1 + 2 * f, k = Math.min(1, 600 / w);
  const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
  c.getContext('2d').drawImage(traco.c, x1 - f, y1 - f, w, h, 0, 0, c.width, c.height);
  o.assinatura = { img: c.toDataURL('image/png'), nome: $('#assin-nome').value.trim(), em: agoraLocal(), base: conteudoOS(o) };
  salvar();
}
function salvarAssinatura(o) {
  if (!traco?.desenhou) return aviso('Falta assinar');
  guardarAssinatura(o); render(); aviso('Assinatura salva');
}
const textoAssinatura = o => assinaturaVale(o) ? `${ic('check')}A assinatura do cliente vai no PDF.` : `${ic('edit')}O PDF vai sem a assinatura do cliente.`;
function situacaoAssinatura() {
  const e = $('#assin-sit'), o = achar(atualId); if (!e) return;
  e.innerHTML = textoAssinatura(o); e.classList.toggle('ok', assinaturaVale(o));
}

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-os]'); if (!b) return;
  const d = b.dataset, o = achar(d.id || atualId);
  const abrir = x => { fecharModal(); etapaOS = passoDe(x); ir('os', x.id); };
  const passo = n => { etapaOS = n; salvar(); render(); window.scrollTo(0, 0); };
  switch (d.os) {
    case 'nova': return raioNovo(b, escolherOrigem);
    case 'branco': return abrir(novaOS());
    case 'gerar': return abrir(ordemDe(o) || novaOS(o));
    case 'abrir': return abrir(o);
    case 'etapa': return passo(Number(d.n));
    case 'comecar':
      if (o.status === 'aberta') { o.status = 'andamento'; o.inicio ||= agoraLocal(); }
      return passo(2);
    case 'terminar': {
      const falta = o.servicos.filter(s => !s.feito).length;
      if (o.status === 'andamento') {
        const valia = assinaturaVale(o);
        if (falta && !confirm(`${falta === 1 ? 'Falta marcar 1 serviço' : `Faltam marcar ${falta} serviços`}. Terminar assim mesmo?`)) return;
        o.status = 'concluida'; o.termino ||= agoraLocal();
        if (valia) o.assinatura.base = conteudoOS(o); // assinou antes de Terminar: o horário posto pelo app não anula
      }
      return passo(3);
    }
    case 'feito': o.servicos[d.i].feito = !o.servicos[d.i].feito; salvar(); return render();
    case 'extra': passo(1); return abrirCatalogo();
    case 'cancelar': if (confirm('Cancelar esta ordem de serviço?')) { o.status = 'cancelada'; salvar(); render(); } return;
    case 'reabrir': o.status = o.termino ? 'concluida' : o.inicio ? 'andamento' : 'aberta'; return passo(passoDe(o));
    case 'reassinar': o.assinatura = null; salvar(); return render();
    case 'limpar': if (traco) { traco.x.clearRect(0, 0, traco.c.width, traco.c.height); traco.desenhou = false; traco.caixa = null; } o.assinatura = null; salvar(); return situacaoAssinatura();
    case 'salvar-assin': return salvarAssinatura(o);
    case 'excluir': if (confirm(`Excluir a ${numPDF(o)}?`)) { db.ordens = db.ordens.filter(x => x !== o); salvar(); history.back(); } return;
  }
});
document.addEventListener('change', e => {
  const el = e.target, o = achar(atualId);
  if (tela !== 'os' || !o) return;
  if (el.matches('[data-os-valores]')) { o.mostrarValores = el.checked; salvar(); return render(); }
  if (el.matches('[data-f^="agenda"]')) return setTimeout(render, 0); // atualiza o rodapé
  // Mudou algo numa OS já assinada: troca a assinatura antiga pelo aviso.
  if (etapaOS === 3 && o.assinatura && !assinaturaVale(o) && ($('img.assin') || traco?.desenhou)) setTimeout(render, 0);
});
document.addEventListener('input', e => {
  const o = achar(atualId);
  if (e.target.id === 'assin-nome' && traco?.desenhou && o?.assinatura) { o.assinatura.nome = e.target.value.trim(); salvar(); }
});

/* ---------- PDF ---------- */
async function corpoOS(o, f) {
  const { U, M, CW, tx, larg, redondo, linhaH, marca, quebrar, garantir, secao } = f;
  const cinza = { sz: 10.5, w: 700, cor: C.amRot };

  tx('Ordem de serviço', M, f.y + 28, { sz: 30, w: 800 });
  const st = rotuloOS(o), lst = larg(st, 12, 800) + 26;
  redondo(U - M - lst, f.y + 5, lst, 28, 14, C.navy);
  tx(st, U - M - lst / 2, f.y + 23, { sz: 12, w: 800, cor: C.amarelo, al: 'center' });
  f.y += 46;
  if (o.orcamentoNum) { tx('Referente ao orçamento ' + o.orcamentoNum, M, f.y + 10, { sz: 12, cor: C.cinza }); f.y += 22; }

  // Quadro com cliente e agendamento; campo vazio vira "—" para preencher à mão.
  const col = (CW - 60) / 2;
  const linhas = [
    [['Cliente', o.cliente.nome], ['Agendado para', agendaTexto(o)]],
    [['Telefone', o.cliente.telefone], ['Responsável pelo serviço', o.tecnico]],
    [['Endereço', [o.cliente.endereco, o.cliente.cidade].map(s => String(s || '').trim()).filter(Boolean).join(' · ')], ['Início e término', [dataHora(o.inicio), dataHora(o.termino)].filter(Boolean).join(' até ')]],
  ].map(l => l.map(([r, v]) => [r, quebrar(String(v || '').trim() || '—', col, 13, 700)]));
  const alt = linhas.map(l => 22 + Math.max(...l.map(([, v]) => v.length)) * 17 + 8), hq = alt.reduce((a, b) => a + b, 0) + 22;
  garantir(hq);
  redondo(M, f.y, CW, hq, 20, C.amClaro, C.amBorda, 1.5);
  let yy = f.y + 12;
  linhas.forEach((l, i) => {
    l.forEach(([r, v], k) => { const x = M + 20 + k * (col + 20); tx(r, x, yy + 13, cinza); v.forEach((s, j) => tx(s, x, yy + 31 + j * 17, { sz: 13, w: 700 })); });
    yy += alt[i];
  });
  f.y += hq;

  let n = 1;
  const paragrafo = (tit, s) => {
    if (!String(s || '').trim()) return;
    secao(n++, tit);
    quebrar(String(s).trim(), CW, 12).forEach(l => { garantir(18); tx(l, M, f.y + 12, { sz: 12, cor: C.texto }); f.y += 18; });
  };
  const X = M + 34, larguraNome = CW - 34 - 190;
  const tabela = (lista, tit, caixa) => {
    if (!lista.length) return;
    secao(n++, tit); linhaH(M, U - M, f.y);
    lista.forEach(it => {
      const nomeL = quebrar(it.nome || '—', larguraNome, 12.5, 700), detL = it.descricao ? quebrar(it.descricao, larguraNome, 10.5) : [];
      const h = Math.max(38, 20 + nomeL.length * 16 + detL.length * 14), q = Number(it.qtd) || 0;
      if (garantir(h)) { tx(tit + ' (continuação)', M, f.y + 16, { sz: 12.5, w: 800, cor: C.cinza }); f.y += 26; linhaH(M, U - M, f.y); }
      const y0 = f.y;
      if (caixa) { redondo(M + 2, y0 + 10, 17, 17, 4, it.feito ? C.verde : null, it.feito ? C.verde : C.navy, 1.4); if (it.feito) marca(M + 10.5, y0 + 18.5, 4.4, '#FFFFFF', 2); }
      else tx('•', M + 8, y0 + 23, { sz: 14, w: 800 });
      nomeL.forEach((l, k) => tx(l, X, y0 + 23 + k * 16, { sz: 12.5, w: 700 }));
      detL.forEach((l, k) => tx(l, X, y0 + 22 + nomeL.length * 16 + k * 14, { sz: 10.5, cor: C.cinza }));
      tx(qtdTexto(q, it.unidade), o.mostrarValores ? U - M - 100 : U - M, y0 + 23, { sz: 12, cor: C.texto, al: 'right' });
      if (o.mostrarValores) tx(brl(it.total ?? q * (Number(it.preco) || 0)), U - M, y0 + 23, { sz: 12, w: 800, al: 'right' });
      f.y += h; linhaH(M, U - M, f.y);
    });
  };
  paragrafo('Pedido do cliente', o.problema);
  tabela(servicosPDF(o), 'Serviços', true);
  tabela(o.materiais, 'Materiais usados', false);
  if (o.mostrarValores && (o.servicos.length || o.materiais.length)) {
    const t = totais(o); garantir(62); f.y += 10;
    adicLinhas(o).forEach(a => { garantir(20); tx('Adicional: ' + a.nome, U - M - 130, f.y + 12, { sz: 11.5, cor: C.cinza, al: 'right' }); tx(brl(a.valor), U - M, f.y + 12, { sz: 11.5, w: 700, al: 'right' }); f.y += 20; });
    if (t.desc) { tx('Desconto', U - M - 130, f.y + 12, { sz: 11.5, cor: C.cinza, al: 'right' }); tx('− ' + brl(t.desc), U - M, f.y + 12, { sz: 11.5, w: 700, al: 'right' }); f.y += 20; }
    tx('TOTAL', U - M - 160, f.y + 22, { sz: 10.5, w: 800, al: 'right' }); tx(brl(t.total), U - M, f.y + 24, { sz: 20, w: 800, al: 'right' });
    f.y += 32;
  }
  paragrafo('O que foi feito', o.relatorio);
  paragrafo('Garantia', o.garantia);

  // Assinaturas
  const assinado = assinaturaVale(o), w = (CW - 40) / 2;
  garantir(150); f.y += 22;
  const yl = f.y + 84;
  if (assinado) {
    const img = await carregarImg(o.assinatura.img).catch(() => null);
    if (img) { const k = Math.min((w - 20) / img.width, 76 / img.height); f.ctx.drawImage(img, M + (w - img.width * k) / 2, yl - 4 - img.height * k, img.width * k, img.height * k); }
  }
  [[M, (assinado && o.assinatura.nome) || o.cliente.nome || 'Cliente', assinado ? 'Cliente · assinado em ' + dataHora(o.assinatura.em) : 'Assinatura do cliente'], [M + w + 40, o.tecnico || db.config.nome, 'Responsável pelo serviço']].forEach(([x, a, b]) => {
    linhaH(x, x + w, yl, C.navy, 1.2);
    tx(quebrar(a, w, 12, 700)[0], x + w / 2, yl + 18, { sz: 12, w: 700, al: 'center' });
    tx(b, x + w / 2, yl + 33, { sz: 10.5, cor: C.cinza, al: 'center' });
  });
  f.y = yl + 40;
}
