/* Trampo Já — comportamento da landing.
   Sem biblioteca: tudo é IntersectionObserver, requestAnimationFrame e
   classes. O site é estático no Netlify e vale a pena continuar sendo —
   carrega rápido em 3G, que é a rede de boa parte de quem vai usar o app.

   Quem pediu menos movimento no sistema recebe o conteúdo parado, não uma
   versão pior: nada aqui esconde texto atrás de animação. */

(function () {
  "use strict";

  var paradinho = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ─────────────── menu da gaveta (telas estreitas) ─────────────── */

  var gaveta = document.getElementById("gaveta");
  var abrir = document.querySelector(".abrir-menu");
  var fechar = document.querySelector(".fechar-menu");

  function mexerGaveta(aberta) {
    if (!gaveta || !abrir) return;
    gaveta.dataset.aberta = aberta ? "sim" : "nao";
    abrir.setAttribute("aria-expanded", aberta ? "true" : "false");
    document.body.style.overflow = aberta ? "hidden" : "";
    if (aberta) {
      var primeiro = gaveta.querySelector("a");
      if (primeiro) primeiro.focus();
    } else {
      abrir.focus();
    }
  }

  if (abrir) abrir.addEventListener("click", function () { mexerGaveta(true); });
  if (fechar) fechar.addEventListener("click", function () { mexerGaveta(false); });
  if (gaveta) {
    gaveta.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () { mexerGaveta(false); });
    });
  }
  // Esc fecha: gaveta que só fecha no X prende quem usa teclado.
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && gaveta && gaveta.dataset.aberta === "sim") mexerGaveta(false);
  });

  /* ─────────────── barra que inverte sobre seção escura ───────────────
     A barra é fixa e flutua por cima de seções claras e escuras. Sem isso,
     o texto dela some no fundo preto — foi o detalhe que fez a navegação
     da referência parecer parte da página. */

  var topo = document.getElementById("topo");
  var escuras = document.querySelectorAll(".secao--escura, .hero__painel, .rodape");

  function conferirFundo() {
    if (!topo) return;
    var alturaBarra = 64;
    var sobre = false;
    escuras.forEach(function (s) {
      var r = s.getBoundingClientRect();
      if (r.top <= alturaBarra && r.bottom >= alturaBarra) sobre = true;
    });
    topo.classList.toggle("sobre-escuro", sobre);
  }

  /* ─────────────── revelar ao entrar na tela ─────────────── */

  var paraRevelar = document.querySelectorAll("[data-revelar]");

  if (paradinho || !("IntersectionObserver" in window)) {
    paraRevelar.forEach(function (el) { el.dataset.visivel = "sim"; });
  } else {
    var olho = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (!e.isIntersecting) return;
        // Escada curta entre irmãos: o bloco inteiro aparecendo de uma vez
        // fica duro, e atrasos longos fazem a pessoa esperar pelo texto.
        var irmaos = Array.prototype.slice.call(e.target.parentElement.children);
        var posicao = Math.min(irmaos.indexOf(e.target), 5);
        e.target.style.transitionDelay = posicao * 70 + "ms";
        e.target.dataset.visivel = "sim";
        olho.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });

    paraRevelar.forEach(function (el) { olho.observe(el); });
  }

  /* ─────────────── texto que acende palavra por palavra ───────────────
     O efeito da referência. Cada palavra vira um <span>, e a rolagem decide
     quantas já estão acesas. A marcação original é preservada: palavras
     dentro de <span class="palavra--marca"> continuam sendo destaque. */

  var acendiveis = [];

  document.querySelectorAll("[data-acende]").forEach(function (bloco) {
    var pedacos = [];

    (function varrer(no, marca) {
      Array.prototype.slice.call(no.childNodes).forEach(function (filho) {
        if (filho.nodeType === 3) {
          filho.textContent.split(/(\s+)/).forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { pedacos.push({ texto: t, espaco: true }); return; }
            pedacos.push({ texto: t, marca: marca });
          });
        } else if (filho.nodeType === 1) {
          varrer(filho, marca || filho.classList.contains("palavra--marca"));
        }
      });
    })(bloco, false);

    bloco.textContent = "";
    var palavras = [];
    pedacos.forEach(function (p) {
      if (p.espaco) { bloco.appendChild(document.createTextNode(p.texto)); return; }
      var s = document.createElement("span");
      s.className = "palavra" + (p.marca ? " palavra--marca" : "");
      s.textContent = p.texto;
      bloco.appendChild(s);
      palavras.push(s);
    });

    if (paradinho) {
      palavras.forEach(function (s) { s.dataset.acesa = "sim"; });
    } else {
      acendiveis.push({ bloco: bloco, palavras: palavras });
    }
  });

  function conferirAcesas() {
    var altura = window.innerHeight;
    acendiveis.forEach(function (item) {
      var r = item.bloco.getBoundingClientRect();
      // A frase acende entre 85% e 35% da altura da tela: começa quando ela
      // sobe e termina antes de sair, pra ninguém ler cinza.
      var inicio = altura * 0.85;
      var fim = altura * 0.35;
      var andamento = (inicio - r.top) / (inicio - fim);
      andamento = Math.max(0, Math.min(1, andamento));
      var quantas = Math.round(andamento * item.palavras.length);
      item.palavras.forEach(function (s, i) {
        s.dataset.acesa = i < quantas ? "sim" : "nao";
      });
    });
  }

  /* ─────────────── números que contam ─────────────── */

  var contadores = document.querySelectorAll("[data-contar]");

  function contar(el) {
    var alvo = parseInt(el.dataset.contar, 10) || 0;
    var sufixo = el.dataset.sufixo || "";
    var texto = el.dataset.texto;
    if (texto) { el.textContent = texto; return; }
    if (paradinho) { el.textContent = alvo + sufixo; return; }

    var duracao = 1100;
    var inicio = null;
    function passo(agora) {
      if (inicio === null) inicio = agora;
      var t = Math.min(1, (agora - inicio) / duracao);
      var suave = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(alvo * suave) + sufixo;
      if (t < 1) requestAnimationFrame(passo);
    }
    requestAnimationFrame(passo);
  }

  if ("IntersectionObserver" in window) {
    var olhoNumeros = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (!e.isIntersecting) return;
        contar(e.target);
        olhoNumeros.unobserve(e.target);
      });
    }, { threshold: 0.6 });
    contadores.forEach(function (el) { olhoNumeros.observe(el); });
  } else {
    contadores.forEach(contar);
  }

  /* ─────────────── esteira de categorias ───────────────
     A animação desloca metade da largura, então o conteúdo precisa estar
     duplicado pra emendar sem salto. Duplicar no JS evita 24 <span>
     repetidos à mão no HTML — e evita que o leitor de tela leia tudo duas
     vezes, porque a caixa inteira é aria-hidden. */

  var esteira = document.querySelector("[data-esteira]");
  if (esteira && !paradinho) {
    esteira.innerHTML += esteira.innerHTML;
  }

  /* ─────────────── abas de "como funciona" ─────────────── */

  var abas = document.querySelectorAll(".aba");

  function trocarAba(escolhida) {
    abas.forEach(function (aba) {
      var ligada = aba === escolhida;
      aba.setAttribute("aria-selected", ligada ? "true" : "false");
      var painel = document.getElementById(aba.getAttribute("aria-controls"));
      if (!painel) return;
      painel.hidden = !ligada;
      if (ligada) {
        painel.querySelectorAll("[data-revelar]").forEach(function (el) {
          el.dataset.visivel = "sim";
        });
      }
    });
  }

  abas.forEach(function (aba) {
    aba.addEventListener("click", function () { trocarAba(aba); });
    // Setas trocam de aba, como manda o padrão de tablist.
    aba.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      var lista = Array.prototype.slice.call(abas);
      var i = lista.indexOf(aba);
      var proxima = lista[(i + (e.key === "ArrowRight" ? 1 : -1) + lista.length) % lista.length];
      proxima.focus();
      trocarAba(proxima);
    });
  });

  /* ─────────────── lista de espera ───────────────
     Envio por fetch pra pessoa não sair da página. Se o fetch falhar (rede
     caindo no meio, que é o caso real de quem está no 3G), o formulário é
     submetido do jeito tradicional em vez de engolir o cadastro calado. */

  var form = document.getElementById("formulario");
  var sucesso = document.getElementById("sucesso");

  var deixarPassar = false;

  if (form) {
    form.addEventListener("submit", function (e) {
      // Segunda passagem: o fetch falhou e estamos deixando o navegador
      // enviar do jeito tradicional. Não interceptar de novo.
      if (deixarPassar) return;
      e.preventDefault();
      var botao = form.querySelector("button[type=submit]");
      if (botao) { botao.disabled = true; botao.textContent = "Enviando..."; }

      fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(new FormData(form)).toString(),
      })
        .then(function (r) {
          if (!r.ok) throw new Error("resposta " + r.status);
          form.style.display = "none";
          if (sucesso) sucesso.dataset.mostrar = "sim";
        })
        .catch(function () {
          deixarPassar = true;
          form.submit();
        });
    });
  }

  /* ─────────────── um laço só pra tudo que depende de rolagem ───────────────
     Três listeners de scroll separados brigam entre si no celular. Um
     requestAnimationFrame único resolve e não trava a rolagem. */

  var agendado = false;

  function aoRolar() {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(function () {
      conferirFundo();
      conferirAcesas();
      agendado = false;
    });
  }

  window.addEventListener("scroll", aoRolar, { passive: true });
  window.addEventListener("resize", aoRolar);
  aoRolar();
})();
