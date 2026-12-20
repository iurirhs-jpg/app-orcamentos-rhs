'use strict';
/* Etapa Local do orçamento: opção C (escolha de Iuri, 20/12/2026).
   Adicionais que aumentam o valor quando algo dificulta o serviço, e fotos do local.
   ADICIONAIS_PADRAO e a soma no total ficam no app.js, porque são usados ao carregar os dados. */

const MAX_FOTOS = 10;
const adicTexto = a => a.tipo === 'pct' ? `+${Number(a.v).toLocaleString('pt-BR')}%` : `+${brl(a.v)}`;

/* ---------- fotos ----------
   Ficam no IndexedDB, porque o localStorage só tem uns 5 MB. No orçamento vai só { id, pdf, legenda }. */
const fotosMem = new Map();
let bancoFotos = null;
function abrirFotos() {
  return bancoFotos ||= new Promise((ok, erro) => {
    const r = indexedDB.open('rhs-fotos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fotos');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { bancoFotos = null; erro(r.error); };
  });
}
async function comFotos(modo, fn) {
  const b = await abrirFotos();
  return new Promise((ok, erro) => {
    const t = b.transaction('fotos', modo), r = fn(t.objectStore('fotos'));
    t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => erro(t.error);
  });
}
async function lerFoto(id) {
  if (!fotosMem.has(id)) { const f = await comFotos('readonly', s => s.get(id)).catch(() => null); if (f) fotosMem.set(id, f); }
  return fotosMem.get(id) || null;
}
const gravarFoto = (id, dados) => comFotos('readwrite', s => s.put(dados, id)).then(() => fotosMem.set(id, dados));
// Apaga as fotos que nenhum orçamento usa mais.
async function limparFotos() {
  try {
    const guardadas = await comFotos('readonly', s => s.getAllKeys()); // antes de olhar os orçamentos: foto chegando agora não vira sobra
    const usadas = new Set(db.orcamentos.flatMap(o => (o.fotos || []).map(f => f.id))), sobras = guardadas.filter(k => !usadas.has(k));
    if (sobras.length) await comFotos('readwrite', s => { sobras.forEach(k => s.delete(k)); });
    sobras.forEach(k => fotosMem.delete(k));
  } catch { }
}
// Diminui e regrava em JPEG; nisso a localização que a câmera grava na foto também sai.
async function prepararFoto(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await carregarImg(url), k = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.78);
  } finally { URL.revokeObjectURL(url); }
}
async function juntarFotos(o, arquivos) {
  o.fotos ||= [];
  const vaga = MAX_FOTOS - o.fotos.length, lista = [...arquivos].slice(0, Math.max(0, vaga));
  let erro = 0;
  if (lista.length) aviso('Guardando…');
  for (const a of lista) {
    try { const id = uid(); await gravarFoto(id, await prepararFoto(a)); o.fotos.push({ id, pdf: true, legenda: '' }); salvar(); } catch { erro++; }
  }
  try { navigator.storage?.persist?.(); } catch { }
  if (tela === 'editar' && atualId === o.id && etapa === 3) render();
  aviso(erro ? 'Não deu para guardar ' + (erro === 1 ? 'uma foto' : erro + ' fotos') : arquivos.length > lista.length ? `O limite é de ${MAX_FOTOS} fotos` : lista.length === 1 ? 'Foto guardada' : lista.length + ' fotos guardadas');
}
function mostrarFotos() { // põe as imagens nos quadros já desenhados
  document.querySelectorAll('img[data-foto]:not([src])').forEach(async i => { const f = await lerFoto(i.dataset.foto); if (f) i.src = f; else i.alt = 'Foto não encontrada'; });
}
async function fotosDoPDF(o) {
  if (o.tipo === 'os') return [];
  const l = [];
  for (const f of (o.fotos || []).filter(f => f.pdf)) { const d = await lerFoto(f.id), img = d && await carregarImg(d).catch(() => null); if (img) l.push({ img, legenda: f.legenda }); }
  return l;
}

/* ---------- cópia de segurança, com as fotos ---------- */
async function exportarCopia() {
  const fotos = {};
  for (const o of db.orcamentos) for (const f of o.fotos || []) { const d = await lerFoto(f.id); if (d) fotos[f.id] = d; }
  baixar(new Blob([JSON.stringify({ ...db, fotos })], { type: 'application/json' }), `copia-orcamentos-rhs-${hojeISO()}.json`);
}
async function importarFotos(novo) { // tira as fotos do arquivo e guarda no banco próprio; devolve quantas falharam
  const fotos = novo.fotos || {}; delete novo.fotos;
  let falhas = 0;
  for (const [id, d] of Object.entries(fotos)) if (/^data:image\/jpeg;base64,/.test(d)) await gravarFoto(id, d).catch(() => falhas++);
  return falhas;
}

/* ---------- valores para mostrar ao cliente ----------
   Com o adicional escondido, ele é dividido entre os serviços, na proporção do preço.
   A sobra dos centavos fica no último, para a soma bater com o total. */
