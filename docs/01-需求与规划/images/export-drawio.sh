#!/bin/bash
# 批量将 draw.io XML 源文件导出为 PNG
cd "$(dirname "$0")"

DRAWIO="/c/Program Files/draw.io/draw.io.exe"

declare -a files=(
  "business-flow"
  "system-architecture"
  "workbench-operation-flow"
  "workbench-sequence"
  "opportunity-operation-flow"
  "opportunity-sequence"
  "bidding-operation-flow"
  "bidding-sequence"
  "contract-operation-flow"
  "contract-sequence"
  "customer-operation-flow"
  "customer-sequence"
  "crawler-operation-flow"
  "crawler-sequence"
  "scheduler-operation-flow"
  "scheduler-sequence"
  "dict-operation-flow"
  "dict-sequence"
)

echo "开始导出 draw.io 图为 PNG..."
for f in "${files[@]}"; do
  "$DRAWIO" --export --format png --scale 2 --border 10 --output "$f.png" "src/$f.xml" 2>&1 | grep -v "^$"
  echo "✓ $f.png"
done

echo ""
echo "全部导出完成！"
