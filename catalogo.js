'use strict';
/* Serviços por categoria: opção A, botões (escolha de Iuri, 20/12/2026).
   A mesma grade de categorias serve para escolher o serviço (orçamento e OS) e para pôr os preços (aba Serviços).
   CATEGORIAS e categoriaDe ficam no app.js, porque são usadas ao carregar os dados. */

const ICONE_CAT = {
  'Tomadas e interruptores': 'plug', 'Iluminação': 'bulb', 'Chuveiro e ventilador': 'drop', 'Quadro e disjuntores': 'toggle',
  'Fiação': 'ruler', 'Manutenção elétrica': 'ajuste', 'Visita técnica': 'eye', 'Outros': 'zap',
};
const UNIDADE_EXTENSO = { un: 'unidade', m: 'metro', h: 'hora' };
const daCategoria = k => db.catalogo.map((c, i) => [c, i]).filter(([c]) => c.cat === k);
const grade = (atributo, detalhe, marca) => `<div class="grade">${CATEGORIAS.map(k => {
  const l = daCategoria(k), n = marca ? marca(l) : 0;
  return `<button class="tl" ${atributo}="${k}"><span class="ico">${ic(ICONE_CAT[k])}</span>${n ? `<em aria-label="${n} no orçamento">${n}</em>` : ''}<b>${k}</b><small>${detalhe(l)}</small></button>`;
}).join('')}</div>`;

/* ---------- escolher serviço ----------
   catNivel: 0 fechado, 1 na grade, 2 dentro de uma categoria. Cada nível ocupa uma posição no histórico,
   para o botão voltar do celular subir um nível em vez de sair do orçamento. */
let catNivel = 0, catAtual = '', pularPop = false;

function abrirCatalogo() {
  const m = $('#modal');
  catNivel = 1; catAtual = ''; history.pushState(null, '', location.hash);
  m.innerHTML = `<div class="folha cat"><header id="cat-cab"></header>
    <div class="corpo"><div id="cat-lista"></div></div>
    <div class="cat-pe"><div id="cat-tot"></div><button class="btn prim" data-fechar>Pronto</button></div></div>`;
  m.hidden = false;
  desenharCatalogo();
}
function voltaCatalogo() { // chamada pelo popstate; devolve true quando o "voltar" era do catálogo
  if (pularPop) { pularPop = false; return true; }
  if (!catNivel) return false;
  catNivel--;
  if (catNivel) { catAtual = ''; desenharCatalogo(); } else { fecharModal(); render(); }
  return true;
}
function sairCatalogo() { // chamada pelo fecharModal: tira do histórico as posições que o catálogo abriu
  if (!catNivel) return;
  const n = catNivel; catNivel = 0; pularPop = true; history.go(-n);
}

const noOrcamento = (o, c) => o.servicos.find(s => s.nome === c.nome);
function linhaServico(o, [c, i], mostrarCat) {
  const s = noOrcamento(o, c), preco = Number(s ? s.preco : c.preco) || 0, u = UNIDADE_EXTENSO[c.unidade] || c.unidade;
  return `<div class="ln2 sh"><span class="md"><b>${esc(c.nome)}</b><small>${preco ? brl(preco) : 'Sem preço'}${preco && c.unidade && c.unidade !== 'un' ? ' por ' + esc(u) : ''}${mostrarCat ? ' · ' + c.cat : ''}</small></span>
    ${s ? `<button class="mn" data-ct="menos" data-i="${i}" aria-label="Menos">${ic('minus')}</button><input class="qt" type="number" inputmode="decimal" min="0" step="any" value="${s.qtd}" data-ctq="${i}" aria-label="Quantidade de ${esc(c.nome)}">` : ''}<button class="mais" data-ct="mais" data-i="${i}" aria-label="Adicionar ${esc(c.nome)}">${ic('plus')}</button></div>`;
}
function desenharCatalogo() {
  const o = achar(atualId); if (!o || !catNivel) return;
  $('#cat-cab').innerHTML = catAtual
    ? `<button class="b2 sh" data-ct="voltar" aria-label="Voltar às categorias">${ic('back')}</button><h3>${catAtual}</h3>`
    : '<h3>Adicionar serviço</h3>';
  $('#cat-lista').innerHTML = catAtual ? listaCategoria(o)
    : `<input type="search" placeholder="Buscar em todos os serviços" data-ctbusca><div id="cat-meio">${gradeEscolha(o)}</div>`;
  totalCatalogo(o);
}
const gradeEscolha = o => grade('data-ctcat', l => l.length ? `${l.length} serviço${l.length > 1 ? 's' : ''}` : 'Nenhum ainda', l => l.filter(([c]) => noOrcamento(o, c)).length)
  + `<button class="addc" data-add="servicos">${ic('edit')}Digitar outro serviço</button>`;
