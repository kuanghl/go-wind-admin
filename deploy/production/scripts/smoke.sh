#!/usr/bin/env bash
# 部署冒烟：后端容器接口、所选前端容器状态、经 gateway 的公开访问检查
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./common.sh
source "${SCRIPT_DIR}/common.sh"
load_env
require_frontend "${FRONTEND}"

admin_id="$(compose ps -q admin-service 2>/dev/null || true)"
[[ -n "${admin_id}" ]] || die "admin-service 容器未运行"
body="$(compose exec -T admin-service wget -qO- http://127.0.0.1:7788/admin/v1/captcha 2>/dev/null || true)"
[[ "${body}" == *"captchaId"* ]] || die "admin-service 健康接口 /admin/v1/captcha 响应异常"
log "[OK] admin-service 后端接口正常"

front_id="$(compose --profile "${FRONTEND}" ps -q "${FRONTEND}" 2>/dev/null || true)"
[[ -n "${front_id}" ]] || die "前端容器 ${FRONTEND} 未运行"
[[ "$(docker inspect --format '{{.State.Running}}' "${front_id}" 2>/dev/null || true)" == "true" ]] || die "前端容器 ${FRONTEND} 未处于运行状态"
log "[OK] 前端容器 ${FRONTEND} 运行中"

if ! command -v curl >/dev/null 2>&1; then
	warn "宿主未安装 curl，跳过 gateway 公开访问检查"
	exit 0
fi

public_url="${PUBLIC_URL%/}"
api_resp=""
index_resp=""
for attempt in $(seq 1 10); do
	api_resp="$(curl -k -fsS --max-time 15 "${public_url}/admin/v1/captcha" 2>/dev/null || true)"
	index_resp="$(curl -k -fsS --max-time 15 "${public_url}/" 2>/dev/null || true)"
	if [[ "${api_resp}" == *"captchaId"* ]] && [[ "${index_resp}" == *"<html"* || "${index_resp}" == *"<!DOCTYPE"* || "${index_resp}" == *"<!doctype"* ]]; then
		log "[OK] gateway 公开访问正常：${public_url}"
		exit 0
	fi
	if (( attempt < 10 )); then
		warn "gateway/证书尚未就绪（第 ${attempt}/10 次），3 秒后重试..."
		sleep 3
	fi
done
die "通过 ${public_url} 访问 gateway 失败（检查 DNS/防火墙/Caddy 证书与前端/后端容器日志）"
