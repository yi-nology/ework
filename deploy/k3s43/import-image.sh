#!/usr/bin/env bash
# 把离线镜像包导入 43 集群三个节点的 containerd（节点无法访问外网 registry）。
# 用法：TARBALL=/tmp/ework_xxx.tar.gz IMAGE_TAG=ework:xxx bash deploy/k3s43/import-image.sh
set -euo pipefail

CTX="${CTX:-k3s43}"
NS="${NS:-manage}"
NODES="${NODES:-ubuntu-2404-k3s-master01 ubuntu-2404-k3s-worker01 ubuntu-2404-k3s-worker02}"
BASE_IMAGE="${BASE_IMAGE:-docker.io/tuxbuddy/manage-service:k3s43}"
TARBALL="${TARBALL:?TARBALL is required}"
IMAGE_NAME="${IMAGE_NAME:?IMAGE_NAME is required}"
POD_PREFIX="${POD_PREFIX:-ework-img-import}"

PODS=()
cleanup() {
  for p in "${PODS[@]:-}"; do
    [ -n "$p" ] && kubectl --context "$CTX" -n "$NS" delete pod "$p" --wait=false >/dev/null 2>&1 || true
  done
}
trap cleanup EXIT

for node in $NODES; do
  pod="${POD_PREFIX}-${node}"
  PODS+=("$pod")
  kubectl --context "$CTX" -n "$NS" delete pod "$pod" --ignore-not-found --wait=true >/dev/null 2>&1 || true
  cat <<YAML | kubectl --context "$CTX" -n "$NS" apply -f - >/dev/null
apiVersion: v1
kind: Pod
metadata:
  name: $pod
  namespace: $NS
spec:
  restartPolicy: Never
  nodeName: $node
  containers:
    - name: importer
      image: $BASE_IMAGE
      imagePullPolicy: Never
      command: ["sh", "-c", "sleep 3600"]
      securityContext:
        privileged: true
      volumeMounts:
        - { name: containerd, mountPath: /run/k3s/containerd }
        - { name: k3sbin, mountPath: /usr/local/bin/k3s, readOnly: true }
        - { name: imagetmp, mountPath: /tmp/imgs }
  volumes:
    - name: containerd
      hostPath: { path: /run/k3s/containerd, type: Directory }
    - name: k3sbin
      hostPath: { path: /usr/local/bin/k3s, type: File }
    - name: imagetmp
      emptyDir: {}
YAML
  kubectl --context "$CTX" -n "$NS" wait --for=condition=Ready "pod/$pod" --timeout=60s >/dev/null
  kubectl --context "$CTX" -n "$NS" cp "$TARBALL" "$pod:/tmp/imgs/image.tar.gz" >/dev/null
  kubectl --context "$CTX" -n "$NS" exec "$pod" -- /usr/local/bin/k3s ctr images import /tmp/imgs/image.tar.gz 2>&1 | tail -1
  echo "$node: $(kubectl --context "$CTX" -n "$NS" exec "$pod" -- sh -c "/usr/local/bin/k3s ctr images ls -q | grep '$IMAGE_NAME' | head -1" 2>&1)"
  kubectl --context "$CTX" -n "$NS" delete pod "$pod" --wait=false >/dev/null 2>&1 || true
done
echo "全部节点导入完成：$IMAGE_NAME"
