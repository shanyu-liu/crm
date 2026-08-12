# -*- coding: utf-8 -*-
"""
CRM 平台全业务流程图 SVG 生成脚本
输出: F:\临时文件\CRM平台全业务流程图.svg
设计: 五大业务主线横向流转 + 客户管理贯穿柱 + 支撑层 + 合同到期闭环回环
"""
import os

W, H = 1820, 1280

# 颜色方案
C_BG = "#FAFBFD"
C_TITLE = "#1F4E79"
C_TEXT = "#2D2D2D"
C_SUB = "#595959"
C_ARROW = "#8C8C8C"

# 各环节主色
COLORS = {
    "clue":       {"main": "#2E75B6", "light": "#D6E4F0", "dark": "#1F4E79"},  # 蓝
    "assign":     {"main": "#0E9AA7", "light": "#D1F0F2", "dark": "#0A6E78"},  # 青
    "opportunity":{"main": "#7030A0", "light": "#E4D7F0", "dark": "#4A1F6E"},  # 紫
    "bidding":    {"main": "#C55A11", "light": "#F7DDC9", "dark": "#8A3F0B"},  # 橙
    "contract":   {"main": "#548235", "light": "#DDE9CE", "dark": "#38581E"},  # 绿
    "customer":   {"main": "#BF8F00", "light": "#F5E6B8", "dark": "#7F5F00"},  # 金
    "support":    {"main": "#595959", "light": "#E0E0E0", "dark": "#333333"},  # 灰
}

def rect(x, y, w, h, fill, stroke="none", sw=1, rx=6):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" rx="{rx}"/>'

def text(x, y, t, size=13, color=C_TEXT, bold=False, anchor="middle", family="Microsoft YaHei,微软雅黑,sans-serif"):
    w = "bold" if bold else "normal"
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" font-weight="{w}" text-anchor="{anchor}" font-family="{family}">{t}</text>'

def arrow(x1, y1, x2, y2, color=C_ARROW, sw=2.5, dashed=False):
    dash = ' stroke-dasharray="6,4"' if dashed else ''
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{sw}"'
            f' stroke-linecap="round"{dash} marker-end="url(#arr)"/>')

def arrow_head_def():
    return ('<defs>'
            '<marker id="arr" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto" markerUnits="strokeWidth">'
            '<path d="M0,0 L8,3 L0,6 Z" fill="#8C8C8C"/></marker>'
            '<marker id="arrLoop" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto" markerUnits="strokeWidth">'
            '<path d="M0,0 L8,3 L0,6 Z" fill="#C55A11"/></marker>'
            '<marker id="arrCust" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto" markerUnits="strokeWidth">'
            '<path d="M0,0 L7,3 L0,6 Z" fill="#BF8F00"/></marker>'
            '<filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">'
            '<feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity="0.12"/></filter>'
            '</defs>')

# 主流程区每列的渲染函数
def stage_column(x, y, w, h, key, title, subtitle, actions, pages):
    c = COLORS[key]
    parts = []
    # 卡片背景
    parts.append(rect(x, y, w, h, "#FFFFFF", stroke=c["main"], sw=1.5, rx=10))
    # 顶部色带
    parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="48" fill="{c["main"]}" rx="10"/>')
    parts.append(f'<rect x="{x}" y="{y+30}" width="{w}" height="18" fill="{c["main"]}"/>')
    # 标题
    parts.append(text(x + w/2, y + 24, title, size=17, color="#FFFFFF", bold=True))
    parts.append(text(x + w/2, y + 42, subtitle, size=10.5, color="#FFFFFF", anchor="middle"))
    # 关键动作区
    ay = y + 64
    parts.append(text(x + w/2, ay, "关键动作", size=11, color=c["dark"], bold=True))
    ay += 16
    for i, act in enumerate(actions):
        # 动作小卡片
        card_h = 22
        parts.append(rect(x + 12, ay, w - 24, card_h, c["light"], rx=4))
        parts.append(text(x + w/2, ay + 15, act, size=10, color=C_TEXT))
        ay += card_h + 6
    # 对应页面区
    py = y + h - 84
    parts.append(f'<line x1="{x+12}" y1="{py}" x2="{x+w-12}" y2="{py}" stroke="{c["light"]}" stroke-width="1.5"/>')
    parts.append(text(x + w/2, py + 16, "对应页面", size=11, color=c["dark"], bold=True))
    for i, pg in enumerate(pages):
        parts.append(text(x + w/2, py + 36 + i*16, pg, size=9.5, color=C_SUB))
    return "\n".join(parts)