const adicVisivel = o => { const t = totais(o); return t.adic > 0 && (o.mostrarAdic !== false || !t.serv); };
const adicLinhas = o => adicVisivel(o) ? totais(o).adics.filter(a => a.valor) : [];
function servicosPDF(o) {
  const t = totais(o), lista = o.servicos.map(s => ({ ...s, total: (Number(s.qtd) || 0) * (Number(s.preco) || 0) }));
  if (!t.adic || adicVisivel(o)) return lista;
  const pagos = lista.filter(s => s.total > 0), alvo = Math.round((t.serv + t.adic) * 100);
  let soma = 0;
  pagos.forEach((s, i) => {
    const c = i === pagos.length - 1 ? alvo - soma : Math.round(s.total / t.serv * alvo);
    soma += c; s.total = c / 100;
    const q = Number(s.qtd), un = Math.round(c / q); s.preco = un / 100; s.semUnit = Math.round(un * q) !== c; // "cada" só quando a conta fecha
  });
  return lista;
}

/* ---------- tela da etapa ---------- */
const chaveLocal = (on, acao, rotulo, extra = '') => `<button class="loc-sw ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="${esc(rotulo)}" data-loc="${acao}" ${extra}></button>`;
const campoAdic = (a, attr) => `<div class="loc-v"><span>Aumenta</span><input type="number" inputmode="decimal" min="0" step="any" value="${a.v || ''}" placeholder="0" ${attr}="v" data-id="${a.id}" aria-label="Quanto aumenta: ${esc(a.nome)}"><select ${attr}="tipo" data-id="${a.id}" aria-label="Em porcentagem ou em reais"><option value="pct"${a.tipo === 'pct' ? ' selected' : ''}>%</option><option value="valor"${a.tipo !== 'pct' ? ' selected' : ''}>R$</option></select></div>`;

function vLocal(o) {
  o.adicionais ||= []; o.fotos ||= [];
  const noOrc = id => o.adicionais.find(a => a.id === id);
  const lista = [...db.config.adicionais.filter(a => a.nome || noOrc(a.id)), ...o.adicionais.filter(a => !db.config.adicionais.some(c => c.id === a.id))];
  const cheio = o.fotos.length >= MAX_FOTOS;
  return `
    <div class="ask"><h2>Como é o local?</h2><p>Marque só o que se aplica. Se não tiver nada, é só continuar.</p></div>
    ${o.fotos.length ? `<div class="loc-ft">${o.fotos.map((f, i) => `<button data-loc="foto" data-i="${i}" aria-label="Abrir foto ${i + 1}"><img data-foto="${f.id}" alt="Foto ${i + 1}">${f.pdf ? '' : '<em>Fora do PDF</em>'}</button>`).join('')}</div>` : ''}
    ${cheio ? `<p class="dica">Limite de ${MAX_FOTOS} fotos. Para pôr outra, apague uma.</p>` : `<div class="loc-bt">
      <label class="addc">${ic('cam')}Tirar foto<input type="file" accept="image/*" capture="environment" data-fotos></label>
      <label class="addc">${ic('plus')}Da galeria<input type="file" accept="image/*" multiple data-fotos></label></div>`}
    <div class="sub">Algo dificulta o serviço?</div>
    ${lista.map(c => {
      const a = noOrc(c.id), m = a || c;
      return `<div class="loc-l sh"><div class="l1"><span class="ico">${ic(c.icone || 'alerta')}</span><span class="md"><b>${esc(m.nome || 'Adicional')}</b><small>${[c.desc, Number(m.v) && !a ? adicTexto(m) : ''].filter(Boolean).map(esc).join(' · ') || (a ? 'Neste orçamento' : 'Sem valor ainda')}</small></span>${chaveLocal(!!a, 'liga', m.nome, `data-id="${c.id}"`)}</div>
        ${a ? campoAdic(a, 'data-lv') : ''}</div>`;
    }).join('')}
    <button class="addc" data-loc="config">${ic('ajuste')}Mudar ou criar adicionais</button>
    ${o.adicionais.length ? `<div class="loc-l sh"><div class="l1"><span class="md"><b>Mostrar o adicional no PDF</b><small>${o.mostrarAdic !== false ? 'O cliente vê cada adicional' : 'Entra no preço dos serviços'}</small></span>${chaveLocal(o.mostrarAdic !== false, 'mostrar', 'Mostrar o adicional no PDF')}</div></div>` : ''}`;
}
const rotuloTotal = o => { const a = totais(o).adic; return a ? `Total · adicionais ${brl(a)}` : 'Total'; };

/* ---------- foto aberta ---------- */
function abrirFoto(o, i) {
  const f = o.fotos[i], m = $('#modal'); if (!f) return;
  m.innerHTML = `<div class="folha"><header><h3>Foto ${i + 1}</h3><button class="btn prim" data-fechar>Pronto</button></header><div class="corpo">
    <img class="loc-gr" data-foto="${f.id}" alt="Foto ${i + 1}">
    <label>Legenda (opcional)</label><input data-legenda="${i}" value="${esc(f.legenda)}" maxlength="60" placeholder="ex.: quadro atual">
    <div class="loc-l"><div class="l1"><span class="md"><b>Colocar no PDF</b><small>Desligada, fica só no seu celular</small></span>${chaveLocal(f.pdf, 'nopdf', 'Colocar no PDF', `data-i="${i}"`)}</div></div>
    <button class="btn perigo" data-loc="apagar" data-i="${i}">${ic('trash')}Apagar foto</button></div></div>`;
  m.hidden = false; mostrarFotos();
}

