'use strict';
/* Orçamentos RHS — PWA sem dependências. Dados ficam só no aparelho (localStorage). */

const CHAVE = 'rhs-orcamentos-v1';
// Identidade da RHS, tirada do orçamento RHS-2026-001 enviado por Iuri.
const MARINHO = '#07152d', AMARELO = '#fdc300', TEXTO = '#172033', CINZA = '#5b6472', CELULA = '#f2f4f8', BORDA = '#d8dde6';
const LOGO_PADRAO = 'logo-rhs.png';

const $ = (s, el = document) => el.querySelector(s);
const brl = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hojeISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const dataBR = iso => iso ? iso.split('-').reverse().join('/') : '';
const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + (Number(n) || 0)); return d.toISOString().slice(0, 10); };
const num = o => `${o.data.slice(0, 4)}-${String(o.numero).padStart(3, '0')}`;
const numPDF = o => 'RHS-' + num(o);
const STATUS = { rascunho: 'Rascunho', enviado: 'Enviado', aprovado: 'Aprovado', recusado: 'Recusado' };
const PLURAL = { ponto: 'pontos', un: 'un.', visita: 'visitas', m: 'm', h: 'h', conjunto: 'conjuntos', circuito: 'circuitos', 'm²': 'm²' };
const qtdTexto = (q, u = 'un') => {
  q = Number(q) || 0; u = u || 'un';
  const n = q.toLocaleString('pt-BR');
  return `${n} ${q === 1 ? (u === 'un' ? 'un.' : u) : (PLURAL[u] || u)}`;
};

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
];

// Condições do orçamento RHS-2026-001, usadas como padrão.
const OBS_PADRAO = [
  'O orçamento considera a infraestrutura elétrica existente em condições adequadas. Passagem de novos cabos, criação de circuito, adaptações ou reparos adicionais não estão inclusos e poderão ser avaliados e orçados separadamente.',
  'Data e horário da execução serão combinados previamente.',
].join('\n');

function configPadrao() {
  return { nome: 'RHS Soluções Elétricas', responsavel: '', telefone: '', email: '', cnpj: '', regiao: 'Itapema e região', instagram: '@rhseletrica', logo: null, validade: 7, pagamento: '', obs: OBS_PADRAO };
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
db.config = { ...configPadrao(), ...db.config };
const salvar = () => {
  try { localStorage.setItem(CHAVE, JSON.stringify(db)); }
  catch { aviso('Não deu para salvar no aparelho (memória cheia?)'); }
};

let tela = 'lista', atualId = null, filtro = '';

function aviso(msg) {
  const a = $('#aviso'); a.textContent = msg; a.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => (a.hidden = true), 2400);
}

function totais(o) {
  const soma = l => l.reduce((s, i) => s + (Number(i.qtd) || 0) * (Number(i.preco) || 0), 0);
  const serv = soma(o.servicos), mat = soma(o.materiais), sub = serv + mat;
  let desc = o.desconto.tipo === 'pct' ? sub * (Number(o.desconto.v) || 0) / 100 : (Number(o.desconto.v) || 0);
  desc = Math.min(Math.max(desc, 0), sub);
  return { serv, mat, sub, desc, total: sub - desc };
}

function novoOrcamento() {
  const o = {
    id: uid(), numero: db.seq++, data: hojeISO(), status: 'rascunho',
    cliente: { nome: '', telefone: '', endereco: '', cidade: '' },
    servicos: [], materiais: [],
    desconto: { tipo: 'valor', v: 0 },
    prazo: '', validade: db.config.validade || 7,
    pagamento: db.config.pagamento || '', obs: db.config.obs || '',
  };
  db.orcamentos.unshift(o); salvar();
  return o;
}
const achar = id => db.orcamentos.find(o => o.id === id);

/* ---------- navegação ---------- */
function ir(t, id) {
  if (t === 'novo') { atualId = novoOrcamento().id; t = 'editar'; }
  else if (id) atualId = id;
  tela = t;
  if (location.hash !== '#' + t) history.pushState(null, '', '#' + t);
  render();
  window.scrollTo(0, 0);
}
window.addEventListener('popstate', () => {
  const t = location.hash.slice(1) || 'lista';
  tela = (t === 'editar' && !achar(atualId)) ? 'lista' : (['lista', 'editar', 'catalogo', 'config'].includes(t) ? t : 'lista');
  fecharModal(); render();
});

