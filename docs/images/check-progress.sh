#!/bin/bash

# 图表生成进度监控脚本
# 用途：检查详细设计说明书的25个图表生成状态

IMAGES_DIR="/f/Crm/docs/images"
SRC_DIR="/f/Crm/docs/images/src"

# 预期生成的图表列表
declare -a EXPECTED_IMAGES=(
    # 类图（7个）
    "lld-permission-class.png"
    "lld-customer-class.png"
    "lld-opportunity-class.png"
    "lld-bidding-class.png"
    "lld-contract-class.png"
    "lld-crawler-class.png"
    "lld-scheduler-class.png"

    # 时序图（17个）
    "lld-permission-assign-sequence.png"
    "lld-customer-create-sequence.png"
    "lld-visit-execute-sequence.png"
    "lld-opportunity-audit-sequence.png"
    "lld-opportunity-assign-sequence.png"
    "lld-opportunity-follow-sequence.png"
    "lld-bidding-create-sequence.png"
    "lld-bidding-ocr-sequence.png"
    "lld-bidding-material-sequence.png"
    "lld-bidding-cost-sequence.png"
    "lld-bidding-result-sequence.png"
    "lld-contract-create-sequence.png"
    "lld-contract-approval-sequence.png"
    "lld-contract-renew-sequence.png"
    "lld-contract-expiry-sequence.png"
    "lld-crawler-execute-sequence.png"
    "lld-scheduler-execute-sequence.png"

    # ER图（1个）
    "lld-physical-er.png"
)

TOTAL=${#EXPECTED_IMAGES[@]}
COMPLETED=0
MISSING=()

echo "=========================================="
echo "详细设计说明书图表生成进度监控"
echo "=========================================="
echo ""
echo "检查时间: $(date '+%Y-%m-%d %H:%M:%S')"
echo "图表总数: $TOTAL"
echo ""

# 检查每个图表是否已生成
for image in "${EXPECTED_IMAGES[@]}"; do
    if [ -f "$IMAGES_DIR/$image" ]; then
        size=$(stat -c%s "$IMAGES_DIR/$image" 2>/dev/null || stat -f%z "$IMAGES_DIR/$image" 2>/dev/null)
        if [ "$size" -gt 0 ]; then
            ((COMPLETED++))
            echo "✅ $image ($(numfmt --to=iec-i --suffix=B $size 2>/dev/null || echo "${size}B"))"
        else
            MISSING+=("$image (文件大小为0)")
            echo "⚠️  $image (文件大小为0)"
        fi
    else
        MISSING+=("$image")
        echo "❌ $image (未生成)"
    fi
done

echo ""
echo "=========================================="
echo "生成进度: $COMPLETED / $TOTAL"
echo "完成率: $(awk "BEGIN {printf \"%.1f\", ($COMPLETED/$TOTAL)*100}")%"
echo "=========================================="

if [ $COMPLETED -eq $TOTAL ]; then
    echo ""
    echo "🎉 所有图表已生成完成！"
    echo ""
    echo "图表位置: $IMAGES_DIR"
    echo "源文件位置: $SRC_DIR"
    exit 0
else
    echo ""
    echo "⏳ 还有 $((TOTAL - COMPLETED)) 个图表未完成"
    echo ""

    if [ ${#MISSING[@]} -gt 0 ]; then
        echo "未完成的图表:"
        for item in "${MISSING[@]}"; do
            echo "  - $item"
        done
    fi

    echo ""
    echo "提示:"
    echo "  1. 图表生成可能需要几分钟时间"
    echo "  2. 再次运行此脚本查看最新进度: bash $0"
    echo "  3. 如果长时间未完成，可能需要手动重新生成"
    exit 1
fi
