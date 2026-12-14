import re, zipfile, html, os
from pathlib import Path
from xml.sax.saxutils import escape
src=Path(r'F:\Crm\docs\01-需求与规划\20261211-CRM平台-SRS需求规格说明书-V1.0.md'); outdir=Path(r'F:\临时'); outdir.mkdir(parents=True,exist_ok=True); out=outdir/'CRM平台-功能清单-V1.0.docx'
text=src.read_text(encoding='utf-8'); start=text.index('### 3.3 页面功能清单'); end=text.index('### 3.4 页面访问权限',start); lines=text[start:end].splitlines(); hi=next(i for i,l in enumerate(lines) if l.startswith('| 终端 | 一级菜单 |')); rows=[]; prev=['PC端','','','','']
for l in lines[hi+2:]:
 if not l.strip().startswith('|'): break
 c=[x.strip() for x in l.strip().strip('|').split('|')]
 if len(c)<5: continue
 c=c[:5]
 for i,x in enumerate(c):
  if x=='^': c[i]=prev[i]
 prev=c; rows.append(c)
rows=[r for r in rows if r[3] and r[3]!='子功能']
W=['700','1350','1700','1800','8600','1100']
def tx(s,b=False,color='000000',size=16):
 s=escape(str(s)); bold='<w:b/>' if b else ''; return f'<w:r><w:rPr>{bold}<w:color w:val="{color}"/><w:sz w:val="{size}"/><w:rFonts w:ascii="Microsoft YaHei" w:eastAsia="Microsoft YaHei"/></w:rPr><w:t xml:space="preserve">{s}</w:t></w:r>'
def p(s,b=False,color='000000',size=16,align=None):
 a=f'<w:jc w:val="{align}"/>' if align else ''; return f'<w:p><w:pPr>{a}<w:spacing w:after="80"/></w:pPr>{tx(s,b,color,size)}</w:p>'
def cell(s,width,b=False,fill=None,size=14):
 sh=f'<w:shd w:fill="{fill}"/>' if fill else ''; margin='<w:tcMar><w:top w:w="90" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tcMar>'; return f'<w:tc><w:tcPr><w:tcW w:w="{width}" w:type="dxa"/>{margin}{sh}<w:tcBorders><w:top w:val="single" w:sz="4" w:color="D9E2F3"/><w:left w:val="single" w:sz="4" w:color="D9E2F3"/><w:bottom w:val="single" w:sz="4" w:color="D9E2F3"/><w:right w:val="single" w:sz="4" w:color="D9E2F3"/></w:tcBorders></w:tcPr>{p(s,b,'FFFFFF' if fill=='1F4E78' else '000000',size)}</w:tc>'
def row(vals,head=False,idx=0):
 fills=['1F4E78']*6 if head else [ 'F4F7FB' if idx%2==0 else 'FFFFFF']*6
 return '<w:tr>'+''.join(cell(v,W[i],head,fills[i],16 if head else 13) for i,v in enumerate(vals))+'</w:tr>'
# content types
ct='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'''
rels='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'''
styles='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Microsoft YaHei" w:eastAsia="Microsoft YaHei"/><w:sz w:val="18"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>'''
sect='<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="720" w:right="650" w:bottom="720" w:left="650"/></w:sectPr>'
body=p('CRM平台功能清单',True,'1F4E78',40,'center')+p('依据：20261211-CRM平台-SRS需求规格说明书-V1.0  |  编制日期：2026-12-14',False,'666666',16,'center')+p(f'本清单按需求说明书 3.3 页面功能清单逐项整理，共 {len(rows)} 项。',False,'000000',18)+('<w:tbl><w:tblPr><w:tblW w:w="15250" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+''.join(f'<w:gridCol w:w="{w}"/>' for w in W)+'</w:tblGrid>'+row(['序号','终端','一级模块','二级模块','功能名称与描述','来源'],True)+''.join(row([i,r[0],r[1],r[2],r[3]+'：'+r[4],'SRS 3.3'],False,i) for i,r in enumerate(rows,1))+'</w:tbl>')+p('说明：功能名称与描述保持需求说明书 3.3 页面功能清单粒度；来源统一为 SRS 3.3。',False,'666666',14)+sect
doc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="w14"><w:body>'+body+'</w:body></w:document>'
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
 z.writestr('[Content_Types].xml',ct); z.writestr('_rels/.rels',rels); z.writestr('word/document.xml',doc); z.writestr('word/styles.xml',styles)
print('rows',len(rows),'out',out)
