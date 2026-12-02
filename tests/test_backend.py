import os
import tempfile
import unittest
import uuid

os.environ.setdefault("STARVIEW_DATA_DIR", tempfile.mkdtemp())

from fastapi.testclient import TestClient

from backend.main import app
from backend.accounts import store as accounts


class BackendReadinessTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_health(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")

    def test_ready(self):
        response = self.client.get("/api/ready")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["status"], "ready")
        self.assertEqual(body["database"], "ok")
        self.assertTrue(os.path.isdir(body["data_dir"]))

    def test_expired_session_cleanup(self):
        email = f"backend-test-{uuid.uuid4().hex}@example.com"
        user = accounts.register(email, "Backend Test", "password123", "student")
        token = accounts.create_session(user["id"], "test-agent", "127.0.0.1")
        token_hash = accounts._hash_token(token)

        with accounts.db() as connection:
            connection.execute(
                "UPDATE sessions SET expires_at = ? WHERE token_hash = ?",
                ("2000-01-01T00:00:00+00:00", token_hash),
            )

        removed = accounts.cleanup_expired_sessions()
        self.assertGreaterEqual(removed, 1)

        with accounts.db() as connection:
            row = connection.execute(
                "SELECT 1 FROM sessions WHERE token_hash = ?", (token_hash,)
            ).fetchone()
        self.assertIsNone(row)

    def test_empty_upload_rejected(self):
        response = self.client.post(
            "/api/upload",
            files={"file": ("empty.spm", b"", "application/octet-stream")},
        )
        self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
