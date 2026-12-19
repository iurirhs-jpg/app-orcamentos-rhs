/* Montar o orçamento por voz.
   O reconhecimento de fala é o do próprio Chrome (Android manda o áudio para o Google e devolve o texto).
   Sem ele, o texto pode ser falado pelo microfone do teclado. A leitura do texto é feita aqui, sem internet:
   números por extenso, serviços do catálogo, cliente, endereço, cômodo, preço e materiais. */

const Reconhecedor = window.SpeechRecognition || window.webkitSpeechRecognition;
const semAcento = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const capitalizar = s => s ? s[0].toUpperCase() + s.slice(1) : s;

const NUMEROS = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500,
  seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900,
};
const SEPARADORES = new Set([',', '.', ';', ':', 'e', 'mais', 'tambem', 'depois', 'alem', 'ai', 'entao']);
const UNIDADES = { metro: 'm', metros: 'm', m: 'm', ponto: 'ponto', pontos: 'ponto', unidade: 'un', unidades: 'un', peca: 'un', pecas: 'un', circuito: 'circuito', circuitos: 'circuito' };
const PRECO = new Set(['reais', 'real', 'conto', 'contos', 'pila', 'pilas']);
const VAZIAS = new Set('de da do das dos a o as os no na nos nas em para pra pro com cada por que eu vou vai fazer ser tem ter preciso precisa quero queria vamos colocar botar ponto pontos unidade unidades metro metros m peca pecas servico servicos eletrico eletrica eletricos ou tipo la aqui isso essa esse num numa ate desfazer refazer desfiz refiz'.split(' '));
const LOCAIS = new Set('cozinha sala quarto quartos banheiro banheiros varanda garagem area lavanderia escritorio corredor jardim suite closet sacada churrasqueira piscina entrada fachada externa externo quintal hall copa despensa deposito loja comercio'.split(' '));
const ENDERECO = new Set(['rua', 'avenida', 'av', 'travessa', 'servidao', 'estrada', 'rodovia', 'alameda', 'endereco']);
// Palavras faladas que equivalem a palavras do catálogo.
const SINONIMOS = {
  lampada: 'luz', lampadas: 'luz', iluminacao: 'luz', plafon: 'luminaria', pendente: 'luminaria', pendentes: 'luminaria',
  fio: 'fiacao', fios: 'fiacao', cabo: 'fiacao', cabos: 'fiacao', cabeamento: 'fiacao', enfiacao: 'fiacao',
  ducha: 'chuveiro', refletor: 'spot', refletores: 'spot', tomadinha: 'tomada',
  trocar: 'troca', troco: 'troca', substituir: 'troca', substituicao: 'troca', trocas: 'troca',
  instalar: 'instalacao', instala: 'instalacao', colocar: 'instalacao', novo: 'instalacao', nova: 'instalacao', novos: 'instalacao', novas: 'instalacao',
  montar: 'montagem', passar: 'passagem', idr: 'dr', diagnosticar: 'diagnostico', avaliar: 'visita', avaliacao: 'visita',
  consertar: 'reparo', conserto: 'reparo', consertos: 'reparo', reparar: 'reparo', emendar: 'emenda',
};
const VERBOS = new Set(['troca', 'instal']); // radicais de "troca" e "instalação"
const VERBO_INICIO = new Set('troca trocar troco substituir instalar instala instalacao colocar montar montagem passar'.split(' '));

function radical(p) {
  let w = semAcento(p);
  w = SINONIMOS[w] || w;
  if (w.length > 4) w = w.replace(/oes$|aes$/, 'ao').replace(/(r|z|l)es$/, '$1').replace(/s$/, '');
  return w.length > 6 ? w.slice(0, 6) : w;
}
const conteudo = nome => semAcento(nome).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w && !VAZIAS.has(w)).map(radical);
// Palavras do catálogo em grupos: "tomada ou interruptor" e "luminária / lustre" são alternativas (um grupo só).
function gruposCatalogo(nome) {
  const grupos = [];
  semAcento(nome).split(/\s+ou\s+|\s*\/\s*/).forEach((parte, k) => {
    const toks = conteudo(parte).filter(t => !VERBOS.has(t));
    toks.forEach((t, j) => { if (k > 0 && j === 0 && grupos.length) grupos[grupos.length - 1].push(t); else grupos.push([t]); });
  });
  return grupos;
}

