"""Loopback service desk API and static portfolio server."""
import argparse
from contextlib import contextmanager
import datetime as dt
import hmac
import json
import mimetypes
import os
from pathlib import Path
import re
import secrets
import sqlite3
import subprocess
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
STATIC = {"index.html", "desk.html", "project.html", "styles.css", "workspace.css",
          "icons.js", "site.js", "desk.js", "project.js", "data.js"}
STATUSES = {"Open", "In progress", "Resolved"}
PRIORITIES = {"Low", "Normal", "High", "Urgent"}
CATEGORIES = {"Endpoint", "Identity", "Network", "Software", "Other"}
TRANSITIONS = {"Open": {"Open", "In progress", "Resolved"},
               "In progress": {"Open", "In progress", "Resolved"},
               "Resolved": {"Resolved", "Open"}}
SAMPLE_ASSETS = [
    {"id": "WS-001", "name": "Finance workstation", "host": "finance-ws01.example.invalid"},
    {"id": "WS-002", "name": "Support workstation", "host": "support-ws02.example.invalid"},
    {"id": "SRV-001", "name": "Lab application server", "host": "app01.example.invalid"},
]
DIRECTORY = [
    {"name": "Jordan Lee", "account": "jlee", "department": "Finance", "enabled": True},
    {"name": "Morgan Patel", "account": "mpatel", "department": "Operations", "enabled": True},
    {"name": "Taylor Brooks", "account": "tbrooks", "department": "Support", "enabled": False},
]

def now():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")

