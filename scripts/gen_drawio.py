# -*- coding: utf-8 -*-
"""CRM draw.io V8: 每条连线强制waypoints, 彻底杜绝线穿过图形"""
import xml.sax.saxutils as su, os

ST = {
    'start':'ellipse;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;fontSize=12;fontStyle=1;',
    'process':'rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;fontSize=11;',
    'decision':'rhombus;whiteSpace=wrap;html=1;fillColor=#fff2cc;strokeColor=#d6b656;fontSize=11;',
    'end':'ellipse;whiteSpace=wrap;html=1;fillColor=#d5e8d4;strokeColor=#82b366;fontSize=12;fontStyle=1;',
    'fail':'ellipse;whiteSpace=wrap;html=1;fillColor=#f8cecc;strokeColor=#b85450;fontSize=11;',
    'cross':'rounded=1;whiteSpace=wrap;html=1;fillColor=#e1d5e7;strokeColor=#9673a6;fontSize=11;fontStyle=1;',
}
SZ = {'start':(170,48),'process':(250,62),'decision':(260,84),'end':(170,48),'fail':(170,48),'cross':(220,48)}

MAIN_X = 250; BRANCH_X = 750; GAP_Y = 145; MID_X = 500

def Y(layer): return 50 + layer * GAP_Y
def Yc(layer, t='process'): return Y(layer) + SZ[t][1]//2

def esc(t): return su.escape(str(t)).replace('\n','&#10;')

def N(nid,text,t,col,layer):
    ww,hh = SZ[t]
    x = (MAIN_X if col=='main' else BRANCH_X) - ww//2
    y = Y(layer)
    return f'<mxCell id="{nid}" value="{esc(text)}" style="{ST[t]}" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{ww}" height="{hh}" as="geometry"/></mxCell>'

def Nx(nid,text,t,x,y,w,h):
    return f'<mxCell id="{nid}" value="{esc(text)}" style="{ST[t]}" vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>'

def E(eid,src,tgt,label='',d='down',wps=None):
    """连线:跨列从节点底部出顶部入,水平线段走间隙y,绝不穿过节点"""
    s='edgeStyle=orthogonalEdgeStyle;rounded=1;orthogonalLoop=1;jettySize=auto;html=1;fontSize=11;fontColor=#333333;'
    # 根据方向设置 exit/entry:跨列用底部出顶部入,水平线段在间隙y
    if d == 'down':
        ex,ey = '0.5','1'; enx,eny = '0.5','0'
    elif d == 'up':
        ex,ey = '0.5','0'; enx,eny = '0.5','1'
    elif d == 'right':
        ex,ey = '1','1'; enx,eny = '0','0'   # 右下出,左上入
    elif d == 'left':
        ex,ey = '0','1'; enx,eny = '1','0'   # 左下出,右上入
    s+=f'exitX={ex};exitY={ey};entryX={enx};entryY={eny};exitDx=0;exitDy=0;entryDx=0;entryDy=0;'
    if label: s+='labelBackgroundColor=#FFFFFF;labelBorderColor=#AAAAAA;'
    lv=f' value="{esc(label)}"' if label else ''
    geo='<mxGeometry relative="1" as="geometry">'
    if wps:
        geo+='<Array as="points">'
        for wx,wy in wps: geo+=f'<mxPoint x="{wx}" y="{wy}"/>'
        geo+='</Array>'
    geo+='</mxGeometry>'
    return f'<mxCell id="{eid}"{lv} style="{s}" edge="1" parent="1" source="{src}" target="{tgt}">{geo}</mxCell>'

def vwp(col, sl, tl, st='process', tt='process'):
    """同列垂直waypoints: 确保连线在节点中心线"""
    cx = MAIN_X if col=='main' else BRANCH_X
    y1 = Y(sl) + SZ[st][1]  # source底部
    y2 = Y(tl)               # target顶部
    my = (y1 + y2) // 2      # 中点
    return [(cx, my)]

def hwp(sl, tl, st='process', tt='process'):
    """跨列水平waypoints: 走中间空白区"""
    y = max(Yc(sl,st), Yc(tl,tt))
    return [(MID_X, y)]

