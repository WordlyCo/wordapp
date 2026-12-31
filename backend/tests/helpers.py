import json
import time

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa

POOL_ID = "us-east-1_TestPool"
ISSUER = f"https://cognito-idp.us-east-1.amazonaws.com/{POOL_ID}"
CLIENT_ID = "app-client-1"
SIGNING_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
ADMIN_KEY = "test-admin-key"


def public_jwk(private_key, key_id):
    jwk = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(private_key.public_key()))
    return {**jwk, "kid": key_id, "alg": "RS256", "use": "sig"}


def make_token(key=SIGNING_KEY, key_id="key-1", algorithm="RS256", **changes):
    """A valid Cognito-like access token; pass claim=None to drop a claim."""
    now = int(time.time())
    claims = {
        "sub": "user_1",
        "iss": ISSUER,
        "client_id": CLIENT_ID,
        "token_use": "access",
        "iat": now,
        "exp": now + 60,
    }
    claims = {k: v for k, v in {**claims, **changes}.items() if v is not None}
    return jwt.encode(claims, key, algorithm=algorithm, headers={"kid": key_id})


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def signed_in(user):
    return bearer(make_token(sub=user))
