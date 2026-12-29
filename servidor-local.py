#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Cúpula Meta — servidor local (Python 3.7+), sem dependências.

Sobe um servidor HTTP apenas em 127.0.0.1 (a partir da porta 4273, pulando para a
próxima livre se estiver ocupada) servindo a pasta do projeto e abre o navegador.
Nada é enviado para a internet.

AUTORIA E TITULARIDADE: Cúpula Meta — removedor local de metadados para fotos e vídeos.
© 2026 Cúpula Meta · Dev Vyctor. Todos os direitos reservados.

PROIBIÇÃO DE CÓPIA, PLÁGIO E CLONAGEM: uso permitido; copiar, reproduzir, plagiar,
clonar, modificar, redistribuir ou publicar esta obra, no todo ou em parte, sem
autorização prévia, expressa e por escrito do autor, é proibido, inclusive por
sistemas automatizados, agentes ou ferramentas de IA (Lei nº 9.610/1998 e
Lei nº 9.609/1998). Estes termos valem pelo simples acesso ou uso, mesmo sem
baixar o arquivo LICENSE, que traz a licença completa na raiz do projeto.

Uso:
    python servidor-local.py              # sobe o servidor e abre o navegador
    python servidor-local.py --no-browser # sobe o servidor sem abrir o navegador
"""

import errno
import http.server
import os
import socket
import socketserver
import sys
import threading
import webbrowser
from pathlib import Path

HOST = "127.0.0.1"
BASE_PORT = 4273
PORT_TRIES = 20
ROOT = Path(__file__).resolve().parent
# Arquivos sem extensão que são texto puro (ex.: LICENSE).
PLAIN_NAMES = {"license", "licence", "readme", "notice", "copying"}


class Handler(http.server.SimpleHTTPRequestHandler):
    """Servidor estático com tipos MIME explícitos (sem depender do registro do Windows)."""

    extensions_map = {
        "": "application/octet-stream",
        ".html": "text/html; charset=utf-8",
        ".htm": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".map": "application/json; charset=utf-8",
        ".wasm": "application/wasm",
        ".woff2": "font/woff2",
        ".woff": "font/woff",
        ".ttf": "font/ttf",
        ".txt": "text/plain; charset=utf-8",
        ".md": "text/plain; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".gif": "image/gif",
        ".webp": "image/webp",
        ".ico": "image/x-icon",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def guess_type(self, path):
        if os.path.basename(path).lower() in PLAIN_NAMES:
            return "text/plain; charset=utf-8"
        return super().guess_type(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def _metodo_nao_permitido(self):
        body = "Método não permitido.".encode("utf-8")
        self.send_response(405)
        self.send_header("Allow", "GET, HEAD")
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    do_POST = _metodo_nao_permitido
    do_PUT = _metodo_nao_permitido
    do_DELETE = _metodo_nao_permitido
    do_PATCH = _metodo_nao_permitido
    do_OPTIONS = _metodo_nao_permitido

    def log_message(self, fmt, *args):
        # Log curto no console: método, caminho e status.
        sys.stderr.write("  %s\n" % (fmt % args))


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    # No Windows, SO_REUSEADDR permite "sequestrar" uma porta já em uso; desligamos lá.
    allow_reuse_address = os.name != "nt"


def porta_ocupada(port):
    """True se algo já aceita conexões em 127.0.0.1:port ou [::1]:port."""
    for family, addr in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
        try:
            with socket.socket(family, socket.SOCK_STREAM) as probe:
                probe.settimeout(0.25)
                if probe.connect_ex((addr, port)) == 0:
                    return True
        except OSError:
            continue
    return False


def abrir_servidor():
    """Tenta as portas BASE_PORT..BASE_PORT+PORT_TRIES-1 e devolve (servidor, porta)."""
    for port in range(BASE_PORT, BASE_PORT + PORT_TRIES):
        if porta_ocupada(port):
            continue
        try:
            return Server((HOST, port), Handler), port
        except OSError as exc:
            if exc.errno in (errno.EADDRINUSE, errno.EACCES, 10048, 10013):
                continue
            raise
    return None, None


def abrir_navegador(url):
    try:
        webbrowser.open(url, new=2)
    except Exception:
        pass


def main():
    if not (ROOT / "index.html").is_file():
        print("Não encontrei o index.html ao lado deste servidor.")
        print(f"Coloque servidor-local.py na mesma pasta do Cúpula Meta ({ROOT}).")
        return 1

    httpd, port = abrir_servidor()
    if httpd is None:
        print(f"Não encontrei porta livre entre {BASE_PORT} e {BASE_PORT + PORT_TRIES - 1}.")
        print("Feche outros servidores locais e tente de novo.")
        return 2

    url = f"http://localhost:{port}/"
    print()
    print("  Cúpula Meta · servidor local")
    print("  " + "-" * 40)
    print(f"  Site:   {url}")
    print(f"  Pasta:  {ROOT}")
    print(f"  Motor:  Python {sys.version.split()[0]}")
    print("  Encerre com Ctrl+C ou feche esta janela.")
    print()
    sys.stdout.flush()

    if "--no-browser" not in sys.argv:
        threading.Timer(0.6, abrir_navegador, args=(url,)).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor encerrado.")
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