/* Texto -> lista de peças: números, palavras e separadores. */
function pecas(texto) {
  const bruto = String(texto).replace(/(\d)[.,](\d)/g, '$1§$2').replace(/([,.;!?:])/g, ' $1 ').split(/\s+/).filter(Boolean);
  const out = [];
  for (let i = 0; i < bruto.length; i++) {
    const orig = bruto[i].replace(/§/g, ','), n = semAcento(bruto[i]).replace(/§/g, '.');
    if (/^r\$$/.test(n)) { out.push({ t: 'rs' }); continue; }
    if (/^\d+(\.\d+)?$/.test(n.replace(/^r\$/, ''))) {
      if (n.startsWith('r$')) out.push({ t: 'rs' });
      out.push({ t: 'num', v: parseFloat(n.replace(/^r\$/, '')), orig }); continue;
    }
    if (NUMEROS[n] !== undefined || n === 'mil') {
      let v = 0, parte = n === 'mil' ? 1 : NUMEROS[n], j = i, origs = [orig];
      if (n === 'mil') { v = 1000; parte = 0; }
      while (true) {
        const a = semAcento(bruto[j + 1] || ''), b = semAcento(bruto[j + 2] || '');
        if (a === 'mil') { v += (parte || 1) * 1000; parte = 0; j++; origs.push(bruto[j]); continue; }
        if (a === 'e' && NUMEROS[b] !== undefined && NUMEROS[b] < (parte || v || 1e9) && (parte >= 20 || v >= 1000)) { parte += NUMEROS[b]; j += 2; origs.push(bruto[j - 1], bruto[j]); continue; }
        if (NUMEROS[a] !== undefined && parte >= 100 && NUMEROS[a] < 100) { parte += NUMEROS[a]; j++; origs.push(bruto[j]); continue; }
        break;
      }
      i = j; out.push({ t: 'num', v: v + parte, orig: origs.join(' '), extenso: true }); continue;
    }
    if (SEPARADORES.has(n)) { out.push({ t: 'sep', w: n }); continue; }
    out.push({ t: 'pal', w: n, orig });
  }
  return out;
}

