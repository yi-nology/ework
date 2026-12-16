# ework 43 环境构建与部署

43 集群（namespace `ework`，NodePort `31870`）节点无法直连 docker.io / ghcr.io，因此镜像需要在本机构建后离线导入 containerd。

## 组成
- `Dockerfile`：nginx + 前端构建产物 + `linkchecker` 站点巡检 sidecar 二进制
- `nginx.conf`：43 环境专用配置，`/rainbow-bridge/` 反向代理到集群内 `rainbow-bridge.rainbow-bridge.svc.cluster.local`
- `build-image.sh`：`npm ci + npm run build`、编译 arm64 linkchecker、构建镜像并 `docker save` 成 tar.gz
- `import-image.sh`：通过特权导入 Pod 将镜像导入三个节点的 containerd

## 构建与导入
```bash
# 1. 构建并导出镜像（默认 tag 为 ework:<commit>）
TAG=ework:zy-1b497ade-ui7 bash deploy/k3s43/build-image.sh

# 2. 导入三个节点
TARBALL=/tmp/ework_zy-1b497ade-ui7.tar.gz \
IMAGE_NAME=ework:zy-1b497ade-ui7 \
bash deploy/k3s43/import-image.sh

# 3. 更新 Deployment（含 linkchecker sidecar）
kubectl --context k3s43 -n ework set image deploy/ework ework=ework:zy-1b497ade-ui7
kubectl --context k3s43 -n ework rollout status deploy/ework --timeout=180s
```

## linkchecker sidecar
Deployment 中 `linkchecker` 容器与 nginx 共享 `health-status` emptyDir（挂载到 nginx 的 `/usr/share/nginx/html/health`），默认参数：

```
--rb-base http://rainbow-bridge.rainbow-bridge.svc.cluster.local/rainbow-bridge
--env navi
--out /health/status.json
--interval 60s
--timeout 5s
```

前端从 `/health/status.json` 读取站点在线状态，在卡片上显示绿/红状态点，详情中展示状态码与耗时。

## 回滚
节点上保留旧 tag 镜像时可直接：
```bash
kubectl --context k3s43 -n ework set image deploy/ework ework=ework:<旧tag>
kubectl --context k3s43 -n ework rollout status deploy/ework
```
