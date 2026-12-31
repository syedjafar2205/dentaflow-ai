#!/usr/bin/env bash
set -euo pipefail

# Generates a secure local .env file with fresh cryptographic secrets.
# Never overwrites an existing .env.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT_DIR/.env"

if [ -f "$ENV_FILE" ]; then
  echo ".env already exists at $ENV_FILE (leaving untouched)."
  exit 0
fi

ENCRYPTION_KEY="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
SESSION_SECRET="$(node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))")"
META_VERIFY_TOKEN="$(node -e "console.log(require('crypto').randomBytes(16).toString('hex'))")"

cat > "$ENV_FILE" <<EOF
DATABASE_URL="postgresql://dentaflow:dentaflow@localhost:5432/dentaflow?schema=public"
REDIS_URL="redis://localhost:6379"
META_APP_SECRET="replace-with-meta-app-secret"
META_VERIFY_TOKEN="$META_VERIFY_TOKEN"
META_GRAPH_API_VERSION="v21.0"
RAZORPAY_WEBHOOK_SECRET="replace-with-razorpay-webhook-secret"
ENCRYPTION_KEY="$ENCRYPTION_KEY"
OPENAI_API_KEY="sk-replace-with-openai-api-key"
OPENAI_MODEL="gpt-4o-mini"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
SESSION_SECRET="$SESSION_SECRET"
NODE_ENV="development"
EOF

chmod 600 "$ENV_FILE"
echo "Created secure $ENV_FILE with chmod 600 and fresh AES-256-GCM + session secrets."
echo "META_VERIFY_TOKEN generated: $META_VERIFY_TOKEN"