/* Lê o texto falado e devolve cliente, endereço e itens sugeridos. */
function lerFala(texto) {
  const ps = pecas(texto);
  const catalogo = db.catalogo.map((c, i) => ({ i, c, toks: conteudo(c.nome), grupos: gruposCatalogo(c.nome) }));
  const radicaisCat = new Set(catalogo.flatMap(x => x.toks).filter(t => !VERBOS.has(t)));
  const res = { cliente: '', endereco: '', itens: [] };
  const segs = []; let seg = [];
  const fecha = () => { if (seg.length) segs.push(seg); seg = []; };

  for (let i = 0; i < ps.length; i++) {
    const p = ps[i];
    // "cliente Marina Souza" — vai até um número, separador, endereço ou palavra de serviço.
    if (p.t === 'pal' && p.w === 'cliente') {
      fecha(); const nome = [];
      let j = i + 1;
      while (ps[j] && ['e', 'eh', 'chama', 'se', ':', ','].includes(ps[j].w)) j++;
      for (; j < ps.length; j++) {
        const q = ps[j];
        if (q.t !== 'pal' || ENDERECO.has(q.w) || radicaisCat.has(radical(q.w)) || LOCAIS.has(q.w)) break;
        if (q.w === 'e' && nome.length) break;
        nome.push(q.orig);
      }
      if (nome.length) res.cliente = nome.map(capitalizar).join(' ').replace(/\b(Da|De|Do|Das|Dos|E)\b/g, m => m.toLowerCase());
      i = j - 1; continue;
    }
    // "rua das Flores 120" — vai até o primeiro número (o número da casa) ou um separador de pontuação.
    if (p.t === 'pal' && ENDERECO.has(p.w)) {
      fecha(); const end = p.w === 'endereco' ? [] : [capitalizar(p.orig)];
      let j = i + 1;
      while (ps[j] && ['e', 'eh', 'fica', 'na', 'no', ':', ','].includes(ps[j].w)) j++;
      for (; j < ps.length; j++) {
        const q = ps[j];
        if (q.t === 'sep' && q.w !== 'e') break;
        // "Sete de Setembro" é nome de rua; "120" é o número da casa e fecha o endereço.
        if (q.t === 'num' && q.extenso && ps[j + 1]?.t === 'pal' && ps[j + 1].w === 'de') { end.push(capitalizar(q.orig)); continue; }
        if (q.t === 'num') { end.push(q.extenso ? String(q.v) : q.orig); j++; break; }
        if (q.t === 'pal') { if (radicaisCat.has(radical(q.w))) break; end.push(q.orig); }
        if (q.t === 'sep') end.push('e');
      }
      if (end.length) res.endereco = end.join(' ').replace(/\s+,/g, ',');
      i = j - 1; continue;
    }
    if (p.t === 'sep') { fecha(); continue; }
    if (p.t === 'num') {
      const prox = ps[i + 1], ant = ps[i - 1];
      const ehPreco = ant?.t === 'rs' || (prox?.t === 'pal' && PRECO.has(prox.w));
      const temPalavra = seg.some(x => x.t === 'pal' && !VAZIAS.has(x.w) && !PRECO.has(x.w) && !VERBOS.has(radical(x.w)));
      const temNum = seg.some(x => x.t === 'num' && !x.preco);
      const seguidoDeUnidade = prox?.t === 'pal' && UNIDADES[prox.w];
      if (!ehPreco && (temNum || (temPalavra && !seguidoDeUnidade))) fecha();
      seg.push({ ...p, preco: ehPreco }); continue;
    }
    // "duas luminárias troca do chuveiro": um verbo depois de um serviço começa outro item.
    if (p.t === 'pal' && VERBO_INICIO.has(p.w) && seg.some(x => x.t === 'pal' && radicaisCat.has(radical(x.w)))) fecha();
    seg.push(p);
  }
  fecha();

  let proximoMaterial = false;
  for (const s of segs) {
    const pal = s.filter(x => x.t === 'pal');
    const qtd = s.find(x => x.t === 'num' && !x.preco)?.v;
    const preco = s.find(x => x.t === 'num' && x.preco)?.v;
    const unidade = pal.map(x => UNIDADES[x.w]).find(Boolean);
    const material = proximoMaterial || pal.some(x => /^materia/.test(x.w));
    const uteis = pal.filter(x => !/^materia/.test(x.w) && !PRECO.has(x.w) && !VAZIAS.has(x.w) && !LOCAIS.has(x.w) && x.w !== 'cada');
    // Depois de falar "material", o resto vira material.
    if (material) proximoMaterial = true;
    // "…, R$ 150" sozinho: é o preço do item anterior.
    if (!uteis.length && preco !== undefined && res.itens.length) { Object.assign(res.itens[res.itens.length - 1], { preco, precoFalado: true }); continue; }
    if (!uteis.length || uteis.every(x => VERBOS.has(radical(x.w)))) continue;

    // Cômodo: "na cozinha", "no quarto do casal" -> vira o detalhe do item.
    const li = pal.findIndex(x => LOCAIS.has(x.w));
    let local = '';
    if (li >= 0) { const prep = pal[li - 1] && ['na', 'no', 'da', 'do', 'nas', 'nos'].includes(pal[li - 1].w) ? pal[li - 1].orig + ' ' : ''; local = capitalizar((prep + pal[li].orig).toLowerCase()); }

    // Nome escrito como foi falado, sem quantidade, preço e conectivos das pontas.
    const palavrasNome = s.filter(x => x.t === 'pal' && !/^materia/.test(x.w) && !PRECO.has(x.w) && x.w !== 'cada' && !LOCAIS.has(x.w));
    while (palavrasNome.length && (VAZIAS.has(palavrasNome[0].w) || UNIDADES[palavrasNome[0].w])) palavrasNome.shift();
    while (palavrasNome.length && VAZIAS.has(palavrasNome[palavrasNome.length - 1].w)) palavrasNome.pop();
    const falado = capitalizar(palavrasNome.map(x => x.orig).join(' '));

    if (material) {
      res.itens.push({ lista: 'materiais', usar: true, qtd: qtd || 1, preco: preco || 0, nome: falado, unidade: unidade || 'un', descricao: local, falado });
      continue;
    }
    const toks = uteis.map(x => radical(x.w));
    const verbo = toks.find(t => VERBOS.has(t));
    let melhor = null, nota = 0;
    for (const x of catalogo) {
      const acertos = x.grupos.filter(g => g.some(t => toks.includes(t))).length;
      if (!acertos) continue;
      // Acerto vale 10; palavra do catálogo que não foi falada tira 4; o verbo certo soma 3.
      // Sem verbo falado, "instalação" leva vantagem de 1 ("tomada" = instalar ponto de tomada).
      const n = acertos * 10 - (x.grupos.length - acertos) * 4 + (verbo ? (x.toks.includes(verbo) ? 3 : 0) : (x.toks.includes('instal') ? 1 : 0));
      if (n > nota) { nota = n; melhor = x; }
    }
    if (melhor) {
      const ant = res.itens[res.itens.length - 1];
      // "DR e DPS" falado junto: o mesmo item duas vezes seguidas sem quantidade nova vira um só.
      if (ant && ant.cat === melhor.i && qtd === undefined && !local) continue;
      res.itens.push({ lista: 'servicos', usar: true, cat: melhor.i, qtd: qtd || 1, preco: preco ?? (Number(melhor.c.preco) || 0), precoFalado: preco !== undefined, nome: melhor.c.nome, unidade: melhor.c.unidade, descricao: local, falado });
    } else if (falado.length > 2) {
      res.itens.push({ lista: 'servicos', usar: false, cat: -1, qtd: qtd || 1, preco: preco || 0, nome: falado, unidade: unidade || 'un', descricao: local, falado });
    }
  }
  return res;
}

