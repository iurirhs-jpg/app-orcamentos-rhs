'use strict';
/* Montador de quadro elétrico: mescla das opções C e A (escolha de Iuri, 20/12/2026).
   A pessoa escolhe como começar, "Pronto para ajustar" ou "Peça por peça". Depois o editor e os dados são os mesmos.

   orcamento.quadro = { v, auto, entrada: mono|bi|tri, rede: '220'|'127', trilhos, pecas, fios, mat, pdf }
   peça: { id, tipo: disj|dr|dps, polos, a, pos, geral?, uso, nome, bitola, w, sai: { f, n, t } }
   fio:  { a, b, bitola, pente? }, de borne a borne. Bornes: E1 E2 E3 EN ET (entrada), BN BT (barramentos),
   <peça>.s0 (em cima) e <peça>.i0 (embaixo). A saída do circuito fica em peça.sai.

   Sugestão e avisos são apoio: quem dimensiona e confere pela NBR 5410 é o eletricista. */

const QD_MOD = 12, QD_MAX = 5; // espaços por trilho e número máximo de trilhos
const QD_BIT = [1.5, 2.5, 4, 6, 10, 16, 25, 35];
// NBR 5410, tabela 36, método B1, cobre com PVC, 30 °C, um circuito por eletroduto: 2 e 3 condutores carregados.
const QD_IZ = { 2: [17.5, 24, 32, 41, 57, 76, 101, 125], 3: [15.5, 21, 28, 36, 50, 68, 89, 110] };
const QD_A = { disj: [6, 10, 16, 20, 25, 32, 40, 50, 63, 70, 80, 100], dr: [25, 40, 63, 80, 100] };
const QD_USO = {
  chuveiro: { r: 'Chuveiro', ic: 'drop', min: 2.5, a: 40 }, ar: { r: 'Ar-condicionado', ic: 'fan', min: 2.5, a: 16 },
  luz: { r: 'Iluminação', ic: 'bulb', min: 1.5, a: 10 }, tomada: { r: 'Tomadas', ic: 'plug', min: 2.5, a: 20 }, outro: { r: 'Outro', ic: 'zap', min: 1.5, a: 20 },
};
const qdMm = b => String(b).replace('.', ',') + ' mm²';
const qdNF = q => ({ mono: 1, bi: 2, tri: 3 }[q.entrada]);
const qdPlural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
const qdPecas = q => [...q.pecas].sort((a, b) => a.pos - b.pos);
const qdGeral = q => q.pecas.find(p => p.geral);
const qdCirc = q => qdPecas(q).filter(p => p.tipo === 'disj' && !p.geral);
const qdNum = (q, p) => qdCirc(q).indexOf(p) + 1;
const qdDR = q => qdPecas(q).find(p => p.tipo === 'dr');
const qdBitola = (a, carr, min = 1.5) => QD_BIT.find((b, i) => QD_IZ[carr][i] >= a && b >= min) || QD_BIT[QD_BIT.length - 1];
const qdServe = (b, a, carr) => QD_IZ[carr][QD_BIT.indexOf(b)] >= a;
const qdCarrC = p => p.polos === 3 ? 3 : 2, qdCarrQ = q => q.entrada === 'mono' ? 2 : 3;
const qdBitC = p => qdBitola(p.a, qdCarrC(p), QD_USO[p.uso || 'outro'].min);
const qdReserva = n => n <= 6 ? 2 : n <= 12 ? 3 : n <= 30 ? 4 : Math.ceil(n * .15);
const qdPedeN = p => p.polos === 1;
const qdNome = p => p.tipo === 'dr' ? `DR de ${p.a} A` : p.tipo === 'dps' ? 'DPS' : p.geral ? 'Disjuntor geral' : p.nome || 'Circuito sem nome';
const qdTensao = (q, polos) => polos === 1 ? Number(q.rede) : q.rede === '127' ? 220 : 380;
const qdCarga = (q, p) => p.w ? p.w / (qdTensao(q, p.polos) * (p.polos === 3 ? Math.sqrt(3) : 1)) : 0;

/* ---------- espaço nos trilhos ---------- */
function qdOcupados(q, menos) { const s = new Set(); q.pecas.forEach(p => { if (p !== menos) for (let i = 0; i < p.polos; i++) s.add(p.pos + i); }); return s; }
function qdCabe(q, pos, polos, menos) {
  const oc = qdOcupados(q, menos);
  if (pos < 0 || pos % QD_MOD + polos > QD_MOD || pos + polos > q.trilhos * QD_MOD) return false;
  for (let i = 0; i < polos; i++) if (oc.has(pos + i)) return false;
  return true;
}
function qdVaga(q, polos, ini = 0) { for (let p = ini; p < q.trilhos * QD_MOD; p++) if (qdCabe(q, p, polos)) return p; return -1; }

/* ---------- por onde a energia passa ----------
   pot: fontes que chegam ao borne. est: corrente do último disjuntor no caminho e se já passou por DR. */
function qdRede(q) {
  const viz = {}, add = (a, b, p) => { (viz[a] ||= []).push([b, p]); (viz[b] ||= []).push([a, p]); };
  q.fios.forEach(f => add(f.a, f.b));
  q.pecas.forEach(p => { if (p.tipo !== 'dps') for (let k = 0; k < p.polos; k++) add(`${p.id}.s${k}`, `${p.id}.i${k}`, p); });
  const pot = {}, est = {};
  for (const fonte of ['E1', 'E2', 'E3'].slice(0, qdNF(q)).concat('EN', 'ET')) {
    const fila = [[fonte, { a: 0, dr: false }]], visto = new Set([fonte]);
    while (fila.length) {
      const [t, e] = fila.shift(); (pot[t] ||= []).push(fonte); est[t] ||= e;
      for (const [n, p] of viz[t] || []) if (!visto.has(n)) { visto.add(n); fila.push([n, p ? { a: p.tipo === 'disj' ? p.a : e.a, dr: e.dr || p.tipo === 'dr' } : e]); }
    }
  }
  return { pot, est };
}
const qdLiga = (q, a, b, bitola, pente) => q.fios.push({ a, b, bitola, ...(pente ? { pente: true } : {}) });
const qdTem = (q, t) => q.fios.some(f => f.a === t || f.b === t);
const qdSoltar = (q, id) => { q.fios = q.fios.filter(f => ![f.a, f.b].some(t => t.startsWith(id + '.'))); };

/* Liga só o que está faltando: entrada, geral, DPS, DR, barramentos e, em sequência de fases, os circuitos. */
function qdCompletar(q) {
  const nf = qdNF(q), g = qdGeral(q), dr = qdDR(q), carr = qdCarrQ(q), bg = qdBitola(g ? g.a : 63, carr), falta = t => !qdTem(q, t);
  const deG = k => g && k < g.polos ? `${g.id}.i${k}` : 'E' + (k + 1);
  if (g) for (let k = 0; k < Math.min(nf, g.polos); k++) if (falta(`${g.id}.s${k}`)) qdLiga(q, 'E' + (k + 1), `${g.id}.s${k}`, bg);
  if (dr) {
    for (let k = 0; k < Math.min(nf, dr.polos - 1); k++) if (falta(`${dr.id}.s${k}`)) qdLiga(q, deG(k), `${dr.id}.s${k}`, bg);
    if (falta(`${dr.id}.s${dr.polos - 1}`)) qdLiga(q, 'EN', `${dr.id}.s${dr.polos - 1}`, bg);
  }
  if (!qdRede(q).pot.BN) qdLiga(q, dr ? `${dr.id}.i${dr.polos - 1}` : 'EN', 'BN', bg);
  if (!qdRede(q).pot.BT) qdLiga(q, 'ET', 'BT', Math.min(bg, 16));
  qdPecas(q).filter(p => p.tipo === 'dps').forEach((p, i) => {
    if (falta(p.id + '.s0')) qdLiga(q, i < nf ? deG(i) : 'EN', p.id + '.s0', 4);
    if (falta(p.id + '.i0')) qdLiga(q, p.id + '.i0', 'BT', 4);
  });
  const deC = k => dr && k < dr.polos - 1 ? `${dr.id}.i${k}` : deG(k);
  let fase = 0;
  qdCirc(q).forEach(p => {
    const pot = qdRede(q).pot;
    for (let j = 0; j < p.polos; j++) {
      const t = `${p.id}.s${j}`, ja = (pot[t] || []).find(f => /^E\d/.test(f));
      if (ja) fase = Number(ja[1]) - 1;
      else if (falta(t) && j < nf) qdLiga(q, deC(fase), t, bg, true);
      fase = (fase + 1) % nf;
    }
    p.sai = { f: true, n: qdPedeN(p), t: true };
  });
}
const qdReligar = q => { q.fios = []; qdCompletar(q); };

