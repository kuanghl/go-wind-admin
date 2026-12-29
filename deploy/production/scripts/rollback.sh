#!/usr/bin/env bash
# 应用层镜像回滚到 runtime/previous-image-tag 记录的上一个标签（不自动回滚数据库迁移）
# 用法：./scripts/rollback.sh [标签] [--yes]
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./common.sh
source "${SCRIPT_DIR}/common.sh"

TARGET_TAG=""
ASSUME_YES=0
for arg in "$@"; do
	case "${arg}" in
		--yes|-y) ASSUME_YES=1 ;;
		-h|--help) echo "用法: $0 [目标标签] [--yes]"; exit 0 ;;
		*) [[ -z "${TARGET_TAG}" ]] || die "未知参数: ${arg}"; TARGET_TAG="${arg}" ;;
	esac
done

load_env
require_frontend "${FRONTEND}"

if [[ -z "${TARGET_TAG}" ]]; then
	[[ -f "${ROOT}/runtime/previous-image-tag" ]] || die "未找到 runtime/previous-image-tag；请显式传入目标标签"
	TARGET_TAG="$(tr -d '[:space:]' < "${ROOT}/runtime/previous-image-tag")"
fi
[[ -n "${TARGET_TAG}" ]] || die "目标标签为空"
[[ "${TARGET_TAG}" =~ ^[A-Za-z0-9._-]+$ ]] || die "非法镜像标签: ${TARGET_TAG}"

docker image inspect "${IMAGE_PREFIX:-gowind}-admin:${TARGET_TAG}" >/dev/null 2>&1 || die "本地不存在镜像 ${IMAGE_PREFIX:-gowind}-admin:${TARGET_TAG}（请确认未清理旧镜像）"
docker image inspect "${IMAGE_PREFIX:-gowind}-${FRONTEND}:${TARGET_TAG}" >/dev/null 2>&1 || die "本地不存在镜像 ${IMAGE_PREFIX:-gowind}-${FRONTEND}:${TARGET_TAG}"

if [[ "${ASSUME_YES}" != "1" ]]; then
	printf '确认回滚应用镜像到 %s（当前 %s）？数据库不会被回滚 [y/N]: ' "${TARGET_TAG}" "${IMAGE_TAG}"
	read -r ans
	[[ "${ans}" == "y" || "${ans}" == "Y" ]] || die "已取消"
fi

set_env_var IMAGE_TAG "${TARGET_TAG}"
export IMAGE_TAG="${TARGET_TAG}"
"${ROOT}/scripts/render-config.sh"
compose --profile "${FRONTEND}" up -d --no-build --remove-orphans
wait_for_stack
"${ROOT}/scripts/smoke.sh"
log "应用镜像已回滚到 ${TARGET_TAG}。若新版本已执行不兼容的数据库迁移，请使用更新前备份执行 restore-db.sh。"
