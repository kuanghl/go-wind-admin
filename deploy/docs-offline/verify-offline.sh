#!/usr/bin/env bash
# 校验离线站点关键外部资源已去除，避免离线环境下请求 CDN / 字体。
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SITE_DIR="${1:-$SCRIPT_DIR/site}"

if [[ ! -f "$SITE_DIR/index.html" ]]; then
  echo "未找到 $SITE_DIR/index.html，构建产物不完整" >&2
  exit 1
fi

failed=0
check_pattern() {
  local pattern="$1" label="$2"
  local files
  files="$(grep -RIlE --include='*.html' --include='*.css' --include='*.js' \
    "$pattern" "$SITE_DIR" 2>/dev/null || true)"
  if [[ -n "$files" ]]; then
    echo "离线校验失败：发现${label}依赖：" >&2
    printf '%s\n' "$files" | sed "s#^$SITE_DIR/##" | head -n 20 >&2
    failed=1
  fi
}

check_pattern "fonts\.googleapis\.com|fonts\.gstatic\.com" " Google Fonts "
check_pattern "<script[^>]+src=[\"'](https?:)?//" "外部 script "
check_pattern "<link[^>]+rel=[\"'](stylesheet|preload|prefetch|modulepreload|icon)[\"'][^>]+href=[\"'](https?:)?//" "外部 link "
check_pattern "<link[^>]+href=[\"'](https?:)?//[^>]+rel=[\"'](stylesheet|preload|prefetch|modulepreload|icon)[\"']" "外部 link "
check_pattern "<img[^>]+src=[\"'](https?:)?//" "外部 img "
check_pattern "url\([[:space:]]*[\"']?(https?:)?//" " CSS 外部 url() "
check_pattern "@import[^;]*(https?:)?//" " CSS 外部 @import "

if [[ "$failed" -ne 0 ]]; then
  exit 1
fi

pages="$(find "$SITE_DIR" -name '*.html' -type f | wc -l | tr -d ' ')"
generator="$(grep -oE '<meta name="generator" content="[^"]+"' "$SITE_DIR/index.html" | head -n 1 | sed -E 's/.*content="([^"]+)"/\1/' || true)"
echo "==> 离线校验通过: ${pages} 个 HTML 页面${generator:+（$generator）}，未发现外部 JS/CSS/字体资源依赖"
