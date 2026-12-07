#!/usr/bin/env python3
"""Sirve el panel en local sin caché del navegador.

    python3 admin-web/servir-local.py [puerto]   # por defecto 8090

`python3 -m http.server` no manda Cache-Control y el navegador puede mezclar
módulos viejos y nuevos de js/, lo que deja el panel en blanco.
"""
import http.server
import os
import sys


class SinCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 8090
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    http.server.ThreadingHTTPServer(("127.0.0.1", puerto), SinCache).serve_forever()
