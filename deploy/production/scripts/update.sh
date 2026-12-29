#!/usr/bin/env bash
# 生产更新：备份 -> 构建/拉取新镜像 -> 切换 -> 健康检查 -> 冒烟
# 用法：./scripts/update.sh [--tag <新标签>] [--pull | --no-build]
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./common.sh
source "${SCRIPT_DIR}/common.sh"

NEW_TAG=""
MODE="build"
while [[ $# -gt 0 ]]; do
	case "$1" in
		--tag) NEW_TAG="${2:-}"; shift 2 ;;
		--pull) MODE="pull"; shift ;;
		--no-build) MODE="none"; shift ;;
		-h|--help) echo "用法: $0 [--tag <新标签>] [--pull | --no-build]"; exit 0 ;;
		*) die "未知参数: $1" ;;
	esac
done

load_env
require_frontend "${FRONTEND}"

[[ -n "${NEW_TAG}" ]] || NEW_TAG="$(date -u +%Y%m%d%H%M%S)"
[[ "${NEW_TAG}" =~ ^[A-Za-z0-9._-]+$ ]] || die "非法镜像标签: ${NEW_TAG}"
OLD_TAG="${IMAGE_TAG:-latest}"
if [[ "${NEW_TAG}" == "${OLD_TAG}" ]]; then
	warn "新标签与当前 IMAGE_TAG 相同（${NEW_TAG}）；建议每次更新使用新标签以便回滚"
fi

log "1/5 更新前备份（旧版本 IMAGE_TAG=${OLD_TAG}）..."
"${ROOT}/scripts/backup.sh"
mkdir -p "${ROOT}/runtime/versions"
printf '%s\n' "${OLD_TAG}" > "${ROOT}/runtime/previous-image-tag"
chmod 600 "${ROOT}/runtime/previous-image-tag"

log "2/5 准备新镜像（IMAGE_TAG=${NEW_TAG}, 模式=${MODE}）..."
case "${MODE}" in
	pull)
		IMAGE_TAG="${NEW_TAG}" compose --profile "${FRONTEND}" pull admin-service "${FRONTEND}"
		;;
	build)
		IMAGE_TAG="${NEW_TAG}" compose --profile "${FRONTEND}" build admin-service "${FRONTEND}"
		;;
	none) ;;
esac

log "3/5 切换 .env 标签并渲染配置..."
set_env_var IMAGE_TAG "${NEW_TAG}"
export IMAGE_TAG="${NEW_TAG}"
"${ROOT}/scripts/render-config.sh"

log "4/5 启动新版本（后端启动时会自动执行数据库迁移，请留意日志）..."
compose --profile "${FRONTEND}" up -d --remove-orphans
wait_for_stack

log "5/5 冒烟检查..."
"${ROOT}/scripts/smoke.sh"

{
	printf '%s\t%s\t%s\t%s\n' "$(date -u +%FT%TZ)" "${OLD_TAG}" "${NEW_TAG}" "$(git -C "${REPO_ROOT}" rev-parse --short HEAD 2>/dev/null || echo unknown)"
} >> "${ROOT}/runtime/versions/updates.log"

cat <<EOF
更新完成：${OLD_TAG} -> ${NEW_TAG}

建议立即观察：
  docker compose -f docker-compose.yml logs -f --tail=200 admin-service gateway
若出现异常需要回滚应用镜像：
  cd ${ROOT} && ./scripts/rollback.sh --yes
若涉及不兼容的数据库迁移，请先用本次备份中的 postgres.dump 执行：
  cd ${ROOT} && ./scripts/restore-db.sh <备份目录>/postgres.dump --yes
（注意：回滚前镜像标签保留在本地，请勿在验证前清理旧镜像）
EOF
