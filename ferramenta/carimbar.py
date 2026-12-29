"""Carimba a versao do CSS e do JS na URL dentro do index.html.

Por que isto existe: em 28/12/2026 o site no ar ficou sem estilo nenhum.
O arquivo novo estava certo no servidor, mas o caminho css/style.css era o
mesmo do site anterior e o Cloudflare continuou entregando a versao velha
pro navegador. O _headers com must-revalidate nao resolveu: o Cloudflare
guarda CSS e JS por conta propria.

Caminho que muda junto com o conteudo nao tem como vir errado do cache.
Rode isto antes de cada commit que mexa em css/ ou js/:

    python ferramenta/carimbar.py
"""

import hashlib
import io
import os
import re

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def marca(caminho):
    with open(os.path.join(RAIZ, caminho), "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()[:8]


def main():
    alvo = os.path.join(RAIZ, "index.html")
    html = io.open(alvo, encoding="utf-8").read()
    antes = html

    for caminho in ("css/trampoja.css", "js/trampoja.js"):
        v = marca(caminho)
        # pega o caminho com ou sem ?v= anterior
        html = re.sub(
            re.escape(caminho) + r"(\?v=[0-9a-f]+)?",
            caminho + "?v=" + v,
            html,
        )
        print(caminho, "->", v)

    if html == antes:
        print("nada mudou")
        return

    io.open(alvo, "w", encoding="utf-8", newline="").write(html)
    print("index.html carimbado")


if __name__ == "__main__":
    main()