/* ---------- valores de cada adicional (aba Serviços) ---------- */
let adicAberto = '';
function vAdicionais() {
  return `
    <div class="bar"><button class="bk sh" id="voltar" aria-label="Voltar">${ic('back')}</button><b>Adicionais</b><span class="salvo">${ic('check')}Salvo</span></div>
    <div class="ask"><h2>Quanto aumenta?</h2><p>Você define uma vez e só liga no orçamento. A % conta sobre a mão de obra, sem os materiais.</p></div>
    ${db.config.adicionais.map(a => { const ab = adicAberto === a.id; return `<div class="pr sh"><div class="l1">
      <button class="nm" data-loc="abre" data-id="${a.id}" aria-expanded="${ab}"><b>${esc(a.nome || 'Adicional sem nome')}</b><small>${ab ? 'fechar' : 'editar'}</small></button></div>${campoAdic(a, 'data-av')}
      ${ab ? `<label>Nome</label><input data-av="nome" data-id="${a.id}" value="${esc(a.nome)}" placeholder="ex.: Urgência"><button class="btn perigo" data-loc="tira" data-id="${a.id}">${ic('trash')}Apagar adicional</button>` : ''}</div>`; }).join('')}
    <button class="addc" data-loc="novo">${ic('plus')}Criar outro adicional</button>
    <p class="dica">Mudar aqui vale para os próximos. Orçamento em que o adicional já está ligado fica como está.</p>`;
}

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-loc]'); if (!b) return;
  const d = b.dataset, o = achar(atualId), cfg = db.config.adicionais;
  switch (d.loc) {
    case 'liga': {
      const i = o.adicionais.findIndex(a => a.id === d.id), c = cfg.find(a => a.id === d.id);
      if (i >= 0) o.adicionais.splice(i, 1); else if (c) o.adicionais.push({ id: c.id, nome: c.nome, tipo: c.tipo, v: Number(c.v) || 0 });
      salvar(); render();
      if (i < 0 && c && !Number(c.v)) $(`[data-lv="v"][data-id="${d.id}"]`)?.focus();
      return;
    }
    case 'mostrar': o.mostrarAdic = o.mostrarAdic === false; salvar(); return render();
    case 'config': adicAberto = ''; return ir('adicionais');
    case 'foto': return abrirFoto(o, Number(d.i));
    case 'nopdf': { const f = o.fotos[d.i]; f.pdf = !f.pdf; salvar(); b.classList.toggle('on', f.pdf); b.setAttribute('aria-checked', f.pdf); return; }
    case 'apagar': if (confirm('Apagar esta foto?')) { o.fotos.splice(d.i, 1); salvar(); fecharModal(); render(); limparFotos(); } return;
    case 'abre': adicAberto = adicAberto === d.id ? '' : d.id; return render();
    case 'novo': { const a = { id: uid(), nome: '', icone: 'alerta', desc: '', tipo: 'pct', v: 0 }; cfg.push(a); adicAberto = a.id; salvar(); render(); return $(`[data-av="nome"][data-id="${a.id}"]`)?.focus(); }
    case 'tira': { const a = cfg.find(x => x.id === d.id); if (confirm(`Apagar "${a.nome || 'adicional sem nome'}"?`)) { cfg.splice(cfg.indexOf(a), 1); salvar(); render(); } return; }
  }
});
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  if (d.legenda !== undefined) { achar(atualId).fotos[d.legenda].legenda = el.value; return salvar(); }
  const campo = d.lv || d.av; if (!campo) return;
  const o = achar(atualId), a = (d.lv ? o.adicionais : db.config.adicionais).find(x => x.id === d.id); if (!a) return;
  a[campo] = campo === 'v' ? Math.max(0, Number(el.value) || 0) : el.value; salvar();
  if (d.lv) { $('[data-total]').textContent = brl(totais(o).total); $('[data-rot]').textContent = rotuloTotal(o); }
  else if (campo === 'nome') el.closest('.pr').querySelector('.nm b').textContent = el.value || 'Adicional sem nome';
});
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset, o = achar(atualId);
  if (d.fotos !== undefined && el.files.length && o) { juntarFotos(o, [...el.files]); el.value = ''; return; }
  if (!d.lv || !o) return;
  // Primeira vez que este adicional ganha valor: vira o padrão dos próximos.
  const a = o.adicionais.find(x => x.id === d.id), c = db.config.adicionais.find(x => x.id === d.id);
  if (a && c && Number(a.v) && !Number(c.v)) { c.v = a.v; c.tipo = a.tipo; salvar(); aviso('Valor guardado para os próximos'); }
});

// Só arruma as sobras quando há orçamentos: se os dados não carregaram, não apaga nada.
if (db.orcamentos.length) setTimeout(limparFotos, 3000);