/* ---------- começar ---------- */
const qdBase = f => ({ v: 1, auto: f.modo === 'pronto', entrada: f.entrada, rede: f.rede, trilhos: f.trilhos || 2, pecas: [], fios: [], mat: true, pdf: true });
const qdNovaC = (uso, polos, nome, extra) => { const p = { id: uid(), tipo: 'disj', polos, a: QD_USO[uso].a, pos: 0, uso, nome, w: 0, sai: { f: false, n: false, t: false }, ...extra }; p.bitola = qdBitC(p); return p; };
function qdMontar(f) {
  const q = qdBase(f), nf = qdNF(q), forte = f.rede === '127' && nf > 1 ? 2 : 1; // 220 V em rede 127/220 usa duas fases
  const topo = [{ id: uid(), tipo: 'disj', geral: true, polos: nf, a: f.geral }];
  if (f.dps) for (let i = 0; i < nf; i++) topo.push({ id: uid(), tipo: 'dps', polos: 1 });
  if (f.dr) topo.push({ id: uid(), tipo: 'dr', polos: nf === 1 ? 2 : 4, a: QD_A.dr.find(a => a >= f.geral) || 100 });
  const circ = [], varios = (uso, n, polos, extra) => { for (let i = 1; i <= n; i++) circ.push(qdNovaC(uso, polos, QD_USO[uso].r + (n > 1 ? ' ' + i : ''), extra)); };
  varios('chuveiro', f.chuveiro, forte, f.rede === '127' && nf === 1 ? { w: 5500, a: 50 } : { w: 7500 });
  varios('ar', f.ar, forte); varios('luz', f.luz, 1); varios('tomada', f.tomada, 1);
  const soma = l => l.reduce((s, p) => s + p.polos, 0), corpo = soma(circ), res = qdReserva(circ.length);
  const junto = soma(topo) + corpo + res <= QD_MOD;
  q.trilhos = junto ? 1 : Math.min(QD_MAX, 1 + Math.ceil((corpo + res) / QD_MOD));
  const por = (p, ini) => { let v = qdVaga(q, p.polos, ini); if (v < 0 && q.trilhos < QD_MAX) { q.trilhos++; v = qdVaga(q, p.polos, ini); } if (v < 0) v = qdVaga(q, p.polos); if (v >= 0) { p.pos = v; q.pecas.push(p); } };
  topo.forEach(p => por(p, 0)); circ.forEach(p => por(p, junto ? 0 : QD_MOD));
  qdCompletar(q);
  return q;
}

/* ---------- avisos ---------- */
function qdAvisos(q) {
  const l = [], g = qdGeral(q), dr = q.pecas.filter(p => p.tipo === 'dr'), circ = qdCirc(q), { pot, est } = qdRede(q);
  const diz = (t, id, usar) => l.push({ t, id, usar });
  circ.forEach(p => {
    const n = qdNome(p), bom = qdBitC(p);
    if (!qdServe(p.bitola, p.a, qdCarrC(p))) diz(qdServe(bom, p.a, qdCarrC(p)) ? `${n}: cabo de ${qdMm(p.bitola)} é fino para ${p.a} A. Use ${qdMm(bom)}.` : `${n}: cabo fino para ${p.a} A.`, p.id, bom);
    else if (p.bitola < QD_USO[p.uso].min) diz(`${n}: o mínimo para este uso é ${qdMm(QD_USO[p.uso].min)}.`, p.id, bom);
    const i = qdCarga(q, p);
    if (i > p.a) diz(`${n}: ${p.w.toLocaleString('pt-BR')} W puxam ${i.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} A, mais que o disjuntor de ${p.a} A.`, p.id);
    if (g && p.a > g.a) diz(`${n}: disjuntor maior que o geral.`, p.id);
    const fases = [...Array(p.polos).keys()].map(k => (pot[`${p.id}.s${k}`] || []).find(f => /^E\d/.test(f)));
    if (p.polos > qdNF(q)) diz(`${n}: precisa de ${p.polos} fases, e a entrada tem ${qdNF(q)}.`, p.id);
    else if (fases.some(f => !f)) diz(`${n}: falta chegar fase no disjuntor.`, p.id);
    else if (new Set(fases).size < p.polos) diz(`${n}: os polos estão na mesma fase.`, p.id);
    const semSaida = [!p.sai.f && 'fase', qdPedeN(p) && !p.sai.n && 'neutro', !p.sai.t && 'terra'].filter(Boolean);
    if (semSaida.length) diz(`${n}: falta ligar ${semSaida.join(', ').replace(/, (\w+)$/, ' e $1')} na saída.`, p.id);
    if (dr.length && fases[0] && ['chuveiro', 'tomada'].includes(p.uso) && !est[`${p.id}.s0`]?.dr) diz(`${n}: não passa pelo DR.`, p.id);
  });
  // Cabos de dentro do quadro: o disjuntor antes deles, ou o geral quando vêm direto da entrada.
  const finos = new Map();
  q.fios.forEach(f => {
    if ([f.a, f.b].some(t => t === 'BT' || t === 'ET' || q.pecas.some(p => p.tipo === 'dps' && t.startsWith(p.id + '.')))) return;
    const a = est[f.a]?.a || g?.a; if (a && !qdServe(f.bitola, a, qdCarrQ(q))) finos.set(f.bitola, a);
  });
  finos.forEach((a, b) => diz(`Dentro do quadro: cabo de ${qdMm(b)} é fino para ${a} A. Use ${qdMm(qdBitola(a, qdCarrQ(q)))}.`));
  if (q.pecas.length) {
    if (!g) diz('Falta o disjuntor geral.');
    if (!dr.length) diz('Quadro sem DR.');
    if (dr.length > 1) diz('Com mais de um DR, cada um precisa do seu barramento de neutro. O desenho mostra só um.');
    if (g) dr.filter(d => d.a < g.a).forEach(d => diz(`DR de ${d.a} A menor que o geral de ${g.a} A.`, d.id));
    if (dr.some(d => d.polos - 1 < qdNF(q))) diz('O DR não tem polos para todas as fases.');
    if (dr.length === 1 && pot.BN) { // fase e neutro precisam passar juntos pelo DR
      const com = p => est[`${p.id}.s0`]?.dr, comFase = p => (pot[`${p.id}.s0`] || []).some(f => /^E\d/.test(f));
      if (!est.BN.dr && circ.some(com)) diz('O neutro não passa pelo DR. Assim ele desarma.');
      if (est.BN.dr) circ.filter(p => qdPedeN(p) && comFase(p) && !com(p)).forEach(p => diz(`${qdNome(p)}: a fase não passa pelo DR, mas o neutro volta por ele. Assim ele desarma.`, p.id));
    }
    if (!q.pecas.some(p => p.tipo === 'dps')) diz('Quadro sem DPS.');
    if (circ.length && (!pot.BN || !pot.BT)) diz(`Falta ligar o barramento de ${[!pot.BN && 'neutro', !pot.BT && 'terra'].filter(Boolean).join(' e o de ')}.`);
    q.pecas.filter(p => p.tipo === 'dps' && !((pot[p.id + '.s0'] || []).some(f => f !== 'ET') && pot[p.id + '.i0']?.includes('ET'))).forEach(p => diz('DPS sem ligação completa (fase em cima, terra embaixo).', p.id));
    const livres = q.trilhos * QD_MOD - qdOcupados(q).size, r = qdReserva(circ.length);
    if (livres < r) diz(`Deixe ${r} espaços de reserva. Sobraram ${livres}.`);
  }
  return l;
}

/* ---------- desenho ----------
   Cada conjunto de bornes ligados entre si corre por uma faixa no vão entre os trilhos; quem muda de vão desce pela lateral. */