function render() {
  const app = $('#app');
  document.querySelectorAll('.abas button').forEach(b =>
    b.classList.toggle('ativo', b.dataset.ir === tela || (tela === 'editar' && b.dataset.ir === 'lista')));
  $('#voltar').hidden = tela !== 'editar';
  if (tela === 'editar') { const o = achar(atualId); if (!o) return ir('lista'); $('#titulo').textContent = 'Orçamento ' + numPDF(o); app.innerHTML = vEditar(o); }
  else if (tela === 'catalogo') { $('#titulo').textContent = 'Serviços e preços'; app.innerHTML = vCatalogo(); }
  else if (tela === 'config') { $('#titulo').textContent = 'Dados da empresa'; app.innerHTML = vConfig(); }
  else { $('#titulo').textContent = 'Orçamentos'; app.innerHTML = vLista(); }
}

/* ---------- telas ---------- */
function vLista() {
  const f = filtro.trim().toLowerCase();
  const lista = db.orcamentos.filter(o => !f || (o.cliente.nome + ' ' + num(o)).toLowerCase().includes(f));
  const semPreco = db.catalogo.every(c => !Number(c.preco));
  return `
    <button class="btn prim largo" data-acao="novo">+ Novo orçamento</button>
    ${semPreco ? `<p class="dica">Primeiro passo: coloque seus preços em <b>Serviços</b> e seus dados em <b>Empresa</b>.</p>` : ''}
    <div style="height:12px"></div>
    ${db.orcamentos.length > 3 ? `<input class="busca" type="search" placeholder="Buscar cliente ou número" value="${esc(filtro)}" data-filtro>` : ''}
    ${lista.length ? lista.map(o => `
      <button class="cartao orc" data-abrir="${o.id}">
        <div class="l1"><span>${esc(o.cliente.nome || 'Sem cliente')}</span><span>${brl(totais(o).total)}</span></div>
        <div class="l2"><span>Nº ${num(o)} · ${dataBR(o.data)}</span><span class="chip ${o.status}">${STATUS[o.status]}</span></div>
      </button>`).join('') : `<div class="vazio">${f ? 'Nada encontrado.' : 'Nenhum orçamento ainda.'}</div>`}`;
}

function vItens(o, lista, rotulo) {
  return o[lista].map((it, i) => `
    <div class="item">
      <input data-l="${lista}" data-i="${i}" data-k="nome" value="${esc(it.nome)}" placeholder="${rotulo}" class="forte">
      <input data-l="${lista}" data-i="${i}" data-k="descricao" value="${esc(it.descricao)}" placeholder="Detalhe (opcional), ex.: dois conjuntos de tomada tripla" class="detalhe">
      <div class="nums">
        <div><small>Qtd${it.unidade && it.unidade !== 'un' ? ' (' + esc(PLURAL[it.unidade] || it.unidade) + ')' : ''}</small><input data-l="${lista}" data-i="${i}" data-k="qtd" type="number" inputmode="decimal" min="0" step="any" value="${it.qtd}"></div>
        <div><small>Valor unit. (R$)</small><input data-l="${lista}" data-i="${i}" data-k="preco" type="number" inputmode="decimal" min="0" step="0.01" value="${it.preco}"></div>
        <div class="tot"><small>Total</small><span data-tot="${lista}-${i}">${brl(it.qtd * it.preco)}</span></div>
        <button class="x" data-remover="${lista}" data-i="${i}" aria-label="Remover">&times;</button>
      </div>
    </div>`).join('') || `<p class="dica" style="margin:0">Nenhum item.</p>`;
}

