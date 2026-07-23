#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""为时序图消息边补 sourcePoint/targetPoint，修复箭头不渲染问题。
只处理无 source/target 属性且含 points 数组的 edge；已有 sourcePoint 的跳过（幂等）。"""
import re
import sys
import glob
import os

# 匹配单个 mxCell edge 块（非贪婪）
CELL_RE = re.compile(r'<mxCell\b[^>]*\bedge="1"[^>]*>.*?</mxCell>', re.DOTALL)
GEOM_RE = re.compile(r'<mxGeometry\b[^>]*\bas="geometry"\s*>.*?</mxGeometry>', re.DOTALL)
POINT_RE = re.compile(r'<mxPoint\s+x="(-?\d+(?:\.\d+)?)"\s+y="(-?\d+(?:\.\d+)?)"\s*/>')
ARRAY_RE = re.compile(r'<Array\s+as="points"\s*>(.*?)</Array>', re.DOTALL)


def fix_cell(cell: str) -> str:
    # 取开标签
    open_tag = cell[:cell.index('>') + 1]
    # 跳过有 source/target 的边（生命线等）
    if 'source=' in open_tag or 'target=' in open_tag:
        return cell
    # 已有 sourcePoint 的跳过（幂等）
    if 'sourcePoint' in cell:
        return cell
    m = ARRAY_RE.search(cell)
    if not m:
        return cell
    pts = POINT_RE.findall(m.group(1))
    if len(pts) < 2:
        return cell
    first, last = pts[0], pts[-1]
    middle = pts[1:-1]
    parts = [
        '<mxGeometry relative="1" as="geometry">',
        f'<mxPoint x="{first[0]}" y="{first[1]}" as="sourcePoint"/>',
        f'<mxPoint x="{last[0]}" y="{last[1]}" as="targetPoint"/>',
    ]
    if middle:
        arr = ''.join(f'<mxPoint x="{x}" y="{y}"/>' for x, y in middle)
        parts.append(f'<Array as="points">{arr}</Array>')
    parts.append('</mxGeometry>')
    new_geom = ''.join(parts)
    return GEOM_RE.sub(lambda _: new_geom, cell, count=1)


def process(path: str) -> int:
    with open(path, encoding='utf-8') as f:
        src = f.read()
    count = [0]

    def repl(m):
        cell = m.group(0)
        fixed = fix_cell(cell)
        if fixed != cell:
            count[0] += 1
        return fixed

    out = CELL_RE.sub(repl, src)
    if count[0]:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(out)
    return count[0]


if __name__ == '__main__':
    files = sys.argv[1:] or sorted(glob.glob(os.path.join(os.path.dirname(__file__), 'lld-*-sequence.xml')))
    total = 0
    for p in files:
        n = process(p)
        total += n
        print(f'{os.path.basename(p)}: 修复 {n} 条边')
    print(f'合计修复 {total} 条边，共 {len(files)} 个文件')
