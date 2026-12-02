"""Local server that answers clean URLs the way Cloudflare does.

The site links to /grading, /work and so on, and Cloudflare serves
grading.html for them. Python's built-in server does not, so this maps a
missing path to the same path plus .html, and serves 404.html for anything
else that does not exist.

    python3 scripts/serve.py [port]     (default 8080, serves the repo root)
"""
import contextlib
import http.server
import os
import socket
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def translate_path(self, path):
        local = super().translate_path(path)
        if not os.path.exists(local) and os.path.isfile(local + ".html"):
            return local + ".html"
        return local

    def send_error(self, code, message=None, explain=None):
        page = os.path.join(ROOT, "404.html")
        if code == 404 and os.path.isfile(page):
            with open(page, "rb") as f:
                body = f.read()
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
            return
        super().send_error(code, message, explain)


class DualStackServer(http.server.ThreadingHTTPServer):
    # Listen on IPv6 and IPv4 like `python -m http.server`. "localhost"
    # resolves to ::1 first, and an IPv4-only server makes every request
    # wait for the fallback, which times out the link-check test.
    address_family = socket.AF_INET6

    def server_bind(self):
        with contextlib.suppress(Exception):
            self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        return super().server_bind()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    DualStackServer(("::", port), Handler).serve_forever()