function vEditar(o) {
  const t = totais(o);
  const clientes = [...new Map(db.orcamentos.filter(x => x.cliente.nome).map(x => [x.cliente.nome, x])).keys()];
  return `
    <section class="cartao">
      <h2>Cliente</h2>
      <label>Nome</label><input data-f="cliente.nome" value="${esc(o.cliente.nome)}" list="lista-clientes" autocomplete="off" placeholder="Nome do cliente">
      <datalist id="lista-clientes">${clientes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <label>Telefone</label><input data-f="cliente.telefone" value="${esc(o.cliente.telefone)}" type="tel" inputmode="tel" placeholder="(00) 00000-0000">
      <label>Endereço do serviço</label><input data-f="cliente.endereco" value="${esc(o.cliente.endereco)}" placeholder="Rua, número, bairro">
      <label>Cidade/UF</label><input data-f="cliente.cidade" value="${esc(o.cliente.cidade)}" placeholder="Itapema/SC">
    </section>

    <section class="cartao">
      <h2>Serviços</h2>
      <div id="lst-servicos">${vItens(o, 'servicos', 'Descrição do serviço')}</div>
      <div class="subtot">Serviços: <b data-sub="serv">${brl(t.serv)}</b></div>
      <div class="linha-btns">
        <button class="btn prim" data-acao="catalogo">+ Do catálogo</button>
        <button class="btn" data-add="servicos">+ Avulso</button>
      </div>
    </section>

    <section class="cartao">
      <h2>Materiais</h2>
      <div id="lst-materiais">${vItens(o, 'materiais', 'Material (ex.: cabo 2,5 mm²)')}</div>
      <div class="subtot">Materiais: <b data-sub="mat">${brl(t.mat)}</b></div>
      <div class="linha-btns"><button class="btn" data-add="materiais">+ Material</button></div>
      <p class="dica">Deixe vazio se o cliente compra o material.</p>
    </section>

    <section class="cartao">
      <h2>Condições</h2>
      <label>Desconto</label>
      <div class="grade2">
        <select data-f="desconto.tipo"><option value="valor"${o.desconto.tipo === 'valor' ? ' selected' : ''}>em R$</option><option value="pct"${o.desconto.tipo === 'pct' ? ' selected' : ''}>em %</option></select>
        <input data-f="desconto.v" type="number" inputmode="decimal" min="0" step="0.01" value="${o.desconto.v}">
      </div>
      <div class="grade2">
        <div><label>Prazo de execução</label><input data-f="prazo" value="${esc(o.prazo)}" placeholder="ex.: 2 dias úteis"></div>
        <div><label>Validade (dias)</label><input data-f="validade" type="number" inputmode="numeric" min="1" value="${o.validade}"></div>
      </div>
      <label>Data do orçamento</label><input data-f="data" type="date" value="${o.data}">
      <label>Forma de pagamento</label><textarea data-f="pagamento" placeholder="ex.: Pix, 50% na aprovação e 50% na conclusão">${esc(o.pagamento)}</textarea>
      <label>Observações (uma por linha)</label><textarea data-f="obs" rows="5" placeholder="Garantia, o que não está incluso…">${esc(o.obs)}</textarea>
      <p class="dica">Sem materiais no orçamento, o PDF já avisa que o valor é só de mão de obra. Use **assim** para negrito.</p>
      <label>Situação</label>
      <select data-f="status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${o.status === k ? ' selected' : ''}>${v}</option>`).join('')}</select>
    </section>

    <div class="resumo">
      <div><small>Total${t.desc ? ' (desconto ' + brl(t.desc) + ')' : ''}</small><strong data-total>${brl(t.total)}</strong></div>
      <button class="btn amarelo" data-acao="compartilhar">Enviar PDF</button>
    </div>

    <div class="linha-btns">
      <button class="btn" data-acao="ver">Ver PDF</button>
      <button class="btn" data-acao="duplicar">Duplicar</button>
      <button class="btn perigo" data-acao="excluir">Excluir</button>
    </div>`;
}

function vCatalogo() {
  return `
    <section class="cartao">
      <h2>Seus serviços</h2>
      <p class="dica" style="margin:0 0 8px">Preço fixo de cada serviço. Ele entra sozinho no orçamento e pode ser mudado lá. Unidade: ponto, un, m, visita ou h — no PDF sai “2 pontos”, “10 m”.</p>
      ${db.catalogo.map((c, i) => `
        <div class="cat-item">
          <input data-c="${i}" data-k="nome" value="${esc(c.nome)}" placeholder="Nome do serviço">
          <div class="cat-nums">
            <div><small>Unidade</small><input data-c="${i}" data-k="unidade" value="${esc(c.unidade)}"></div>
            <div><small>Preço (R$)</small><input data-c="${i}" data-k="preco" type="number" inputmode="decimal" min="0" step="0.01" value="${c.preco || ''}" placeholder="0,00"></div>
            <button class="x" data-remcat="${i}" aria-label="Remover">&times;</button>
          </div>
        </div>`).join('')}
      <div class="linha-btns"><button class="btn prim" data-acao="addcat">+ Serviço</button></div>
    </section>`;
}

function vConfig() {
  const c = db.config;
  const campo = (k, rot, extra = '') => `<label>${rot}</label><input data-cfg="${k}" value="${esc(c[k])}" ${extra}>`;
  return `
    <section class="cartao">
      <h2>Aparece no PDF</h2>
      ${campo('nome', 'Nome da empresa')}
      ${campo('responsavel', 'Responsável')}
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
    </section>
    <section class="cartao">
      <h2>Padrões de novos orçamentos</h2>
      <label>Validade (dias)</label><input data-cfg="validade" type="number" inputmode="numeric" min="1" value="${c.validade}">
      <label>Forma de pagamento</label><textarea data-cfg="pagamento" placeholder="ex.: Pix, 50% na aprovação e 50% na conclusão">${esc(c.pagamento)}</textarea>
      <label>Observações (uma por linha)</label><textarea data-cfg="obs" rows="6" placeholder="ex.: Garantia de 90 dias na mão de obra.">${esc(c.obs)}</textarea>
    </section>
    <section class="cartao">
      <h2>Cópia de segurança</h2>
      <p class="dica" style="margin:0">Os orçamentos ficam guardados no navegador do celular. Faça uma cópia de vez em quando.</p>
      <div class="linha-btns">
        <button class="btn" data-acao="exportar">Salvar cópia</button>
        <label class="btn" style="margin:0">Restaurar<input type="file" accept="application/json,.json" data-importar hidden></label>
      </div>
    </section>`;
}

/* ---------- modal do catálogo ---------- */
function abrirCatalogo() {
  const m = $('#modal');
  m.innerHTML = `<div class="folha">
    <header><h3>Adicionar serviço</h3><button class="btn" data-fechar>Pronto</button></header>
    <div class="corpo"><input type="search" placeholder="Buscar" data-buscacat style="margin-bottom:6px"><div id="cat-lista"></div></div>
  </div>`;
  m.hidden = false;
  listarCatalogo('');
}
function listarCatalogo(f) {
  f = f.toLowerCase();
  $('#cat-lista').innerHTML = db.catalogo
    .map((c, i) => [c, i]).filter(([c]) => c.nome.toLowerCase().includes(f))
    .map(([c, i]) => `<button class="escolha" data-pegar="${i}"><span>${esc(c.nome)}</span><span class="${Number(c.preco) ? '' : 'sem'}">${Number(c.preco) ? brl(c.preco) + (c.unidade && c.unidade !== 'un' ? '/' + esc(c.unidade) : '') : 'sem preço'}</span></button>`)
    .join('') || '<p class="dica">Nada encontrado.</p>';
}
function fecharModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }

/* ---------- eventos ---------- */
function setCaminho(obj, caminho, v) { const p = caminho.split('.'); const ult = p.pop(); p.reduce((a, k) => a[k], obj)[ult] = v; }

function atualizarTotais(o) {
  const t = totais(o);
  ['servicos', 'materiais'].forEach(l => o[l].forEach((it, i) => { const e = $(`[data-tot="${l}-${i}"]`); if (e) e.textContent = brl(it.qtd * it.preco); }));
  const s = $('[data-sub="serv"]'); if (s) s.textContent = brl(t.serv);
  const mt = $('[data-sub="mat"]'); if (mt) mt.textContent = brl(t.mat);
  const tt = $('[data-total]'); if (tt) { tt.textContent = brl(t.total); tt.previousElementSibling.textContent = 'Total' + (t.desc ? ' (desconto ' + brl(t.desc) + ')' : ''); }
}

document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  const numerico = el.type === 'number';
  const val = numerico ? (el.value === '' ? 0 : Number(el.value)) : el.value;
  if (d.filtro !== undefined) { filtro = el.value; const pos = el.selectionStart; render(); const b = $('[data-filtro]'); if (b) { b.focus(); b.setSelectionRange(pos, pos); } return; }
  if (d.buscacat !== undefined) return listarCatalogo(el.value);
  if (d.cfg) { db.config[d.cfg] = val; return salvar(); }
  if (d.c !== undefined) { db.catalogo[d.c][d.k] = val; return salvar(); }
  const o = achar(atualId); if (!o) return;
  if (d.l) { o[d.l][d.i][d.k] = val; salvar(); return atualizarTotais(o); }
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
  if (el.matches('[data-logo]') && el.files[0]) {
    db.config.logo = await reduzirImagem(el.files[0], 500); salvar(); render(); aviso('Logo salva');
  }
  if (el.matches('[data-importar]') && el.files[0]) {
    try {
      const novo = JSON.parse(await el.files[0].text());
      if (!novo.config || !Array.isArray(novo.orcamentos)) throw new Error();
      if (!confirm(`Restaurar a cópia com ${novo.orcamentos.length} orçamento(s)? Os dados atuais serão substituídos.`)) return;
      db = novo; salvar(); render(); aviso('Cópia restaurada');
    } catch { aviso('Arquivo inválido'); }
  }
  if (el.matches('[data-f="status"]')) { /* já salvo no input */ }
});

document.addEventListener('click', async e => {
  const b = e.target.closest('button, [data-fechar]');
  if (e.target === $('#modal')) return fecharModal();
  if (!b) return;
  const d = b.dataset;
  if (b.id === 'voltar') return history.back();
  if (d.ir) return ir(d.ir);
  if (d.abrir) return ir('editar', d.abrir);
  if (d.fechar !== undefined) { fecharModal(); return render(); }
  const o = achar(atualId);
  if (d.pegar !== undefined && o) {
    const c = db.catalogo[d.pegar];
    const ja = o.servicos.find(s => s.nome === c.nome && s.preco === c.preco);
    if (ja) ja.qtd = (Number(ja.qtd) || 0) + 1;
    else o.servicos.push({ nome: c.nome, descricao: '', unidade: c.unidade, qtd: 1, preco: Number(c.preco) || 0 });
    salvar(); aviso(`${c.nome} adicionado`); return;
  }
  if (d.add && o) { o[d.add].push({ nome: '', unidade: 'un', qtd: 1, preco: 0 }); salvar(); render(); const ins = document.querySelectorAll(`[data-l="${d.add}"][data-k="nome"]`); ins[ins.length - 1]?.focus(); return; }
  if (d.remover && o) { o[d.remover].splice(d.i, 1); salvar(); return render(); }
  if (d.remcat !== undefined) { if (confirm(`Remover "${db.catalogo[d.remcat].nome}" do catálogo?`)) { db.catalogo.splice(d.remcat, 1); salvar(); render(); } return; }
  switch (d.acao) {
    case 'novo': return ir('novo');
    case 'catalogo': return abrirCatalogo();
    case 'addcat': db.catalogo.push({ id: uid(), nome: '', unidade: 'un', preco: 0 }); salvar(); render(); { const ins = document.querySelectorAll('[data-k="nome"][data-c]'); ins[ins.length - 1]?.focus(); } return;
    case 'semlogo': db.config.logo = null; salvar(); return render();
    case 'exportar': return baixar(new Blob([JSON.stringify(db)], { type: 'application/json' }), `copia-orcamentos-rhs-${hojeISO()}.json`);
    case 'duplicar': {
      const c = JSON.parse(JSON.stringify(o)); Object.assign(c, { id: uid(), numero: db.seq++, data: hojeISO(), status: 'rascunho' });
      db.orcamentos.unshift(c); salvar(); aviso('Cópia criada'); return ir('editar', c.id);
    }
    case 'excluir': if (confirm('Excluir este orçamento?')) { db.orcamentos = db.orcamentos.filter(x => x !== o); salvar(); history.back(); } return;
    case 'ver': return verPDF(o, b);
    case 'compartilhar': return compartilhar(o, b);
  }
});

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
const nomeArquivo = o => `Orcamento-RHS-${num(o)}${o.cliente.nome ? '-' + o.cliente.nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') : ''}.pdf`;

function validar(o) {
  if (!o.servicos.length && !o.materiais.length) { aviso('Adicione pelo menos um serviço'); return false; }
  return true;
}

async function comBotao(b, fn) {
  const txt = b.textContent; b.disabled = true; b.textContent = 'Gerando…';
  try { return await fn(); } finally { b.disabled = false; b.textContent = txt; }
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
  const marcarEnviado = () => { if (o.status === 'rascunho') { o.status = 'enviado'; salvar(); render(); } };
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: `Orçamento ${num(o)}`, text: `Orçamento ${num(o)} — ${db.config.nome}` });
      marcarEnviado();
    } catch (err) { if (err.name !== 'AbortError') { baixar(blob, arquivo.name); aviso('PDF baixado'); } }
  } else {
    baixar(blob, arquivo.name); aviso('PDF baixado — anexe no WhatsApp');
  }
}