const listaCategoria = o => daCategoria(catAtual).filter(([c]) => c.nome).map(x => linhaServico(o, x)).join('')
  + `<button class="addc" data-add="servicos">${ic('edit')}Digitar outro serviço</button>
    <p class="dica">O que você digitar fica só ${o.tipo === 'os' ? 'nesta ordem' : 'neste orçamento'}. Para usar sempre, crie na aba Serviços.</p>`;
function buscaCatalogo(o, texto) {
  const f = simples(texto);
  if (!f) return gradeEscolha(o);
  const l = db.catalogo.map((c, i) => [c, i]).filter(([c]) => c.nome && (simples(c.nome).includes(f) || simples(c.cat).includes(f)));
  return (l.map(x => linhaServico(o, x, true)).join('') || '<div class="vazio">Nada encontrado.</div>') + `<button class="addc" data-add="servicos">${ic('edit')}Digitar outro serviço</button>`;
}
function totalCatalogo(o) {
  const n = o.servicos.length + o.materiais.length, itens = `${n} ${n === 1 ? 'item' : 'itens'}`;
  $('#cat-tot').innerHTML = o.tipo === 'os' && !o.mostrarValores ? `<b>${itens}</b>` : `<small>${itens}</small><b>${brl(totais(o).total)}</b>`;
}
// Redesenha só a lista, para não perder o texto da busca nem a rolagem.
function atualizarListaCat(o) {
  const b = $('[data-ctbusca]');
  if (b) $('#cat-meio').innerHTML = buscaCatalogo(o, b.value); else $('#cat-lista').innerHTML = listaCategoria(o);
  totalCatalogo(o);
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-ct], [data-ctcat]'); if (!b) return;
  const o = achar(atualId), d = b.dataset; if (!o) return;
  if (d.ctcat) { catNivel = 2; catAtual = d.ctcat; history.pushState(null, '', location.hash); desenharCatalogo(); $('.folha.cat .corpo').scrollTop = 0; return; }
  if (d.ct === 'voltar') return history.back();
  const c = db.catalogo[d.i], s = noOrcamento(o, c);
  if (d.ct === 'mais') {
    if (s) s.qtd = (Number(s.qtd) || 0) + 1;
    else o.servicos.push({ nome: c.nome, descricao: '', unidade: c.unidade, qtd: 1, preco: Number(c.preco) || 0 });
  } else if (d.ct === 'menos' && s) {
    s.qtd = (Number(s.qtd) || 0) - 1;
    if (s.qtd <= 0) o.servicos.splice(o.servicos.indexOf(s), 1);
  }
  salvar(); atualizarListaCat(o);
});
document.addEventListener('input', e => {
  const el = e.target, o = achar(atualId);
  if (tela === 'precos' && el.dataset.k === 'nome') { el.closest('.pr').querySelector('.nm b').textContent = el.value || 'Serviço sem nome'; return; }
  if (el.dataset.ctbusca !== undefined) { $('#cat-meio').innerHTML = buscaCatalogo(o, el.value); return; }
  if (el.dataset.ctq !== undefined) { const s = noOrcamento(o, db.catalogo[el.dataset.ctq]); if (s) { s.qtd = Math.max(0, Number(el.value) || 0); salvar(); totalCatalogo(o); } }
});
document.addEventListener('change', e => {
  const i = e.target.dataset?.ctq; if (i === undefined || !catNivel) return;
  const o = achar(atualId), s = noOrcamento(o, db.catalogo[i]);
  if (s && !Number(s.qtd)) { o.servicos.splice(o.servicos.indexOf(s), 1); salvar(); setTimeout(() => catNivel && atualizarListaCat(o), 0); }
});

