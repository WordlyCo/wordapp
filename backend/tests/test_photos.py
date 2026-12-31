import io

import pytest
from botocore.exceptions import ClientError

from app.config.env import Env, env
from app.services import photos
from tests.helpers import signed_in

JPEG = b"\xff\xd8\xff" + b"x" * 100
PNG = b"\x89PNG\r\n\x1a\n" + b"x" * 100


class FakeS3:
    def __init__(self):
        self.files = {}

    def put_object(self, Bucket, Key, Body):
        self.files[Key] = Body

    def get_object(self, Bucket, Key):
        if Key not in self.files:
            raise ClientError({"Error": {"Code": "NoSuchKey"}}, "GetObject")
        return {"Body": io.BytesIO(self.files[Key])}

    def delete_object(self, Bucket, Key):
        self.files.pop(Key, None)


@pytest.fixture
def s3(monkeypatch):
    fake = FakeS3()
    monkeypatch.setattr(env, "photos_bucket", "test-bucket")
    monkeypatch.setattr(photos, "_client", lambda: fake)
    return fake


@pytest.mark.parametrize("data, kind", [(JPEG, "image/jpeg"), (PNG, "image/png")])
def test_photo_can_be_saved_and_shown(client, s3, data, kind):
    response = client.put(
        "/api/v1/users/me/photo", content=data, headers=signed_in("user_1")
    )
    assert response.status_code == 200
    path = response.json()["payload"]["profilePictureUrl"]
    shown = client.get(f"/api/v1/{path}")
    assert (shown.content, shown.headers["content-type"]) == (data, kind)


@pytest.mark.parametrize(
    "data, status",
    [
        (b"<script>alert(1)</script>", 415),
        (b"", 415),
        (JPEG + b"x" * photos.MAX_BYTES, 413),
    ],
)
def test_other_files_are_refused(client, s3, data, status):
    response = client.put(
        "/api/v1/users/me/photo", content=data, headers=signed_in("user_1")
    )
    assert response.status_code == status
    assert s3.files == {}


@pytest.mark.parametrize("name", ["nope.jpg", "a" * 32 + ".html", "a" * 32 + ".jpg"])
def test_unknown_photos_are_404(client, s3, name):
    s3.files["photos/nope.jpg"] = b"not a name we made"
    assert client.get(f"/api/v1/photos/{name}").status_code == 404


def test_photos_are_off_without_a_bucket(client, monkeypatch):
    monkeypatch.setattr(env, "photos_bucket", None)
    response = client.put(
        "/api/v1/users/me/photo", content=JPEG, headers=signed_in("user_1")
    )
    assert response.status_code == 503


def test_database_address_is_built_from_its_parts(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    parts = Env(_env_file=None, db_host="db.internal", db_user="u", db_password="a/b%@")
    assert parts.database_url == "postgresql://u:a%2Fb%25%40@db.internal:5432/wordapp"
