import json
import time

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa

ISSUER = "https://clerk.test"
SIGNING_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
WEBHOOK_SECRET = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw"
ADMIN_KEY = "test-admin-key"


def public_jwk(private_key, key_id):
    jwk = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(private_key.public_key()))
    return {**jwk, "kid": key_id, "alg": "RS256", "use": "sig"}


def make_token(key=SIGNING_KEY, key_id="key-1", algorithm="RS256", **changes):
    """A valid Clerk-like token; pass claim=None to drop a claim."""
    now = int(time.time())
    claims = {"sub": "user_1", "iss": ISSUER, "iat": now, "nbf": now, "exp": now + 60}
    claims = {k: v for k, v in {**claims, **changes}.items() if v is not None}
    return jwt.encode(claims, key, algorithm=algorithm, headers={"kid": key_id})


def bearer(token):
    return {"Authorization": f"Bearer {token}"}
