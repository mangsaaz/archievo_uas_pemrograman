"""Server statis untuk pengembangan Archievo — tanpa cache browser.

`python -m http.server` mengirim Last-Modified tanpa Cache-Control, sehingga
Chrome/Edge boleh memakai cache "heuristik": perubahan pada HTML/CSS/JS bisa
tidak terlihat sampai hard-refresh. Server ini menambahkan header no-store
supaya setiap reload selalu mengambil berkas terbaru.

Pakai:
    python serve.py            # port 5500, semua interface
    python serve.py 8080       # port lain
"""
from __future__ import annotations

import functools
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "frontend"


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self) -> None:  # noqa: D401 - dipanggil untuk setiap respons
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt: str, *args) -> None:
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5500
    handler = functools.partial(NoCacheHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("0.0.0.0", port), handler)
    print(f"Archievo dev server: http://localhost:{port} (tanpa cache) — {ROOT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nBerhenti.")


if __name__ == "__main__":
    main()
