#!/usr/bin/env bash
# 根据 .env 与 secrets 渲染后端生产配置（runtime/configs/*.yaml、runtime/seaweedfs/s3.json）
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./common.sh
source "${SCRIPT_DIR}/common.sh"
load_env

require_safe_token POSTGRES_USER "${POSTGRES_USER:-}"
require_safe_token POSTGRES_PASSWORD "${POSTGRES_PASSWORD:-}"
require_safe_token POSTGRES_DB "${POSTGRES_DB:-}"
require_safe_token REDIS_PASSWORD "${REDIS_PASSWORD:-}"
require_safe_token S3_ACCESS_KEY "${S3_ACCESS_KEY:-}"
require_safe_token S3_SECRET_KEY "${S3_SECRET_KEY:-}"
[[ -n "${SITE_ADDRESS:-}" ]] || die "缺少 SITE_ADDRESS"
[[ -n "${PUBLIC_URL:-}" ]] || die "缺少 PUBLIC_URL"
[[ -f "${ROOT}/secrets/jwt_private.pem" && -f "${ROOT}/secrets/jwt_public.pem" ]] || die "缺少 secrets/jwt_private.pem 或 jwt_public.pem（请先执行 scripts/init.sh）"

S3_ENDPOINT="${S3_ENDPOINT:-minio:9000}"
S3_UPLOAD_HOST="${S3_UPLOAD_HOST:-${S3_ENDPOINT}}"
S3_DOWNLOAD_HOST="${S3_DOWNLOAD_HOST:-${S3_ENDPOINT}}"

mkdir -p "${ROOT}/runtime/configs" "${ROOT}/runtime/seaweedfs"
chmod 755 "${ROOT}/runtime" "${ROOT}/runtime/configs" "${ROOT}/runtime/seaweedfs"

cat > "${ROOT}/runtime/configs/data.yaml" <<EOF
data:
  database:
    driver: "postgres"
    source: "host=postgres port=5432 user=${POSTGRES_USER} password=${POSTGRES_PASSWORD} dbname=${POSTGRES_DB} sslmode=disable"
    migrate: true
    debug: false
    enable_trace: false
    enable_metrics: false
    max_idle_connections: 25
    max_open_connections: 25
    connection_max_lifetime: 300s
  redis:
    addr: "redis:6379"
    password: "${REDIS_PASSWORD}"
    dial_timeout: 10s
    read_timeout: 0.4s
    write_timeout: 0.6s
EOF

cat > "${ROOT}/runtime/configs/server.yaml" <<EOF
server:
  rest:
    addr: ":7788"
    timeout: 10s
    enable_swagger: false
    enable_pprof: false
    cors:
      allow_credentials: true
      headers:
        - "X-Requested-With"
        - "X-Request-ID"
        - "Content-Type"
        - "Authorization"
        - "X-Captcha-Id"
        - "X-Captcha-Value"
      methods:
        - "GET"
        - "POST"
        - "PUT"
        - "DELETE"
        - "HEAD"
        - "OPTIONS"
      origins:
        - "${PUBLIC_URL}"
    middleware:
      enable_logging: true
      enable_recovery: true
      enable_tracing: true
      enable_validate: true
      enable_circuit_breaker: true
      enable_metadata: true
  asynq:
    uri: "redis://:${REDIS_PASSWORD}@redis:6379/1"
    codec: "json"
    concurrency: 10
    shutdown_timeout: 10s
    enable_gracefully_shutdown: false
    enable_strict_priority: true
    location: "Asia/Shanghai"
    queues:
      critical: 10
      default: 5
      low: 1
  sse:
    addr: ":7789"
    codec: "json"
    path: "/events"
    auto_stream: true
    auto_reply: false
EOF

cat > "${ROOT}/runtime/configs/auth.yaml" <<EOF
authn:
  type: "jwt"
  jwt:
    method: "RS256"
    key: ""
    access_token_expires: 5400s
    refresh_token_expires: 43200s
    private_key: |-
$(sed 's/^/      /' "${ROOT}/secrets/jwt_private.pem")
    public_key: |-
$(sed 's/^/      /' "${ROOT}/secrets/jwt_public.pem")
  oidc:
    issuer_url: ""
    audience: ""
    method: "HS256"
  preshared_key:
    valid_keys: []
authz:
  type: "noop"
  casbin:
  opa:
  zanzibar:
    type: "keto"
    keto:
      write_url: ""
      read_url: ""
      use_grpc: false
    open_fga:
      api_url: ""
      store_id: ""
      token: ""
EOF

cat > "${ROOT}/runtime/configs/oss.yaml" <<EOF
oss:
  minio:
    endpoint: "${S3_ENDPOINT}"
    upload_host: "${S3_UPLOAD_HOST}"
    download_host: "${S3_DOWNLOAD_HOST}"
    access_key: "${S3_ACCESS_KEY}"
    secret_key: "${S3_SECRET_KEY}"
    token: ""
    use_ssl: false
EOF

cp "${REPO_ROOT}/backend/app/admin/service/configs/client.yaml" "${ROOT}/runtime/configs/client.yaml"
cp "${REPO_ROOT}/backend/app/admin/service/configs/logger.yaml" "${ROOT}/runtime/configs/logger.yaml"

cat > "${ROOT}/runtime/seaweedfs/s3.json" <<EOF
{
  "identities": [
    {
      "name": "${S3_ACCESS_KEY}",
      "credentials": [
        { "accessKey": "${S3_ACCESS_KEY}", "secretKey": "${S3_SECRET_KEY}" }
      ],
      "actions": ["Admin", "Read", "Write", "List", "Tagging"]
    }
  ]
}
EOF

chmod 644 "${ROOT}/runtime/configs/"*.yaml "${ROOT}/runtime/seaweedfs/s3.json"
log "配置已渲染到 ${ROOT}/runtime/configs 与 runtime/seaweedfs/s3.json（含敏感信息，请限制宿主访问权限）"