@contextmanager
def connect(path):
    db = sqlite3.connect(path, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    try:
        with db:
            yield db
    finally:
        db.close()

def initialize(path):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with connect(path) as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS tickets (
          id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, requester TEXT NOT NULL,
          category TEXT NOT NULL, priority TEXT NOT NULL, status TEXT NOT NULL,
          assignee TEXT NOT NULL DEFAULT '', description TEXT NOT NULL, created TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS comments (
          id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id INTEGER NOT NULL REFERENCES tickets(id),
          body TEXT NOT NULL, created TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS articles (
          id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, body TEXT NOT NULL, created TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS audit (
          id INTEGER PRIMARY KEY AUTOINCREMENT, event TEXT NOT NULL, detail TEXT NOT NULL, created TEXT NOT NULL);
        """)
        if not db.execute("SELECT 1 FROM tickets LIMIT 1").fetchone():
            rows = [
                ("VPN connection drops", "Jordan Lee", "Network", "High", "Open", "", "Connection drops after sign-in."),
                ("New starter account", "Morgan Patel", "Identity", "Normal", "In progress", "Service desk", "Prepare access for a new operations employee."),
                ("Printer queue unavailable", "Taylor Brooks", "Endpoint", "Low", "Resolved", "Service desk", "Print queue restored and tested."),
                ("Finance workstation access", "Jordan Lee", "Endpoint", "Normal", "Open", "", "Review remote access to the finance workstation."),
            ]
            db.executemany("INSERT INTO tickets(title,requester,category,priority,status,assignee,description,created) VALUES(?,?,?,?,?,?,?,?)",
                           [(*row, now()) for row in rows])
            db.execute("INSERT INTO articles(title,body,created) VALUES(?,?,?)",
                       ("Remote desktop checklist", "Verify the requester and device authorization. Confirm the host is in the approved inventory. Record the reason before opening a remote session.", now()))
            db.execute("INSERT INTO audit(event,detail,created) VALUES(?,?,?)", ("Initialize", "Workspace seeded", now()))

def audit(db, event, detail):
    db.execute("INSERT INTO audit(event,detail,created) VALUES(?,?,?)", (event, detail, now()))

def clean(value, name, maxlen=200, required=True):
    if not isinstance(value, str):
        raise ValueError(f"{name} must be text")
    value = value.strip()
    if (required and not value) or len(value) > maxlen or any(ord(c) < 32 and c not in "\n\r\t" for c in value):
        raise ValueError(f"Invalid {name}")
    return value

def choice(value, options, name):
    if value not in options:
        raise ValueError(f"Invalid {name}")
    return value

def inventory():
    path = os.environ.get("DESK_ASSETS_FILE")
    if not path:
        return SAMPLE_ASSETS, False
    items = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(items, list) or not items:
        raise ValueError("Asset inventory must be a nonempty list")
    seen = set()
    for item in items:
        if (not isinstance(item, dict) or not re.fullmatch(r"[A-Za-z0-9_-]{1,40}", item.get("id", ""))
            or item["id"] in seen or not isinstance(item.get("name"), str)
            or not re.fullmatch(r"(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?", item.get("host", ""))):
            raise ValueError("Invalid asset inventory entry")
        seen.add(item["id"])
    return items, True

def directory_search(query):
    if not re.fullmatch(r"[A-Za-z0-9 ._-]{2,60}", query):
        raise ValueError("Enter 2–60 letters, numbers, spaces, dots, underscores or hyphens")
    if os.environ.get("DESK_AD_ENABLED") == "1":
        result = subprocess.run(
            ["powershell.exe", "-NoProfile", "-NonInteractive", "-File", str(ROOT / "scripts" / "search-directory.ps1"), "-Query", query],
            capture_output=True, text=True, timeout=20, check=True)
        return json.loads(result.stdout.lstrip("\ufeff"))
    q = query.casefold()
    return [p for p in DIRECTORY if q in (p["name"] + " " + p["account"] + " " + p["department"]).casefold()]

def rdp_content(host):
    return (f"full address:s:{host}\r\nprompt for credentials:i:1\r\n"
            "authentication level:i:2\r\nenablecredsspsupport:i:1\r\n"
            "redirectclipboard:i:0\r\nredirectdrives:i:0\r\n")

class Handler(BaseHTTPRequestHandler):
    server_version = "ServiceDesk/1"

    def send_bytes(self, status, body, content_type, extra=None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'")
        for key, value in (extra or {}).items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def json_response(self, status, obj):
        self.send_bytes(status, json.dumps(obj).encode(), "application/json; charset=utf-8")

    def authorized(self):
        value = self.headers.get("Authorization", "")
        if not hmac.compare_digest(value, "Bearer " + self.server.token):
            self.json_response(401, {"error": "A valid workspace token is required."})
            return False
        return True

    def body(self):
        size = int(self.headers.get("Content-Length", "0"))
        if not 0 < size <= 65536:
            raise ValueError("Invalid request size")
        if self.headers.get_content_type() != "application/json":
            raise ValueError("Expected JSON")
        value = json.loads(self.rfile.read(size))
        if not isinstance(value, dict):
            raise ValueError("Expected an object")
        return value

    def do_GET(self):
        url = urlparse(self.path)
        if not url.path.startswith("/api/"):
            name = "index.html" if url.path == "/" else url.path.lstrip("/")
            if name not in STATIC or not (ROOT / name).is_file():
                return self.json_response(404, {"error": "Not found"})
            return self.send_bytes(200, (ROOT / name).read_bytes(), mimetypes.guess_type(name)[0] or "application/octet-stream")
        if not self.authorized():
            return
        try:
            if url.path == "/api/state":
                assets, configured = inventory()
                with connect(self.server.db_path) as db:
                    result = {key: [dict(row) for row in db.execute(f"SELECT * FROM {key} ORDER BY id DESC")]
                              for key in ("tickets", "comments", "articles", "audit")}
                return self.json_response(200, {**result, "assets": assets, "remoteEnabled": configured,
                    "directoryMode": "Active Directory" if os.environ.get("DESK_AD_ENABLED") == "1" else "Sample directory"})
            if url.path == "/api/directory":
                query = parse_qs(url.query).get("q", [""])[0]
                return self.json_response(200, directory_search(query))
            return self.json_response(404, {"error": "Not found"})
        except (ValueError, OSError, subprocess.SubprocessError) as exc:
            return self.json_response(400, {"error": str(exc)})

    def do_POST(self):
        self.mutate("POST")

    def do_PATCH(self):
        self.mutate("PATCH")

    def mutate(self, method):
        if not self.authorized():
            return
        path = urlparse(self.path).path
        try:
            body = self.body()
            with connect(self.server.db_path) as db:
                if method == "POST" and path == "/api/tickets":
                    values = (clean(body.get("title"), "title", 120), clean(body.get("requester"), "requester", 100),
                              choice(body.get("category"), CATEGORIES, "category"),
                              choice(body.get("priority"), PRIORITIES, "priority"),
                              "Open", "", clean(body.get("description"), "description", 4000), now())
                    cur = db.execute("INSERT INTO tickets(title,requester,category,priority,status,assignee,description,created) VALUES(?,?,?,?,?,?,?,?)", values)
                    audit(db, "Ticket created", f"SD-{cur.lastrowid}")
                elif method == "PATCH" and re.fullmatch(r"/api/tickets/\d+", path):
                    tid = int(path.rsplit("/", 1)[1])
                    row = db.execute("SELECT * FROM tickets WHERE id=?", (tid,)).fetchone()
                    if not row:
                        return self.json_response(404, {"error": "Ticket not found"})
                    status = choice(body.get("status", row["status"]), TRANSITIONS[row["status"]], "status transition")
                    assignee = clean(body.get("assignee", row["assignee"]), "assignee", 100, False)
                    priority = choice(body.get("priority", row["priority"]), PRIORITIES, "priority")
                    db.execute("UPDATE tickets SET status=?,assignee=?,priority=? WHERE id=?", (status, assignee, priority, tid))
                    audit(db, "Ticket updated", f"SD-{tid} · {status}")
                elif method == "POST" and re.fullmatch(r"/api/tickets/\d+/comments", path):
                    tid = int(path.split("/")[3])
                    if not db.execute("SELECT 1 FROM tickets WHERE id=?", (tid,)).fetchone():
                        return self.json_response(404, {"error": "Ticket not found"})
                    db.execute("INSERT INTO comments(ticket_id,body,created) VALUES(?,?,?)",
                               (tid, clean(body.get("body"), "comment", 4000), now()))
                    audit(db, "Comment added", f"SD-{tid}")
                elif method == "POST" and path == "/api/articles":
                    db.execute("INSERT INTO articles(title,body,created) VALUES(?,?,?)",
                               (clean(body.get("title"), "title", 120), clean(body.get("body"), "body", 10000), now()))
                    audit(db, "Article created", "Knowledge base")
                elif method == "POST" and path == "/api/remote":
                    assets, configured = inventory()
                    if not configured:
                        raise ValueError("Configure an approved inventory before generating remote sessions")
                    asset = next((a for a in assets if a["id"] == body.get("assetId")), None)
                    if not asset:
                        raise ValueError("Asset is not in the approved inventory")
                    reason = clean(body.get("reason"), "reason", 300)
                    audit(db, "RDP file generated", f'{asset["id"]} · {reason}')
                    result = {"filename": asset["id"] + ".rdp", "content": rdp_content(asset["host"])}
                    return self.json_response(200, result)
                else:
                    return self.json_response(404, {"error": "Not found"})
            return self.json_response(200, {"ok": True})
        except (ValueError, TypeError, KeyError, sqlite3.Error) as exc:
            return self.json_response(400, {"error": str(exc)})

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--db", default=str(ROOT / "data" / "desk.sqlite3"))
    args = parser.parse_args()
    token = os.environ.get("DESK_TOKEN") or secrets.token_urlsafe(24)
    if len(token) < 16:
        parser.error("DESK_TOKEN must be at least 16 characters")
    initialize(args.db)
    server = ThreadingHTTPServer((args.host, args.port), Handler)
    server.token, server.db_path = token, args.db
    print(f"Service Desk: http://127.0.0.1:{server.server_port}/desk.html", flush=True)
    print(f"Workspace token: {token}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()

if __name__ == "__main__":
    main()
