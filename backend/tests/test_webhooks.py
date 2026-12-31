import base64
import hashlib
import hmac
import json
import time

import pytest

from app.config.env import env
from app.middleware.webhooks import is_valid_signature
from tests.helpers import WEBHOOK_SECRET

URL = "/api/v1/webhooks/clerk"
OTHER_SECRET = "whsec_" + base64.b64encode(b"another-secret-entirely").decode()
CREATED = {
    "type": "user.created",
    "data": {
        "id": "user_9",
        "email_addresses": [{"email_address": "a@example.com"}],
        "username": "a",
    },
}
UPDATED = {"type": "user.updated", "data": {"id": "user_9", "unsafe_metadata": {}}}
DELETED = {"type": "user.deleted", "data": {"id": "user_9"}}


def send(client, path, event, secret=WEBHOOK_SECRET, age=0, tamper=False, **headers):
    body = json.dumps(event).encode()
    timestamp = str(int(time.time()) - age)
    key = base64.b64decode(secret.removeprefix("whsec_"))
    digest = hmac.new(key, f"msg_1.{timestamp}.".encode() + body, hashlib.sha256)
    signed = {
        "svix-id": "msg_1",
        "svix-timestamp": timestamp,
        "svix-signature": "v1," + base64.b64encode(digest.digest()).decode(),
        "content-type": "application/json",
    }
    if tamper:
        body = body.replace(b"user_9", b"user_1")
    return client.post(f"{URL}/{path}", content=body, headers={**signed, **headers})


def test_matches_the_example_in_the_svix_docs():
    args = ("msg_p5jXN8AQM9LWM0D4loKWxJek", "1614265330", b'{"test": 2432232314}')
    signature = "v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE="
    assert is_valid_signature(WEBHOOK_SECRET, *args, signature)
    assert is_valid_signature(WEBHOOK_SECRET, *args, f"v1,bm9wZQ== {signature}")
    assert not is_valid_signature(OTHER_SECRET, *args, signature)


@pytest.mark.parametrize(
    "path, event, call",
    [
        ("user-created", CREATED, "create"),
        ("user-updated", UPDATED, "update"),
        ("user-deleted", DELETED, "delete"),
    ],
)
def test_signed_webhook_is_accepted_and_unsigned_is_not(
    client, users, path, event, call
):
    assert client.post(f"{URL}/{path}", json=event).status_code == 401
    assert users.calls == []
    assert send(client, path, event).status_code == 200
    assert users.calls == [(call, "user_9")]


@pytest.mark.parametrize(
    "changes",
    [
        pytest.param({"secret": OTHER_SECRET}, id="wrong secret"),
        pytest.param({"tamper": True}, id="body changed"),
        pytest.param({"age": 600}, id="old"),
        pytest.param({"age": -600}, id="from the future"),
        pytest.param({"svix-timestamp": "soon"}, id="bad timestamp"),
        pytest.param({"svix-id": "msg_2"}, id="other message id"),
        pytest.param({"svix-signature": ""}, id="empty signature"),
    ],
)
def test_bad_webhook_is_rejected(client, users, changes):
    assert send(client, "user-deleted", DELETED, **changes).status_code == 401
    assert users.calls == []


def test_event_sent_to_the_wrong_endpoint_is_rejected(client, users):
    assert send(client, "user-deleted", UPDATED).status_code == 422
    assert users.calls == []


def test_each_endpoint_can_have_its_own_secret(client, monkeypatch):
    monkeypatch.setattr(
        env, "clerk_webhook_secret", f"{OTHER_SECRET}, {WEBHOOK_SECRET}"
    )
    for secret in (OTHER_SECRET, WEBHOOK_SECRET):
        assert send(client, "user-deleted", DELETED, secret=secret).status_code == 200


@pytest.mark.parametrize("secret", [None, "", "whsec_"])
def test_missing_secret_rejects_everything(client, users, monkeypatch, secret):
    monkeypatch.setattr(env, "clerk_webhook_secret", secret)
    response = send(client, "user-deleted", DELETED, secret="whsec_")
    assert response.status_code in (401, 503)
    assert users.calls == []
