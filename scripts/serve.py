#!/usr/bin/env python3
"""Local curation server for wish-list on 127.0.0.1:4444."""
import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ITEMS_PATH = os.path.join(ROOT, "data", "items.json")
LOCK = threading.Lock()


def load_data():
    with open(ITEMS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def save_data(data):
    tmp = ITEMS_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")
    os.replace(tmp, ITEMS_PATH)


class CurationHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, code, payload):
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def read_json(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 1_000_000:
            raise ValueError("invalid content length")
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def do_POST(self):
        try:
            body = self.read_json()
        except Exception as exc:
            return self.send_json(400, {"ok": False, "error": str(exc)})

        with LOCK:
            data = load_data()
            items = data.get("items", [])

            if self.path == "/api/remove":
                item_id = body.get("id")
                idx = next((i for i, x in enumerate(items) if x.get("id") == item_id), None)
                if idx is None:
                    return self.send_json(404, {"ok": False, "error": "item not found"})
                removed = items.pop(idx)
                save_data(data)
                return self.send_json(200, {"ok": True, "removed": removed, "index": idx})

            if self.path == "/api/restore":
                item = body.get("item")
                if not isinstance(item, dict) or not item.get("id"):
                    return self.send_json(400, {"ok": False, "error": "invalid item"})
                if any(x.get("id") == item["id"] for x in items):
                    return self.send_json(200, {"ok": True, "alreadyPresent": True})
                idx = body.get("index", len(items))
                if not isinstance(idx, int):
                    idx = len(items)
                idx = max(0, min(idx, len(items)))
                items.insert(idx, item)
                save_data(data)
                return self.send_json(200, {"ok": True})

            if self.path == "/api/toggle-source":
                item_id = body.get("id")
                target = next((x for x in items if x.get("id") == item_id), None)
                if target is None:
                    return self.send_json(404, {"ok": False, "error": "item not found"})
                target["source"] = "mine" if target.get("source") != "mine" else "suggested"
                save_data(data)
                return self.send_json(200, {"ok": True, "source": target["source"]})

        return self.send_json(404, {"ok": False, "error": "unknown endpoint"})


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 4444), CurationHandler)
    print("Serving wish-list curation studio at http://127.0.0.1:4444", flush=True)
    server.serve_forever()
