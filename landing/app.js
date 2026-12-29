/* Feedback Radar: a rolagem leva cada avaliação do monte até a lista de prioridades.
   A página é completa sem este arquivo; ele só acrescenta movimento e as abas. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const menosMovimento = matchMedia("(prefers-reduced-motion: reduce)");
  // celular deitado: sem altura para a cena, fica a versão parada (o limite acompanha o min-height de .cena)
  const telaBaixa = matchMedia("(max-height: 479px)");
  for (const m of [menosMovimento, telaBaixa]) {
    const noInicio = m.matches; // só recarrega se a mudança durar: impressão e captura mudam a altura por um instante
    m.addEventListener("change", () => setTimeout(() => { if (m.matches !== noInicio) location.reload(); }, 400));
  }

  leituras();
  abas();
  if (menosMovimento.matches || telaBaixa.matches) return;
  document.documentElement.classList.add("anima");

  const limite = (v) => Math.min(1, Math.max(0, v));
  const trecho = (t, a, b) => limite((t - a) / (b - a));
  const suave = (v) => v * v * (3 - 2 * v);
  const mistura = (a, b, v) => a + (b - a) * v;

  /* ---------- dados, lidos do próprio HTML ---------- */
  const NOMES = {
    qualidade_produto: "Qualidade do produto", atendimento: "Atendimento", preco: "Preço", demora: "Demora",
    limpeza_ambiente: "Limpeza e ambiente", pedido_entrega: "Pedido e entrega", outros: "Outros",
  };
  const ORDEM = { positivo: 0, neutro: 1, negativo: 2 };
  const palco = $(".palco"), cena = $(".cena"), lista = $(".papeis"), capa = $(".capa");
  const originais = $$(".papel", lista);
  const pecas = [];
  originais.forEach((el, n) => {
    el.dataset.t.split(" ").forEach((tema, c) => {
      const copia = c ? el.cloneNode(true) : el;
      if (c) { copia.setAttribute("aria-hidden", "true"); lista.append(copia); }
      pecas.push({ el: copia, n, tema, copia: c, s: el.dataset.s, forca: +el.dataset.i, conteudo: [...copia.children] });
    });
  });

  // impacto = soma da força das reclamações / (avaliações x 5): a mesma conta de feedback_radar/relatorio.py
  const temas = Object.keys(NOMES).map((id) => {
    const suas = pecas.filter((p) => p.tema === id).sort((a, b) => ORDEM[a.s] - ORDEM[b.s] || a.n - b.n);
    let soma = 0;
    suas.forEach((p, k) => { p.k = k; if (p.s === "negativo") { p.antes = soma; soma += p.forca; } });
    return { id, citacoes: suas.length, soma, impacto: soma / (originais.length * 5) };
  });
  [...temas].sort((a, b) => b.citacoes - a.citacoes || b.impacto - a.impacto).forEach((t, i) => { t.porCitacao = i; });
  [...temas].sort((a, b) => b.impacto - a.impacto).forEach((t, i) => { t.porImpacto = i; });
  const porId = Object.fromEntries(temas.map((t) => [t.id, t]));
  const maiorCitacao = Math.max(...temas.map((t) => t.citacoes)), maiorSoma = Math.max(...temas.map((t) => t.soma));

  const cria = (classe, texto = "") => {
    const el = document.createElement("div");
    el.className = classe; el.textContent = texto; el.setAttribute("aria-hidden", "true");
    cena.append(el); return el;
  };
  temas.forEach((t) => { t.rotulo = cria("rotulo", NOMES[t.id]); t.valor = cria("valor", t.citacoes); });
  const sobe = cria("sobe", "era o 6º");

  /* ---------- medidas ---------- */
  let semente = 7;
  const sorte = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
  // onde os primeiros papéis ficam na abertura (fração da tela, inclinação)
  // chave = número da avaliação no arquivo
  const VAGAS_PC = { 34: [.515, .77, -8], 15: [.918, .335, 6], 8: [.928, .63, -7], 12: [.415, .905, 5], 2: [.28, .915, -4], 4: [.775, .355, -4] };
  const VAGAS_CEL = { 34: [.80, .665, 7], 15: [.82, .235, 6], 8: [.18, .375, -7], 12: [.27, .79, -6], 4: [.72, .82, 4] };
  let W, H, cel, pw, ph, campo, linhaH, rotuloW, tela, lugares = [];
  const telaEl = $(".tela"), painel = $(".painel"), l1 = $(".l1"), l2 = $(".l2"), claridade = $(".claridade");
  const passos = $$(".passos li"), contas = $$("[data-conta]");

  function medir() {
    W = cena.clientWidth; H = cena.clientHeight; cel = matchMedia("(max-width: 760px), (max-aspect-ratio: 1/1)").matches;
    const margem = parseFloat(getComputedStyle(capa).paddingLeft);
    pw = cel ? Math.min(180, Math.max(122, W * .2)) : Math.min(196, Math.max(140, W * .122));
    ph = cel ? pw * .66 : pw * .52;
    cena.style.setProperty("--pw", pw + "px"); cena.style.setProperty("--ph", ph + "px");
    cena.style.setProperty("--pf", (cel ? pw / 12.6 : pw / 14) + "px");
    const topo = cel ? Math.max(132, H * .19) : Math.max(92, H * .17);
    campo = { x: margem, y: topo, w: W - 2 * margem, h: H - topo - (cel ? 18 : 24) };
    linhaH = Math.min(campo.h / 7, 104);
    rotuloW = cel ? Math.max(96, W * .2) : Math.min(250, W * .17);

    // tela Prioridades: posição da tabela dentro de cada captura, em pixels da imagem
    const img = cel ? { w: 1170, h: 1475, x: 48, fim: 1122, y0: 745, passo: 105 } : { w: 2200, h: 915, x: 82, fim: 2118, y0: 426, passo: 70 };
    const larg = Math.min(campo.w, campo.h * img.w / img.h), e = larg / img.w;
    tela = { x: (W - larg) / 2, y: campo.y + (campo.h - img.h * e) / 2, w: larg, e, img };
    telaEl.style.width = larg + "px";
    temas.forEach((t) => { t.rotulo.style.width = rotuloW - 12 + "px"; t.rotulo.style.height = linhaH + "px"; });

    semente = 7;
    const cols = Math.max(3, Math.round(Math.sqrt(43 * (campo.w / campo.h) * (ph / pw)))), lins = Math.ceil(43 / cols);
    const casas = Array.from({ length: 43 }, (_, i) => i);
    for (let i = 42; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [casas[i], casas[j]] = [casas[j], casas[i]]; }
    const vagas = cel ? VAGAS_CEL : VAGAS_PC;
    lugares = originais.map((_, i) => {
      const c = casas[i] % cols, l = Math.floor(casas[i] / cols);
      const naLinha = l === lins - 1 ? 43 - cols * (lins - 1) : cols;
      const sx = campo.x + pw / 2 + (campo.w - pw) * limite((c + (sorte() - .5) * .8) / (naLinha - 1));
      const sy = campo.y + ph / 2 + (campo.h - ph) * limite((l + (sorte() - .5) * .8) / (lins - 1));
      const giro = (sorte() - .5) * 30, acaso = sorte(), v = cel && (H < 760 || W > 500) && ![15, 8].includes(i + 1) ? null : vagas[i + 1]; // só onde não cobre o botão
      const ini = v ? [v[0] * W, v[1] * H, v[2]] : [sorte() * W, sorte() < .5 && !cel ? -ph * 2 : H + ph * (1.5 + sorte() * 2), giro * 3];
      return { sx, sy, giro, acaso, ini };
    });
  }

  /* ---------- roteiro (t em telas roladas) ----------
     0 abertura · 0,9 monte · 1,6 leitura · 2,2 temas · 3,1 só reclamação · 3,8 nova ordem · 4,5 tela real */
  const CORTES = [.72, 1.5, 2.15, 3.05, 3.8, 4.5];
  const FIM = 5.4;
  let atual = -1, chegada = 0;

  function desenhar(t, agora) {
    const sai = suave(trecho(t, .05, .85));
    capa.style.visibility = sai >= 1 ? "hidden" : "visible";
    l1.style.transform = `translate(${-sai * W * .5}px, ${-sai * H * .5}px)`;
    l2.style.transform = `translate(${-sai * W * .7}px, ${sai * H * .12}px)`;
    l1.style.opacity = l2.style.opacity = 1 - trecho(sai, .25, .7);
    const some = 1 - trecho(t, .05, .38);
    $(".chamada").style.opacity = $(".origem").style.opacity = some;
    $(".chamada").style.transform = `translateY(${-sai * 90}px)`;
    // o painel vai ao centro e se desfaz atrás dos papéis
    const cx = cel ? 0 : -(W / 2 - painel.offsetWidth / 2 - (W - painel.offsetLeft - painel.offsetWidth));
    painel.style.transform = `translate(${cx * sai}px, ${sai * H * (cel ? .16 : .02)}px) rotate(${3 - sai * 9}deg) scale(${1 - sai * .3})`;
    painel.style.opacity = 1 - trecho(sai, .55, 1);

    const dock = suave(trecho(t, 4.35, 4.95)), clar = suave(trecho(t, 4.2, 4.6));
    const reordena = suave(trecho(t, 3.7, 4.15)), estica = suave(trecho(t, 3.0, 3.5));
    claridade.style.opacity = clar;
    telaEl.style.visibility = dock > 0 ? "visible" : "hidden";
    telaEl.style.opacity = trecho(dock, .72, 1);
    telaEl.style.transform = `translate(${tela.x}px, ${tela.y + (1 - dock) * 40}px)`;
    lista.style.mixBlendMode = clar > .5 ? "multiply" : "normal";

    const barraX = campo.x + rotuloW, barraW = campo.w - rotuloW - (cel ? 50 : 90);
    const uC = barraW / maiorCitacao, uI = barraW / maiorSoma, alt = linhaH * .66;
    temas.forEach((o) => { o.y = campo.y + linhaH * (mistura(o.porCitacao, o.porImpacto, reordena) + .5); });

    const lidas = { positivo: 0, neutro: 0, negativo: 0 };
    for (const p of pecas) {
      const L = lugares[p.n], tema = porId[p.tema];
      const junta = suave(trecho(t, .1 + L.acaso * .25, .65 + L.acaso * .25));
      const voa = suave(trecho(t, 2.05 + L.acaso * .4, 2.5 + L.acaso * .4));
      const lido = t > 1.4 + (L.sx / W) * .6;
      if (lido !== p.lido) { p.lido = lido; p.el.classList.toggle("lido", lido); }
      if (!p.copia && lido) lidas[p.s]++;
      if (p.copia && voa <= 0) { if (p.op !== 0) p.el.style.opacity = p.op = 0; continue; }

      const boia = (1 - voa) * Math.sin(agora / 1700 + p.n * 1.7) * 4;
      let x = mistura(L.ini[0], L.sx, junta), y = mistura(L.ini[1], L.sy, junta) + boia - (1 - chegada) * H * (.5 + L.acaso);
      let r = mistura(L.ini[2], L.giro, junta) + boia * .3, w = pw, h = ph, op = 1;
      if (voa > 0) {
        const neg = p.s === "negativo";
        const lC = uC - 1.5, xC = barraX + uC * p.k + lC / 2;
        const lI = uI * p.forca - 2, xI = barraX + uI * (p.antes || 0) + lI / 2;
        const alvoX = neg ? mistura(xC, xI, estica) : xC, alvoW = neg ? mistura(lC, lI, estica) : lC;
        const cai = neg ? 0 : trecho(t, 3.0 + L.acaso * .15, 3.35 + L.acaso * .15);
        const arco = Math.sin(voa * Math.PI) * H * .06;
        x = mistura(x, alvoX, voa); y = mistura(y, tema.y, voa) - arco + cai * cai * H * .5;
        r = r * (1 - voa) + cai * (L.giro * 2); w = mistura(pw, alvoW, voa); h = mistura(ph, alt, voa);
        op = 1 - cai;
        if (dock > 0 && neg) {
          const I = tela.img, u = (I.fim - I.x) * tela.e / maiorSoma, lD = u * p.forca;
          x = mistura(x, tela.x + I.x * tela.e + u * p.antes + lD / 2, dock); w = mistura(w, lD, dock);
          y = mistura(y, tela.y + (I.y0 + I.passo * tema.porImpacto) * tela.e, dock); h = mistura(h, I.passo * tela.e, dock);
          op = mistura(1, .3, trecho(dock, .72, 1));
        }
      }
      p.op = op;
      p.el.style.opacity = op;
      p.el.style.transform = `translate(${x - pw / 2}px, ${y - ph / 2}px) rotate(${r}deg) scale(${w / pw}, ${h / ph})`;
      const letra = 1 - trecho(voa, .15, .6);
      if (letra !== p.letra) { p.letra = letra; p.conteudo.forEach((c) => { c.style.opacity = letra; }); }
    }

    const nomes = trecho(t, 2.4, 2.7) * (1 - trecho(dock, 0, .35));
    for (const o of temas) {
      o.rotulo.style.opacity = nomes; o.rotulo.style.transform = `translate(${campo.x}px, ${o.y - linhaH / 2}px)`;
      const usaImpacto = t > 3.25, texto = usaImpacto ? o.impacto.toFixed(3).replace(".", ",") : String(o.citacoes);
      if (o.texto !== texto) o.valor.textContent = o.texto = texto;
      const fim = mistura(uC * o.citacoes, uI * o.soma, estica);
      o.valor.style.opacity = trecho(t, 2.75, 2.95) * (1 - trecho(dock, 0, .35));
      o.valor.style.transform = `translate(${barraX + fim + 10}px, ${o.y}px) translateY(-50%)`;
    }
    const pe = porId.pedido_entrega;
    sobe.style.opacity = trecho(t, 3.9, 4.05) * (1 - trecho(t, 4.3, 4.42));
    sobe.style.transform = `translate(${cel ? barraX + uI * pe.soma - sobe.offsetWidth - 6 : barraX + uI * pe.soma + 90}px, ${pe.y}px) translateY(-50%)`;

    for (const c of contas) { const v = t < 1.3 ? 0 : lidas[c.dataset.conta]; if (+c.textContent !== v) c.textContent = v; }
    let passo = -1; CORTES.forEach((c, i) => { if (t >= c) passo = i; });
    if (passo !== atual) {
      atual = passo;
      passos.forEach((li, i) => { li.classList.toggle("ativa", i === passo); li.classList.toggle("foi", i < passo); });
    }
  }

  /* ---------- mais embaixo na página ---------- */
  const tarja = $(".tarja"), finais = $$(".lista-final li");
  finais.forEach((li, i) => { li.style.setProperty("--dx", (i % 2 ? 1 : -1) * (30 + i * 14) + "px"); li.style.setProperty("--dr", (i % 2 ? 5 : -6) + "deg"); });
  function resto() {
    const vh = innerHeight, r = tarja.getBoundingClientRect();
    tarja.style.setProperty("--t", trecho(vh - r.top, vh * .28, vh * .5).toFixed(3));
    finais.forEach((li) => {
      const q = li.parentElement.getBoundingClientRect();
      li.style.setProperty("--t", suave(trecho(vh - q.top, 0, Math.min(vh * .5, q.height + 40))).toFixed(3));
    });
  }

  /* ---------- relógio ---------- */
  let suaveT = null, inicio = performance.now();
  const alvo = () => limite(-palco.getBoundingClientRect().top / (palco.offsetHeight - H)) * FIM;
  function quadro(agora) {
    const a = alvo();
    // aproximação curta: a cena acompanha a rolagem sem tremer nem atrasar
    suaveT = suaveT === null || Math.abs(a - suaveT) > 1.5 ? a : suaveT + (a - suaveT) * .2;
    if (Math.abs(a - suaveT) < .0005) suaveT = a;
    chegada = 1 - Math.pow(1 - limite((agora - inicio) / 1100), 3);
    if (palco.getBoundingClientRect().bottom > 0) desenhar(suaveT, agora);
    resto();
    requestAnimationFrame(quadro);
  }
  medir();
  addEventListener("resize", medir);
  document.fonts?.ready.then(medir);
  requestAnimationFrame(quadro);

  /* ---------- quem lê: regras ou Gemini ---------- */
  function leituras() {
    const troca = $(".troca"), mesa = $(".mesa");
    troca.hidden = $(".so-js").hidden = false; mesa.dataset.quem = "gemini";
    troca.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b || b.dataset.quem === mesa.dataset.quem) return;
      const quem = mesa.dataset.quem = b.dataset.quem;
      mesa.classList.toggle("virou", quem === "regras");
      $$("button", troca).forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
      $$(".papel", mesa).forEach((p) => { p.classList.remove("positivo", "neutro", "negativo"); p.classList.add(p.dataset[quem]); });
    });
  }

  /* ---------- abas dos temas ---------- */
  function abas() {
    const caixa = $(".abas"), fichas = $$(".ficha"), num = (f) => parseFloat(f.dataset.impacto.replace(",", "."));
    caixa.setAttribute("role", "tablist"); caixa.setAttribute("aria-label", "Temas em ordem de impacto"); caixa.setAttribute("aria-orientation", "vertical");
    const botoes = fichas.map((f, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.id = "aba-" + (i + 1); b.setAttribute("role", "tab"); b.setAttribute("aria-controls", f.id);
      b.textContent = `${i + 1}. ${f.dataset.nome}`; b.style.setProperty("--v", num(f) / num(fichas[0]));
      f.setAttribute("role", "tabpanel"); f.setAttribute("aria-labelledby", b.id);
      b.addEventListener("click", () => escolher(i));
      caixa.append(b); return b;
    });
    function escolher(i, foco) {
      fichas.forEach((f, k) => { f.hidden = k !== i; f.classList.toggle("entra", k === i); });
      botoes.forEach((b, k) => { b.setAttribute("aria-selected", String(k === i)); b.tabIndex = k === i ? 0 : -1; });
      if (foco) botoes[i].focus();
    }
    caixa.addEventListener("keydown", (ev) => {
      const passo = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[ev.key];
      if (!passo) return;
      ev.preventDefault();
      escolher((botoes.indexOf(document.activeElement) + passo + botoes.length) % botoes.length, true);
    });
    caixa.hidden = false; $(".porque").classList.add("com-abas");
    escolher(0);
  }
})();