const QD_W = 25, QD_X = 22, QD_L = 344, QD_H = 74;
const QD_COR = { E1: '#1B1B1B', E2: '#C8352B', E3: '#8A5A2B', EN: '#2676C9', ET: '#2E9A55' };
const QD_ESP = { 1.5: 1.5, 2.5: 1.8, 4: 2, 6: 2.3, 10: 2.7, 16: 3, 25: 3.4, 35: 3.8 };
function qdDesenho(q, { modo = '', sel = '', borne = '', mover = null, px = 0 } = {}) {
  const R = q.trilhos, nf = qdNF(q), { pot } = qdRede(q), cx = pos => QD_X + (pos % QD_MOD) * QD_W + QD_W / 2, peca = id => q.pecas.find(p => p.id === id);
  const info = t => { // vão e posição de cada borne
    if (t[0] === 'E' && !t.includes('.')) return { c: 0, x: cx({ E1: 0, E2: 1, E3: 2, EN: 7, ET: 11 }[t]) };
    if (t === 'BN') return { c: R, x: 88 }; if (t === 'BT') return { c: R, x: 256 };
    const [id, b] = t.split('.'), p = peca(id); if (!p) return null;
    const r = Math.floor(p.pos / QD_MOD);
    return { c: b[0] === 's' ? r : r + 1, x: cx(p.pos + Number(b[1])), r, s: b[0] === 's' };
  };
  // Pente: disjuntores vizinhos alimentados em sequência.
  const noPente = t => q.fios.some(f => f.pente && f.b === t), blocos = [];
  qdCirc(q).forEach(p => {
    if (![...Array(p.polos).keys()].every(k => noPente(`${p.id}.s${k}`))) return;
    const u = blocos[blocos.length - 1], r = Math.floor(p.pos / QD_MOD);
    if (u && u.fim === p.pos && u.r === r) { u.fim += p.polos; u.ps.push(p); } else blocos.push({ r, ini: p.pos, fim: p.pos + p.polos, ps: [p] });
  });
  const pentes = blocos.filter(b => b.fim - b.ini > 1), dente = new Map();
  pentes.forEach(b => b.ps.forEach(p => { for (let k = 0; k < p.polos; k++) dente.set(`${p.id}.s${k}`, b); }));
  // Conjuntos ligados
  const pai = {}, raiz = t => pai[t] === undefined || pai[t] === t ? (pai[t] = t) : (pai[t] = raiz(pai[t]));
  q.fios.forEach(f => { pai[raiz(f.a)] = raiz(f.b); });
  const redes = {};
  Object.keys(pai).forEach(t => { const i = info(t); if (i) { const n = redes[raiz(t)] ||= { vaos: {}, esp: 0, cor: '#9AA0A8' }; (n.vaos[i.c] ||= []).push({ t, ...i }); const f = pot[t]?.[0]; if (f) { n.cor = QD_COR[f]; n.terra = f === 'ET'; } } });
  q.fios.forEach(f => { const n = redes[raiz(f.a)]; if (n) n.esp = Math.max(n.esp, QD_ESP[f.bitola] || 2); });
  const lista = Object.values(redes); let esq = 0, dir = 0;
  lista.forEach(n => { // no pente, só um ponto por fase sobe para a faixa
    Object.values(n.vaos).forEach(v => { const feito = new Set(); for (let i = 0; i < v.length; i++) { const b = dente.get(v[i].t); if (b) { if (feito.has(b)) v.splice(i--, 1); else { feito.add(b); v[i].pente = true; } } } });
    if (Object.keys(n.vaos).length > 1) { const xs = Object.values(n.vaos).flat().map(p => p.x), m = xs.reduce((a, b) => a + b, 0) / xs.length; n.lat = (m < QD_L / 2 && esq < 4) || dir >= 4 ? 17 - 3.6 * esq++ : QD_L - 17 + 3.6 * dir++; }
  });
  const faixas = Array.from({ length: R + 1 }, () => []);
  lista.forEach(n => { n.fx = {}; Object.entries(n.vaos).forEach(([c, v]) => {
    const xs = v.map(p => p.x).concat(n.lat ?? []), a = Math.min(...xs), b = Math.max(...xs); if (a === b) return;
    let i = faixas[c].findIndex(l => l.every(([m, k]) => b + 4 < m || a - 4 > k)); if (i < 0) { i = faixas[c].length; faixas[c].push([]); }
    faixas[c][i].push([a, b]); n.fx[c] = { i, a, b };
  }); });
  // Alturas
  const temC = r => qdCirc(q).some(p => Math.floor(p.pos / QD_MOD) === r), temP = r => pentes.some(b => b.r === r), yT = [], yV = []; let y = 8;
  for (let c = 0; c <= R; c++) {
    y += c === 0 ? 30 : temC(c - 1) ? 32 : 10; yV[c] = y + 4; y += Math.max(1, faixas[c].length) * 6 + 8;
    if (c < R) { if (temP(c)) y += 12; yT[c] = y; y += QD_H; }
  }
  const yB = y, alt = y + 26, yF = (c, i) => yV[c] + i * 6;
  const yBorne = p => p.t === 'BN' || p.t === 'BT' ? yB : p.r === undefined ? 24 : p.pente ? yT[p.r] - 9 : p.s ? yT[p.r] + 9 : yT[p.r] + QD_H - 9;
  let fios = '';
  lista.forEach(n => {
    let d = '';
    Object.entries(n.vaos).forEach(([c, v]) => {
      const f = n.fx[c];
      if (f) { const yy = yF(c, f.i); d += `M${f.a} ${yy}H${f.b}`; v.forEach(p => (d += `M${p.x} ${yBorne(p)}V${yy}`)); }
      else if (v.length > 1) { const ys = v.map(yBorne); d += `M${v[0].x} ${Math.min(...ys)}V${Math.max(...ys)}`; }
    });
    if (n.lat !== undefined) { const ys = Object.entries(n.fx).map(([c, f]) => yF(c, f.i)); d += `M${n.lat} ${Math.min(...ys)}V${Math.max(...ys)}`; }
    fios += `<path d="${d}" fill="none" stroke="${n.cor}" stroke-width="${n.esp}" stroke-linecap="square"/>` + (n.terra ? `<path d="${d}" fill="none" stroke="#FFD84A" stroke-width="${(n.esp * .45).toFixed(2)}" stroke-dasharray="4 5"/>` : '');
  });
  pentes.forEach(b => { fios += `<rect x="${cx(b.ini) - 7}" y="${yT[b.r] - 11}" width="${(b.fim - b.ini - 1) * QD_W + 14}" height="7" rx="2" fill="#E08A3C"/>`; for (let m = b.ini; m < b.fim; m++) fios += `<rect x="${cx(m) - 2.5}" y="${yT[b.r] - 6}" width="5" height="14" fill="#E08A3C"/>`; });
  const txt = (x, yy, s, sz, cor = '#07152D') => `<text x="${x}" y="${yy}" text-anchor="middle" font-size="${sz}" font-weight="800" fill="${cor}">${s}</text>`;
  const aro = t => borne === t;
  const pecas = q.pecas.map(p => {
    const r = Math.floor(p.pos / QD_MOD), x = QD_X + (p.pos % QD_MOD) * QD_W, w = p.polos * QD_W, yy = yT[r], ks = [...Array(p.polos).keys()], n = p.tipo === 'disj' && !p.geral ? qdNum(q, p) : 0, meio = x + w / 2;
    const b = (k, s) => { const t = `${p.id}.${s}${k}`, by = s === 's' ? yy + 9 : yy + QD_H - 9; return `<circle cx="${cx(p.pos + k)}" cy="${by}" r="4.2" fill="${pot[t] ? '#E9D9A6' : '#B9BEC5'}" stroke="#7A8089" stroke-width=".7"/>`; };
    const dot = (dx, on, cor, precisa) => precisa ? `<circle cx="${meio + dx}" cy="${yy + QD_H + 25}" r="2.6" fill="${on ? cor : '#fff'}" stroke="${on ? cor : '#9AA0A8'}" stroke-width="1"/>` : '';
    return `<g ${modo ? `data-qd="${modo === 'montar' ? 'peca' : 'alvo'}" data-id="${p.id}" role="button" aria-label="${esc((n ? n + ' ' : '') + qdNome(p))}"` : ''}><rect x="${x}" y="${yy - 6}" width="${w}" height="${QD_H + (n ? 36 : 12)}" fill="transparent"/>
      <rect x="${x + 1}" y="${yy}" width="${w - 2}" height="${QD_H}" rx="3.5" fill="${p.tipo === 'dr' ? '#DCE6F0' : '#FCFBF8'}" stroke="#9AA0A8"/>${ks.map(k => b(k, 's') + b(k, 'i')).join('')}
      ${p.tipo === 'dps' ? `<rect x="${x + 6}" y="${yy + 26}" width="${w - 12}" height="9" rx="2" fill="#35A35C"/>` : `<rect x="${x + 5}" y="${yy + 19}" width="${w - 10}" height="24" rx="3" fill="#E3E6EA"/><rect x="${x + 7}" y="${yy + 21}" width="${w - 14}" height="11" rx="2.5" fill="#27364F"/>`}
      ${p.tipo === 'dr' ? `<circle cx="${x + w - 12}" cy="${yy + 38}" r="3.4" fill="#FDC300"/>` : ''}${txt(meio, yy + 55, p.tipo === 'dps' ? 'DPS' : p.tipo === 'dr' ? (p.polos > 2 ? `DR ${p.a} A` : `DR ${p.a}`) : p.a + ' A', p.polos > 1 ? 10 : 8.6)}
      ${n ? `${p.sai.f ? `<path d="M${meio} ${yy + QD_H}v8" stroke="${QD_COR[(pot[p.id + '.s0'] || [])[0]] || '#9AA0A8'}" stroke-width="${QD_ESP[p.bitola]}"/>` : ''}<circle cx="${meio}" cy="${yy + QD_H + 13}" r="8" fill="#07152D"/>${txt(meio, yy + QD_H + 16.5, n, 10, '#FDC300')}${dot(qdPedeN(p) ? -4 : 0, p.sai.t, QD_COR.ET, true)}${dot(4, p.sai.n, QD_COR.EN, qdPedeN(p))}` : ''}
      ${sel === p.id ? `<rect x="${x - 1.5}" y="${yy - 3}" width="${w + 3}" height="${QD_H + 6}" rx="6" fill="none" stroke="#FDC300" stroke-width="4"/>` : ''}</g>`;
  }).join('');
  let vagas = '';
  if (modo === 'montar') {
    const oc = qdOcupados(q, mover);
    for (let m = 0; m < R * QD_MOD; m++) {
      if (oc.has(m) || (mover && !qdCabe(q, m, mover.polos, mover))) continue;
      const x = QD_X + (m % QD_MOD) * QD_W, yy = yT[Math.floor(m / QD_MOD)], dele = mover && m >= mover.pos && m < mover.pos + mover.polos;
      if (dele) continue;
      vagas += `<g data-qd="vaga" data-pos="${m}" role="button" aria-label="Espaço ${m + 1} vazio"><rect x="${x}" y="${yy}" width="${QD_W}" height="${QD_H}" fill="transparent"/><rect x="${x + 2}" y="${yy + 4}" width="${QD_W - 4}" height="${QD_H - 8}" rx="4" fill="${mover ? '#FFF2C2' : 'none'}" stroke="${mover ? '#E0A800' : '#A7ADB5'}" stroke-width="1.2" stroke-dasharray="3 3"/><path d="M${x + QD_W / 2 - 4} ${yy + QD_H / 2}h8m-4-4v8" stroke="#5B6472" stroke-width="1.8" fill="none"/></g>`;
    }
  }
  const ent = ['E1', 'E2', 'E3'].slice(0, nf).concat('EN', 'ET').map(t => `<circle cx="${info(t).x}" cy="18" r="8.5" fill="${QD_COR[t]}" ${aro(t) ? 'stroke="#FDC300" stroke-width="4"' : ''}/>${txt(info(t).x, 21.4, t === 'EN' ? 'N' : t === 'ET' ? 'T' : 'F' + t[1], 9, '#fff')}`).join('');
  const barra = (x, t, l) => `<rect x="${x}" y="${yB}" width="133" height="14" rx="3" fill="${QD_COR[t === 'BN' ? 'EN' : 'ET']}" ${aro(t) ? 'stroke="#FDC300" stroke-width="4"' : ''}/>${[...Array(9).keys()].map(i => `<circle cx="${x + 25 + i * 12}" cy="${yB + 7}" r="3" fill="#EBD9A0"/>`).join('')}${txt(x + 10, yB + 10.8, l, 10.5, '#fff')}`;
  // Ligar cabos: toca na peça, na entrada ou no barramento; o ponto exato se escolhe nos botões da folha.
  let toque = '', marca = '';
  if (modo === 'ligar') {
    const z = (at, x, yy, w, h, r) => (toque += `<rect x="${x}" y="${yy}" width="${w}" height="${h}" fill="transparent" ${at} role="button" aria-label="${r}"/>`);
    z('data-qd="alvo" data-id="ent"', 4, 2, QD_L - 8, 32, 'Entrada de energia');
    z('data-qd="borne" data-t="BN"', 16, yB - 8, 152, 32, 'Barramento de neutro'); z('data-qd="borne" data-t="BT"', 176, yB - 8, 152, 32, 'Barramento de terra');
    if (sel === 'ent') marca += `<rect x="8" y="5" width="${QD_L - 16}" height="26" rx="13" fill="none" stroke="#FDC300" stroke-width="3"/>`;
    const b = borne.includes('.') && info(borne); if (b) marca += `<circle cx="${b.x}" cy="${b.s ? yT[b.r] + 9 : yT[b.r] + QD_H - 9}" r="8" fill="none" stroke="#FDC300" stroke-width="4"/>`;
  }
  const trilhos = yT.map(yy => `<rect x="${QD_X - 4}" y="${yy + 30}" width="${QD_MOD * QD_W + 8}" height="15" fill="#C3C9CF"/>`).join('');
  return { alt, yT, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${QD_L} ${alt}" ${px ? `width="${px}" height="${Math.round(px * alt / QD_L)}"` : ''} font-family="'Plus Jakarta Sans', Arial, sans-serif"><rect x="1.5" y="1.5" width="${QD_L - 3}" height="${alt - 3}" rx="12" fill="#F4F5F6" stroke="#07152D" stroke-width="3"/>${trilhos}${vagas}${fios}${ent}${barra(22, 'BN', 'N')}${barra(189, 'BT', 'T')}${pecas}${marca}${toque}</svg>` };
}
const qdPolo = (p, k) => p.tipo === 'dr' && k === p.polos - 1 ? 'Neutro' : `Polo ${k + 1}`;
function qdNomeBorne(q, t) {
  if (t === 'BN') return 'Barramento de neutro'; if (t === 'BT') return 'Barramento de terra';
  if (t === 'EN') return 'Entrada, neutro'; if (t === 'ET') return 'Entrada, terra'; if (/^E\d$/.test(t)) return 'Entrada, fase ' + t[1];
  const [a, b] = t.split('.'), p = q.pecas.find(x => x.id === a); if (!p) return '';
  return `${qdNome(p)}, ${b[0] === 's' ? 'em cima' : 'embaixo'}${p.polos > 1 ? `, ${qdPolo(p, Number(b[1])).toLowerCase().replace('neutro', 'polo do neutro')}` : ''}`;
}

/* ---------- peças nos materiais do orçamento ----------
   O preço é sempre o que o usuário digitou, guardado em config.precosPecas. Sem preço, fica zero e o app avisa. */
function qdLista(q) {
  const m = new Map(), soma = (k, nome) => m.has(k) ? m.get(k).qtd++ : m.set(k, { k, nome, qtd: 1 });
  soma('quadro-' + q.trilhos * QD_MOD, `Quadro de distribuição de ${q.trilhos * QD_MOD} espaços`);
  [...qdPecas(q).filter(p => p.geral), ...qdPecas(q).filter(p => !p.geral)].forEach(p => p.tipo === 'dps' ? soma('dps', 'DPS') : soma(`${p.tipo}-${p.polos}-${p.a}`, `${p.tipo === 'dr' ? 'DR' : 'Disjuntor'} ${qdPlural(p.polos, 'polo')} ${p.a} A`));
  return [...m.values()];
}
function qdSinc(o) {
  const q = o.quadro, precos = db.config.precosPecas ||= {}, lista = q && q.mat && q.pecas.length ? qdLista(q) : [], chaves = new Set(lista.map(i => i.k));
  if (q) { // peça que a pessoa tirou dos materiais não volta sozinha
    q.fora = q.mat ? [...new Set([...(q.fora || []), ...(q.postos || []).filter(k => !o.materiais.some(m => m.qd === k))])] : [];
  }
  o.materiais = o.materiais.filter(m => !m.qd || chaves.has(m.qd));
  lista.forEach(i => {
    const m = o.materiais.find(x => x.qd === i.k);
    if (m) m.qtd = i.qtd; else if (!q.fora.includes(i.k)) o.materiais.push({ nome: i.nome, descricao: '', unidade: 'un', qtd: i.qtd, preco: Number(precos[i.k]) || 0, qd: i.k });
  });
  if (q) q.postos = o.materiais.filter(m => m.qd).map(m => m.qd);
}
const qdSemPreco = o => o.materiais.filter(m => m.qd && !Number(m.preco)).length;
const qdAvisoPreco = o => { const n = qdSemPreco(o); return n ? `<p class="alerta">${n === 1 ? '1 peça do quadro está' : n + ' peças do quadro estão'} sem preço e ${n === 1 ? 'não entra' : 'não entram'} no total.</p>` : ''; };

/* ---------- cartão na etapa Serviços ---------- */
function qdCartao(o) {
  const q = o.quadro;
  if (!q) return `<div class="sub">Quadro elétrico</div><button class="addc" data-qd="abrir">${ic('toggle')}Montar quadro elétrico</button>`;
  const n = qdCirc(q).length, av = qdAvisos(q).length;
  return `<div class="sub">Quadro elétrico</div><button class="qd-ct sh" data-qd="abrir"><span class="ico">${ic('toggle')}</span><span class="md"><b>${n ? qdPlural(n, 'circuito') : 'Quadro sem circuitos'}</b><small>${q.trilhos * QD_MOD} espaços · ${av ? qdPlural(av, 'aviso') + ' para conferir' : 'sem avisos'}</small></span>${ic('edit')}</button>`;
}

/* ---------- telas ---------- */
let qdForm = null, qdModo = 'montar', qdSel = '', qdBorne = '', qdAlvo = '', qdMove = false, qdNova = null, qdPilha = [], qdDono = '';
function qdAbrir() { qdForm = null; qdModo = 'montar'; qdSel = qdBorne = qdAlvo = ''; qdMove = false; ir('quadro'); }
const qdChips = (k, l, at, cls = '') => `<div class="qd-op ${cls}">${l.map(([v, r]) => `<button data-qd="op" data-k="${k}" data-v="${v}" class="${String(at) === String(v) ? 'on' : ''}" aria-pressed="${String(at) === String(v)}">${r}</button>`).join('')}</div>`;
const qdPasso = (k, rot, v) => `<div class="qd-aj"><span>${rot}</span><button class="mn" data-qd="passo" data-k="${k}" data-v="-1" aria-label="${rot}: menos">${ic('minus')}</button><b>${v}</b><button class="mn" data-qd="passo" data-k="${k}" data-v="1" aria-label="${rot}: mais">${ic('plus')}</button></div>`;
const qdChave = (on, acao, t, s) => `<div class="loc-l sh"><div class="l1"><span class="md"><b>${t}</b><small>${s}</small></span><button class="loc-sw ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="${t}" data-qd="${acao}"></button></div></div>`;
const QD_NOTA = '<p class="qd-nota">A sugestão e os avisos são um apoio. Confira tudo pela NBR 5410, inclusive temperatura, agrupamento de cabos e queda de tensão, que o app não calcula.</p>';

function vQuadro(o) {
  const q = o.quadro, nome = o.cliente.nome ? `Quadro para ${esc(primeiroNome(o.cliente.nome))}` : 'Quadro elétrico';
  if (qdDono !== o.id) { qdDono = o.id; qdPilha = []; qdSel = qdBorne = qdAlvo = ''; qdMove = false; }
  const bar = `<div class="bar"><button class="bk sh" ${!q && qdForm ? 'data-qd="volta"' : 'id="voltar"'} aria-label="Voltar">${ic('back')}</button><b>${nome}</b>${q ? `<button class="qd-des" data-qd="desfazer" ${qdPilha.length ? '' : 'disabled'}>Desfazer</button>` : ''}</div>`;
  if (!q) return bar + (qdForm ? qdVForm() : qdVEscolha());
  const av = qdAvisos(q), p = q.pecas.find(x => x.id === qdSel), circ = qdCirc(q), usados = qdOcupados(q).size, ligar = qdModo === 'ligar';
  const des = qdDesenho(q, { modo: qdModo, sel: ligar ? qdAlvo : qdSel, borne: ligar ? qdBorne : '', mover: qdMove ? p : null });
  const dica = ligar ? 'Toque na peça de onde o cabo sai e escolha o ponto. Depois faça o mesmo onde ele chega.' : qdMove ? `Toque no espaço novo para ${esc(qdNome(p))}.` : q.pecas.length ? 'Toque numa peça para mudar, ou num espaço vazio para colocar outra.' : 'Toque num espaço vazio para colocar a primeira peça. Comece pelo disjuntor geral.';
  return `${bar}
    <div class="seg"><button class="${ligar ? '' : 'on'}" data-qd="modo" data-v="montar">Montar</button><button class="${ligar ? 'on' : ''}" data-qd="modo" data-v="ligar">Ligar cabos</button></div>
    <p class="dica">${dica}</p>
    <div class="qd-d" id="qd-d">${des.svg}</div>
    ${av.length ? `<div class="sub">Para conferir<span>${av.length}</span></div>${av.map(a => `<button class="qd-av" ${a.id ? `data-qd="vai" data-id="${a.id}"` : 'disabled'}>${ic('alerta')}<span>${esc(a.t)}</span></button>`).join('')}` : q.pecas.length ? `<p class="qd-ok">${ic('check')}O app não achou nada fora do lugar.</p>` : ''}
    ${QD_NOTA}
    ${circ.length ? `<div class="sub">Circuitos<span>${circ.length}</span></div>${circ.map((c, i) => `<button class="qd-ci sh" data-qd="vai" data-id="${c.id}"><i>${i + 1}</i><span class="md"><b>${esc(qdNome(c))}</b><small>${qdPlural(c.polos, 'polo')}${c.w ? ` · ${c.w.toLocaleString('pt-BR')} W` : ''}</small></span><span class="rt"><b>${c.a} A</b><small>${qdMm(c.bitola)}</small></span></button>`).join('')}` : ''}
    <div class="sub">Tamanho do quadro</div>${qdChips('trilhos', [1, 2, 3, 4, 5].map(n => [n, n * QD_MOD]), q.trilhos)}<p class="dica">Em espaços. Cada polo ocupa um.</p>
    <div class="sub">No orçamento</div>
    ${qdChave(q.mat, 'mat', 'Peças nos materiais', q.mat ? 'Entram com o preço que você digitar' : 'Ficam por conta do cliente')}
    ${q.mat && q.pecas.length ? `<div class="bloco sh qd-pc"><h3>Preço de cada peça</h3><p>O app guarda para os próximos. Cabos, pente e acessórios não entram: some em Materiais.</p>${qdLista(q).map(i => { const m = o.materiais.find(x => x.qd === i.k); return m ? `<label><span>${esc(i.nome)}<small>${i.qtd} un.</small></span><input type="number" inputmode="decimal" min="0" step="0.01" data-qi="preco" data-k="${i.k}" value="${Number(m.preco) || ''}" placeholder="R$" aria-label="Preço: ${esc(i.nome)}"></label>` : ''; }).join('')}<div class="qd-tt"><span>Peças do quadro</span><b id="qd-tt">${brl(qdSoma(o))}</b></div><div id="qd-sp">${qdAvisoPreco(o)}</div></div>` : ''}
    ${qdChave(q.pdf, 'pdf', 'Desenho no PDF', q.pdf ? 'O cliente vê o quadro e os circuitos' : 'O quadro fica só no app')}
    <button class="btn perigo larga" data-qd="apagar-quadro">${ic('trash')}Apagar o quadro e começar de novo</button>
    ${ligar ? qdVLigar(q) : p ? (qdMove ? `<div class="qd-fo"><div class="cb"><h3>Mover ${esc(qdNome(p))}</h3><button class="btn" data-qd="mover">Cancelar</button></div></div>` : qdVPeca(q, p, av)) : `<div class="foot"><div class="in"><div><small>${usados} de ${q.trilhos * QD_MOD} espaços</small><b class="peq">${qdPlural(circ.length, 'circuito')}</b></div><button class="go" data-qd="usar">Usar no orçamento</button></div></div>`}`;
}
const qdSoma = o => o.materiais.filter(m => m.qd).reduce((s, m) => s + m.qtd * (Number(m.preco) || 0), 0);

const qdVEscolha = () => `<div class="ask"><h2>Como quer montar?</h2><p>Nos dois jeitos dá para mudar peças e cabos depois.</p></div>
  <button class="qd-es sh" data-qd="ini" data-v="pronto"><span class="ico">${ic('zap')}</span><span><b>Pronto para ajustar</b><small>Responda como é a instalação. O app monta o quadro já ligado e você muda o que quiser.</small></span></button>
  <button class="qd-es sh" data-qd="ini" data-v="peca"><span class="ico">${ic('toggle')}</span><span><b>Peça por peça</b><small>Comece com o quadro vazio. Você coloca cada peça e liga cada cabo.</small></span></button>${QD_NOTA}`;
function qdIniciar(modo) { qdForm = { modo, entrada: 'bi', rede: db.config.redeQuadro || '220', geral: 63, dps: true, dr: true, chuveiro: 1, ar: 1, luz: 1, tomada: 3, trilhos: 2 }; render(); window.scrollTo(0, 0); }
function qdVForm() {
  const f = qdForm, pronto = f.modo === 'pronto';
  return `<div class="ask"><h2>Como é a instalação?</h2><p>${pronto ? 'O app monta uma sugestão para você ajustar.' : 'Depois, o quadro abre vazio para você montar.'}</p></div>
    <div class="qd-rt">Entrada de energia</div>${qdChips('entrada', [['mono', '1 fase'], ['bi', '2 fases'], ['tri', '3 fases']], f.entrada)}
    <div class="qd-rt">Tensão da rede</div>${qdChips('rede', [['220', '220/380 V'], ['127', '127/220 V']], f.rede)}<p class="dica">Em Santa Catarina, o comum é 220/380 V: o aparelho de 220 V usa fase e neutro.</p>
    ${pronto ? `<div class="qd-rt">Disjuntor geral</div>${qdChips('geral', [40, 50, 63, 80, 100].map(a => [a, a + ' A']), f.geral)}
    <div class="qd-rt">Proteções</div><div class="qd-op"><button data-qd="liga" data-k="dps" class="${f.dps ? 'on' : ''}" aria-pressed="${f.dps}">${f.dps ? 'Com' : 'Sem'} DPS</button><button data-qd="liga" data-k="dr" class="${f.dr ? 'on' : ''}" aria-pressed="${f.dr}">${f.dr ? 'Com' : 'Sem'} DR</button></div>
    <div class="qd-rt">O que vai ter?</div><div class="bloco sh">${qdPasso('chuveiro', 'Chuveiros', f.chuveiro)}${qdPasso('ar', 'Ar-condicionado', f.ar)}${qdPasso('luz', 'Circuitos de iluminação', f.luz)}${qdPasso('tomada', 'Circuitos de tomadas', f.tomada)}</div>`
    : `<div class="qd-rt">Tamanho do quadro, em espaços</div>${qdChips('trilhos', [1, 2, 3, 4, 5].map(n => [n, n * QD_MOD]), f.trilhos)}`}
    ${QD_NOTA}<div class="foot"><div class="in"><button class="go cheio" data-qd="criar">${pronto ? 'Montar o quadro' : 'Abrir o quadro vazio'}${ic('arrow')}</button></div></div>`;
}
function qdVPeca(q, p, av) {
  const c = p.tipo === 'disj' && !p.geral, meus = av.filter(a => a.id === p.id), usar = meus.find(a => a.usar && a.usar !== p.bitola);
  return `<div class="qd-fo"><div class="cb"><h3>${c ? qdNum(q, p) + ' · ' : ''}${esc(qdNome(p))}</h3><button class="btn prim" data-qd="fecha">Pronto</button></div>
    ${meus.map(a => `<p class="qd-av fixo">${ic('alerta')}<span>${esc(a.t)}</span></p>`).join('')}${usar ? `<button class="btn qd-us" data-qd="usar-bitola" data-v="${usar.usar}">Usar ${qdMm(usar.usar)}</button>` : ''}
    ${c && !meus.length ? `<p class="qd-ok">${ic('check')}O cabo de ${qdMm(p.bitola)} serve para ${p.a} A.</p>` : ''}
    ${c ? `<label>Nome do circuito</label><input data-qi="nome" value="${esc(p.nome)}" maxlength="40" placeholder="ex.: Tomadas da cozinha">` : ''}
    ${p.tipo !== 'dps' ? qdPasso('a', p.tipo === 'dr' ? 'DR' : 'Disjuntor', p.a + ' A') : '<p class="dica">Fase ou neutro em cima, terra embaixo.</p>'}
    ${c ? `${qdPasso('bitola', 'Cabo do circuito', qdMm(p.bitola))}
      <div class="qd-aj"><span>Polos</span>${qdChips('polos', [[1, '1'], [2, '2'], [3, '3']], p.polos, 'mini')}</div>
      <div class="qd-aj"><span>Potência em W, se souber</span><input data-qi="w" type="number" inputmode="numeric" min="0" value="${p.w || ''}" placeholder="0" aria-label="Potência em watts"></div>` : ''}
    <div class="bt2"><button data-qd="mover">Mover</button><button data-qd="cabos">Cabos</button><button class="p" data-qd="tirar">${ic('trash')}Tirar</button></div></div>`;
}
function qdVLigar(q) {
  const t = qdBorne, p = q.pecas.find(x => x.id === qdAlvo), cb = (tit, b) => `<div class="cb"><h3>${esc(tit)}</h3>${b}</div>`, cancela = '<button class="btn" data-qd="solta-borne">' + (t ? 'Cancelar' : 'Fechar') + '</button>';
  const saindo = t ? `<p class="qd-de">${ic('ruler')}<span>Saindo de: <b>${esc(qdNomeBorne(q, t))}</b></span></p>` : '';
  const bt = (b, rot) => `<button data-qd="borne" data-t="${b}" class="${t === b ? 'on' : ''}">${rot}<small>${t === b ? 'cabo sai daqui' : qdTem(q, b) || (p?.sai?.f && b.includes('.i')) ? 'com cabo' : 'sem cabo'}</small></button>`;
  if (qdAlvo === 'ent') return `<div class="qd-fo baixo">${cb('Entrada de energia', cancela)}${saindo}<div class="qd-bo">${['E1', 'E2', 'E3'].slice(0, qdNF(q)).map((e, i) => bt(e, 'Fase ' + (i + 1))).join('')}${bt('EN', 'Neutro')}${bt('ET', 'Terra')}</div></div>`;
  if (p) {
    const c = p.tipo === 'disj' && !p.geral, ks = [...Array(p.polos).keys()];
    const lado = (s, r) => `<div class="qd-rt">${r}</div><div class="qd-bo">${ks.map(k => bt(`${p.id}.${s}${k}`, qdPolo(p, k))).join('')}</div>`;
    return `<div class="qd-fo baixo">${cb((c ? qdNum(q, p) + ' · ' : '') + qdNome(p), cancela)}${saindo}${p.polos === 1 ? `<div class="qd-bo">${bt(p.id + '.s0', 'Em cima')}${bt(p.id + '.i0', 'Embaixo')}</div>` : lado('s', 'Em cima') + lado('i', 'Embaixo')}${p.tipo === 'dps' ? '<p class="dica">Fase ou neutro em cima, terra embaixo.</p>' : ''}
      ${c && !t ? `<div class="qd-rt">Saída para o circuito · ${qdMm(p.bitola)}</div><div class="qd-bo">${[['f', 'Fase'], ['n', 'Neutro'], ['t', 'Terra']].filter(([k]) => k !== 'n' || qdPedeN(p)).map(([k, r]) => `<button data-qd="sai" data-k="${k}" class="${p.sai[k] ? 'ok' : ''}" aria-pressed="${p.sai[k]}">${r}<small>${p.sai[k] ? 'ligado' : 'desligado'}</small></button>`).join('')}</div>` : ''}</div>`;
  }
  if (!t) return `<div class="qd-fo baixo">${cb('Ligar cabos', '<button class="btn prim" data-qd="modo" data-v="montar">Pronto</button>')}<div class="bt2"><button data-qd="completar">${ic('zap')}Ligar o que falta</button><button data-qd="soltar">Soltar todos</button></div></div>`;
  const aqui = q.fios.map((f, i) => ({ f, i })).filter(({ f }) => f.a === t || f.b === t);
  return `<div class="qd-fo baixo">${cb(qdNomeBorne(q, t), cancela)}<p class="dica">Agora toque, no desenho, na peça onde o cabo chega.</p>
    ${aqui.length ? `<div class="qd-rt">Cabos neste ponto</div>${aqui.map(({ f, i }) => `<div class="qd-fi"><span>${esc(qdNomeBorne(q, f.a === t ? f.b : f.a))}</span><select data-qi="fio" data-i="${i}" aria-label="Bitola">${QD_BIT.map(b => `<option value="${b}"${b === f.bitola ? ' selected' : ''}>${qdMm(b)}</option>`).join('')}</select><button class="x" data-qd="tira-fio" data-i="${i}" aria-label="Soltar cabo">${ic('x')}</button></div>`).join('')}` : ''}</div>`;
}
function qdNovaPeca(pos) { qdNova = { pos, tipo: qdNova?.tipo || '', uso: 'tomada', polos: 1, a: 20, bitola: 2.5, nome: 'Tomadas' }; qdNova.tipo = ''; qdVNova(); }
function qdVNova() {
  const q = achar(atualId).quadro, n = qdNova, m = $('#modal'), nf = qdNF(q), tipos = [...(qdGeral(q) ? [] : [['geral', 'Disjuntor geral']]), ['disj', 'Circuito'], ['dr', 'DR'], ['dps', 'DPS']];
  const a = n.tipo === 'dr' ? QD_A.dr : QD_A.disj, fino = n.tipo === 'disj' && !qdServe(n.bitola, n.a, qdCarrC(n)), rol = m.hidden ? 0 : $('.corpo', m)?.scrollTop || 0;
  m.innerHTML = `<div class="folha"><header><h3>Colocar peça</h3><button class="btn" data-fechar>Fechar</button></header><div class="corpo">
    <div class="qd-rt">O que vai aqui?</div>${qdChips('n.tipo', tipos, n.tipo, 'dois')}
    ${n.tipo === 'disj' ? `<div class="qd-rt">Para quê?</div>${qdChips('n.uso', Object.entries(QD_USO).map(([k, u]) => [k, u.r]), n.uso, 'dois')}<label>Nome do circuito</label><input data-qi="n.nome" value="${esc(n.nome)}" maxlength="40" placeholder="ex.: Tomadas da cozinha">` : ''}
    ${n.tipo === 'disj' ? `<div class="qd-rt">Polos</div>${qdChips('n.polos', [1, 2, 3].slice(0, Math.max(1, nf)).map(k => [k, qdPlural(k, 'polo')]), n.polos)}` : n.tipo === 'dr' ? `<div class="qd-rt">Polos</div>${qdChips('n.polos', nf === 1 ? [[2, '2 polos'], [4, '4 polos']] : [[4, '4 polos']], n.polos)}` : ''}
    ${n.tipo && n.tipo !== 'dps' ? `<div class="qd-rt">Corrente</div>${qdChips('n.a', a.map(x => [x, x + ' A']), n.a, 'quatro')}` : ''}
    ${n.tipo === 'disj' ? `<div class="qd-rt">Bitola do cabo</div>${qdChips('n.bitola', QD_BIT.map(b => [b, qdMm(b)]), n.bitola, 'quatro')}${fino ? `<p class="qd-av fixo">${ic('alerta')}<span>Cabo fino para ${n.a} A. Use ${qdMm(qdBitC(n))}.</span></p>` : ''}` : ''}
    ${n.tipo === 'dps' ? '<p class="dica">O comum é um DPS por fase. Confira se a instalação pede um para o neutro também.</p>' : ''}
    ${n.tipo ? '<button class="btn prim larga" data-qd="colocar">Colocar no quadro</button>' : ''}</div></div>`;
  m.hidden = false; $('.corpo', m).scrollTop = rol;
}

/* Depois de desenhar: guarda a rolagem da folha e deixa à vista a peça escolhida. */
let qdFolha = ['', 0];
function qdDepois() {
  const fo = $('.qd-fo'), k = qdModo + qdSel + qdAlvo + qdBorne;
  document.body.style.paddingBottom = fo ? fo.offsetHeight + 24 + 'px' : '';
  if (!fo) return;
  if (qdFolha[0] === k) fo.scrollTop = qdFolha[1]; else qdFolha = [k, 0];
  fo.onscroll = () => (qdFolha[1] = fo.scrollTop);
  const id = qdModo === 'ligar' ? qdAlvo || qdBorne.split('.')[0] : qdSel, e = id && document.querySelector(`#qd-d [data-id="${id}"]`); if (!e) return;
  const g = e.getBoundingClientRect(), fim = innerHeight - fo.offsetHeight - 12;
  if (g.bottom > fim) window.scrollBy(0, g.bottom - fim); else if (g.top < 70) window.scrollBy(0, g.top - 70);
}

/* ---------- mudanças ---------- */
function qdMuda(fn) {
  const o = achar(atualId), antes = JSON.stringify(o.quadro); fn(o.quadro, o);
  if (JSON.stringify(o.quadro) !== antes) { qdPilha.push(antes); if (qdPilha.length > 40) qdPilha.shift(); }
  qdSinc(o); salvar(); render();
}
function qdConectar(q, a, b) {
  if (a === b) return;
  if (q.fios.some(f => (f.a === a && f.b === b) || (f.a === b && f.b === a))) return aviso('Esses dois pontos já estão ligados');
  const { pot, est } = qdRede(q), fontes = new Set([...(pot[a] || []), ...(pot[b] || [])]);
  if (fontes.size > 1) return aviso('Não dá: isso juntaria ' + ([...fontes].includes('ET') ? 'o terra com outro condutor' : [...fontes].includes('EN') ? 'fase com neutro' : 'duas fases'));
  const dps = [a, b].some(t => q.pecas.some(p => p.tipo === 'dps' && t.startsWith(p.id + '.'))), g = qdGeral(q);
  const i = (est[a] || est[b])?.a || g?.a || 63, bit = dps ? 4 : fontes.has('ET') || a === 'BT' || b === 'BT' ? Math.min(16, qdBitola(i, qdCarrQ(q))) : qdBitola(i, qdCarrQ(q));
  if (/\.s\d$/.test(a) && !pot[a]) [a, b] = [b, a]; // guarda no sentido da energia
  qdLiga(q, a, b, bit); aviso('Ligado com cabo de ' + qdMm(bit));
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-qd]'); if (!b || b.disabled) return;
  const d = b.dataset, o = achar(atualId), q = o?.quadro, p = q?.pecas.find(x => x.id === qdSel);
  switch (d.qd) {
    case 'abrir': return qdAbrir();
    case 'volta': qdForm = null; return render();
    case 'ini': return qdIniciar(d.v);
    case 'liga': qdForm[d.k] = !qdForm[d.k]; return render();
    case 'criar':
      db.config.redeQuadro = qdForm.rede; o.quadro = qdForm.modo === 'pronto' ? qdMontar(qdForm) : qdBase(qdForm);
      qdForm = null; qdPilha = []; qdModo = 'montar'; qdSel = qdBorne = ''; qdSinc(o); salvar(); render(); return window.scrollTo(0, 0);
    case 'op': {
      const v = isNaN(d.v) ? d.v : Number(d.v);
      if (d.k.startsWith('n.')) {
        const n = qdNova, k = d.k.slice(2); n[k] = v;
        if (k === 'tipo') { if (v === 'dr') { n.polos = qdNF(q) === 1 ? 2 : 4; n.a = QD_A.dr.find(a => a >= (qdGeral(q)?.a || 0)) || 100; } else if (v === 'geral') { n.polos = qdNF(q); n.a = 63; } else if (v === 'dps') n.polos = 1; else { n.polos = 1; n.a = QD_USO[n.uso].a; n.bitola = qdBitC(n); } }
        if (k === 'uso') { const u = QD_USO[v]; n.a = u.a; n.nome = v === 'outro' ? '' : u.r; n.polos = ['chuveiro', 'ar'].includes(v) && q.rede === '127' && qdNF(q) > 1 ? 2 : 1; n.bitola = qdBitC(n); }
        if (k === 'a' && n.tipo === 'disj' && !qdServe(n.bitola, v, qdCarrC(n))) n.bitola = qdBitC(n);
        return qdVNova();
      }
      if (qdForm) { qdForm[d.k] = d.k === 'rede' ? d.v : v; return render(); }
      if (d.k === 'trilhos') { if (q.pecas.some(x => x.pos + x.polos > v * QD_MOD)) return aviso('Há peças nesse trilho. Mova antes de diminuir'); return qdMuda(q => { q.trilhos = v; }); }
      if (d.k === 'polos') {
        if (v === p.polos) return; if (v > qdNF(q)) return aviso(`A entrada só tem ${qdNF(q)} fase${qdNF(q) > 1 ? 's' : ''}`);
        if (!qdCabe(q, p.pos, v, p)) return aviso('Não cabe aqui. Mova a peça ou tire a do lado');
        return qdMuda(q => { p.polos = v; q.fios = q.fios.filter(f => ![f.a, f.b].some(t => t.startsWith(p.id + '.') && Number(t.slice(-1)) >= v)); p.sai.n = qdPedeN(p) && (q.auto || p.sai.n); if (q.auto) qdCompletar(q); });
      }
      return;
    }
    case 'passo': {
      const n = Number(d.v);
      if (qdForm) { qdForm[d.k] = Math.min(d.k === 'tomada' ? 10 : 6, Math.max(0, qdForm[d.k] + n)); return render(); }
      const l = d.k === 'bitola' ? QD_BIT : QD_A[p.tipo], v = l[l.indexOf(p[d.k]) + n]; if (v === undefined) return;
      return qdMuda(q => { p[d.k] = v; if (p.geral && q.auto) { const bit = qdBitola(v, qdCarrQ(q)), dps = q.pecas.filter(x => x.tipo === 'dps').map(x => x.id + '.'); q.fios.forEach(f => { if (![f.a, f.b].some(t => dps.some(i => t.startsWith(i)))) f.bitola = f.a === 'ET' ? Math.min(bit, 16) : bit; }); } });
    }
    case 'modo': qdModo = d.v; qdBorne = qdAlvo = ''; qdMove = false; qdSel = ''; return render();
    case 'peca': qdSel = d.id; qdMove = false; return render();
    case 'vai': qdModo = 'montar'; qdMove = false; qdSel = d.id; return render();
    case 'fecha': qdSel = ''; return render();
    case 'vaga': {
      const pos = Number(d.pos);
      if (qdMove && p) { qdMove = false; return qdMuda(() => { p.pos = pos; }); }
      qdSel = ''; render(); return qdNovaPeca(pos);
    }
    case 'colocar': {
      const n = qdNova; let pos = n.pos;
      if (!qdCabe(q, pos, n.polos)) { for (let i = 1; i < n.polos && !qdCabe(q, pos, n.polos); i++) pos = n.pos - i; } // sem lugar à direita: encaixa para a esquerda
      if (!qdCabe(q, pos, n.polos)) return aviso(`Faltam espaços: esta peça ocupa ${n.polos}`);
      fecharModal();
      return qdMuda(q => {
        const nova = n.tipo === 'disj' ? qdNovaC(n.uso, n.polos, n.nome.trim(), { a: n.a, pos }) : { id: uid(), tipo: n.tipo === 'geral' ? 'disj' : n.tipo, polos: n.polos, pos, ...(n.tipo === 'dps' ? {} : { a: n.a }), ...(n.tipo === 'geral' ? { geral: true } : {}) };
        if (n.tipo === 'disj') nova.bitola = n.bitola;
        q.pecas.push(nova); if (q.auto) ['geral', 'dr'].includes(n.tipo) ? qdReligar(q) : qdCompletar(q);
      });
    }
    case 'mover': qdMove = !qdMove; return render();
    case 'cabos': qdAlvo = p.id; qdBorne = qdSel = ''; qdModo = 'ligar'; return render();
    case 'alvo': qdAlvo = d.id; return render();
    case 'sai': return qdMuda(q => { const s = q.pecas.find(x => x.id === qdAlvo).sai; s[d.k] = !s[d.k]; });
    case 'tirar': qdSel = ''; return qdMuda(q => { q.pecas = q.pecas.filter(x => x !== p); qdSoltar(q, p.id); if (q.auto) p.geral || p.tipo === 'dr' ? qdReligar(q) : qdCompletar(q); });
    case 'usar-bitola': return qdMuda(() => { p.bitola = Number(d.v); });
    case 'borne':
      qdAlvo = '';
      if (!qdBorne || qdBorne === d.t) { qdBorne = qdBorne ? '' : d.t; return render(); }
      { const de = qdBorne; qdBorne = ''; return qdMuda(q => qdConectar(q, de, d.t)); }
    case 'solta-borne': qdBorne = qdAlvo = ''; return render();
    case 'tira-fio': return qdMuda(q => { q.fios.splice(d.i, 1); });
    case 'completar': if (!q.pecas.length) return aviso('Coloque as peças primeiro'); qdMuda(qdCompletar); return aviso('Cabos ligados. Confira');
    case 'soltar': if (q.fios.length || qdCirc(q).some(c => c.sai.f)) qdMuda(q => { q.fios = []; qdCirc(q).forEach(c => (c.sai = { f: false, n: false, t: false })); }); return;
    case 'mat': return qdMuda((q, o) => { q.mat = !q.mat; q.fora = []; q.postos = []; });
    case 'pdf': return qdMuda(q => { q.pdf = !q.pdf; });
    case 'desfazer': if (!qdPilha.length) return; o.quadro = JSON.parse(qdPilha.pop()); o.quadro.postos = o.materiais.filter(m => m.qd).map(m => m.qd); if (!o.quadro.pecas.some(x => x.id === qdSel)) qdSel = ''; qdBorne = qdAlvo = ''; qdMove = false; qdSinc(o); salvar(); return render();
    case 'apagar-quadro': if (!confirm('Apagar este quadro? As peças também saem dos materiais.')) return; o.quadro = null; qdPilha = []; qdSel = qdBorne = ''; qdForm = null; qdSinc(o); salvar(); render(); return window.scrollTo(0, 0);
    case 'usar': salvar(); return history.back();
  }
});
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset; if (!d.qi || d.qi === 'fio') return;
  if (d.qi === 'n.nome') { qdNova.nome = el.value; return; }
  const o = achar(atualId), q = o.quadro, p = q.pecas.find(x => x.id === qdSel);
  if (d.qi === 'preco') {
    const v = Math.max(0, Number(el.value) || 0); db.config.precosPecas[d.k] = v; o.materiais.forEach(m => { if (m.qd === d.k) m.preco = v; });
    $('#qd-tt').textContent = brl(qdSoma(o)); $('#qd-sp').innerHTML = qdAvisoPreco(o);
  } else if (d.qi === 'nome') { p.nome = el.value; $('.qd-fo h3').textContent = `${qdNum(q, p)} · ${qdNome(p)}`; }
  else if (d.qi === 'w') p.w = Math.max(0, Number(el.value) || 0);
  salvar();
});
document.addEventListener('change', e => {
  const el = e.target, d = el.dataset;
  if (d.qi === 'fio') return qdMuda(q => { q.fios[d.i].bitola = Number(el.value); });
  if (['nome', 'w'].includes(d.qi)) setTimeout(() => { if (tela === 'quadro') render(); }, 150); // depois do toque que tirou o foco
});

