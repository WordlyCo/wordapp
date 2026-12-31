"""How we read Cognito's replies, using its documented request format."""

import asyncio
import json

import httpx
import pytest

from app.config.env import env
from app.services import cognito

RealClient = httpx.AsyncClient


@pytest.fixture
def reply(monkeypatch):
    seen = []

    def set_reply(status=200, body=None, error=None):
        def handler(request):
            seen.append(request)
            if error:
                raise error
            return httpx.Response(status, json=body) if body else httpx.Response(status)

        monkeypatch.setattr(
            cognito.httpx,
            "AsyncClient",
            lambda **_: RealClient(transport=httpx.MockTransport(handler)),
        )
        return seen

    monkeypatch.setattr(env, "cognito_user_pool_id", "eu-west-1_Abc")
    return set_reply


def test_get_attributes(reply):
    body = {"Username": "u", "UserAttributes": [{"Name": "email", "Value": "a@b.co"}]}
    seen = reply(body=body)
    assert asyncio.run(cognito.get_attributes("tok")) == {"email": "a@b.co"}
    (request,) = seen
    assert str(request.url) == "https://cognito-idp.eu-west-1.amazonaws.com/"
    target = "AWSCognitoIdentityProviderService.GetUser"
    assert request.headers["x-amz-target"] == target
    assert request.headers["content-type"] == "application/x-amz-json-1.1"
    assert json.loads(request.content) == {"AccessToken": "tok"}


def test_delete_account_accepts_an_empty_reply(reply):
    reply()
    asyncio.run(cognito.delete_account("tok"))


@pytest.mark.parametrize("name", ["NotAuthorizedException", "UserNotFoundException"])
def test_rejected_token(reply, name):
    reply(400, {"__type": name, "message": "Access Token has been revoked"})
    with pytest.raises(cognito.CognitoRejectedError):
        asyncio.run(cognito.get_attributes("tok"))


@pytest.mark.parametrize(
    "answer",
    [
        {"status": 400, "body": {"__type": "TooManyRequestsException"}},
        {"status": 500},
        {"error": httpx.ConnectTimeout("slow")},
    ],
)
def test_trouble_at_cognito_is_not_a_rejection(reply, answer):
    reply(**answer)
    with pytest.raises(cognito.CognitoUnavailableError):
        asyncio.run(cognito.get_attributes("tok"))
