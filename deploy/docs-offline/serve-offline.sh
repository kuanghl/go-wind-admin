#!/usr/bin/env bash
# 用本地静态服务查看离线文档（VuePress 产物资源路径基于站点根 /）。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SITE_DIR="${1:-$SCRIPT_DIR/site}"
PORT="${PORT:-8000}"
HOST="${HOST:-127.0.0.1}"

if [[ ! -f "$SITE_DIR/index.html" ]]; then
  echo "未找到 $SITE_DIR/index.html，请先运行 ./build-offline.sh" >&2
  exit 1
fi

command -v python3 >/dev/null 2>&1 || { echo "缺少 python3（也可手动用 nginx/Caddy 等静态服务器指向 $SITE_DIR）" >&2; exit 1; }

echo "==> 离线文档服务: http://${HOST}:${PORT}/  (Ctrl+C 停止)"
if [[ "$HOST" == "0.0.0.0" ]]; then
  echo "    HOST=0.0.0.0 已监听所有网卡；本机/浏览器访问 http://127.0.0.1:${PORT}/，"
  echo "    跨机器访问需放行防火墙/安全组，或使用 SSH/VSCode 端口转发。"
else
  echo "    如需从宿主机/其他机器访问，使用: HOST=0.0.0.0 PORT=${PORT} ./serve-offline.sh"
fi
echo "    站点根目录必须指向 $SITE_DIR（访问 /，不要访问 /site/index.html）"
exec python3 -m http.server "$PORT" --bind "$HOST" --directory "$SITE_DIR"
