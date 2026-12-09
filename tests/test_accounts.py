import os
import tempfile
import unittest
import uuid

os.environ.setdefault("STARVIEW_DATA_DIR", tempfile.mkdtemp())

from fastapi.testclient import TestClient

from backend.main import app


class AccountSecurityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def _register(self, role="student"):
        email = f"account-test-{uuid.uuid4().hex}@example.com"
        response = self.client.post(
            "/api/auth/register",
            json={
                "email": email,
                "name": f"Test User {uuid.uuid4().hex[:6]}",
                "password": "password123",
                "role": role,
            },
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def _auth(self, token):
        return {"Authorization": f"Bearer {token}"}

    def test_register_login_and_profile(self):
        data = self._register("student")
        token = data["token"]
        self.assertTrue(token)

        me = self.client.get("/api/auth/me", headers=self._auth(token))
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["user"]["email"], data["user"]["email"])

        updated = self.client.patch(
            "/api/auth/me",
            json={"bio": "bio text", "group_name": "G1", "locale": "en"},
            headers=self._auth(token),
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["bio"], "bio text")
        self.assertEqual(updated.json()["group_name"], "G1")

    def test_class_owner_can_update_student_cannot(self):
        teacher = self._register("teacher")
        student = self._register("student")
        teacher_headers = self._auth(teacher["token"])
        student_headers = self._auth(student["token"])

        created = self.client.post(
            "/api/classes",
            json={"name": "Security Class", "subject": "AFM"},
            headers=teacher_headers,
        )
        self.assertEqual(created.status_code, 200, created.text)
        class_id = created.json()["id"]

        joined = self.client.post(
            "/api/classes/join",
            json={"code": created.json()["code"]},
            headers=student_headers,
        )
        self.assertEqual(joined.status_code, 200, joined.text)

        forbidden_update = self.client.patch(
            f"/api/classes/{class_id}",
            json={"name": "Renamed Class"},
            headers=student_headers,
        )
        self.assertEqual(forbidden_update.status_code, 400)

        forbidden_delete = self.client.delete(
            f"/api/classes/{class_id}",
            headers=student_headers,
        )
        self.assertEqual(forbidden_delete.status_code, 400)

        allowed_update = self.client.patch(
            f"/api/classes/{class_id}",
            json={"name": "Renamed Class"},
            headers=teacher_headers,
        )
        self.assertEqual(allowed_update.status_code, 200)
        self.assertEqual(allowed_update.json()["name"], "Renamed Class")

        hidden = self.client.get(
            f"/api/classes/{class_id}",
            headers=self._auth(self._register("student")["token"]),
        )
        self.assertEqual(hidden.status_code, 404)

    def test_invalid_login_rejected(self):
        data = self._register("student")
        response = self.client.post(
            "/api/auth/login",
            json={"email": data["user"]["email"], "password": "wrong-password"},
        )
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