/* ---------- PDF ---------- */
async function quadroDoPDF(o) {
  const q = o.quadro; if (o.tipo === 'os' || !q || !q.pdf || !q.pecas.length) return null;
  const { svg, alt } = qdDesenho(q, { px: 1400 }), img = await carregarImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)).catch(() => null);
  return img && { img, prop: alt / QD_L, circ: qdCirc(q).map((c, i) => [i + 1, qdNome(c), `${c.a} A · ${qdPlural(c.polos, 'polo')}`, qdMm(c.bitola)]) };
}
function corpoQuadro(k, n, f) { // k: quadroDoPDF, n: número da seção, f: ferramentas da folha
  const { U, M, CW, tx, linhaH, quebrar, garantir, secao } = f;
  const w = Math.min(430, 560 / k.prop), h = w * k.prop;
  garantir(Math.min(860, 54 + h + 60 + 26 * k.circ.length)); secao(n, 'Seu quadro elétrico');
  f.ctx.drawImage(k.img, M + (CW - w) / 2, f.y, w, h); f.y += h + 14;
  const cab = () => { [['Circuito', M + 34, 'left'], ['Disjuntor', U - M - 110, 'right'], ['Cabo', U - M, 'right']].forEach(([s, x, al]) => tx(s, x, f.y + 12, { sz: 10.5, w: 700, cor: C.cinza, al })); f.y += 20; linhaH(M, U - M, f.y); };
  if (k.circ.length) {
    garantir(20 + 26 * Math.min(3, k.circ.length)); cab();
    k.circ.forEach(([i, nome, dj, cabo]) => {
      if (garantir(26)) cab();
      tx(i, M + 10, f.y + 17, { sz: 12, w: 800, cor: C.amRot, al: 'center' }); tx(quebrar(nome, 360, 12, 600)[0], M + 34, f.y + 17, { sz: 12, w: 600 });
      tx(dj, U - M - 110, f.y + 17, { sz: 12, al: 'right' }); tx(cabo, U - M, f.y + 17, { sz: 12, w: 700, al: 'right' });
      f.y += 26; linhaH(M, U - M, f.y);
    });
  }
  garantir(20); tx('Desenho ilustrativo. O dimensionamento final é conferido pelo eletricista no local.', M, f.y + 15, { sz: 10, cor: C.cinza }); f.y += 22;
}
