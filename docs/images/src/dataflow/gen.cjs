/**
 * 数据流图生成器：按网格坐标描述节点、按通道自动走线，输出 draw.io XML 并渲染 PNG。
 * 连线只走节点之间的空隙通道，生成后逐段检测是否穿过非端点节点，有则报错退出。
 * 用法：node gen.cjs <spec 文件名>
 */
const fs = require('fs')
const path = require('path')

const CW = 190
const RH = 66
const GX = 120
/** 行间距：默认 104，分页可用 spec.gapY 收紧（连线少的表格式页面） */
let GY = 104
const X0 = 150
const Y0 = 220
const STEP = 9
const MAX_TRACK = 4

const KIND = {
  entity: 'fillColor=#dae8fc;strokeColor=#6c8ebf;',
  action: 'fillColor=#d5e8d4;strokeColor=#82b366;',
  approval: 'fillColor=#fff2cc;strokeColor=#d6b656;',
  state: 'fillColor=#e1d5e7;strokeColor=#9673a6;',
  rule: 'fillColor=#ffe6cc;strokeColor=#d79b00;',
  outer: 'fillColor=#f5f5f5;strokeColor=#666666;dashed=1;',
  header: 'fillColor=#e8edf3;strokeColor=#8a99ad;fontStyle=1;fontSize=13;',
  yes: 'fillColor=#d5e8d4;strokeColor=#82b366;fontStyle=1;',
  cond: 'fillColor=#fff2cc;strokeColor=#d6b656;fontStyle=1;',
  none: 'fillColor=#ffffff;strokeColor=#d5d8dc;fontColor=#a0a6ad;dashed=1;'
}
const KIND_LABEL = {
  entity: '业务数据 / 单据',
  action: '业务操作',
  approval: '审批节点',
  state: '状态 / 结果',
  rule: '系统规则 / 配置',
  outer: '其他模块'
}
const EDGE = {
  flow: 'strokeColor=#333333;',
  write: 'strokeColor=#1f6fd1;dashed=1;',
  money: 'strokeColor=#c0392b;strokeWidth=2;',
  trigger: 'strokeColor=#d79b00;dashed=1;'
}
const EDGE_LABEL = {
  flow: '业务流转',
  write: '回写 / 派生 / 引用',
  money: '金额流转',
  trigger: '规则触发'
}

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '&lt;br&gt;')

/** 合并输出时当前分图的纵向偏移与 id 前缀（保证多张图拼在一张画布上 id 不重复） */
let OY = 0
let P = ''

const colX = (c) => X0 + c * (CW + GX)
const rowY = (r) => OY + Y0 + r * (RH + GY)
const EDGE_BASE = 'edgeStyle=none;rounded=1;html=1;endArrow=block;endFill=1;fontSize=11;labelBackgroundColor=#ffffff;'

function layoutNodes(spec) {
  const nodes = new Map()
  for (const [id, label, c, r, kind = 'entity'] of spec.nodes) {
    if (nodes.has(id)) throw new Error(`节点 id 重复：${id}`)
    if (!KIND[kind]) throw new Error(`节点类型未知：${id} ${kind}`)
    for (const n of nodes.values())
      if (n.c === c && n.r === r) throw new Error(`网格位置冲突：${id} 与 ${n.id}`)
    nodes.set(id, { id, label, c, r, kind, x: colX(c), y: rowY(r) })
  }
  return nodes
}

