#!/usr/bin/env bash
# 公共函数：供 production 部署脚本 source 使用
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
REPO_ROOT="$(cd "${ROOT}/../.." && pwd)"
cd "${ROOT}"

log() { printf '[deploy/production] %s\n' "$*"; }
warn() { printf '[deploy/production] WARN: %s\n' "$*" >&2; }
die() { printf '[deploy/production] ERROR: %s\n' "$*" >&2; exit 1; }

compose() {
	docker compose -f "${ROOT}/docker-compose.yml" --env-file "${ROOT}/.env" "$@"
}

load_env() {
	[[ -f "${ROOT}/.env" ]] || die ".env 不存在：请先执行 scripts/init.sh --hostname <域名> --email <邮箱> [--frontend react]"
	# shellcheck disable=SC1091
	set -a
	source "${ROOT}/.env"
	set +a
	export SITE_ADDRESS PUBLIC_URL ACME_EMAIL FRONTEND IMAGE_PREFIX IMAGE_TAG
	PUBLIC_URL="${PUBLIC_URL%/}"
}

require_frontend() {
	case "${1:-}" in
		react|vue-element|vue-vben|svelte) ;;
		*) die "FRONTEND 必须是 react / vue-element / vue-vben / svelte 之一（当前: ${1:-<empty>}）" ;;
	esac
}

require_safe_token() {
	local name="$1" value="${2:-}"
	[[ -n "${value}" ]] || die "缺少必填变量 ${name}"
	[[ "${value}" =~ ^[A-Za-z0-9._-]+$ ]] || die "${name} 仅允许字母/数字/点/下划线/中划线（请使用 init.sh 生成的随机值）"
}

set_env_var() {
	local key="$1" value="$2" tmp
	tmp="$(mktemp)"
	awk -v k="${key}" -v v="${value}" '
		BEGIN { found = 0 }
		index($0, k "=") == 1 { print k "=" v; found = 1; next }
		{ print }
		END { if (!found) print k "=" v }
	' "${ROOT}/.env" > "${tmp}"
	mv "${tmp}" "${ROOT}/.env"
	chmod 600 "${ROOT}/.env"
}

wait_for_stack() {
	local timeout="${1:-300}" start_ts admin_id health front_id gw_id
	start_ts="$(date +%s)"
	log "等待 admin-service 健康、前端与 gateway 就绪（最多 ${timeout}s）..."
	while true; do
		admin_id="$(compose ps -q admin-service 2>/dev/null || true)"
		if [[ -n "${admin_id}" ]]; then
			health="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "${admin_id}" 2>/dev/null || true)"
			front_id="$(compose --profile "${FRONTEND}" ps -q "${FRONTEND}" 2>/dev/null || true)"
			gw_id="$(compose --profile "${FRONTEND}" ps -q gateway 2>/dev/null || true)"
			if [[ "${health}" == "healthy" && -n "${front_id}" && -n "${gw_id}" ]] \
				&& [[ "$(docker inspect --format '{{.State.Running}}' "${front_id}" 2>/dev/null || true)" == "true" ]] \
				&& [[ "$(docker inspect --format '{{.State.Running}}' "${gw_id}" 2>/dev/null || true)" == "true" ]]; then
				return 0
			fi
		fi
		if (( $(date +%s) - start_ts >= timeout )); then
			compose --profile "${FRONTEND}" ps || true
			die "等待服务健康超时；请查看 docker compose logs admin-service / gateway / ${FRONTEND}"
		fi
		sleep 3
	done
}
