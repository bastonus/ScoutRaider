#!/usr/bin/env bash
# Déclenche un redéploiement Coolify et échoue explicitement si le hook
# ne répond pas ou ne confirme aucun déploiement.
set -euo pipefail

if [ -z "${COOLIFY_WEBHOOK_URL:-}" ] || [ -z "${COOLIFY_API_TOKEN:-}" ]; then
  echo "::error::COOLIFY_WEBHOOK_URL ou COOLIFY_API_TOKEN manquant dans les secrets GitHub."
  exit 1
fi

response_file="$(mktemp)"
trap 'rm -f "$response_file"' EXIT

http_code="$(
  curl --silent --show-error \
    --retry 2 --retry-delay 2 --retry-connrefused \
    --output "$response_file" \
    --write-out '%{http_code}' \
    --request POST "$COOLIFY_WEBHOOK_URL" \
    --header "Authorization: Bearer $COOLIFY_API_TOKEN" \
    --header "Accept: application/json" \
    --header "Content-Type: application/json" \
    --data '{}'
)" || true

echo "Coolify HTTP $http_code"
cat "$response_file" || true
echo

if [ "$http_code" -lt 200 ] || [ "$http_code" -ge 300 ]; then
  echo "::error::Coolify a répondu HTTP $http_code."
  exit 1
fi

if command -v jq >/dev/null 2>&1; then
  if ! jq -e '(.deployments | type == "array" and length > 0) or (.deployment_uuid != null)' "$response_file" >/dev/null 2>&1; then
    echo "::error::Réponse Coolify inattendue : aucun déploiement confirmé."
    exit 1
  fi
fi

echo "✅ Coolify redeploy triggered"
{
  echo "### 🚀 Coolify"
  echo ""
  echo "Déploiement demandé (HTTP $http_code)."
  echo ""
  echo '```json'
  cat "$response_file" || true
  echo
  echo '```'
} >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
