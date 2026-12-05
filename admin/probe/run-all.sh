#!/usr/bin/env bash
# 逐个打包并实跑 probe/ 下全部探针，汇总每个探针的末行输出（含断言数/失败数）
# 经 vite.isolated.config.ts 把产物改到 probe/dc-out/<名>/dist，不与共用 probe/dist 的并发打包互相清空
# 用法：bash probe/run-all.sh [探针名...]   不带参数跑全部
cd "$(dirname "$0")/.."
names=("$@")
if [ ${#names[@]} -eq 0 ]; then
  for cfg in probe/vite.*.config.ts; do
    n=$(basename "$cfg" .config.ts); n=${n#vite.}
    [ "$n" = "isolated" ] && continue
    names+=("$n")
  done
fi
for name in "${names[@]}"; do
  entry=$(grep "entryFileNames" "probe/vite.$name.config.ts" | grep -o "[a-zA-Z0-9_-]*\.mjs" | head -1)
  # 一律经隔离包装、按探针名分目录：同一份产物被别的会话并发重打会让结论失真（曾因此反向验证误判「全过」）
  PROBE_CFG=$name npx vite build -c probe/vite.isolated.config.ts --logLevel error >/dev/null 2>&1 || { echo "$name: BUILD FAIL"; continue; }
  mjs="probe/dc-out/$name/dist/$entry"
  log=$(node "$mjs" 2>&1)
  code=$?
  echo "$name: exit=$code $(echo "$log" | grep -v i18n | tail -2 | tr '\n' ' ' | cut -c1-260)"
done
