from pathlib import Path
f=list(Path(r'F:\Crm\docs\01-需求与规划').glob('*SRS*.md'))[0]; text=f.read_text(encoding='utf-8'); a=text.index('### 3.3 页面功能清单'); b=text.index('### 3.4 页面访问权限',a); ls=text[a:b].splitlines(); hi=next(i for i,l in enumerate(ls) if l.startswith('| 终端 | 一级菜单 | 二级菜单 | 子功能 | 功能描述 |')); prev=['PC端','','','','']; groups=[]; cur=None
for line in ls[hi+2:]:
 if not line.strip().startswith('|'): break
 c=[x.strip() for x in line.strip().strip('|').split('|')];
 if len(c)<5: continue
 c=c[:5]
 for i,x in enumerate(c):
  if x=='^': c[i]=prev[i]
 prev=c; key=(c[0],c[1],c[2])
 if cur is None or cur!=key: groups.append(key); cur=key
print('rows',sum(1 for line in ls[hi+2:] if line.strip().startswith('|')),'groups',len(groups),'first',groups[:10],'unique',len(set(groups)))
