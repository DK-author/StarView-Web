import os
import tempfile
import unittest
import uuid

os.environ.setdefault("STARVIEW_DATA_DIR", tempfile.mkdtemp())

from backend.accounts import core
from backend.config import LIBRARY_DIR


def make_user(prefix="user"):
    email = f"{prefix}-{uuid.uuid4().hex[:8]}@university.edu"
    user = core.register(email, f"{prefix.title()} Test", "password123")
    return user


def fake_file(user, workspace_kind="personal", workspace_id=None, folder="", is_template=False):
    stored = f"{uuid.uuid4().hex}.spm"
    (LIBRARY_DIR / stored).write_bytes(b"fake spm")
    return core.add_library(
        user, filename=f"{uuid.uuid4().hex[:6]}.spm", stored_name=stored, size_bytes=4,
        rows=64, cols=64, channel="Height", channels=["Height"], unit="nm", scale=1.0,
        thumb={"rows": 1, "cols": 1, "min": 0, "max": 1, "data_b64": ""},
        workspace_kind=workspace_kind, workspace_id=workspace_id, folder=folder,
        is_template=is_template,
    )


class AccountTests(unittest.TestCase):
    def test_register_login_and_session(self):
        user = make_user("alice")
        self.assertTrue(user["is_verified_researcher"])
        token = core.create_session(user["id"])
        self.assertEqual(core.user_by_token(token)["id"], user["id"])
        self.assertEqual(core.authenticate(user["email"], "password123")["id"], user["id"])
        with self.assertRaises(core.AccountError):
            core.authenticate(user["email"], "wrong")

    def test_role_matrix(self):
        owner = make_user("owner")
        researcher = make_user("res")
        workspace = core.create_workspace(owner, "LAB", "Nano Lab")
        core.invite_member(workspace["id"], owner, researcher["email"], "researcher")
        with core.db() as connection:
            token = connection.execute(
                "SELECT token FROM invites WHERE email = ?", (researcher["email"],)
            ).fetchone()["token"]
        core.accept_invite(token, researcher)
        ctx = core.context(researcher["id"], "lab", workspace["id"])
        self.assertEqual(ctx["role"], "researcher")
        self.assertNotIn("file.publish", ctx["capabilities"])
        self.assertIn("version.write", ctx["capabilities"])

    def test_class_isolation_and_submission(self):
        teacher = make_user("teacher")
        student_a = make_user("studenta")
        student_b = make_user("studentb")
        workspace = core.create_workspace(teacher, "CLASS", "AFM Course")
        template = fake_file(teacher, "class", workspace["id"], "assignments", True)
        core.create_assessment(workspace["id"], teacher, "Замер Ra", template_file_id=template["id"],
                               ground_truth={"Ra": 10}, tolerance_pct=5)
        core.join_by_code(workspace["code"], student_a)
        core.join_by_code(workspace["code"], student_b)
        file_a = fake_file(student_a, "class", workspace["id"], "works")
        file_b = fake_file(student_b, "class", workspace["id"], "works")

        visible = core.list_files(student_a, "class", workspace["id"])
        ids = {item["id"] for item in visible}
        self.assertIn(file_a["id"], ids)
        self.assertIn(template["id"], ids)
        self.assertNotIn(file_b["id"], ids)
        with self.assertRaises(core.AccountError):
            core.get_file(file_b["id"], student_a)

        assessment = core.list_assessments(workspace["id"])[0]
        result = core.submit_work(assessment["id"], student_a, file_a["id"], {"Ra": 10.2})
        self.assertTrue(result["deviation"]["Ra"]["ok"])
        core.review_submission(result["submission_id"], teacher, "accepted", 5, "Хорошо")

    def test_publish_passport_and_fork(self):
        user = make_user("author")
        file = fake_file(user)
        with self.assertRaises(core.AccountError):
            core.publish_file(file["id"], user, {"title": "x"}, True, True, True)
        published = core.publish_file(file["id"], user, {
            "title": "Плёнка", "description": "Образец", "material": "Si",
            "scan_mode": "Tapping", "medium": "air", "probe": "RTESPA",
            "license": "CC BY 4.0",
        }, True, True, True)
        self.assertEqual(published["visibility"], "public")
        public = core.public_files(query="Плёнка")
        self.assertEqual(public[0]["id"], file["id"])

        viewer = make_user("viewer")
        copy = core.fork_file(file["id"], viewer)
        self.assertEqual(copy["forked_from"], file["id"])
        self.assertEqual(copy["owner_id"], viewer["id"])

    def test_versions_pins_and_collections(self):
        user = make_user("versions")
        file = fake_file(user)
        core.add_version(file["id"], user, "Плоскость", {"plane": True})
        versions = core.list_versions(file["id"], user)
        self.assertEqual([item["version"] for item in versions], [0, 1])
        pin = core.add_pin(file["id"], user, 10, 20, 0, "Пора", "Тут впадина")
        self.assertEqual(len(core.list_pins(file["id"], user)), 1)
        core.update_pin(pin["id"], user, resolved=True)
        core.publish_file(file["id"], user, {
            "title": "T", "description": "D", "material": "M", "scan_mode": "S",
            "medium": "vacuum", "probe": "P", "license": "CC0 1.0",
        }, True, True, True)
        collection = core.create_collection(user, "Лекция 1", "Подборка", True)
        core.add_collection_item(collection["id"], user, file["id"])
        self.assertEqual(len(core.collection_files(collection["id"], None)), 1)

    def test_profile_orcid(self):
        user = make_user("orcid")
        updated = core.update_account(user["id"], orcid_id="0000-0002-1825-0097", institution="МГУ")
        self.assertEqual(updated["orcid_id"], "0000-0002-1825-0097")
        self.assertTrue(updated["is_verified_researcher"])
        with self.assertRaises(core.AccountError):
            core.update_account(user["id"], orcid_id="bad-orcid")


if __name__ == "__main__":
    unittest.main()
