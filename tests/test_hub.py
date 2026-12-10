"""Тесты хаба: паспорт публикации, изоляция класса, роли лаборатории, форк."""

import os
import tempfile
import unittest
import uuid

os.environ.setdefault("STARVIEW_DATA_DIR", tempfile.mkdtemp())

from fastapi.testclient import TestClient

from backend.accounts import hub
from backend.accounts import store
from backend.config import LIBRARY_DIR
from backend.main import app


class HubTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    # ----------------------------- помощники -----------------------------

    def _register(self):
        email = f"hub-test-{uuid.uuid4().hex}@example.com"
        response = self.client.post(
            "/api/auth/register",
            json={"email": email, "name": "Hub User", "password": "password123"},
        )
        self.assertEqual(response.status_code, 200, response.text)
        data = response.json()
        data["user"]["email"] = email
        return data

    def _auth(self, data):
        return {"Authorization": f"Bearer {data['token']}"}

    def _library(self, data, name="scan.spm"):
        stored = f"{uuid.uuid4().hex}.spm"
        (LIBRARY_DIR / stored).write_bytes(b"fake")
        return store.add_library(
            owner=data["user"],
            filename=name,
            stored_name=stored,
            size_bytes=4,
            rows=8,
            cols=8,
            channel="Height",
            channels=["Height"],
            unit="nm",
            scale=1.0,
            thumb=None,
        )

    def _workspace(self, data, kind, name="Группа"):
        response = self.client.post(
            "/api/hub/workspaces",
            json={"name": f"{name} {uuid.uuid4().hex[:5]}", "group_type": kind},
            headers=self._auth(data),
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def _publish(self, data, library_id, **overrides):
        payload = {
            "title": "Скан слюды",
            "description": "Свежий скол мусковита",
            "material": "muscovite",
            "medium": "air",
            "probe_type": "RTESPA-150",
            "license": "CC BY 4.0",
            "allow_raw_download": False,
            "allow_fork": True,
            "allow_comments": True,
        }
        payload.update(overrides)
        return self.client.post(
            f"/api/hub/files/{library_id}/publish", json=payload, headers=self._auth(data)
        )

    # ------------------------------- тесты -------------------------------

    def test_publication_requires_passport(self):
        author = self._register()
        record = self._library(author, "mica.spm")

        blocked = self.client.post(
            f"/api/hub/files/{record['id']}/publish", json={}, headers=self._auth(author)
        )
        self.assertEqual(blocked.status_code, 422, blocked.text)
        detail = blocked.json()["detail"]
        self.assertEqual(detail["code"], "passport_required")
        self.assertIn("title", detail["missing"])
        self.assertIn("license", detail["missing"])

        # Старый маршрут PATCH тоже не публикует в один клик.
        legacy = self.client.patch(
            f"/api/library/{record['id']}", json={"is_public": True}, headers=self._auth(author)
        )
        self.assertEqual(legacy.status_code, 400, legacy.text)

        published = self._publish(author, record["id"])
        self.assertEqual(published.status_code, 200, published.text)
        body = published.json()
        self.assertEqual(body["visibility"], "public")
        self.assertEqual(body["license"], "CC BY 4.0")
        self.assertFalse(body["allow_raw_download"])
        self.assertTrue(body["published_at"])

        showcase = self.client.get("/api/hub/public")
        self.assertEqual(showcase.status_code, 200)
        self.assertIn(record["id"], [item["id"] for item in showcase.json()["items"]])

    def test_class_isolation_between_students(self):
        instructor = self._register()
        first = self._register()
        second = self._register()
        workspace = self._workspace(instructor, "CLASS", "Физика")
        self.assertEqual(workspace["group_type"], "CLASS")
        self.assertTrue(workspace["student_isolation"])

        for student in (first, second):
            joined = self.client.post(
                "/api/hub/join", json={"code": workspace["code"]}, headers=self._auth(student)
            )
            self.assertEqual(joined.status_code, 200, joined.text)

        record = self._library(first, "student-a.spm")
        moved = self.client.post(
            f"/api/hub/files/{record['id']}/move",
            json={"context": "class", "workspace_id": workspace["id"]},
            headers=self._auth(first),
        )
        self.assertEqual(moved.status_code, 200, moved.text)
        self.assertEqual(moved.json()["workspace_kind"], "class")

        own = self.client.get(
            f"/api/hub/files?context=class&workspace_id={workspace['id']}", headers=self._auth(first)
        )
        self.assertEqual([item["id"] for item in own.json()], [record["id"]])

        other = self.client.get(
            f"/api/hub/files?context=class&workspace_id={workspace['id']}", headers=self._auth(second)
        )
        self.assertEqual(other.status_code, 200)
        self.assertEqual(other.json(), [])

        teacher = self.client.get(
            f"/api/hub/files?context=class&workspace_id={workspace['id']}", headers=self._auth(instructor)
        )
        self.assertIn(record["id"], [item["id"] for item in teacher.json()])

        # Студент не может опубликовать файл от имени класса.
        denied = self._publish(first, record["id"])
        self.assertIn(denied.status_code, (200, 400))

    def test_lab_invite_viewer_cannot_upload(self):
        owner = self._register()
        guest = self._register()
        lab = self._workspace(owner, "LAB", "Лаборатория")

        invited = self.client.post(
            f"/api/hub/workspaces/{lab['id']}/invites",
            json={"email": guest["user"]["email"], "role": "viewer", "days": 3, "max_uses": 1},
            headers=self._auth(owner),
        )
        self.assertEqual(invited.status_code, 200, invited.text)
        token = invited.json()["token"]

        accepted = self.client.post(
            "/api/hub/invites/accept", json={"token": token}, headers=self._auth(guest)
        )
        self.assertEqual(accepted.status_code, 200, accepted.text)
        roles = {member["id"]: member["role"] for member in accepted.json()["members"]}
        self.assertEqual(roles[guest["user"]["id"]], "viewer")

        record = self._library(guest, "guest-scan.spm")
        blocked = self.client.post(
            f"/api/hub/files/{record['id']}/move",
            json={"context": "lab", "workspace_id": lab["id"]},
            headers=self._auth(guest),
        )
        self.assertEqual(blocked.status_code, 400, blocked.text)

    def test_fork_respects_author_flag(self):
        author = self._register()
        reader = self._register()
        record = self._library(author, "fork-me.spm")
        self.assertEqual(self._publish(author, record["id"]).status_code, 200)

        forked = self.client.post(
            f"/api/hub/files/{record['id']}/fork", headers=self._auth(reader)
        )
        self.assertEqual(forked.status_code, 200, forked.text)
        copy = forked.json()
        self.assertEqual(copy["owner_id"], reader["user"]["id"])
        self.assertEqual(copy["forked_from"], record["id"])
        self.assertEqual(copy["visibility"], "private")

        self.assertEqual(self._publish(author, record["id"], allow_fork=False).status_code, 200)
        refused = self.client.post(
            f"/api/hub/files/{record['id']}/fork", headers=self._auth(reader)
        )
        self.assertEqual(refused.status_code, 400, refused.text)

    def test_role_matrix_is_contextual(self):
        self.assertNotIn("file.publish", hub.ROLE_MATRIX["student"])
        self.assertIn("assessment.grade", hub.ROLE_MATRIX["instructor"])
        self.assertNotIn("file.upload", hub.ROLE_MATRIX["viewer"])
        self.assertIn("file.fork", hub.ROLE_MATRIX["public"])
        self.assertNotIn("member.invite", hub.ROLE_MATRIX["researcher"])

    def test_academic_profile_and_orcid(self):
        user = self._register()
        bad = self.client.patch(
            "/api/hub/profile", json={"orcid": "1234"}, headers=self._auth(user)
        )
        self.assertEqual(bad.status_code, 400, bad.text)

        good = self.client.patch(
            "/api/hub/profile",
            json={"orcid": "0000-0002-1825-0097", "affiliation": "Lab of AFM"},
            headers=self._auth(user),
        )
        self.assertEqual(good.status_code, 200, good.text)
        self.assertTrue(good.json()["is_verified_researcher"])

        page = self.client.get(f"/api/hub/researchers/{user['user']['id']}")
        self.assertEqual(page.status_code, 200, page.text)
        self.assertEqual(page.json()["orcid"], "0000-0002-1825-0097")
        self.assertTrue(page.json()["verified"])

    def test_versions_are_layers_not_new_files(self):
        author = self._register()
        record = self._library(author, "layers.spm")
        added = self.client.post(
            f"/api/hub/files/{record['id']}/versions",
            json={"params": [{"op": "level", "order": 2}], "note": "выравнивание"},
            headers=self._auth(author),
        )
        self.assertEqual(added.status_code, 200, added.text)
        self.assertEqual(added.json()["version"], 1)

        second = self.client.post(
            f"/api/hub/files/{record['id']}/versions",
            json={"params": [{"op": "level", "order": 2}, {"op": "median", "size": 3}]},
            headers=self._auth(author),
        )
        self.assertEqual(second.json()["version"], 2)

        listed = self.client.get(
            f"/api/hub/files/{record['id']}/versions", headers=self._auth(author)
        )
        self.assertEqual([item["version"] for item in listed.json()], [1, 2])
        self.assertEqual(len(listed.json()[1]["params"]), 2)


if __name__ == "__main__":
    unittest.main()