svg = []
svg.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
svg.append(arrow_head_def())

# 背景
svg.append(rect(0, 0, W, H, C_BG, rx=0))

# ===== 标题 =====
svg.append(rect(40, 24, W-80, 56, "#FFFFFF", stroke="#1F4E79", sw=1.5, rx=8))
svg.append(text(W/2, 50, "CRM 平台全业务流程图", size=26, color=C_TITLE, bold=True))
svg.append(text(W/2, 70, "五大业务主线 ｜ 客户资产贯穿 ｜ 支撑层赋能 ｜ 合同到期闭环回环", size=12, color=C_SUB))

# ===== 支撑层(顶部贯穿带) =====
sup_y = 96
svg.append(rect(40, sup_y, W-80, 72, COLORS["support"]["light"], stroke=COLORS["support"]["main"], sw=1.2, rx=8))
svg.append(text(60, sup_y+24, "支撑层", size=12, color=COLORS["support"]["dark"], bold=True))
# 工作台
svg.append(rect(220, sup_y+12, 640, 48, "#FFFFFF", stroke=COLORS["support"]["main"], sw=1, rx=6))
svg.append(text(240, sup_y+30, "工作台", size=12, color=COLORS["support"]["dark"], bold=True, anchor="start"))
svg.append(text(240, sup_y+50, "待办聚合 ｜ 日程安排 ｜ 数据看板 ｜ 快捷入口（聚合各环节待办与提醒）", size=10, color=C_SUB, anchor="start"))
# 系统配置
svg.append(rect(920, sup_y+12, 840, 48, "#FFFFFF", stroke=COLORS["support"]["main"], sw=1, rx=6))
svg.append(text(940, sup_y+30, "系统配置", size=12, color=COLORS["support"]["dark"], bold=True, anchor="start"))
svg.append(text(940, sup_y+50, "爬虫配置 ｜ 数据字典 ｜ 分配规则 ｜ 页面字段编排（为全系统提供可配置基础能力）", size=10, color=C_SUB, anchor="start"))

# 支撑层向下虚线箭头(指向主流程)
svg.append(f'<line x1="{W/2}" y1="{sup_y+72}" x2="{W/2}" y2="{sup_y+88}" stroke="{COLORS["support"]["main"]}" stroke-width="1.5" stroke-dasharray="4,3"/>')
svg.append(text(W/2+8, sup_y+84, "赋能", size=9, color=COLORS["support"]["dark"], anchor="start"))

# ===== 客户管理贯穿柱(左侧) =====
cust_x = 40
cust_y = 188
cust_w = 150
cust_h = 836
c = COLORS["customer"]
svg.append(rect(cust_x, cust_y, cust_w, cust_h, "#FFFFFF", stroke=c["main"], sw=2, rx=10))
svg.append(f'<rect x="{cust_x}" y="{cust_y}" width="{cust_w}" height="44" fill="{c["main"]}" rx="10"/>')
svg.append(f'<rect x="{cust_x}" y="{cust_y+26}" width="{cust_w}" height="18" fill="{c["main"]}"/>')
svg.append(text(cust_x + cust_w/2, cust_y + 28, "客户管理", size=16, color="#FFFFFF", bold=True))
svg.append(text(cust_x + cust_w/2, cust_y + 48, "核心资产·贯穿全程", size=9.5, color="#FFFFFF"))

cust_items = [
    ("客户档案", "增删改·多层级关联"),
    ("客户状态", "潜在→成交→流失"),
    ("拜访计划", "录入·提醒·记录"),
    ("离职交接", "资源一键转移"),
    ("客户全景", "收支·票据·服务"),
]
iy = cust_y + 70
for name, desc in cust_items:
    svg.append(rect(cust_x+10, iy, cust_w-20, 52, c["light"], rx=6))
    svg.append(text(cust_x + cust_w/2, iy+20, name, size=11, color=c["dark"], bold=True))
    svg.append(text(cust_x + cust_w/2, iy+38, desc, size=8.5, color=C_SUB))
    iy += 60

