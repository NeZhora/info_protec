"""Start the local Photon Lab browser interface with python app.py."""

import argparse
import json
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from bb84 import CHECK_BITS, transmit


WEB = Path(__file__).resolve().parent / "web"
ASSETS = {"/": ("index.html", "text/html"), "/style.css": ("style.css", "text/css"),
          "/lab.js": ("lab.js", "text/javascript"),
          "/ushp_buttonbar.gif": ("ushp_buttonbar.gif", "image/gif"),
          "/participants.webp": ("participants.webp", "image/webp")}


class LabHandler(BaseHTTPRequestHandler):
    def send_data(self, status, data, media_type):
        self.send_response(status)
        self.send_header("Content-Type", media_type if media_type.startswith("image/") else media_type + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        asset = ASSETS.get(self.path.split("?")[0])
        if not asset:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        name, media_type = asset
        self.send_data(200, (WEB / name).read_bytes(), media_type)

    def do_POST(self):
        if self.path != "/api/session":
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 4096:
                raise ValueError("Некорректный размер запроса.")
            payload = json.loads(self.rfile.read(size))
            if not isinstance(payload, dict):
                raise ValueError("Ожидается объект с сообщением.")
            result = transmit(payload.get("message"),
                              eve_enabled=payload.get("eveEnabled", False),
                              threshold=payload.get("threshold", 0.0),
                              check_bits=payload.get("checkBits", CHECK_BITS))
            status = 200
        except (ValueError, UnicodeError) as exc:
            status, result = 400, {"error": str(exc)}
        self.send_data(status, json.dumps(result).encode(), "application/json")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", default=8084, type=int)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), LabHandler) as server:
        print(f"Photon Lab: http://127.0.0.1:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