function routeEdges(spec, nodes) {
  // 通道轨道分配：同一通道内每条线占独立轨道，避免平行线重叠
  const used = {}
  const track = (key) => {
    used[key] = (used[key] || 0) + 1
    const k = used[key] - 1
    if (k > MAX_TRACK * 2) throw new Error(`通道 ${key} 线太多`)
    return k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * STEP
  }
  // 节点各边的端口分配，多条线进出同一边时错开
  const ports = {}
  const FR = [0.5, 0.3, 0.7, 0.15, 0.85, 0.4, 0.6]
  const port = (n, side) => {
    const key = `${n.id}:${side}`
    ports[key] = (ports[key] || 0) + 1
    const f = FR[(ports[key] - 1) % FR.length]
    if (side === 'top') return { x: n.x + CW * f, y: n.y, fx: f, fy: 0 }
    if (side === 'bottom') return { x: n.x + CW * f, y: n.y + RH, fx: f, fy: 1 }
    if (side === 'left') return { x: n.x, y: n.y + RH * f, fx: 0, fy: f }
    return { x: n.x + CW, y: n.y + RH * f, fx: 1, fy: f }
  }
  const hCh = (r) => rowY(r) - GY / 2
  const vCh = (c) => colX(c) - GX / 2

  const edges = []
  for (const [from, to, label = '', type = 'flow'] of spec.edges) {
    const a = nodes.get(from)
    const b = nodes.get(to)
    if (!a || !b) throw new Error(`连线端点不存在：${from} -> ${to}`)
    if (!EDGE[type]) throw new Error(`连线类型未知：${from} -> ${to} ${type}`)
    let p1
    let p2
    const pts = []
    if (a.r === b.r && Math.abs(a.c - b.c) === 1) {
      const right = b.c > a.c
      p1 = port(a, right ? 'right' : 'left')
      port(b, right ? 'left' : 'right')
      p2 = { x: right ? b.x : b.x + CW, y: p1.y, fx: right ? 0 : 1, fy: (p1.y - b.y) / RH }
    } else if (a.c === b.c && Math.abs(a.r - b.r) === 1) {
      const down = b.r > a.r
      p1 = port(a, down ? 'bottom' : 'top')
      port(b, down ? 'top' : 'bottom')
      p2 = { x: p1.x, y: down ? b.y : b.y + RH, fx: (p1.x - b.x) / CW, fy: down ? 0 : 1 }
    } else if (a.r === b.r) {
      p1 = port(a, 'bottom')
      p2 = port(b, 'bottom')
      const y = hCh(a.r + 1) + track(`h${a.r + 1}`)
      pts.push([p1.x, y], [p2.x, y])
    } else if (a.c === b.c) {
      p1 = port(a, 'right')
      p2 = port(b, 'right')
      const x = vCh(a.c + 1) + track(`v${a.c + 1}`)
      pts.push([x, p1.y], [x, p2.y])
    } else {
      const down = b.r > a.r
      const rightward = b.c > a.c
      p1 = port(a, down ? 'bottom' : 'top')
      p2 = port(b, rightward ? 'left' : 'right')
      const hr = down ? a.r + 1 : a.r
      const vc = rightward ? b.c : b.c + 1
      const y = hCh(hr) + track(`h${hr}`)
      const x = vCh(vc) + track(`v${vc}`)
      pts.push([p1.x, y], [x, y], [x, p2.y])
    }
    edges.push({ from, to, label, type, p1, p2, pts })
  }
  return edges
}

/** 逐段检测：任一线段穿过非端点节点即视为布局失败 */
function checkCrossing(nodes, edges) {
  const bad = []
  for (const e of edges) {
    const seg = [[e.p1.x, e.p1.y], ...e.pts, [e.p2.x, e.p2.y]]
    for (let i = 0; i < seg.length - 1; i++) {
      const [x1, y1] = seg[i]
      const [x2, y2] = seg[i + 1]
      if (x1 !== x2 && y1 !== y2) bad.push(`${e.from}->${e.to} 存在斜线段`)
      for (const n of nodes.values()) {
        if (n.id === e.from || n.id === e.to) continue
        const hit =
          Math.max(x1, x2) > n.x &&
          Math.min(x1, x2) < n.x + CW &&
          Math.max(y1, y2) > n.y &&
          Math.min(y1, y2) < n.y + RH
        if (hit) bad.push(`${e.from}->${e.to} 穿过 ${n.id}`)
      }
    }
  }
  if (bad.length) throw new Error(`连线穿过图形：\n${bad.join('\n')}`)
}

