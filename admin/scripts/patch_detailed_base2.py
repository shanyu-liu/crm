from pathlib import Path
p=Path(r'F:\Crm\admin\scripts\make_feature_list_detailed_summary.py');s=p.read_text(encoding='utf-8');start=s.index("text=src.read_text");end=s.index("W=['700'",start)
new=r'''text=src.read_text(encoding='utf-8')
s32=text.index('### 3.2 需求功能清单'); e32=text.index('### 3.3 页面功能清单',s32); l32=text[s32:e32].splitlines(); h32=next(i for i,l in enumerate(l32) if l.startswith('| 一级菜单 | 二级菜单 | 功能说明 |'))
base=[]; prev=['','','']
for line in l32[h32+2:]:
    if not line.strip().startswith('|'): break
    c=[x.strip() for x in line.strip().strip('|').split('|')]
    if len(c)<3: continue
    c=c[:3]
    for i,x in enumerate(c):
        if x=='^': c[i]=prev[i]
    prev=c; base.append(c)
base=[r for r in base if r[1] and r[2]]
s33=text.index('### 3.3 页面功能清单'); e33=text.index('### 3.4 页面访问权限',s33); l33=text[s33:e33].splitlines(); h33=next(i for i,l in enumerate(l33) if l.startswith('| 终端 | 一级菜单 | 二级菜单 | 子功能 | 功能描述 |'))
detail={}; prev=['PC端','','','','']
for line in l33[h33+2:]:
    if not line.strip().startswith('|'): break
    c=[x.strip() for x in line.strip().strip('|').split('|')]
    if len(c)<5: continue
    c=c[:5]
    for i,x in enumerate(c):
        if x=='^': c[i]=prev[i]
    prev=c; detail.setdefault((c[1],c[2]),[]).append(f'{c[3]}：{c[4]}')
groups=[]
for module,menu,summary in base:
    content=[summary]
    for item in detail.get((module,menu),[]):
        if item != summary: content.append(item)
    groups.append([module,menu,content])
'''
s=s[:start]+new+s[end:]
s=s.replace("for i,g in enumerate(groups,1): rows_xml.append(row([i,g[1],g[2],['• '+x for x in g[3]]],False,i))", "for i,g in enumerate(groups,1): rows_xml.append(row([i,g[0],g[1],['• '+x for x in g[2]]],False,i))")
s=s.replace("menu groups',len(groups)","menu groups',len(groups)")
p.write_text(s,encoding='utf-8')
