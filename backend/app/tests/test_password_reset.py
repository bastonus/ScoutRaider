"""
test_password_reset.py — Tests du parcours « mot de passe oublié ».

Couvre l'envoi du lien (réponse générique, anti-énumération), la consommation
du token, le changement effectif du mot de passe et le rejet d'un token réutilisé.
"""

from urllib.parse import parse_qs, urlparse


def _extract_token(url: str) -> str:
    return parse_qs(urlparse(url).query)["token"][0]


def test_password_reset_flow(client, monkeypatch):
    import time

    captured = {}

    async def fake_reset_email(user, token):
        captured["token"] = token
        return False

    async def fake_confirmation_email(user):
        captured["confirmation_sent_to"] = user.email
        return True

    async def fake_verification_email(user, token):
        return False

    monkeypatch.setattr("app.api.auth.send_password_reset_email", fake_reset_email)
    monkeypatch.setattr("app.api.auth.send_password_reset_confirmation_email", fake_confirmation_email)
    monkeypatch.setattr("app.api.auth.send_verification_email", fake_verification_email)

    username = f"reset_tester_{int(time.time() * 1000)}"
    email = f"{username}@example.com"
    old_password = "SecretPassword123"
    new_password = "NouveauPassword456"

    reg = client.post("/api/auth/register", json={
        "username": username,
        "email": email,
        "password": old_password,
    })
    assert reg.status_code == 201, reg.text

    # Demande de réinitialisation : réponse générique + lien de debug en DEBUG.
    forgot = client.post("/api/auth/forgot-password", json={"email": email})
    assert forgot.status_code == 200, forgot.text
    payload = forgot.json()
    assert "message" in payload
    assert "debug_reset_url" in payload, payload
    token = _extract_token(payload["debug_reset_url"])
    assert captured["token"] == token

    # Un email inconnu renvoie exactement la même réponse générique, sans lien.
    unknown = client.post("/api/auth/forgot-password", json={"email": "inconnu@example.com"})
    assert unknown.status_code == 200
    assert "debug_reset_url" not in unknown.json()

    # Mot de passe trop faible : refusé avant consommation du token.
    weak = client.post("/api/auth/reset-password", json={"token": token, "new_password": "faible"})
    assert weak.status_code == 422, weak.text

    # Réinitialisation réussie.
    reset = client.post("/api/auth/reset-password", json={"token": token, "new_password": new_password})
    assert reset.status_code == 200, reset.text
    assert captured.get("confirmation_sent_to") == email

    # L'ancien mot de passe ne fonctionne plus, le nouveau oui.
    assert client.post("/api/auth/login", json={"username": username, "password": old_password}).status_code == 401
    assert client.post("/api/auth/login", json={"username": username, "password": new_password}).status_code == 200

    # Le token est à usage unique.
    reused = client.post("/api/auth/reset-password", json={"token": token, "new_password": new_password})
    assert reused.status_code == 400


def test_password_reset_rejects_invalid_token(client):
    res = client.post("/api/auth/reset-password", json={
        "token": "token-invalide-mais-suffisamment-long",
        "new_password": "NouveauPassword456",
    })
    assert res.status_code == 400
