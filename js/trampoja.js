/* =========================================================================
   Trampo Já — landing
   -------------------------------------------------------------------------
   Sem biblioteca e sem build. Tudo que depende de rolagem passa por UM
   requestAnimationFrame só: vários listeners de scroll é o jeito mais fácil
   de deixar uma página bonita travando no celular.
   ========================================================================= */

(function () {
  "use strict";

  var doc = document;
  var corpo = doc.body;
  var pouco = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function pegar(sel, onde) { return (onde || doc).querySelector(sel); }
  function todos(sel, onde) { return Array.prototype.slice.call((onde || doc).querySelectorAll(sel)); }

  /* ───────────────────────── abertura ───────────────────────── */

  var abertura = pegar("#abertura");

  function fecharAbertura() {
    corpo.removeAttribute("data-carregando");
    if (abertura) abertura.setAttribute("data-pronto", "sim");
  }

  if (pouco) {
    fecharAbertura();
  } else {
    // Espera o load, mas com teto: se uma fonte ou imagem travar, a cortina
    // não pode ficar presa em cima do site.
    var caiu = false;
    var encerrar = function () {
      if (caiu) return;
      caiu = true;
      fecharAbertura();
    };
    window.addEventListener("load", function () { setTimeout(encerrar, 450); });
    setTimeout(encerrar, 2600);
  }

  /* ───────────────────── título palavra por palavra ───────────────────── */

  // Quebra o <h1> em palavras preservando o <em> do traço amarelo.
  (function () {
    var titulo = pegar("[data-letras]");
    if (!titulo || pouco) return;

    var atraso = 0;

    function quebrar(no) {
      Array.prototype.slice.call(no.childNodes).forEach(function (filho) {
        if (filho.nodeType === 3) {
          var pedacos = filho.textContent.split(/(\s+)/);
          var frag = doc.createDocumentFragment();
          pedacos.forEach(function (pedaco) {
            if (!pedaco) return;
            if (/^\s+$/.test(pedaco)) {
              frag.appendChild(doc.createTextNode(pedaco));
              return;
            }
            var fora = doc.createElement("span");
            fora.className = "palavra";
            var dentro = doc.createElement("span");
            dentro.textContent = pedaco;
            dentro.style.animationDelay = (0.25 + atraso * 0.07).toFixed(2) + "s";
            atraso++;
            fora.appendChild(dentro);
            frag.appendChild(fora);
          });
          no.replaceChild(frag, filho);
        } else if (filho.nodeType === 1) {
          quebrar(filho);
        }
      });
    }

    quebrar(titulo);

    // A virgula depois do <em> vira uma "palavra" sozinha e pode cair na
    // linha de baixo — no ar apareceu "resolve" numa linha e ", perto de"
    // na seguinte. A palavra anterior nao e o irmao anterior (o <em> esta
    // no meio): e a .palavra anterior na ORDEM DO DOCUMENTO.
    var emOrdem = todos(".palavra", titulo);
    for (var k = emOrdem.length - 1; k > 0; k--) {
      var cx = emOrdem[k];
      if (!/^[,.;:!?)\]]+$/.test(cx.textContent)) continue;
      emOrdem[k - 1].firstChild.textContent += cx.textContent;
      var vazio = cx.previousSibling;
      if (vazio && vazio.nodeType === 3 && /^\s*$/.test(vazio.textContent)) vazio.parentNode.removeChild(vazio);
      cx.parentNode.removeChild(cx);
    }
  })();

  /* ───────────────────── texto que acende na rolagem ───────────────────── */

  var acendiveis = todos("[data-acende]").map(function (bloco) {
    var partes = [];

    (function quebrar(no) {
      Array.prototype.slice.call(no.childNodes).forEach(function (filho) {
        if (filho.nodeType === 3) {
          var pedacos = filho.textContent.split(/(\s+)/);
          var frag = doc.createDocumentFragment();
          pedacos.forEach(function (pedaco) {
            if (!pedaco) return;
            if (/^\s+$/.test(pedaco)) {
              frag.appendChild(doc.createTextNode(pedaco));
              return;
            }
            var s = doc.createElement("span");
            s.className = "p";
            s.textContent = pedaco;
            partes.push(s);
            frag.appendChild(s);
          });
          no.replaceChild(frag, filho);
        } else if (filho.nodeType === 1) {
          quebrar(filho);
        }
      });
    })(bloco);

    return { bloco: bloco, partes: partes };
  });

  function conferirAcesas(altura) {
    acendiveis.forEach(function (item) {
      var r = item.bloco.getBoundingClientRect();
      var inicio = altura * 0.85;
      var fim = altura * 0.32;
      var andamento = (inicio - r.top) / (inicio - fim);
      if (andamento < 0) andamento = 0;
      if (andamento > 1) andamento = 1;
      var quantas = Math.round(andamento * item.partes.length);
      item.partes.forEach(function (p, i) {
        var acesa = i < quantas ? "sim" : "nao";
        if (p.getAttribute("data-acesa") !== acesa) p.setAttribute("data-acesa", acesa);
      });
    });
  }

  /* ───────────────────────── revelar ao entrar ───────────────────────── */

  var paraRevelar = todos("[data-revelar]");

  if ("IntersectionObserver" in window && !pouco) {
    var olho = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.setAttribute("data-visivel", "sim");
        olho.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });

    paraRevelar.forEach(function (el, i) {
      // Irmãos entram em cascata curta: cedo demais parece um bloco só,
      // tarde demais a pessoa já passou.
      var irmaos = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
      el.style.transitionDelay = Math.min(irmaos, 5) * 0.07 + "s";
      olho.observe(el);
      void i;
    });
  } else {
    paraRevelar.forEach(function (el) { el.setAttribute("data-visivel", "sim"); });
  }

  /* ───────────────────────── barra do topo ───────────────────────── */

  var topo = pegar("#topo");
  var escuras = todos(".secao--escura, .tira, .rodape");
  var ultimoY = window.pageYOffset;

  function conferirTopo(altura) {
    if (!topo) return;

    var y = window.pageYOffset;
    // Esconde descendo, mostra subindo — mas nunca no alto da página.
    var escondeu = y > 240 && y > ultimoY + 4;
    topo.setAttribute("data-oculto", escondeu ? "sim" : "nao");
    ultimoY = y;

    // Inverte quando a barra está por cima de uma faixa escura.
    var linha = 42;
    var sobreEscuro = escuras.some(function (s) {
      var r = s.getBoundingClientRect();
      return r.top <= linha && r.bottom >= linha;
    });
    topo.setAttribute("data-escuro", sobreEscuro ? "sim" : "nao");
    void altura;
  }

  /* ───────────────────────── item ativo no menu ───────────────────────── */

  var elosMenu = todos(".menu a");
  var alvos = elosMenu
    .map(function (a) {
      var id = a.getAttribute("href");
      return id && id.charAt(0) === "#" ? { elo: a, secao: pegar(id) } : null;
    })
    .filter(function (x) { return x && x.secao; });

  function conferirMenu(altura) {
    var melhor = null;
    alvos.forEach(function (x) {
      var r = x.secao.getBoundingClientRect();
      if (r.top <= altura * 0.4 && r.bottom > altura * 0.4) melhor = x.elo;
    });
    elosMenu.forEach(function (a) {
      a.setAttribute("data-ativo", a === melhor ? "sim" : "nao");
    });
  }

  /* ───────────────────────── bolha do menu ───────────────────────── */

  (function () {
    var menu = pegar(".menu");
    var bolha = pegar(".menu__bolha");
    if (!menu || !bolha) return;

    todos("a", menu).forEach(function (a) {
      a.addEventListener("mouseenter", function () {
        bolha.style.width = a.offsetWidth + "px";
        bolha.style.transform = "translateX(" + a.offsetLeft + "px)";
      });
    });
  })();

  /* ───────────────────────── barra de progresso ───────────────────────── */

  var barra = pegar(".progresso span");

  function conferirProgresso() {
    if (!barra) return;
    var total = doc.documentElement.scrollHeight - window.innerHeight;
    var quanto = total > 0 ? window.pageYOffset / total : 0;
    barra.style.width = (quanto * 100).toFixed(2) + "%";
  }

  /* ───────────────── palco fixo: a tela muda com o passo ───────────────── */

  var etapas = todos("[data-etapa-texto]");
  var telasPalco = todos("[data-etapa]");
  var etapaAtual = -1;

  function conferirPalco(altura) {
    if (!etapas.length) return;

    var escolhida = 0;
    etapas.forEach(function (li, i) {
      var r = li.getBoundingClientRect();
      // O passo vale a partir do momento em que o meio dele passa dos 55%
      // da tela — assim a troca acontece com o cartão já legível.
      if (r.top < altura * 0.55) escolhida = i;
    });

    if (escolhida === etapaAtual) return;
    etapaAtual = escolhida;

    etapas.forEach(function (li, i) {
      li.setAttribute("data-ativa", i === escolhida ? "sim" : "nao");
    });
    telasPalco.forEach(function (t, i) {
      t.setAttribute("data-ativa", i === escolhida ? "sim" : "nao");
    });
  }

  /* ───────────────────── telas do hero se revezando ───────────────────── */

  (function () {
    var hero = pegar("[data-aparelho]");
    if (!hero || pouco) return;

    var telas = todos(".captura", hero);
    if (telas.length < 2) return;

    var atual = 0;
    var parado = false;

    // Para de girar quando a aba some: animação em aba oculta é bateria
    // queimada à toa.
    doc.addEventListener("visibilitychange", function () { parado = doc.hidden; });

    setInterval(function () {
      if (parado) return;
      telas[atual].setAttribute("data-ativa", "nao");
      atual = (atual + 1) % telas.length;
      telas[atual].setAttribute("data-ativa", "sim");
    }, 3400);
  })();

  /* ───────────────────── grade da cobertura acendendo ───────────────────── */

  (function () {
    var grade = pegar(".mapa-grade");
    if (!grade) return;

    var celulas = todos("span", grade);
    if (!celulas.length) return;

    if (pouco) {
      celulas.forEach(function (c, i) { if (i % 3 === 0) c.setAttribute("data-acesa", "meia"); });
      return;
    }

    var ligada = false;
    var visor = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (!e.isIntersecting || ligada) return;
        ligada = true;
        celulas.forEach(function (c, i) {
          setTimeout(function () {
            var sorte = Math.random();
            if (sorte > 0.76) c.setAttribute("data-acesa", "sim");
            else if (sorte > 0.4) c.setAttribute("data-acesa", "meia");
          }, i * 11);
        });
      });
    }, { threshold: 0.25 });

    visor.observe(grade);
  })();

  /* ───────────────────── números do hero contando ───────────────────── */

  (function () {
    var placar = pegar(".hero__placar");
    if (!placar || pouco) return;

    todos("dt", placar).forEach(function (dt) {
      var texto = dt.textContent.trim();
      var alvo = parseInt(texto, 10);
      if (isNaN(alvo) || alvo === 0) return;

      var sufixo = texto.replace(/^[0-9]+/, "");
      var inicio = null;

      function passo(agora) {
        if (inicio === null) inicio = agora;
        var t = Math.min((agora - inicio) / 1100, 1);
        var suave = 1 - Math.pow(1 - t, 3);
        dt.textContent = Math.round(alvo * suave) + sufixo;
        if (t < 1) requestAnimationFrame(passo);
      }

      dt.textContent = "0" + sufixo;
      setTimeout(function () { requestAnimationFrame(passo); }, 1200);
    });
  })();

  /* ───────────────────────── esteiras ───────────────────────── */

  // Duplica o conteúdo pra emenda ficar invisível (a animação vai a -50%).
  todos("[data-esteira], .tira__correndo").forEach(function (faixa) {
    faixa.innerHTML += faixa.innerHTML;
  });

  /* ───────────────────────── gaveta ───────────────────────── */

  (function () {
    var gaveta = pegar("#gaveta");
    var abrir = pegar(".abrir-menu");
    var fechar = pegar(".fechar-menu");
    if (!gaveta || !abrir) return;

    function mexer(aberta) {
      gaveta.setAttribute("data-aberta", aberta ? "sim" : "nao");
      abrir.setAttribute("aria-expanded", aberta ? "true" : "false");
      if (aberta) {
        corpo.setAttribute("data-travado", "sim");
        var primeiro = pegar("nav a", gaveta);
        if (primeiro) primeiro.focus();
      } else {
        corpo.removeAttribute("data-travado");
      }
    }

    abrir.addEventListener("click", function () { mexer(true); });
    if (fechar) fechar.addEventListener("click", function () { mexer(false); abrir.focus(); });
    todos("a", gaveta).forEach(function (a) {
      a.addEventListener("click", function () { mexer(false); });
    });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && gaveta.getAttribute("data-aberta") === "sim") {
        mexer(false);
        abrir.focus();
      }
    });
  })();

  /* ───────────────────────── calculadora ───────────────────────── */

  // Os números vêm de lib/utils/payment_calculator.dart. Se mudarem lá,
  // mudam aqui — uma página pública com a conta errada é pior que nenhuma.
  var COMISSAO = 0.20;       // percentualComissaoPadrao
  var TAXA_FIXA = 1.00;      // taxaClienteFixaPadrao
  var CARTAO = 0.025;        // acrescimoCartaoPercentual

  (function () {
    var faixa = pegar("#valor");
    if (!faixa) return;

    var saidaValor = pegar("#saida-valor");
    var saidaCliente = pegar("#saida-cliente");
    var saidaServico = pegar("#saida-servico");
    var saidaAcrescimo = pegar("#saida-acrescimo");
    var saidaPro = pegar("#saida-pro");
    var saidaComissao = pegar("#saida-comissao");
    var linhaCartao = pegar("#linha-cartao");
    var barraPro = pegar("#barra-pro");
    var abas = todos(".calc__aba");

    var metodo = "pix";

    function reais(n) {
      return "R$ " + n.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    }

    function centavos(n) { return Math.round(n * 100) / 100; }

    function recalcular() {
      var servico = Number(faixa.value);
      var comissao = centavos(servico * COMISSAO);
      var pro = centavos(servico - comissao);

      var cobrado = centavos(servico + TAXA_FIXA);
      var acrescimo = 0;
      if (metodo === "cartao") {
        // Em centavos inteiros, igual ao servidor (evita 102,51 em vez de 102,52).
        var comCartao = Math.round(Math.round(cobrado * 100) * (1 + CARTAO)) / 100;
        acrescimo = centavos(comCartao - cobrado);
        cobrado = comCartao;
      }

      saidaValor.textContent = reais(servico);
      saidaCliente.textContent = reais(cobrado);
      saidaServico.textContent = reais(servico);
      saidaPro.textContent = reais(pro);
      saidaComissao.textContent = reais(comissao);
      saidaAcrescimo.textContent = reais(acrescimo);
      linhaCartao.hidden = metodo !== "cartao";

      barraPro.style.width = ((pro / (pro + comissao)) * 100).toFixed(1) + "%";

      // O preenchido do range não existe no Chrome sem truque: pinta o fundo.
      var pos = ((servico - faixa.min) / (faixa.max - faixa.min)) * 100;
      faixa.style.background =
        "linear-gradient(90deg, var(--marca) " + pos + "%, rgba(255,255,255,0.12) " + pos + "%)";
    }

    faixa.addEventListener("input", recalcular);

    abas.forEach(function (aba) {
      aba.addEventListener("click", function () {
        metodo = aba.getAttribute("data-metodo");
        abas.forEach(function (o) {
          o.setAttribute("aria-pressed", o === aba ? "true" : "false");
        });
        recalcular();
      });
    });

    recalcular();
  })();

  /* ───────────────────────── formulário ───────────────────────── */

  (function () {
    var form = pegar("#formulario");
    var sucesso = pegar("#sucesso");
    if (!form) return;

    form.addEventListener("submit", function (e) {
      // Sem fetch disponível, deixa o navegador enviar do jeito tradicional.
      if (!window.fetch) return;

      e.preventDefault();
      var botao = pegar("button[type=submit]", form);
      var rotulo = botao ? pegar("span", botao) : null;
      var antes = rotulo ? rotulo.textContent : "";
      if (rotulo) rotulo.textContent = "Enviando...";
      if (botao) botao.disabled = true;

      var dados = new URLSearchParams(new FormData(form)).toString();

      fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: dados
      })
        .then(function () {
          form.style.display = "none";
          if (sucesso) sucesso.setAttribute("data-visivel", "sim");
        })
        .catch(function () {
          if (rotulo) rotulo.textContent = antes;
          if (botao) botao.disabled = false;
          form.submit();
        });
    });
  })();

  /* ─────────────── um rAF só pra tudo que depende de rolagem ─────────────── */

  var agendado = false;

  function aoRolar() {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(function () {
      var altura = window.innerHeight;
      conferirTopo(altura);
      conferirMenu(altura);
      conferirProgresso();
      conferirPalco(altura);
      if (!pouco) conferirAcesas(altura);
      agendado = false;
    });
  }

  window.addEventListener("scroll", aoRolar, { passive: true });
  window.addEventListener("resize", aoRolar);
  aoRolar();
})();