/* ---------- tela ---------- */
const voz = { rec: null, ouvindo: false, base: '', lido: null };

function abrirVoz() {
  const m = $('#modal');
  m.innerHTML = `<div class="folha voz">
    <header><h3>Falar o orçamento</h3><button class="btn" data-fechar>Fechar</button></header>
    <div class="corpo">
      ${Reconhecedor
        ? `<button class="mic" data-voz="mic">${ic('mic')}<span>Toque e fale</span></button>`
        : `<p class="voz-dica">${ic('mic')} Toque no texto abaixo e use o <b>microfone do teclado</b> para falar.</p>`}
      <textarea id="voz-txt" rows="4" placeholder="Ex.: cliente Marina Souza, rua das Flores 120. Três tomadas na cozinha, duas luminárias, troca do chuveiro. Material: dez metros de cabo."></textarea>
      <p class="voz-ex">Diga a quantidade antes de cada serviço. Para preço diferente do catálogo, fale “a 80 reais”.</p>
      <div id="voz-res"></div>
    </div>
  </div>`;
  m.hidden = false;
  if (Reconhecedor) ouvir(); else $('#voz-txt').focus();
}

function ouvir() {
  const ta = $('#voz-txt'); if (!ta) return;
  voz.ouvindo = true; voz.base = ta.value.trim() ? ta.value.trim() + ' ' : '';
  const r = new Reconhecedor();
  r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  r.onresult = e => { const t = [...e.results].map(x => x[0].transcript).join(' '); if ($('#voz-txt')) $('#voz-txt').value = (voz.base + t).trim(); };
  r.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { voz.ouvindo = false; aviso('Libere o microfone para o app'); }
    else if (e.error === 'network') { voz.ouvindo = false; aviso('Sem internet: use o microfone do teclado'); }
  };
  r.onend = () => {
    voz.rec = null;
    if (voz.ouvindo && $('#voz-txt')) { voz.base = $('#voz-txt').value.trim() + ' '; return ouvir(); }
    estadoMic(); analisar();
  };
  voz.rec = r;
  try { r.start(); } catch { voz.ouvindo = false; }
  estadoMic();
}
function parar() { voz.ouvindo = false; if (voz.rec) voz.rec.stop(); else { estadoMic(); analisar(); } }
function estadoMic() {
  const b = $('[data-voz="mic"]'); if (!b) return;
  b.classList.toggle('on', voz.ouvindo);
  b.querySelector('span').textContent = voz.ouvindo ? 'Ouvindo… toque para parar' : 'Toque e fale';
}

