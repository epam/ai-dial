"""Create persistent gateway keys and configure its dedicated Keycloak client."""

import base64
import json
import os
import secrets
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa


def prepare_secrets(directory):
    directory.mkdir(parents=True, exist_ok=True)
    factories = {
        "signing.pem": lambda: rsa.generate_private_key(
            public_exponent=65537, key_size=2048
        ).private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        ),
        "custody.key": lambda: base64.b64encode(secrets.token_bytes(32)),
        "client.secret": lambda: secrets.token_urlsafe(32).encode(),
    }
    for name, generate in factories.items():
        path = directory / name
        if not path.exists():
            temporary = directory / (name + ".tmp")
            with temporary.open("wb") as output:
                os.chmod(temporary, 0o600)
                output.write(generate())
            temporary.replace(path)
        os.chmod(path, 0o600)
        os.chown(path, 10001, 10001)
    os.chmod(directory, 0o700)
    os.chown(directory, 10001, 10001)


def client_config(origin, secret):
    return {
        "clientId": "dial-mcp-proxy",
        "name": "DIAL MCP Gateway",
        "enabled": True,
        "protocol": "openid-connect",
        "publicClient": False,
        "clientAuthenticatorType": "client-secret",
        "secret": secret,
        "standardFlowEnabled": True,
        "implicitFlowEnabled": False,
        "directAccessGrantsEnabled": False,
        "serviceAccountsEnabled": False,
        "fullScopeAllowed": True,
        "redirectUris": [origin + "/dial/callback/idp"],
        "defaultClientScopes": ["basic", "profile", "email"],
        "optionalClientScopes": [],
        "attributes": {"pkce.code.challenge.method": "S256"},
        "protocolMappers": [{
            "name": "DIAL Chat roles",
            "protocol": "openid-connect",
            "protocolMapper": "oidc-usermodel-client-role-mapper",
            "config": {
                "usermodel.clientRoleMapping.clientId": "dial-chat",
                "claim.name": "roles",
                "jsonType.label": "String",
                "multivalued": "true",
                "access.token.claim": "true",
                "id.token.claim": "true",
            },
        }],
    }


def main():
    os.umask(0o077)
    directory = Path("/secrets")
    prepare_secrets(directory)
    data = Path("/data")
    data.mkdir(parents=True, exist_ok=True)
    os.chown(data, 10001, 10001)
    os.chmod(data, 0o700)
    base = os.environ["KEYCLOAK_URL"]

    def request(method, path, body=None, token=None):
        headers = {}
        if token:
            headers["Authorization"] = "Bearer " + token
        if isinstance(body, dict):
            headers["Content-Type"] = "application/json"
            body = json.dumps(body).encode()
        elif body is not None:
            headers["Content-Type"] = "application/x-www-form-urlencoded"
        try:
            with urlopen(Request(base + path, body, headers, method=method), timeout=30) as response:
                content = response.read()
                return json.loads(content) if content else None
        except HTTPError as error:
            # Never print a response body that might contain credentials.
            raise RuntimeError(f"Keycloak {method} {path}: HTTP {error.code}") from None

    login = request("POST", "/realms/master/protocol/openid-connect/token", urlencode({
        "grant_type": "password",
        "client_id": "admin-cli",
        "username": "admin",
        "password": os.environ["KC_ADMIN_PASSWORD"],
    }).encode())
    token = login["access_token"]
    path = "/admin/realms/dial/clients"
    clients = request("GET", path + "?clientId=dial-mcp-proxy", token=token)
    desired = client_config(os.environ["GATEWAY_PUBLIC_ORIGIN"], (directory / "client.secret").read_text())
    if clients:
        current = request("GET", path + "/" + clients[0]["id"], token=token)
        desired["attributes"] = current.get("attributes", {}) | desired["attributes"]
        mappers = {item["name"]: item for item in current.get("protocolMappers", [])}
        mappers.update({item["name"]: item for item in desired["protocolMappers"]})
        desired["protocolMappers"] = list(mappers.values())
        request("PUT", path + "/" + current["id"], current | desired, token)
    else:
        request("POST", path, desired, token)
    print("MCP Gateway keys and Keycloak client are ready.")


if __name__ == "__main__":
    main()
