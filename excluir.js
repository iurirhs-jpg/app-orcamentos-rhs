'use strict';
/* Excluir orçamentos e ordens de serviço direto da lista (pedido de Iuri, 20/12/2026).
   Cada grupo tem o botão "Excluir", que abre a folha para marcar um ou vários.
   Nada sai sem a segunda tela, com o botão vermelho. O "Excluir" de dentro do orçamento e da OS usa a mesma confirmação. */

const ehRascunho = o => o.status === 'rascunho';
const osEmBranco = o => o.status === 'aberta' && !o.cliente.nome && !o.cliente.telefone && !o.servicos.length && !o.materiais.length && !o.problema;
const osAberta = o => o.status === 'aberta' || o.status === 'andamento';
const naBusca = o => { const f = filtro.trim().toLowerCase(); return !f || (o.cliente.nome + ' ' + num(o)).toLowerCase().includes(f); };
/* "rapido": o que o atalho do topo marca. Nunca marca de uma vez o que já foi enviado, aprovado ou trabalhado. */
const EX_ORC = { um: 'orçamento', varios: 'orçamentos', rapido: ehRascunho, rotRapido: 'Marcar os rascunhos' };
const EX_OS = { um: 'ordem', varios: 'ordens', fem: true, rapido: osEmBranco, rotRapido: 'Marcar as ordens em branco' };
const EX_GRUPOS = {
  espera: { ...EX_ORC, itens: () => db.orcamentos.filter(o => o.status === 'enviado' && naBusca(o)) },
  recentes: { ...EX_ORC, itens: () => db.orcamentos.filter(o => o.status !== 'enviado' && naBusca(o)) },
  fazer: { ...EX_OS, itens: () => db.ordens.filter(osAberta) },
  encerradas: { ...EX_OS, itens: () => db.ordens.filter(o => !osAberta(o)) },
};
let exGrupo = '', exMarcados = new Set(), exAcao = null, exDesde = 0;

const topoGrupo = (titulo, n, g) => `<div class="grp"><div>${titulo}<span>${n}</span></div><button class="lnk" data-ex="lista" data-g="${g}" aria-label="Excluir em ${titulo}">${ic('trash')}Excluir</button></div>`;
const exNome = (g, n) => `${n} ${n === 1 ? g.um : g.varios}`;

function exDetalhe(o) {
  const n = o.servicos.length + o.materiais.length, itens = n ? `${n} ${n === 1 ? 'item' : 'itens'}` : 'sem serviços';
  return o.tipo === 'os' ? `${numPDF(o)} · ${rotuloOS(o)} · ${o.agendaData ? agendaTexto(o) : 'sem data'} · ${itens}`
    : `${STATUS[o.status]} · ${num(o)} · ${o.data === hojeISO() ? 'hoje' : dataCurta(o.data)} · ${itens}${ordemDe(o) ? ' · tem OS' : ''}`;
}
function exAbrirLista() {
  const m = $('#modal'), g = EX_GRUPOS[exGrupo], l = g.itens(), r = l.filter(g.rapido).length;
  if (!l.length) { fecharModal(); return render(); }
  m.innerHTML = `<div class="folha"><header><h3>Excluir ${g.varios}</h3><button class="btn" data-fechar>Fechar</button></header><div class="corpo">
    ${r ? `<label class="rasc todos"><input type="checkbox" data-exrapido><span class="md"><b>${g.rotRapido} (${r})</b></span></label>` : ''}
    ${l.map(o => `<label class="rasc"><input type="checkbox" data-exid="${o.id}"${exMarcados.has(o.id) ? ' checked' : ''}><span class="md"><b>${esc(o.cliente.nome || 'Sem cliente')}</b><small>${esc(exDetalhe(o))}</small></span>${o.tipo === 'os' ? '' : `<b>${brl(totais(o).total)}</b>`}</label>`).join('')}
    </div><div class="rasc-pe"><button class="btn perigo-cheio" data-ex="conferir"></button></div></div>`;
  m.hidden = false; exContar();
}
function exContar() {
  const g = EX_GRUPOS[exGrupo], n = exMarcados.size, b = $('[data-ex="conferir"]'), t = $('[data-exrapido]');
  if (t) t.checked = g.itens().filter(g.rapido).every(o => exMarcados.has(o.id));
  b.disabled = !n; b.innerHTML = n ? `${ic('trash')}Excluir ${exNome(g, n)}` : `Escolha ${g.fem ? 'as' : 'os'} ${g.varios}`;
}

