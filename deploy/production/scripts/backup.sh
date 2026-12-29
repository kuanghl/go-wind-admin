#!/usr/bin/env bash
# 备份：PostgreSQL 逻辑备份 + SeaweedFS 对象存储数据 + 配置/密钥归档（敏感，离线加密保存）
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./common.sh
source "${SCRIPT_DIR}/common.sh"
load_env

compose ps -q postgres | grep -q . || die "postgres 未运行，无法备份"

if [[ "${BACKUP_DIR:-backups}" = /* ]]; then
	backup_root="${BACKUP_DIR}"
else
	backup_root="${ROOT}/${BACKUP_DIR:-backups}"
fi
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
backup_dir="${backup_root}/${stamp}"
mkdir -p "${backup_dir}"
chmod 700 "${backup_root}" "${backup_dir}"
backup_dir="$(cd "${backup_dir}" && pwd)"

log "备份 PostgreSQL -> ${backup_dir}/postgres.dump"
dump_tmp="${backup_dir}/postgres.dump.tmp"
compose exec -T -e PGPASSWORD="${POSTGRES_PASSWORD}" postgres \
	pg_dump -h 127.0.0.1 -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -Fc > "${dump_tmp}"
[[ -s "${dump_tmp}" ]] || die "pg_dump 输出为空，备份失败"
mv "${dump_tmp}" "${backup_dir}/postgres.dump"

vol="gowind-prod_seaweedfs-data"
if docker volume inspect "${vol}" >/dev/null 2>&1; then
	log "备份 SeaweedFS 数据卷 ${vol} -> seaweedfs.tar.gz"
	docker run --rm \
		-v "${vol}:/data:ro" \
		-v "${backup_dir}:/backup" \
		alpine:3.20 tar -czf /backup/seaweedfs.tar.gz -C /data .
else
	warn "未找到数据卷 ${vol}，跳过对象存储备份"
fi

log "归档配置与密钥（含敏感信息）..."
tar -czf "${backup_dir}/config-secrets.tar.gz" -C "${ROOT}" .env secrets runtime/configs runtime/seaweedfs/s3.json
chmod 600 "${backup_dir}/config-secrets.tar.gz" "${backup_dir}/postgres.dump"
if [[ -f "${backup_dir}/seaweedfs.tar.gz" ]]; then chmod 600 "${backup_dir}/seaweedfs.tar.gz"; fi

if command -v sha256sum >/dev/null 2>&1; then
	(cd "${backup_dir}" && sha256sum ./* > SHA256SUMS)
fi

keep_days="${BACKUP_KEEP_DAYS:-14}"
if [[ "${keep_days}" =~ ^[0-9]+$ ]] && (( keep_days > 0 )); then
	find "${backup_root}" -mindepth 1 -maxdepth 1 -type d -mtime +"${keep_days}" -exec rm -rf {} + 2>/dev/null || true
fi

log "备份完成：${backup_dir}（保留最近 ${keep_days} 天；请将备份离线加密保存）"