/* ---------- preços (aba Serviços) ---------- */
let catPreco = '', servAberto = '';

function vCatalogo() {
  return `
    <div class="top"><img src="${db.config.logo || LOGO_PADRAO}" alt=""><span>${esc(db.config.nome)}</span></div>
    <div class="regua" style="margin-top:12px"></div>
    <div class="hi"><small>Toque na categoria para pôr seus preços</small><h1>Serviços e preços</h1></div>
    ${grade('data-prcat', l => l.length ? `${l.filter(([c]) => Number(c.preco)).length} de ${l.length} com preço` : 'Nenhum ainda')}
    <button class="addc" data-loc="config">${ic('ajuste')}Adicionais de dificuldade</button>`;
}
function vPrecos() {
  const l = daCategoria(catPreco);
  return `
    <div class="bar"><button class="bk sh" id="voltar" aria-label="Voltar">${ic('back')}</button><b>${catPreco}</b><span class="salvo">${ic('check')}Salvo</span></div>
    <div class="ask"><h2>Quanto você cobra?</h2><p>O preço entra sozinho no orçamento e pode ser mudado lá.</p></div>
    ${l.map(([c, i]) => {
      const u = UNIDADE_EXTENSO[c.unidade] || c.unidade, aberto = servAberto === c.id;
      return `<div class="pr sh"><div class="l1">
        <button class="nm" data-prabre="${c.id}" aria-expanded="${aberto}"><b>${esc(c.nome || 'Serviço sem nome')}</b><small>${u ? 'por ' + esc(u) + ' · ' : ''}${aberto ? 'fechar' : 'editar'}</small></button>
        <span class="vl">R$<input data-c="${i}" data-k="preco" type="number" inputmode="decimal" min="0" step="0.01" value="${c.preco || ''}" placeholder="0,00" aria-label="Preço de ${esc(c.nome)}"></span></div>
        ${aberto ? `<label>Nome do serviço</label><input data-c="${i}" data-k="nome" value="${esc(c.nome)}" placeholder="ex.: Instalação de campainha">
        <div class="grade2"><div><label>Cobrado por</label><input data-c="${i}" data-k="unidade" value="${esc(c.unidade)}" placeholder="un, ponto, m, h"></div>
        <div><label>Categoria</label><select data-c="${i}" data-k="cat">${CATEGORIAS.map(k => `<option${k === c.cat ? ' selected' : ''}>${k}</option>`).join('')}</select></div></div>
        <button class="btn perigo" data-remcat="${i}">${ic('trash')}Apagar serviço</button>` : ''}</div>`;
    }).join('') || '<div class="vazio">Nenhum serviço nesta categoria ainda.</div>'}
    <button class="addc" data-acao="addcat">${ic('plus')}Novo serviço nesta categoria</button>`;
}
function novoServico() {
  const c = { id: uid(), nome: '', unidade: 'un', preco: 0, cat: catPreco };
  db.catalogo.push(c); servAberto = c.id; salvar(); render();
  $(`[data-k="nome"][data-c="${db.catalogo.length - 1}"]`)?.focus();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-prcat], [data-prabre]'); if (!b) return;
  if (b.dataset.prcat) { catPreco = b.dataset.prcat; servAberto = ''; return ir('precos'); }
  servAberto = servAberto === b.dataset.prabre ? '' : b.dataset.prabre; render();
});