# 客户管理贯穿说明
svg.append(text(cust_x + cust_w/2, cust_y + cust_h - 20, "↑↓ 贯穿全流程", size=10, color=c["dark"], bold=True))
svg.append(text(cust_x + cust_w/2, cust_y + cust_h - 6, "每个环节均关联客户", size=8.5, color=C_SUB))

# ===== 主流程 5 列 =====
mx = 210       # 主流程起始 x
gap = 22       # 列间距
col_w = 306    # 列宽(5列: 306*5 + 22*4 = 1622, 210+1622=1832 略超,调整)
col_w = 300
# 5列总宽 = 300*5 + 22*4 = 1588, 起始210, 结束1798, 画布1820, OK

stages = [
    {
        "key": "clue",
        "title": "① 线索收集",
        "subtitle": "多源统一接入",
        "actions": [
            "爬虫抓取招投标平台",
            "合同到期自动触发",
            "竞对到期自动触发",
            "市场人员手工录入",
            "爬虫线索人工审核",
            "统一公海池·唯一ID",
        ],
        "pages": ["爬虫配置", "爬虫线索审核", "线索列表", "公海池"]
    },
    {
        "key": "assign",
        "title": "② 商机分配",
        "subtitle": "规则+人工+裁决",
        "actions": [
            "自动分配规则匹配",
            "  (地域/来源/等级)",
            "手动分配指定人员",
            "冲突登记与裁决",
            "公海回收·重新认领",
            "商机分级管理",
        ],
        "pages": ["待分配商机", "分配规则", "认领冲突处理", "公海池"]
    },
    {
        "key": "opportunity",
        "title": "③ 商机跟进",
        "subtitle": "漏斗闭环管理",
        "actions": [
            "漏斗阶段流转",
            "甲方需求结构化录入",
            "跟进节点自动提醒",
            "逾期预警·需求变更同步",
            "项目成本测算审核",
            "复盘分析记录",
        ],
        "pages": ["商机列表", "商机详情", "公海池"]
    },
    {
        "key": "bidding",
        "title": "④ 招投标",
        "subtitle": "立项→开标→复盘",
        "actions": [
            "商机一键转立项(带数据)",
            "招标文件收集·智能解读",
            "标书制作分工·多版本",
            "用印申请·费用管理",
            "开标结果·竞对信息收集",
            "未中标归因·复盘·转交付",
        ],
        "pages": ["招投标列表", "立项分配", "企业资信库", "标书材料库", "招投标费用"]
    },
    {
        "key": "contract",
        "title": "⑤ 合同管理",
        "subtitle": "起拟→审批→归档",
        "actions": [
            "合同起拟(批量/模板)",
            "标准审批·法务审核",
            "框架/子合同关联",
            "补充协议自动累加",
            "续签/顺延·到期提醒",
            "履约监控·档案归档",
        ],
        "pages": ["收入合同管理", "合同审批", "无合同报备", "档案归档", "合同全景"]
    },
]

col_y = 188
col_h = 560

stage_centers = []
for i, st in enumerate(stages):
    sx = mx + i * (col_w + gap)
    svg.append(stage_column(sx, col_y, col_w, col_h, st["key"], st["title"], st["subtitle"], st["actions"], st["pages"]))
    stage_centers.append((sx, sx + col_w, sx + col_w/2))

# ===== 列间流转箭头 =====
for i in range(len(stages) - 1):
    x1 = stage_centers[i][1]   # 右边
    x2 = stage_centers[i+1][0] # 左边
    y = col_y + col_h/2
    svg.append(arrow(x1 + 2, y, x2 - 2, y, color=COLORS[stages[i]["key"]]["main"], sw=3))

# ===== 中标转交付 标注 (招投标→合同 之间特殊标注) =====
mid_x = (stage_centers[3][1] + stage_centers[4][0]) / 2
svg.append(text(mid_x, col_y + col_h/2 - 14, "中标", size=9, color=COLORS["bidding"]["dark"], bold=True))
svg.append(text(mid_x, col_y + col_h/2 + 20, "转交付", size=9, color=COLORS["bidding"]["dark"], bold=True))

# ===== 合同到期闭环回环 =====
loop_y_start = col_y + col_h  # 主流程底部
loop_y = loop_y_start + 60
# 从合同列底部向下，再向左，回到线索列底部
contract_cx = stage_centers[4][2]
clue_cx = stage_centers[0][2]

