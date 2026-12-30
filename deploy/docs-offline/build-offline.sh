#!/usr/bin/env bash
# 离线构建 docs 静态站点（VuePress 2 + 官方同款默认主题）。输出 deploy/docs-offline/site/。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
CONFIG_FILE="$SCRIPT_DIR/vuepress.config.ts"
SITE_DIR="${SITE_DIR:-$SCRIPT_DIR/site}"
SOURCE_LINK="$SCRIPT_DIR/source"

usage() {
  cat <<'USAGE'
用法: ./build-offline.sh

环境变量:
  SITE_DIR  输出目录（默认 deploy/docs-offline/site）

依赖查找顺序:
  1. deploy/docs-offline/node_modules/.bin/vuepress
  2. deploy/docs-offline/bundle/node_modules.tar.gz（自动解压到本目录）
USAGE
}

if [[ ! -d "$REPO_ROOT/docs" || ! -f "$REPO_ROOT/docs/README.md" ]]; then
  echo "未找到 docs/README.md，请在本仓库内运行" >&2
  exit 1
fi
command -v node >/dev/null 2>&1 || { echo "缺少 node（建议 Node.js >= 20）" >&2; exit 1; }

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  usage
  exit 0
fi

# 让 VuePress/Vite 的 sourceDir 位于本目录下（node_modules 祖先可见），
# 同时直接读取真实 docs/ 内容（不复制、不改写源文档）。
ln -sfn ../../docs "$SOURCE_LINK"

BUNDLE_TAR="$SCRIPT_DIR/bundle/node_modules.tar.gz"
if [[ ! -x "$SCRIPT_DIR/node_modules/.bin/vuepress" ]]; then
  if [[ -f "$BUNDLE_TAR" ]]; then
    echo "==> 解压离线依赖 $BUNDLE_TAR"
    tar -xzf "$BUNDLE_TAR" -C "$SCRIPT_DIR"
  else
    echo "未找到 node_modules 或 bundle/node_modules.tar.gz；请在有网络的机器运行 ./prepare-offline.sh 后复制 bundle/" >&2
    exit 1
  fi
fi

if [[ "$SITE_DIR" != /* ]]; then
  SITE_DIR="$PWD/$SITE_DIR"
fi

echo "==> 构建 VuePress 文档（VuePress 2.0.0-rc.20 + @vuepress/theme-default 2.0.0-rc.92）"
"$SCRIPT_DIR/node_modules/.bin/vuepress" build "$SOURCE_LINK" \
  -c "$CONFIG_FILE" \
  -d "$SITE_DIR" \
  -t "$SCRIPT_DIR/.vuepress-temp" \
  --cache "$SCRIPT_DIR/.vuepress-cache" \
  --clean-temp --clean-cache

"$SCRIPT_DIR/verify-offline.sh" "$SITE_DIR"

echo "==> 离线文档已生成: $SITE_DIR/index.html"
echo "==> 注意：VuePress 资源使用根路径 /assets/...，请通过本地静态服务访问："
echo "    ./serve-offline.sh   # 或 python3 -m http.server 8000 --directory \"$SITE_DIR\""