/* ---------- PDF: desenha em canvas e embala como PDF (JPEG por página) ----------
   Layout baseado no orçamento RHS-2026-001: logo redonda, título em azul-marinho,
   linha amarela, tabelas com cabeçalho cinza-claro, faixa de total em marinho,
   observações em tópicos e rodapé com os dados da RHS. */
async function gerarPDF(o) {
  const W = 1240, H = 1754, M = 108, CW = W - 2 * M, FIM = H - 100;
  const cfg = db.config, t = totais(o), paginas = [];
  const logo = await carregarImg(cfg.logo || LOGO_PADRAO).catch(() => null);
  let ctx, y;

  const fonte = (sz, w = 400) => (ctx.font = `${w} ${sz}px Helvetica, Arial, Roboto, sans-serif`);
  const tx = (s, x, yy, { sz = 18, w = 400, cor = TEXTO, al = 'left' } = {}) => { fonte(sz, w); ctx.fillStyle = cor; ctx.textAlign = al; ctx.fillText(String(s ?? ''), x, yy); };
  const ret = (x, yy, w, h, cor) => { ctx.fillStyle = cor; ctx.fillRect(x, yy, w, h); };
  const borda = (x, yy, w, h) => { ctx.strokeStyle = BORDA; ctx.lineWidth = 1.5; ctx.strokeRect(x, yy, w, h); };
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
  // Texto com trechos em **negrito**: devolve linhas de [{t, b}] já quebradas na largura.
  const quebrarRico = (s, largura, sz) => {
    const palavras = [];
    String(s).split('**').forEach((trecho, i) => trecho.split(' ').filter(Boolean).forEach(p => palavras.push({ t: p, b: i % 2 === 1 })));
    const linhas = [[]]; let larg = 0;
    fonte(sz); const esp = ctx.measureText(' ').width;
    for (const p of palavras) {
      fonte(sz, p.b ? 700 : 400); const lw = ctx.measureText(p.t).width;
      if (larg + lw > largura && linhas[linhas.length - 1].length) { linhas.push([]); larg = 0; }
      linhas[linhas.length - 1].push(p); larg += lw + esp;
    }
    return linhas;
  };
  const desenharRico = (linha, x, yy, sz) => {
    fonte(sz); const esp = ctx.measureText(' ').width;
    for (const p of linha) { fonte(sz, p.b ? 700 : 400); ctx.fillStyle = TEXTO; ctx.textAlign = 'left'; ctx.fillText(p.t, x, yy); x += ctx.measureText(p.t).width + esp; }
  };

  function novaPagina() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    ctx = c.getContext('2d'); ret(0, 0, W, H, '#fff'); paginas.push(c);
    if (logo) {
      ctx.save(); ctx.beginPath(); ctx.arc(M + 80, 170, 80, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(logo, M, 90, 160, 160); ctx.restore();
    }
    const xt = logo ? M + 200 : M;
    tx('ORÇAMENTO DE SERVIÇOS ELÉTRICOS', xt, 140, { sz: 34, w: 700, cor: MARINHO });
    tx(cfg.nome || 'RHS Soluções Elétricas', xt, 172, { sz: 19, cor: CINZA });
    tx('ORÇAMENTO Nº ' + numPDF(o), W - M, 222, { sz: 17, w: 700, cor: MARINHO, al: 'right' });
    tx('EMISSÃO: ' + dataBR(o.data), W - M, 248, { sz: 17, w: 700, cor: MARINHO, al: 'right' });
    tx(`VALIDADE: ${o.validade} dias`, W - M, 274, { sz: 17, w: 700, cor: MARINHO, al: 'right' });
    ret(M, 304, CW, 4, AMARELO);
    y = 360;
  }
  const garantir = h => { if (y + h > FIM) { novaPagina(); return true; } return false; };
  const secao = titulo => { garantir(150); tx(titulo, M, y, { sz: 21, w: 700, cor: MARINHO }); y += 16; };

  // Grade de dados do cliente: pares [rótulo, valor] em duas colunas.
  function grade(linhas) {
    const cw = CW / 2;
    linhas.forEach(par => {
      const vals = par.map(([, v]) => quebrar(v || '—', cw - 36, 18));
      const hv = Math.max(46, Math.max(...vals.map(l => l.length)) * 26 + 20);
      garantir(40 + hv);
      par.forEach(([rot], i) => {
        const x = M + i * cw;
        ret(x, y, cw, 40, CELULA); borda(x, y, cw, 40);
        tx(rot.toUpperCase(), x + 18, y + 26, { sz: 16, w: 700, cor: CINZA });
        borda(x, y + 40, cw, hv);
        vals[i].forEach((l, k) => tx(l, x + 18, y + 40 + 30 + k * 26, { sz: 18 }));
      });
      y += 40 + hv;
    });
    y += 44;
  }

  const X1 = M + CW * 0.64, X2 = M + CW * 0.80;
  function cabTabela(rotulo) {
    [[M, X1 - M, rotulo], [X1, X2 - X1, 'QTD.'], [X2, W - M - X2, 'VALOR']].forEach(([x, w, r]) => {
      ret(x, y, w, 40, CELULA); borda(x, y, w, 40);
      tx(r, x + 18, y + 26, { sz: 16, w: 700, cor: CINZA });
    });
    y += 40;
  }
  function tabela(titulo, rotulo, itens) {
    secao(titulo); cabTabela(rotulo);
    itens.forEach(it => {
      const nome = quebrar(it.nome || '—', X1 - M - 36, 18, 700);
      const det = it.descricao ? quebrar(it.descricao, X1 - M - 36, 18) : [];
      const q = Number(it.qtd) || 0, totalItem = q * (Number(it.preco) || 0);
      const h = Math.max(70, (nome.length + det.length) * 26 + 30);
      if (garantir(h)) { secao(titulo + ' (continuação)'); cabTabela(rotulo); }
      borda(M, y, X1 - M, h); borda(X1, y, X2 - X1, h); borda(X2, y, W - M - X2, h);
      let yy = y + 32;
      nome.forEach(l => { tx(l, M + 18, yy, { sz: 18, w: 700 }); yy += 26; });
      det.forEach(l => { tx(l, M + 18, yy, { sz: 18 }); yy += 26; });
      const meio = y + h / 2 + 6;
      tx(qtdTexto(q, it.unidade), X1 + 18, meio, { sz: 18 });
      if (q !== 1) {
        tx(brl(totalItem), X2 + 18, meio - 8, { sz: 18 });
        tx(brl(it.preco) + ' cada', X2 + 18, meio + 18, { sz: 14, cor: CINZA });
      } else tx(brl(totalItem), X2 + 18, meio, { sz: 18 });
      y += h;
    });
    y += 30;
  }

  novaPagina();

  // Dados do cliente
  secao('DADOS DO CLIENTE');
  const linhasCli = [[['Cliente', o.cliente.nome], ['Telefone', o.cliente.telefone]]];
  if (o.cliente.endereco || o.cliente.cidade) linhasCli.push([['Endereço do serviço', o.cliente.endereco], ['Cidade/UF', o.cliente.cidade]]);
  grade(linhasCli);

  if (o.servicos.length) tabela('DESCRIÇÃO DO SERVIÇO', 'SERVIÇO', o.servicos);
  if (o.materiais.length) tabela('MATERIAIS', 'MATERIAL', o.materiais);

  // Resumo e total
  const resumo = [];
  if (o.servicos.length && o.materiais.length) resumo.push(['Mão de obra', brl(t.serv)], ['Materiais', brl(t.mat)]);
  if (t.desc && !resumo.length) resumo.push(['Subtotal', brl(t.sub)]);
  if (t.desc) resumo.push(['Desconto' + (o.desconto.tipo === 'pct' ? ` (${Number(o.desconto.v).toLocaleString('pt-BR')}%)` : ''), '− ' + brl(t.desc)]);
  garantir(resumo.length * 30 + 130);
  resumo.forEach(([a, v]) => { tx(a, W - M - 260, y + 4, { sz: 18, cor: CINZA, al: 'right' }); tx(v, W - M - 18, y + 4, { sz: 18, al: 'right' }); y += 30; });
  if (resumo.length) y += 8;
  ret(M, y, CW, 96, MARINHO);
  tx(o.materiais.length ? 'TOTAL DO ORÇAMENTO' : 'TOTAL DE MÃO DE OBRA', M + 24, y + 56, { sz: 20, w: 700, cor: '#fff' });
  tx(brl(t.total), W - M - 24, y + 61, { sz: 36, w: 700, cor: '#fff', al: 'right' });
  y += 96 + 56;

  // Observações e condições
  const topicos = [];
  if (!o.materiais.length && o.servicos.length) topicos.push('**O valor informado corresponde exclusivamente à mão de obra.** Todos os materiais necessários para a execução do serviço serão fornecidos e custeados pelo cliente.');
  if (String(o.prazo || '').trim()) topicos.push('**Prazo de execução:** ' + o.prazo.trim());
  if (String(o.pagamento || '').trim()) topicos.push('**Forma de pagamento:** ' + o.pagamento.trim().replace(/\n+/g, ' '));
  String(o.obs || '').split('\n').map(s => s.trim()).filter(Boolean).forEach(s => topicos.push(s));
  if (topicos.length) {
    secao('OBSERVAÇÕES E CONDIÇÕES'); y += 20;
    topicos.forEach(tp => {
      const linhas = quebrarRico('• ' + tp, CW, 18);
      garantir(linhas.length * 27 + 12);
      linhas.forEach(l => { garantir(27); desenharRico(l, M, y, 18); y += 27; });
      y += 12;
    });
  }

  // Rodapé com os dados da RHS (logo depois do conteúdo, como no modelo)
  garantir(120); y += 16;
  ret(M, y, CW, 4, AMARELO); y += 50;
  tx((cfg.nome || 'RHS Soluções Elétricas').toUpperCase(), M, y, { sz: 16, w: 700, cor: CINZA });
  tx('Obrigado pela preferência!', W - M, y + 14, { sz: 16, w: 700, cor: MARINHO, al: 'right' });
  const contato = [cfg.regiao, cfg.telefone && 'WhatsApp ' + cfg.telefone, cfg.instagram && 'Instagram: ' + cfg.instagram, cfg.email].filter(Boolean).join(' • ');
  if (contato) tx(contato, M, y + 26, { sz: 16, cor: CINZA });
  const extra = [cfg.responsavel && 'Responsável: ' + cfg.responsavel, cfg.cnpj && 'CNPJ ' + cfg.cnpj].filter(Boolean).join(' • ');
  if (extra) tx(extra, M, y + 52, { sz: 16, cor: CINZA });

  if (paginas.length > 1) paginas.forEach((c, i) => {
    ctx = c.getContext('2d');
    tx(`${numPDF(o)} · Página ${i + 1} de ${paginas.length}`, W - M, H - 50, { sz: 15, cor: CINZA, al: 'right' });
  });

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
render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
