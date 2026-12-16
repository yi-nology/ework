#!/usr/bin/env bash
# 构建 43 环境自用的 ework arm64 镜像并打包为离线 tar.gz。
# 用法：bash deploy/k3s43/build-image.sh
# 可选环境变量：TAG、GOARCH、TARBALL、SKIP_NPM_CI=1
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

GOARCH="${GOARCH:-arm64}"
TAG="${TAG:-ework:$(git rev-parse --short HEAD 2>/dev/null || echo dev)}"
TARBALL="${TARBALL:-/tmp/$(echo "$TAG" | tr '/:' '__').tar.gz}"

if [ "${SKIP_NPM_CI:-0}" = "1" ]; then
  echo "==> skip npm ci"
else
  echo "==> npm ci"
  npm ci
fi
echo "==> npm run build"
npm run build

echo "==> build linkchecker (${GOARCH})"
mkdir -p .build
(
  cd tools/linkchecker
  GOOS=linux GOARCH="$GOARCH" CGO_ENABLED=0 \
    GOTOOLCHAIN="${GOTOOLCHAIN:-local}" \
    go build -trimpath -o "$ROOT/.build/linkchecker" .
)

echo "==> docker build $TAG"
docker build --platform "linux/${GOARCH}" --pull=false \
  -f deploy/k3s43/Dockerfile -t "$TAG" .

echo "==> docker save -> $TARBALL"
docker save "$TAG" | gzip -1 > "$TARBALL"
ls -lh "$TARBALL"
echo "完成：TAG=$TAG TARBALL=$TARBALL"
