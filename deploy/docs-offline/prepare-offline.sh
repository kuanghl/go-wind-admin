#!/usr/bin/env bash
# 在联网机器准备离线构建依赖（Node.js），产物写入本目录 bundle/（已被 .gitignore 忽略）。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUNDLE_DIR="$SCRIPT_DIR/bundle"

usage() {
  cat <<'USAGE'
用法: ./prepare-offline.sh

在联网机器执行：
  - 根据 package-lock.json 安装依赖（npm ci --legacy-peer-deps）
  - 打包 node_modules 为 bundle/node_modules.tar.gz，供离线机器解压使用
USAGE
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  '') ;;
  *) usage >&2; exit 2 ;;
esac

command -v node >/dev/null 2>&1 || { echo "缺少 node（建议 Node.js >= 20）" >&2; exit 1; }
command -v npm >/dev/null 2>&1 || { echo "缺少 npm" >&2; exit 1; }

cd "$SCRIPT_DIR"
echo "==> 安装 VuePress 离线构建依赖（npm ci --legacy-peer-deps）"
npm ci --legacy-peer-deps --no-audit --no-fund

mkdir -p "$BUNDLE_DIR"
echo "==> 打包 node_modules 到 bundle/node_modules.tar.gz"
tar -czf "$BUNDLE_DIR/node_modules.tar.gz" node_modules
cp package.json package-lock.json "$BUNDLE_DIR/"

echo "==> 完成。离线机器需要：仓库 docs/ + deploy/docs-offline/（含 bundle/node_modules.tar.gz）"
