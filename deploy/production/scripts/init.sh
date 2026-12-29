#!/usr/bin/env bash
# 新机器初始化：生成 .env、RSA 密钥、渲染生产配置
# 用法：./scripts/init.sh --hostname admin.example.com --email ops@example.com [--frontend react] [--http]
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./common.sh
source "${SCRIPT_DIR}/common.sh"

usage() {
	cat <<'USAGE'
用法:
  ./scripts/init.sh --hostname <域名或IP> --email <ACME邮箱> [--frontend react|vue-element|vue-vben|svelte] [--http]

说明:
  --hostname  对外域名（自动 HTTPS）或内网 IP/主机名（配合 --http 时使用）
  --email     Let's Encrypt / ACME 账户邮箱（Caddy 自动签发证书使用）
  --frontend  本部署启用的前端，默认 react（一次只部署一个前端）
  --http      不使用自动 HTTPS，生成 SITE_ADDRESS=:80 与 http:// 地址（外层负载均衡/内网测试）
USAGE
}

HOSTNAME_ARG=""
EMAIL_ARG=""
FRONTEND_ARG="react"
HTTP_MODE=0

while [[ $# -gt 0 ]]; do
	case "$1" in
		--hostname) HOSTNAME_ARG="${2:-}"; shift 2 ;;
		--email) EMAIL_ARG="${2:-}"; shift 2 ;;
		--frontend) FRONTEND_ARG="${2:-}"; shift 2 ;;
		--http) HTTP_MODE=1; shift ;;
		-h|--help) usage; exit 0 ;;
		*) die "未知参数: $1（使用 --help 查看用法）" ;;
	esac
done

[[ -n "${HOSTNAME_ARG}" && -n "${EMAIL_ARG}" ]] || { usage >&2; die "必须提供 --hostname 与 --email"; }
require_frontend "${FRONTEND_ARG}"
command -v openssl >/dev/null 2>&1 || die "缺少 openssl，请先安装（用于生成随机密钥与 RSA 密钥对）"
docker compose version >/dev/null 2>&1 || die "缺少 Docker Compose v2（docker compose version 不可用）"
[[ ! -f "${ROOT}/.env" ]] || die "${ROOT}/.env 已存在；为避免覆盖密钥与密码，请先手动备份并移走旧 .env/secrets 后再初始化"

umask 077
mkdir -p "${ROOT}/secrets" "${ROOT}/runtime/configs" "${ROOT}/runtime/seaweedfs" "${ROOT}/runtime/versions" "${ROOT}/backups"
chmod 700 "${ROOT}/secrets"

gen_hex() { openssl rand -hex "$1"; }

log "生成 JWT 签名密钥对（RSA-2048）..."
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "${ROOT}/secrets/jwt_private.pem" >/dev/null 2>&1
openssl pkey -in "${ROOT}/secrets/jwt_private.pem" -pubout -out "${ROOT}/secrets/jwt_public.pem" >/dev/null 2>&1

log "生成口令信封密钥对（RSA-2048，后端私钥 + 前端公钥配对）..."
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "${ROOT}/secrets/password_private.pem" >/dev/null 2>&1
openssl pkey -in "${ROOT}/secrets/password_private.pem" -pubout -out "${ROOT}/secrets/password_public.pem" >/dev/null 2>&1
chmod 600 "${ROOT}/secrets/"*.pem

PASSWORD_PUB_B64="$(awk '/-----BEGIN/{next} /-----END/{next} {printf "%s", $0}' "${ROOT}/secrets/password_public.pem")"
PASSWORD_PRIV_ESCAPED="$(awk '{printf "%s\\n", $0}' "${ROOT}/secrets/password_private.pem")"
[[ -n "${PASSWORD_PUB_B64}" && -n "${PASSWORD_PRIV_ESCAPED}" ]] || die "口令信封密钥对导出失败"

if [[ "${HTTP_MODE}" == "1" ]]; then
	SITE_ADDRESS=":80"
	PUBLIC_URL="http://${HOSTNAME_ARG}"
else
	SITE_ADDRESS="${HOSTNAME_ARG}"
	PUBLIC_URL="https://${HOSTNAME_ARG}"
fi

IMAGE_TAG="$(date -u +%Y%m%d%H%M%S)"

cat > "${ROOT}/.env" <<ENVEOF
# 由 deploy/production/scripts/init.sh 生成；请勿提交到 Git，请离线加密备份
SITE_ADDRESS=${SITE_ADDRESS}
PUBLIC_URL=${PUBLIC_URL}
ACME_EMAIL=${EMAIL_ARG}
FRONTEND=${FRONTEND_ARG}
IMAGE_PREFIX=gowind
IMAGE_TAG=${IMAGE_TAG}
WITH_PRINT_BROWSER=0
POSTGRES_USER=gowind
POSTGRES_PASSWORD=$(gen_hex 24)
POSTGRES_DB=gowind
REDIS_PASSWORD=$(gen_hex 24)
S3_ACCESS_KEY=gowind
S3_SECRET_KEY=$(gen_hex 24)
S3_ENDPOINT=minio:9000
S3_UPLOAD_HOST=
S3_DOWNLOAD_HOST=
GOWIND_CRYPTO_KEY=$(gen_hex 32)
PASSWORD_RSA_PRIVATE_KEY="${PASSWORD_PRIV_ESCAPED}"
VITE_PASSWORD_RSA_PUB=${PASSWORD_PUB_B64}
AUDIT_RETENTION_DAYS=180
SCRIPT_HTTP_ALLOWED_DOMAINS=
NOTIFICATION_WEBHOOK_ALLOW_PRIVATE=0
BACKUP_DIR=backups
BACKUP_KEEP_DAYS=14
SSO_OIDC_ISSUER=
SSO_OIDC_CLIENT_ID=
SSO_OIDC_CLIENT_SECRET=
SSO_OIDC_REDIRECT_URL=
SSO_OIDC_SCOPES=
SSO_AUTO_CREATE=
SSO_TENANT_CODE=
ENVEOF
chmod 600 "${ROOT}/.env"

log "渲染运行时配置（runtime/configs、runtime/seaweedfs）..."
"${ROOT}/scripts/render-config.sh"

cat <<EOF

初始化完成。

已生成（均被 .gitignore 忽略，请妥善备份并限制访问权限）：
  - ${ROOT}/.env
  - ${ROOT}/secrets/jwt_private.pem / jwt_public.pem
  - ${ROOT}/secrets/password_private.pem / password_public.pem
  - ${ROOT}/runtime/configs/*.yaml
  - ${ROOT}/runtime/seaweedfs/s3.json

部署前请确认：
  1. $(if [[ "${HTTP_MODE}" == "1" ]]; then echo "当前为纯 HTTP 模式（SITE_ADDRESS=:80）：客户端可直达 ${PUBLIC_URL}，请确保防火墙放行 80；生产公网建议改用域名自动 HTTPS"; else echo "DNS 已将 ${HOSTNAME_ARG} 解析到本机公网 IP，安全组/防火墙已放行 80、443（应用全链路使用 HTTPS）"; fi)
  2. 已审阅 ${ROOT}/.env（尤其 FRONTEND=${FRONTEND_ARG}、WITH_PRINT_BROWSER、可选 SSO 配置）；
  3. 执行首次部署：cd ${ROOT} && ./scripts/deploy.sh

首次登录：admin / Abcd@1234，登录后请立即修改管理员密码。
EOF