loop_path = (
    f'<path d="M {contract_cx} {loop_y_start} '
    f'L {contract_cx} {loop_y} '
    f'Q {contract_cx} {loop_y+20}, {contract_cx-20} {loop_y+20} '
    f'L {clue_cx+20} {loop_y+20} '
    f'Q {clue_cx} {loop_y+20}, {clue_cx} {loop_y} '
    f'L {clue_cx} {loop_y_start}" '
    f'fill="none" stroke="{COLORS["contract"]["main"]}" stroke-width="3" stroke-dasharray="8,4" '
    f'marker-end="url(#arrLoop)" stroke-linecap="round"/>'
)
svg.append(loop_path)
# 闭环标签
svg.append(rect(W/2 - 160, loop_y + 6, 320, 28, "#FFF2CC", stroke=COLORS["contract"]["main"], sw=1.2, rx=14))
svg.append(text(W/2, loop_y + 25, "合同到期前自动触发新商机线索 → 回到① 形成业务飞轮闭环", size=11, color=COLORS["contract"]["dark"], bold=True))

# ===== 客户管理 ↔ 主流程 关联虚线（顶部+底部各一条，体现贯穿）=====
svg.append(f'<line x1="{cust_x+cust_w+2}" y1="{col_y+30}" x2="{stage_centers[0][0]}" y2="{col_y+30}" '
           f'stroke="{COLORS["customer"]["main"]}" stroke-width="1.5" stroke-dasharray="4,3" opacity="0.7"/>')
svg.append(text(cust_x + cust_w + (stage_centers[0][0]-cust_x-cust_w)/2, col_y+24, "关联", size=9, color=COLORS["customer"]["dark"], bold=True))
svg.append(f'<line x1="{cust_x+cust_w+2}" y1="{col_y+col_h-30}" x2="{stage_centers[-1][1]}" y2="{col_y+col_h-30}" '
           f'stroke="{COLORS["customer"]["main"]}" stroke-width="1.5" stroke-dasharray="4,3" opacity="0.7"/>')
svg.append(text((cust_x+cust_w + stage_centers[-1][1])/2, col_y+col_h-24, "客户资产贯穿全流程", size=9, color=COLORS["customer"]["dark"], bold=True))

# ===== 底部图例与说明 =====
leg_y = loop_y + 60
svg.append(rect(40, leg_y, W-80, 110, "#FFFFFF", stroke="#D0D0D0", sw=1, rx=8))
svg.append(text(60, leg_y+22, "图例说明", size=12, color=C_TITLE, bold=True, anchor="start"))

legends = [
    (COLORS["clue"]["main"], "①线索收集"),
    (COLORS["assign"]["main"], "②商机分配"),
    (COLORS["opportunity"]["main"], "③商机跟进"),
    (COLORS["bidding"]["main"], "④招投标"),
    (COLORS["contract"]["main"], "⑤合同管理"),
    (COLORS["customer"]["main"], "客户管理(贯穿)"),
    (COLORS["support"]["main"], "支撑层"),
]
lx = 60
for color, label in legends:
    svg.append(rect(lx, leg_y+34, 16, 16, color, rx=3))
    svg.append(text(lx+22, leg_y+47, label, size=10, color=C_TEXT, anchor="start"))
    lx += 150

# 流转说明
notes = [
    "主流程：线索收集 → 商机分配 → 商机跟进 → 招投标 → 合同管理（赢单转交付→合同签订）",
    "闭环回环：合同到期前自动触发新线索，回到线索收集，形成「线索-商机-招投标-合同」业务飞轮",
    "客户贯穿：客户管理作为核心资产，贯穿全流程，每个环节均关联客户档案与全景数据",
    "支撑赋能：工作台聚合待办与提醒，系统配置提供爬虫/字典/分配规则等可配置基础能力",
]
ny = leg_y + 64
for note in notes:
    svg.append(text(60, ny, "● " + note, size=9.5, color=C_SUB, anchor="start"))
    ny += 14

svg.append('</svg>')

out_path = r'F:\临时文件\CRM平台全业务流程图.svg'
with open(out_path, 'w', encoding='utf-8') as f:
    f.write("\n".join(svg))

print(f'流程图已生成: {out_path}')
print(f'文件大小: {os.path.getsize(out_path)/1024:.1f} KB')
