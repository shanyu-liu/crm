from pathlib import Path
files=list(Path(r'F:\Crm\docs\01-需求与规划').glob('*SRS*.md'))
print(files)
text=files[0].read_text(encoding='utf-8')
a=text.index('### 3.3 页面功能清单'); b=text.index('### 3.4 页面访问权限',a); ls=text[a:b].splitlines(); hi=next(i for i,l in enumerate(ls) if l.startswith('| 终端 | 一级菜单 | 二级菜单 | 子功能 | 功能描述 |')); prev=['PC端','','','',''];
for line in ls[hi+2:hi+12]:
 c=[x.strip() for x in line.strip().strip('|').split('|')]; c=c[:5]
 for i,x in enumerate(c):
  if x=='^': c[i]=prev[i]
 prev=c; print(c)
