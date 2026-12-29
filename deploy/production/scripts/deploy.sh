#!/usr/bin/env bash
# 首次部署 / 重新拉起：渲染配置 -> 构建(或拉取)镜像 -> 启动 -> 健康检查 -> 冒烟
# 用法：./scripts/deploy.sh [--pull | --no-build]
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./common.sh
source "${SCRIPT_DIR}/common.sh"

MODE="build"
case "${1:-}" in
	"") ;;
	--pull) MODE="pull" ;;
	--no-build) MODE="none" ;;
	-h|--help) echo "用法: $0 [--pull | --no-build]"; exit 0 ;;
	*) die "未知参数: $1" ;;
esac

load_env
require_frontend "${FRONTEND}"

"${ROOT}/scripts/render-config.sh"

case "${MODE}" in
	pull)
		log "拉取镜像（${IMAGE_PREFIX}-admin:${IMAGE_TAG} / ${IMAGE_PREFIX}-${FRONTEND}:${IMAGE_TAG}）..."
		compose --profile "${FRONTEND}" pull admin-service "${FRONTEND}"
		;;
	build)
		log "构建镜像（后端 + ${FRONTEND}，首次构建/前端依赖安装可能较慢）..."
		compose --profile "${FRONTEND}" build admin-service "${FRONTEND}"
		;;
	none)
		log "跳过镜像构建/拉取（--no-build）"
		;;
esac

log "启动/重建服务（FRONTEND=${FRONTEND}, IMAGE_TAG=${IMAGE_TAG}）..."
compose --profile "${FRONTEND}" up -d --remove-orphans
wait_for_stack
"${ROOT}/scripts/smoke.sh"

cat <<EOF

部署完成：${PUBLIC_URL}
- 首次默认账号：admin / Abcd@1234（登录后立即修改密码）
- 查看日志：docker compose -f docker-compose.yml logs -f admin-service gateway
- 更新前先备份：./scripts/backup.sh
- 后续更新：./scripts/update.sh --tag <新版本标签>
EOF