/* Segunda tela: diz o que vai sair e o que se perde. depois() roda após excluir; volta = reabre a folha de marcar. */
function exConfirmar(lista, depois, volta) {
  const m = $('#modal'), os = lista[0].tipo === 'os', g = os ? EX_OS : EX_ORC, n = lista.length;
  const conta = s => lista.filter(o => o.status === s).length, av = [];
  if (os) {
    const c = conta('concluida');
    if (c) av.push(n === 1 ? 'Esta ordem está concluída. Os retornos dela em Clientes saem junto.' : `${c === 1 ? '1 ordem concluída' : `${c} ordens concluídas`} na lista. Os retornos em Clientes saem junto.`);
    if (lista.some(o => o.assinatura)) av.push('A assinatura do cliente também é apagada.');
  } else {
    const a = conta('aprovado'), e = conta('enviado');
    if (n === 1 && (a || e)) av.push(`Este orçamento já foi ${a ? 'aprovado' : 'enviado ao cliente'}.`);
    else if (a || e) av.push(`Na lista há ${[a && `${a} aprovado${a > 1 ? 's' : ''}`, e && `${e} enviado${e > 1 ? 's' : ''}`].filter(Boolean).join(' e ')}.`);
    if (lista.some(ordemDe)) av.push('A ordem de serviço já criada continua na aba Ordens.');
  }
  m.innerHTML = `<div class="folha exc" role="alertdialog" aria-labelledby="exc-t"><span class="lixo">${ic('trash')}</span>
    <h3 id="exc-t">Excluir ${n === 1 ? `est${os ? 'a ordem' : 'e orçamento'}` : exNome(g, n)}?</h3>
    <ul>${lista.slice(0, 4).map(o => `<li><b>${esc(o.cliente.nome || 'Sem cliente')}</b><small>${esc(exDetalhe(o))}</small></li>`).join('')}${n > 4 ? `<li><small>e mais ${n - 4}</small></li>` : ''}</ul>
    ${av.length ? `<p class="alerta">${av.join(' ')}</p>` : ''}
    <p>Não dá para desfazer.</p>
    <button class="btn perigo-cheio" data-ex="sim">${ic('trash')}Sim, excluir</button>
    <button class="btn larga" ${volta ? 'data-ex="voltar"' : 'data-fechar'}>Cancelar</button></div>`;
  m.hidden = false; exDesde = Date.now();
  exAcao = () => {
    const ids = new Set(lista.map(o => o.id)), campo = os ? 'ordens' : 'orcamentos';
    db[campo] = db[campo].filter(o => !ids.has(o.id));
    salvar(); if (!os) limparFotos();
    fecharModal(); depois();
    aviso(n === 1 ? (os ? 'Ordem excluída' : 'Orçamento excluído') : `${exNome(g, n)} ${os ? 'excluídas' : 'excluídos'}`);
  };
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-ex]'); if (!b) return;
  switch (b.dataset.ex) {
    case 'lista': exGrupo = b.dataset.g; exMarcados = new Set(); return exAbrirLista();
    case 'conferir': return exConfirmar(EX_GRUPOS[exGrupo].itens().filter(o => exMarcados.has(o.id)), render, true);
    case 'voltar': return exAbrirLista();
    case 'sim': { // o botão vermelho aparece perto do anterior: ignora o toque duplo
      if (Date.now() - exDesde < 500 || !exAcao) return;
      const f = exAcao; exAcao = null; return f();
    }
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.matches('[data-exid]')) { exMarcados[el.checked ? 'add' : 'delete'](el.dataset.exid); return exContar(); }
  if (el.matches('[data-exrapido]')) {
    const g = EX_GRUPOS[exGrupo];
    g.itens().filter(g.rapido).forEach(o => exMarcados[el.checked ? 'add' : 'delete'](o.id));
    document.querySelectorAll('[data-exid]').forEach(x => (x.checked = exMarcados.has(x.dataset.exid))); exContar();
  }
});
