import json
import os
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from http.server import ThreadingHTTPServer

import server

class DeskTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.db = str(Path(cls.tmp.name) / "desk.sqlite3")
        server.initialize(cls.db)
        cls.http = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.http.token = "test-workspace-token"
        cls.http.db_path = cls.db
        cls.thread = threading.Thread(target=cls.http.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.http.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.http.server_close()
        cls.thread.join()
        cls.tmp.cleanup()

    def request(self, path, method="GET", body=None, token=True):
        headers = {"Authorization": "Bearer test-workspace-token"} if token else {}
        if body is not None:
            headers["Content-Type"] = "application/json"
        req = Request(self.base + path, data=json.dumps(body).encode() if body is not None else None,
                      headers=headers, method=method)
        try:
            with urlopen(req, timeout=5) as response:
                return response.status, response.read()
        except HTTPError as exc:
            return exc.code, exc.read()

    def test_authentication(self):
        self.assertEqual(self.request("/api/state", token=False)[0], 401)
        self.assertEqual(self.request("/api/state")[0], 200)

    def test_ticket_lifecycle_and_audit(self):
        status, _ = self.request("/api/tickets", "POST", {
            "title": "Test request", "requester": "Test user", "category": "Endpoint",
            "priority": "High", "description": "Test description"})
        self.assertEqual(status, 200)
        state = json.loads(self.request("/api/state")[1])
        tid = state["tickets"][0]["id"]
        self.assertEqual(self.request(f"/api/tickets/{tid}", "PATCH",
                                      {"status": "In progress", "assignee": "Support"})[0], 200)
        self.assertEqual(self.request(f"/api/tickets/{tid}/comments", "POST", {"body": "Verified"})[0], 200)
        self.assertEqual(self.request(f"/api/tickets/{tid}", "PATCH", {"status": "Resolved"})[0], 200)
        self.assertEqual(self.request(f"/api/tickets/{tid}", "PATCH", {"status": "In progress"})[0], 400)
        state = json.loads(self.request("/api/state")[1])
        self.assertEqual(state["tickets"][0]["status"], "Resolved")
        self.assertTrue(any(c["ticket_id"] == tid for c in state["comments"]))
        self.assertTrue(any(a["event"] == "Comment added" for a in state["audit"]))

    def test_directory_and_remote_boundary(self):
        with patch.dict(os.environ, {"DESK_AD_ENABLED": "0", "DESK_ASSETS_FILE": ""}):
            # Inventory treats an empty path as the sample inventory.
            status, data = self.request("/api/directory?q=Jordan")
            self.assertEqual(status, 200)
            self.assertEqual(json.loads(data)[0]["account"], "jlee")
            self.assertEqual(self.request("/api/remote", "POST", {"assetId": "WS-001", "reason": "Test"})[0], 400)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "assets.json"
            path.write_text(json.dumps([{"id": "WS-1", "name": "Test", "host": "ws1.example.test"}]))
            with patch.dict(os.environ, {"DESK_ASSETS_FILE": str(path)}):
                self.assertEqual(self.request("/api/remote", "POST", {"assetId": "other", "reason": "Test"})[0], 400)
                status, data = self.request("/api/remote", "POST", {"assetId": "WS-1", "reason": "Test"})
                self.assertEqual(status, 200)
                self.assertIn("full address:s:ws1.example.test", json.loads(data)["content"])
                self.assertNotIn("password", json.loads(data)["content"].lower())

    def test_validation_and_static_boundary(self):
        self.assertEqual(self.request("/api/tickets", "POST", {"title": ""})[0], 400)
        self.assertEqual(self.request("/server.py")[0], 404)
        self.assertEqual(self.request("/desk.html")[0], 200)
        self.assertEqual(self.request("/api/directory?q=%2A%28")[0], 400)

if __name__ == "__main__":
    unittest.main()