function analisar() {
  const ta = $('#voz-txt'), alvo = $('#voz-res'); if (!ta || !alvo) return;
  if (!ta.value.trim()) { alvo.innerHTML = ''; return; }
  voz.lido = lerFala(ta.value);
  desenharLido();
}
function desenharLido() {
  const l = voz.lido, alvo = $('#voz-res');
  const opcoes = sel => db.catalogo.map((c, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${esc(c.nome)}</option>`).join('');
  const linha = (it, k) => `
    <div class="vz-it ${it.usar ? '' : 'off'}">
      <input type="checkbox" data-vi="${k}" data-vk="usar"${it.usar ? ' checked' : ''} aria-label="Usar">
      <input class="q" type="number" inputmode="decimal" min="0" step="any" data-vi="${k}" data-vk="qtd" value="${it.qtd}" aria-label="Quantidade">
      <div class="nm">
        ${it.lista === 'servicos' && it.cat >= 0
          ? `<select data-vi="${k}" data-vk="cat">${opcoes(it.cat)}</select>`
          : `<input data-vi="${k}" data-vk="nome" value="${esc(it.nome)}">`}
        <small>${it.lista === 'materiais' ? 'Material · ' : it.cat < 0 ? 'Não achei no catálogo · ' : ''}${it.descricao ? esc(it.descricao) + ' · ' : ''}ouvi “${esc(it.falado)}”</small>
      </div>
      <b>${brl(it.qtd * it.preco)}</b>
    </div>`;
  const usados = l.itens.filter(i => i.usar);
  alvo.innerHTML = `
    ${l.cliente || l.endereco ? `<div class="vz-cli">${l.cliente ? `<span><small>Cliente</small><b>${esc(l.cliente)}</b></span>` : ''}${l.endereco ? `<span><small>Endereço</small><b>${esc(l.endereco)}</b></span>` : ''}</div>` : ''}
    ${l.itens.length ? `<div class="vz-lista">${l.itens.map(linha).join('')}</div>` : `<p class="voz-ex">Não reconheci nenhum serviço. Tente falar como no exemplo.</p>`}
    <button class="btn prim vz-ok" data-voz="aplicar"${usados.length || l.cliente ? '' : ' disabled'}>${ic('check')}Colocar no orçamento · ${brl(usados.reduce((s, i) => s + i.qtd * i.preco, 0))}</button>`;
}

function aplicarVoz() {
  const l = voz.lido; if (!l) return;
  let o = tela === 'editar' || tela === 'os' ? achar(atualId) : null;
  const novo = !o;
  if (novo) o = novoOrcamento();
  if (l.cliente) o.cliente.nome = l.cliente;
  if (l.endereco) o.cliente.endereco = l.endereco;
  if (l.cliente && !o.cliente.telefone) {
    const ant = db.orcamentos.find(x => x !== o && x.cliente.nome === l.cliente);
    if (ant) ['telefone', 'endereco', 'cidade'].forEach(k => { o.cliente[k] ||= ant.cliente[k] || ''; });
  }
  let n = 0;
  for (const it of l.itens.filter(i => i.usar)) {
    const lista = o[it.lista];
    const ja = lista.find(s => s.nome === it.nome && Number(s.preco) === Number(it.preco) && (s.descricao || '') === (it.descricao || ''));
    if (ja) ja.qtd = (Number(ja.qtd) || 0) + Number(it.qtd);
    else lista.push({ nome: it.nome, descricao: it.descricao || '', unidade: it.unidade || 'un', qtd: Number(it.qtd) || 1, preco: Number(it.preco) || 0 });
    n++;
  }
  salvar(); fecharModal(); voz.lido = null;
  aviso(n ? `${n} ${n === 1 ? 'item colocado' : 'itens colocados'}` : 'Cliente preenchido');
  if (novo) ir('editar', o.id);
  else { if (etapa === 1 && n) etapa = 2; render(); window.scrollTo(0, 0); }
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-voz]'); if (!b) return;
  const a = b.dataset.voz;
  if (a === 'abrir') return abrirVoz();
  if (a === 'mic') return voz.ouvindo ? parar() : ouvir();
  if (a === 'aplicar') return aplicarVoz();
});
document.addEventListener('click', e => {
  // Fechar a folha também desliga o microfone.
  if (e.target === $('#modal') || e.target.closest('[data-fechar]')) { voz.ouvindo = false; voz.rec?.abort(); }
}, true);
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'voz-txt') { clearTimeout(voz.t); voz.t = setTimeout(analisar, 600); return; }
  if (el.dataset.vi === undefined || !voz.lido) return;
  const it = voz.lido.itens[el.dataset.vi], k = el.dataset.vk;
  if (k === 'usar') it.usar = el.checked;
  else if (k === 'qtd') it.qtd = el.value === '' ? 0 : Number(el.value);
  else if (k === 'nome') it.nome = el.value;
  else if (k === 'cat') {
    const c = db.catalogo[el.value]; it.cat = Number(el.value); it.nome = c.nome; it.unidade = c.unidade;
    if (!it.precoFalado) it.preco = Number(c.preco) || 0;
  }
  if (k === 'usar' || k === 'cat') desenharLido();
});
// Quantidade: redesenha só ao sair do campo, para não perder o foco enquanto digita.
document.addEventListener('change', e => { if (e.target.dataset?.vk === 'qtd' && voz.lido) desenharLido(); });
