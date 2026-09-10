#!/usr/bin/env bash
# One-shot setup for a fresh Ubuntu VM (tested shape: Oracle Cloud Always Free ARM, Ubuntu 22.04/24.04).
# Usage: curl -fsSL <raw url of this file> | REPO_URL=https://github.com/you/tapreview.git bash
set -euo pipefail

REPO_URL="${REPO_URL:?Set REPO_URL to your git clone URL}"
APP_DIR="${APP_DIR:-/opt/tapreview}"
DOMAIN="${DOMAIN:-}"

sudo apt-get update -y
sudo apt-get install -y git curl caddy

# Node 22 + pnpm
if ! command -v node >/dev/null || [[ "$(node -v | cut -c2-3)" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
sudo corepack enable

sudo mkdir -p "$APP_DIR" && sudo chown "$USER":"$USER" "$APP_DIR"
if [[ ! -d "$APP_DIR/.git" ]]; then git clone "$REPO_URL" "$APP_DIR"; fi
cd "$APP_DIR"
pnpm install --frozen-lockfile
pnpm build

if [[ ! -f .env.local ]]; then
  cp .env.example .env.local
  echo "ADMIN_PASSWORD=$(openssl rand -hex 16)" >> .env.local
  echo ">> Wrote .env.local with a random ADMIN_PASSWORD. Add PUBLIC_URL and Stripe values, then: sudo systemctl restart tapreview"
fi

sudo cp deploy/tapreview.service /etc/systemd/system/tapreview.service
sudo sed -i "s#/opt/tapreview#$APP_DIR#g; s#User=ubuntu#User=$USER#" /etc/systemd/system/tapreview.service
sudo systemctl daemon-reload
sudo systemctl enable --now tapreview

# Caddy gives you automatic HTTPS. Point your domain's A record at this VM first.
if [[ -n "$DOMAIN" ]]; then
  printf '%s {\n\treverse_proxy 127.0.0.1:4820\n}\n' "$DOMAIN" | sudo tee /etc/caddy/Caddyfile >/dev/null
  sudo systemctl reload caddy
  echo ">> Live at https://$DOMAIN (set PUBLIC_URL=https://$DOMAIN in .env.local)"
else
  echo ">> Running on port 4820. Re-run with DOMAIN=your.domain.com for HTTPS via Caddy."
fi
