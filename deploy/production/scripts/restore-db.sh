#!/usr/bin/env bash
# 从 pg_dump 自定义格式备份恢复 PostgreSQL（会先停 gateway/admin-service，再 clean 恢复）
# 用法：./scripts/restore-db.sh <postgres.dump 路径> [--yes]
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./common.sh
source "${SCRIPT_DIR}/common.sh"

DUMP_FILE="${1:-}"
ASSUME_YES=0
for arg in "${@:2}"; do
	case "${arg}" in
		--yes|-y) ASSUME_YES=1 ;;
		-h|--help) echo "用法: $0 <postgres.dump 路径> [--yes]"; exit 0 ;;
		*) die "未知参数: ${arg}" ;;
	esac
done
[[ -n "${DUMP_FILE}" && -f "${DUMP_FILE}" ]] || die "用法: $0 <postgres.dump 路径> [--yes]"

load_env
require_frontend "${FRONTEND}"

if [[ "${ASSUME_YES}" != "1" ]]; then
	printf '危险操作：将停止 gateway/admin-service，并用 %s 覆盖/恢复数据库 %s，是否继续？[y/N]: ' "${DUMP_FILE}" "${POSTGRES_DB}"
	read -r ans
	[[ "${ans}" == "y" || "${ans}" == "Y" ]] || die "已取消"
fi

log "停止应用层服务（postgres/redis/minio 保持运行）..."
compose --profile "${FRONTEND}" stop gateway admin-service

log "上传备份文件到 postgres 容器..."
compose cp "${DUMP_FILE}" postgres:/tmp/restore.dump

log "执行 pg_restore..."
compose exec -T -e PGPASSWORD="${POSTGRES_PASSWORD}" postgres \
	pg_restore --clean --if-exists --no-owner --no-acl -h 127.0.0.1 -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" /tmp/restore.dump
compose exec -T -u root postgres rm -f /tmp/restore.dump

log "重新启动应用层服务..."
compose --profile "${FRONTEND}" up -d admin-service "${FRONTEND}" gateway
wait_for_stack
"${ROOT}/scripts/smoke.sh"
log "数据库恢复完成。"