function build(spec) {
  GY = spec.gapY || 104
  const nodes = layoutNodes(spec)
  const edges = routeEdges(spec, nodes)
  checkCrossing(nodes, edges)

  const cols = Math.max(...[...nodes.values()].map((n) => n.c)) + 1
  const rows = Math.max(...[...nodes.values()].map((n) => n.r)) + 1
  const W = Math.max(colX(cols) + 40, 2050)
  const H = rowY(rows) + 40
  const cells = []
  let seq = 0
  const id = () => `${P}c${++seq}`
  const vertex = (value, style, x, y, w, h) =>
    cells.push(
      `<mxCell id="${id()}" value="${esc(value)}" style="${style}" vertex="1" parent="1"><mxGeometry x="${Math.round(x)}" y="${Math.round(y)}" width="${Math.round(w)}" height="${Math.round(h)}" as="geometry"/></mxCell>`
    )
  const freeEdge = (style, x1, y1, x2, y2) =>
    cells.push(
      `<mxCell id="${id()}" value="" style="${style}" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="${x1}" y="${y1}" as="sourcePoint"/><mxPoint x="${x2}" y="${y2}" as="targetPoint"/></mxGeometry></mxCell>`
    )

  vertex(spec.title, 'text;html=1;fontSize=24;fontStyle=1;align=left;verticalAlign=middle;', 40, 20, W - 80, 40)
  if (spec.subtitle)
    vertex(
      spec.subtitle,
      'text;html=1;fontSize=13;fontColor=#555555;align=left;verticalAlign=top;whiteSpace=wrap;',
      40,
      62,
      W - 80,
      44
    )

  // 图例：只列本图实际用到的节点类型和连线类型；分页可用 kindLabels 改写文字，没有文字的类型（如表头）不入图例
  const labelOf = (k) => (spec.kindLabels || {})[k] || KIND_LABEL[k]
  const kinds = [...new Set(spec.nodes.map((n) => n[4] || 'entity'))].filter(labelOf)
  const types = [...new Set(spec.edges.map((e) => e[3] || 'flow'))]
  let lx = 40
  const ly = 116
  for (const k of kinds) {
    vertex(labelOf(k), `rounded=1;whiteSpace=wrap;html=1;fontSize=11;${KIND[k]}`, lx, ly, 120, 28)
    lx += 132
  }
  lx += 20
  for (const t of types) {
    freeEdge(EDGE_BASE + EDGE[t], lx, ly + 14, lx + 44, ly + 14)
    vertex(EDGE_LABEL[t], 'text;html=1;fontSize=11;align=left;verticalAlign=middle;', lx + 50, ly, 120, 28)
    lx += 170
  }

  // 泳道背景：标题在左侧表头列，连线不经过表头
  for (const [title, r1, r2, color = '#f7f9fc'] of spec.lanes || []) {
    const y1 = rowY(r1) - GY / 2
    const y2 = rowY(r2) + RH + GY / 2
    vertex('', `rounded=0;html=1;fillColor=${color};strokeColor=#c8d0da;`, 40, y1, W - 80, y2 - y1)
    vertex(
      title,
      'rounded=0;html=1;fillColor=#e8edf3;strokeColor=#c8d0da;fontSize=14;fontStyle=1;horizontal=0;whiteSpace=wrap;',
      40,
      y1,
      44,
      y2 - y1
    )
  }

  for (const n of nodes.values())
    cells.push(
      `<mxCell id="n_${n.id}" value="${esc(n.label)}" style="rounded=1;arcSize=12;whiteSpace=wrap;html=1;fontSize=12;${KIND[n.kind]}" vertex="1" parent="1"><mxGeometry x="${n.x}" y="${n.y}" width="${CW}" height="${RH}" as="geometry"/></mxCell>`
    )
  for (const e of edges) {
    const style =
      EDGE_BASE +
      `exitX=${e.p1.fx.toFixed(3)};exitY=${e.p1.fy.toFixed(3)};exitDx=0;exitDy=0;` +
      `entryX=${e.p2.fx.toFixed(3)};entryY=${e.p2.fy.toFixed(3)};entryDx=0;entryDy=0;` +
      EDGE[e.type]
    const wp = e.pts.length
      ? `<Array as="points">${e.pts.map(([x, y]) => `<mxPoint x="${Math.round(x)}" y="${Math.round(y)}"/>`).join('')}</Array>`
      : ''
    cells.push(
      `<mxCell id="${id()}" value="${esc(e.label)}" style="${style}" edge="1" parent="1" source="n_${e.from}" target="n_${e.to}"><mxGeometry relative="1" as="geometry">${wp}</mxGeometry></mxCell>`
    )
  }
  return `<mxGraphModel dx="${W}" dy="${H}" grid="0" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${W}" pageHeight="${H}" math="0" shadow="0" background="#ffffff"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells.join('')}</root></mxGraphModel>`
}

/** 一个文件多画布：每张分图是 draw.io 里的一个页签，顺序即页签顺序 */
const PAGES = [
  ['overview', '01 总览'],
  ['fee', '02 投标费用流程'],
  ['feeConvert', '03 四类费用转化去向'],
  ['lead', '04 线索与商机'],
  ['bidding', '05 招投标'],
  ['account', '06 往来款'],
  ['contract', '07 收入合同'],
  ['customer', '08 客户']
]
const OUT_FILE = 'F:/临时文件/CRM数据流图.drawio'

/** 逐页调渲染接口验证能出图（只验证，不落盘） */
async function verifyRender(xml) {
  const cfg = path.join(__dirname, '../../../../.claude/skills/diagram-generator/config.json')
  const api =
    (fs.existsSync(cfg) && JSON.parse(fs.readFileSync(cfg, 'utf8')).diagramApiUrl) ||
    'https://draw.axuremart.com'
  const res = await fetch(`${api}/api/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ xml, format: 'png', scale: 1 })
  })
  if (!res.ok) throw new Error(`渲染失败 HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length < 1000 || buf.readUInt32BE(0) !== 0x89504e47) throw new Error('渲染结果不是 PNG')
  return buf
}

async function main() {
  const preview = process.argv[2]
  const diagrams = []
  for (const [name, tab] of PAGES) {
    const spec = require(path.join(__dirname, `${name}.spec.cjs`))
    const xml = build(spec)
    const buf = await verifyRender(xml)
    if (name === preview)
      fs.writeFileSync(path.join(__dirname, '../../../../.claude/agentpm-tmp/preview.png'), buf)
    diagrams.push(`<diagram id="${name}" name="${esc(tab)}">${xml}</diagram>`)
    process.stdout.write(
      `OK ${tab} 节点${spec.nodes.length} 连线${spec.edges.length} 渲染 ${(buf.length / 1024).toFixed(0)}KB\n`
    )
  }
  const file = `<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="draw.io">${diagrams.join('')}</mxfile>\n`
  fs.writeFileSync(OUT_FILE, file)
  process.stdout.write(`已写入 ${OUT_FILE}（${PAGES.length} 个画布）\n`)
}

main().catch((e) => {
  process.stderr.write(`${e.message}\n`)
  process.exit(1)
})