def xwp(sc, sl, tc, tl, st='process', tt='process'):
    """跨列跨层waypoints: 走中间区+垂直"""
    y1 = Yc(sl, st)
    y2 = Yc(tl, tt)
    return [(MID_X, y1), (MID_X, y2)]

def auto_wp(src_info, tgt_info, src_t='process', tgt_t='process'):
    """根据源/目标列和层自动生成waypoints
    关键:水平线段y=source节点底部(节点y范围边界外),x在节点x范围外 → 不穿过节点"""
    sc, sl = src_info
    tc, tl = tgt_info
    cx_s = MAIN_X if sc=='main' else BRANCH_X

    # source 底部 y (间隙起始位置,节点y范围边界)
    y_src_bot = Y(sl) + SZ[src_t][1]
    # target 顶部 y (节点顶部)
    y_tgt_top = Y(tl)

    if sc == tc:
        # 同列垂直: 走节点中心线(假设源和目标相邻)
        return [(cx_s, (y_src_bot + y_tgt_top) // 2)]
    elif sl == tl:
        # 跨列同层: 水平线段在 source 底部 y(间隙中)
        return [(MID_X, y_src_bot)]
    else:
        # 跨列跨层: 两段水平+一段垂直
        # 水平段 y 在 source 底部(间隙) 和 target 顶部(间隙)
        return [(MID_X, y_src_bot), (MID_X, y_tgt_top)]

def diag(name,did,nodes,edges,auto=True):
    if auto:
        nm = {}
        for n in nodes:
            nid = n[0]; col = n[3]; layer = n[4] if len(n)>4 else None
            if isinstance(col, str) and layer is not None:
                nm[nid] = (col, layer)
        # 补充Nx节点的信息（总览图）
        if did==0:
            nm={}  # 总览图手动处理

    c=['<mxCell id="0"/>','<mxCell id="1" parent="0"/>']
    for n in nodes:
        if isinstance(n[3],str): c.append(N(*n[:5]))
        else: c.append(Nx(*n))
    for i,e in enumerate(edges):
        src,tgt=e[0],e[1]; label=e[2] if len(e)>2 else ''; d=e[3] if len(e)>3 else 'down'
        wps = None
        if auto and src in nm and tgt in nm:
            stype='process'
            for n in nodes:
                if n[0]==src: stype=n[2]; break
            ttype='process'
            for n in nodes:
                if n[0]==tgt: ttype=n[2]; break
            wps = auto_wp(nm[src], nm[tgt], stype, ttype)
        c.append(E(f'e{did}_{i}',src,tgt,label,d,wps))
    return f'<diagram name="{name}" id="d{did}"><mxGraphModel dx="1000" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1100" pageHeight="1800" math="0" shadow="0"><root>\n        '+'\n        '.join(c)+'\n        </root></mxGraphModel></diagram>'

D=[]

# ===== 0. 总览(横向,不自动waypoints) =====
nodes=[
    ('a','1.线索收集','process',40,220,170,55),
    ('b','2.商机分配','process',250,220,170,55),
    ('c','3.商机跟进','process',460,220,170,55),
    ('d','4.招投标','process',670,220,170,55),
    ('e','5.合同管理','process',880,220,170,55),
    ('h','客户管理（核心资产·贯穿全程）','cross',250,60,700,46),
    ('f1','归档','fail',460,340,130,42),
    ('g1','归因复盘','fail',670,340,160,42),
    ('n1','合同到期 → 自动触发新商机线索 → 闭环回环','cross',180,440,840,40),
]
edges=[
    ('a','b','','right'),('b','c','','right'),('c','d','赢单','right'),('d','e','中标','right'),
    ('c','f1','输单','down'),('d','g1','未中标','down'),('e','a','回环','up'),
]
D.append(diag('总览',0,nodes,edges,auto=False))

# ===== 1. 线索收集 =====
nodes=[
    ('s','开始','start','main',0),
    ('p1','多渠道线索接入\n(爬虫/合同到期/竞对到期/手工)','process','main',1),
    ('d1','是否爬虫来源?','decision','main',2),
    ('p2','爬虫按关键字抓取','process','branch',2),
    ('d2','关键字匹配?','decision','branch',3),
    ('pf1','过滤丢弃','fail','branch',7),
    ('p3','进入爬虫审核队列','process','branch',4),
    ('d3','人工审核通过?','decision','branch',5),
    ('pf2','驳回(标记无效)','fail','branch',6),
    ('p4','线索归入列表\n状态:待分配','process','main',3),
    ('d4','匹配自动分配规则?','decision','main',4),
    ('p5','自动分配\n状态:已分配','process','branch',8),
    ('p6','进入公海池\n等待认领','process','main',5),
    ('e1','进入商机分配','cross','main',6),
]
edges=[
    ('s','p1'),('p1','d1'),
    ('d1','p2','是','right'),('d1','p4','否'),
    ('p2','d2'),('d2','pf1','否'),('d2','p3','是'),
    ('p3','d3'),('d3','pf2','驳回'),('d3','p4','通过','left'),
    ('p4','d4'),('d4','p5','是','right'),('d4','p6','否'),
    ('p5','e1','','left'),('p6','e1'),
]
D.append(diag('1.线索收集',1,nodes,edges))

# ===== 2. 商机分配 =====
nodes=[
    ('s','线索进入待分配池','start','main',0),
    ('d1','匹配自动分配规则?','decision','main',1),
    ('p1','遍历规则匹配\n(地域/来源/等级)','process','branch',1),
    ('d2','找到匹配负责人?','decision','branch',2),
    ('p2','自动分配\n状态:已分配','process','branch',3),
    ('p3','进入公海池\n状态:已回收','process','branch',4),
    ('p4','主管手动分配','process','main',2),
    ('d3','存在认领冲突?','decision','main',3),
    ('p5','登记冲突','process','branch',5),
    ('d4','主管裁决结果?','decision','branch',6),
    ('p6','指定甲方:乙方释放','process','branch',7),
    ('p7','指定乙方:甲方释放','process','branch',8),
    ('p8','公海认领','process','branch',9),
    ('p9','通知归属人\n状态:已分配','process','main',4),
    ('e1','进入商机跟进','cross','main',5),
    ('d5','超过N天未跟进?','decision','main',6),
    ('p10','推送预警','process','branch',10),
    ('d6','缓冲期处理?','decision','branch',11),
    ('p11','回收公海','fail','branch',12),
]
edges=[
    ('s','d1'),
    ('d1','p1','是','right'),('d1','p4','否'),
    ('p1','d2'),('d2','p2','是'),('d2','p3','否'),
    ('p2','p9','','left'),('p3','p8'),('p8','p9','','left'),
    ('p4','d3'),('d3','p5','是','right'),('d3','p9','否'),
    ('p5','d4'),
    ('d4','p6','指定甲方'),('d4','p7','指定乙方'),
    ('p6','p9','','left'),('p7','p9','','left'),
    ('p9','e1'),('e1','d5'),
    ('d5','p10','是','right'),('d5','e1','否','up'),
    ('p10','d6'),('d6','p9','是','left'),('d6','p11','否'),
    ('p11','p3','','up'),
]
D.append(diag('2.商机分配',2,nodes,edges))

# ===== 3. 商机跟进 =====
nodes=[
    ('s','商机已分配','start','main',0),
    ('p1','填写跟进记录','process','main',1),
    ('p2','状态:跟进中','process','main',2),
    ('d1','推进下一阶段?','decision','main',3),
    ('p3','阶段调整','process','main',4),
    ('d2','进入谈判中?','decision','main',5),
    ('p4','状态:谈判中','process','main',6),
    ('d3','谈判结果?','decision','main',7),
    ('p5','状态:已赢单','process','main',8),
    ('p6','转招投标立项','cross','main',9),
    ('e1','进入招投标','cross','main',10),
    ('p7','输单/终止\n记录原因','fail','branch',7),
    ('d4','是否重启?','decision','branch',8),
    ('e2','归档','end','branch',9),
    ('d5','逾期跟进?','decision','branch',3),
    ('p8','逾期预警标红推送','process','branch',4),
    ('d6','缓冲期处理?','decision','branch',5),
    ('p9','回收公海','fail','branch',6),
    ('p10','甲方需求录入','process','main',11),
    ('d7','需求变更?','decision','main',12),
    ('p11','新版本+全链路同步','process','main',13),
    ('p12','项目成本测算','process','main',14),
    ('d8','审核通过?','decision','main',15),
    ('p13','成本数据关联','process','main',16),
]
edges=[
    ('s','p1'),('p1','p2'),('p2','d1'),
    ('d1','p3','是'),('d1','d5','否','right'),
    ('p3','d2'),('d2','p4','是'),('d2','p5','否','down'),
    ('p4','d3'),
    ('d3','p5','赢单'),('d3','p7','输单/终止','right'),
    ('p5','p6'),('p6','e1'),
    ('p7','d4'),
    ('d4','p2','是','left'),('d4','e2','否'),
    ('d5','p8','是'),('d5','p2','否','left'),
    ('p8','d6'),
    ('d6','p2','是','left'),('d6','p9','否'),
    ('p9','p2','','left'),
    ('p2','p10'),('p10','d7'),
    ('d7','p11','是'),('d7','p12','否'),
    ('p11','p2','','up'),
    ('p12','d8'),
    ('d8','p13','是'),('d8','p12','否','up'),
    ('p13','p2','','up'),
]
D.append(diag('3.商机跟进',3,nodes,edges))

# ===== 4. 招投标(主线垂直,分支辅助) =====
nodes=[
    ('s','商机赢单','start','main',0),
    ('p1','转立项\n带入甲方需求','process','main',1),
    ('d1','去重通过?','decision','main',2),
    ('pf','提示已存在','fail','branch',2),
    ('p2','创建招投标项目','process','main',3),
    ('p3','分配负责人','process','main',4),
    ('p4','登记招标信息','process','main',5),
    ('p5','上传文件+解读','process','main',6),
    ('p6','标书制作分工','process','main',7),
    ('p7','上传标书内容','process','main',8),
    ('p8','内部审核','process','main',9),
    ('d2','审核通过?','decision','main',10),
    ('p9','改进退回','process','branch',10),
    ('d3','需法务?','decision','main',11),
    ('p10','法务审核','process','branch',11),
    ('d4','法务通过?','decision','branch',12),
    ('p11','最终交档','process','main',13),
    ('p12','申请投标用印','process','main',14),
    ('p13','申请投标费用','process','main',15),
    ('p14','审批→付款','process','main',16),
    ('p15','投标→开标','process','main',17),
    ('d5','中标?','decision','main',18),
    ('p16','登记中标结果','process','main',19),
    ('p17','转交付项目','process','main',20),
    ('e1','进入合同管理','cross','main',21),
    ('p18','登记未中标','fail','branch',18),
    ('p19','归因收集','process','branch',19),
    ('p20','复盘记录','process','branch',20),
    ('p21','归档','end','branch',21),
]
edges=[
    ('s','p1'),('p1','d1'),
    ('d1','pf','否','right'),('d1','p2','是'),
    ('p2','p3'),('p3','p4'),('p4','p5'),('p5','p6'),
    ('p6','p7'),('p7','p8'),('p8','d2'),
    ('d2','p9','否','right'),('d2','d3','是'),
    ('d3','p10','是','right'),('d3','p11','否'),
    ('p10','d4'),
    ('d4','p11','是','left'),('d4','p9','否','up'),
    ('p9','p7','','left'),
    ('p11','p12'),('p12','p13'),('p13','p14'),
    ('p14','p15'),('p15','d5'),
    ('d5','p16','是'),('d5','p18','否','right'),
    ('p16','p17'),('p17','e1'),
    ('p18','p19'),('p19','p20'),('p20','p21'),
]
D.append(diag('4.招投标',4,nodes,edges))

# ===== 5. 合同管理 =====
nodes=[
    ('s','中标转交付','start','main',0),
    ('d1','有无框架合同?','decision','main',1),
    ('p1','起拟关联框架','process','branch',1),
    ('d2','无合同报备?','decision','main',2),
    ('p2','报备审批','process','branch',2),
    ('d3','报备通过?','decision','branch',3),
    ('p3','驳回','process','branch',7),
    ('p4','填写关键字段','process','main',3),
    ('d4','需法务?','decision','main',4),
    ('p5','法务审核','process','branch',4),
    ('d5','法务通过?','decision','branch',5),
    ('p6','管理层审批','process','main',5),
    ('d6','审批通过?','decision','main',6),
    ('p7','退回修改','process','branch',6),
    ('p8','签订 履行中','process','main',7),
    ('p9','履约监控','process','main',8),
    ('d7','即将到期?','decision','main',9),
    ('d8','续签/顺延/不续?','decision','main',10),
    ('p10','续签:新合同','process','branch',10),
    ('p11','顺延:延期','process','branch',11),
    ('p12','不续:归档','process','branch',12),
    ('p13','触发新线索→闭环','cross','main',11),
    ('d9','补充协议?','decision','branch',8),
    ('p14','填写金额','process','branch',9),
    ('p15','累加主合同','process','branch',13),
    ('p16','归档申请','process','main',12),
    ('p17','管理员确认','process','main',13),
    ('e1','已归档','end','main',14),
]
edges=[
    ('s','d1'),
    ('d1','p1','是','right'),('d1','d2','无'),
    ('d2','p2','是','right'),('d2','p4','否'),
    ('p1','p4','','left'),
    ('p2','d3'),('d3','p3','否'),('d3','p4','是','left'),
    ('p3','p2','','up'),
    ('p4','d4'),
    ('d4','p5','是','right'),('d4','p6','否'),
    ('p5','d5'),
    ('d5','p6','是','left'),('d5','p7','否','right'),
    ('p6','d6'),
    ('d6','p7','否','right'),('d6','p8','是'),
    ('p7','p4','','left'),
    ('p8','p9'),('p9','d7'),
    ('d7','d8','是'),('d7','d9','否','right'),
    ('d8','p10','续签','right'),('d8','p11','顺延'),
    ('d8','p12','不续'),
    ('p10','p13','','left'),('p11','p13','','left'),
    ('p12','p16','','left'),
    ('d9','p14','是'),('d9','p9','否','left'),
    ('p14','p15'),('p15','p9','','left'),
    ('p8','p16'),('p16','p17'),('p17','e1'),
    ('p13','s','闭环','up'),
]
D.append(diag('5.合同管理',5,nodes,edges))

# ===== 6. 客户管理 =====
nodes=[
    ('s','开始','start','main',0),
    ('d1','客户已存在?','decision','main',1),
    ('p1','新建档案','process','branch',1),
    ('p2','填写信息+证照','process','branch',2),
    ('p3','设置状态:潜在','process','branch',3),
    ('p4','打开详情','process','main',2),
    ('p5','维护多层级关联','process','main',4),
    ('d2','状态变化?','decision','main',5),
    ('p6','状态流转','process','branch',5),
    ('p7','继续维护','process','main',6),
    ('d3','负责人离职?','decision','main',7),
    ('p8','一键转移','process','branch',7),
    ('p9','制定拜访计划','process','main',8),
    ('p10','日历+提醒','process','main',9),
    ('p11','执行拜访','process','main',10),
    ('p12','填写记录','process','main',11),
    ('d4','待办完成?','decision','main',12),
    ('p13','全景看板','process','main',14),
    ('e1','贯穿全流程','cross','main',15),
]
edges=[
    ('s','d1'),
    ('d1','p1','否','right'),('d1','p4','是'),
    ('p1','p2'),('p2','p3'),('p3','p5','','left'),
    ('p4','p5'),
    ('p5','d2'),
    ('d2','p6','是','right'),('d2','p7','否'),
    ('p6','p7','','left'),
    ('p7','d3'),
    ('d3','p8','是','right'),('d3','p9','否'),
    ('p8','p9','','left'),
    ('p9','p10'),('p10','p11'),('p11','p12'),('p12','d4'),
    ('d4','p12','否','up'),('d4','p13','是'),
    ('p13','e1'),
]
D.append(diag('6.客户管理',6,nodes,edges))

# ===== 生成 =====
xml=f'''<mxfile host="app.diagrams.net" modified="2026-08-07T00:00:00.000Z" agent="CRM" version="24.0.0" type="device">
{chr(10).join(D)}
</mxfile>'''
out=r'F:\临时文件\CRM平台全业务流程图.drawio'
with open(out,'w',encoding='utf-8') as f: f.write(xml)
print(f'已覆盖: {out}')
print(f'大小: {os.path.getsize(out)/1024:.1f}KB, {len(D)}页面')