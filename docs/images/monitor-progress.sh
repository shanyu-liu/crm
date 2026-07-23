#!/bin/bash

# 图表生成持续监控脚本
# 每隔30秒检查一次进度，直到所有图表生成完成

IMAGES_DIR="/f/Crm/docs/images"
CHECK_INTERVAL=30  # 检查间隔（秒）
MAX_WAIT=3600      # 最大等待时间（秒，1小时）

TOTAL=25
elapsed=0

echo "=========================================="
echo "图表生成监控已启动"
echo "=========================================="
echo "开始时间: $(date '+%Y-%m-%d %H:%M:%S')"
echo "检查间隔: ${CHECK_INTERVAL}秒"
echo "最大等待: $((MAX_WAIT/60))分钟"
echo ""

while [ $elapsed -lt $MAX_WAIT ]; do
    # 统计已生成的图表数量
    completed=$(find "$IMAGES_DIR" -name "lld-*.png" -type f -size +0 2>/dev/null | wc -l)

    current_time=$(date '+%H:%M:%S')

    if [ $completed -eq $TOTAL ]; then
        echo ""
        echo "=========================================="
        echo "🎉 所有图表已生成完成！"
        echo "=========================================="
        echo "完成时间: $(date '+%Y-%m-%d %H:%M:%S')"
        echo "总耗时: $((elapsed/60))分钟$((elapsed%60))秒"
        echo ""
        echo "生成的图表:"
        find "$IMAGES_DIR" -name "lld-*.png" -type f -exec ls -lh {} \; | awk '{print "  ✅ " $9 " (" $5 ")"}'
        echo ""
        echo "图表位置: $IMAGES_DIR"
        exit 0
    else
        # 清屏并显示当前进度
        printf "\r[$current_time] 进度: $completed / $TOTAL (%.1f%%) | 已等待: $((elapsed/60))分钟$((elapsed%60))秒    " $(awk "BEGIN {printf \"%.1f\", ($completed/$TOTAL)*100}")
    fi

    sleep $CHECK_INTERVAL
    elapsed=$((elapsed + CHECK_INTERVAL))
done

echo ""
echo ""
echo "=========================================="
echo "⚠️  监控超时"
echo "=========================================="
echo "已等待: $((MAX_WAIT/60))分钟"
echo "当前进度: $(find "$IMAGES_DIR" -name "lld-*.png" -type f -size +0 2>/dev/null | wc -l) / $TOTAL"
echo ""
echo "建议: 检查 diagram-generator 日志或手动重新生成图表"
exit 1
