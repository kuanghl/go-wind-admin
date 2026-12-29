#!/usr/bin/env bash
set -euo pipefail

TARGET="${1:-backend}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -f "$SCRIPT_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$SCRIPT_DIR/.env"
  set +a
fi

check_host() {
  local name="$1"
  local port="$2"
  local url="http://127.0.0.1:${port}/admin/v1/captcha"
  local body
  body="$(curl -fsS --max-time 15 "$url")"
  if [[ "$body" != *"captchaId"* ]]; then
    echo "[FAIL] $name: $url 返回异常: $body" >&2
    exit 1
  fi
  echo "[OK] $name API: $url"
}

check_frontend() {
  local name="$1"
  local port="$2"
  local html
  html="$(curl -fsS --max-time 15 "http://127.0.0.1:${port}/")"
  if [[ "$html" != *"<html"* && "$html" != *"<!DOCTYPE"* && "$html" != *"<!doctype"* ]]; then
    echo "[FAIL] $name: 首页未返回 HTML" >&2
    exit 1
  fi
  echo "[OK] $name 首页: http://127.0.0.1:${port}/"
  check_host "$name 代理" "$port"
}

case "$TARGET" in
  backend)
    check_host "backend" "${BACKEND_HTTP_PORT:-7788}"
    ;;
  react)
    check_frontend "react" "${REACT_PORT:-8011}"
    ;;
  vue-element)
    check_frontend "vue-element" "${VUE_ELEMENT_PORT:-8012}"
    ;;
  vue-vben)
    check_frontend "vue-vben" "${VUE_VBEN_PORT:-8010}"
    ;;
  svelte)
    check_frontend "svelte" "${SVELTE_PORT:-8013}"
    ;;
  *)
    echo "用法: $0 {backend|react|vue-element|vue-vben|svelte}" >&2
    exit 2
    ;;
esac

echo "全部检查通过。"
