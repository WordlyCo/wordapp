import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from app.config.env import env
from app.middleware import clerk_tokens
from tests.helpers import SIGNING_KEY, bearer, make_token, public_jwk

ME = "/api/v1/users/me"
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


def test_valid_token_is_accepted(client):
    response = client.get(ME, headers=bearer(make_token()))
    assert response.status_code == 200
    assert response.json()["payload"]["username"] == "ada"


@pytest.mark.parametrize(
    "token",
    [
        pytest.param(lambda: make_token(key=OTHER_KEY), id="signed by someone else"),
        pytest.param(
            lambda: make_token(key="attacker-key" * 4, algorithm="HS256"),
            id="shared-secret algorithm",
        ),
        pytest.param(lambda: make_token(key=None, algorithm="none"), id="no signature"),
        pytest.param(lambda: make_token(exp=int(time.time()) - 60), id="expired"),
        pytest.param(lambda: make_token(exp=None), id="never expires"),
        pytest.param(lambda: make_token(nbf=int(time.time()) + 60), id="not yet valid"),
        pytest.param(lambda: make_token(iss="https://other.test"), id="other issuer"),
        pytest.param(lambda: make_token(iss=None), id="no issuer"),
        pytest.param(lambda: make_token(sub=None), id="no user"),
        pytest.param(lambda: make_token(sub=""), id="empty user"),
        pytest.param(lambda: make_token(key_id="unknown"), id="unknown key"),
        pytest.param(lambda: jwt.encode({}, SIGNING_KEY, "RS256"), id="no key id"),
        pytest.param(lambda: "not-a-token", id="garbage"),
    ],
)
def test_bad_token_is_rejected(client, token):
    assert client.get(ME, headers=bearer(token())).status_code == 401


def test_tampered_token_is_rejected(client):
    header, _, signature = make_token().split(".")
    _, payload, _ = make_token(sub="user_2").split(".")
    token = f"{header}.{payload}.{signature}"
    assert client.get(ME, headers=bearer(token)).status_code == 401


def test_signed_in_but_unknown_user_gets_404(client):
    response = client.get(ME, headers=bearer(make_token(sub="user_new")))
    assert response.status_code == 404


def test_database_error_is_not_reported_as_bad_login_or_leaked(client):
    response = client.get(ME, headers=bearer(make_token(sub="user_db_down")))
    assert response.status_code == 500
    assert "hunter2" not in response.text


def test_keys_are_cached(client, clerk):
    for _ in range(3):
        client.get(ME, headers=bearer(make_token()))
    assert clerk.downloads == 1


def test_made_up_key_ids_do_not_flood_clerk(client, clerk):
    for i in range(5):
        client.get(ME, headers=bearer(make_token(key_id=f"fake-{i}")))
    assert clerk.downloads == 1


def test_rotated_key_is_picked_up(client, clerk, monkeypatch):
    client.get(ME, headers=bearer(make_token()))
    clerk.keys = [public_jwk(OTHER_KEY, "key-2")]
    monkeypatch.setattr(clerk_tokens, "REFRESH_COOLDOWN_SECONDS", 0)
    new, old = make_token(key=OTHER_KEY, key_id="key-2"), make_token()
    assert client.get(ME, headers=bearer(new)).status_code == 200
    assert client.get(ME, headers=bearer(old)).status_code == 401


def test_clerk_outage_keeps_known_keys_working(client, clerk, monkeypatch):
    client.get(ME, headers=bearer(make_token()))
    clerk.down = True
    monkeypatch.setattr(clerk_tokens, "KEY_CACHE_SECONDS", 0)
    monkeypatch.setattr(clerk_tokens, "REFRESH_COOLDOWN_SECONDS", 0)
    assert client.get(ME, headers=bearer(make_token())).status_code == 200
    assert clerk.downloads == 2


def test_no_keys_means_unavailable_not_open(client, clerk):
    clerk.down = True
    assert client.get(ME, headers=bearer(make_token())).status_code == 503


def test_missing_issuer_means_unavailable_not_open(client, monkeypatch):
    monkeypatch.setattr(env, "clerk_issuer", None)
    assert client.get(ME, headers=bearer(make_token())).status_code == 503
