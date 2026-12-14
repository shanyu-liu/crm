import zipfile, os
from pathlib import Path
from xml.sax.saxutils import escape
src=Path(r'F:\Crm\docs\01-需求与规划\20261211-CRM平台-SRS需求规格说明书-V1.0.md'); out=Path(r'F:\临时\CRM平台-功能清单-V1.0.docx')
text=src.read_text(encoding='utf-8')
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
W=['700','2700','2900','10600']
def tx(s,b=False,color='000000',size=16):
    bold='<w:b/>' if b else ''
    return f'<w:r><w:rPr>{bold}<w:color w:val="{color}"/><w:sz w:val="{size}"/><w:rFonts w:ascii="Microsoft YaHei" w:eastAsia="Microsoft YaHei"/></w:rPr><w:t xml:space="preserve">{escape(str(s))}</w:t></w:r>'
def para(s,b=False,color='000000',size=14,after=40):
    return f'<w:p><w:pPr><w:spacing w:after="{after}" w:line="240" w:lineRule="auto"/></w:pPr>{tx(s,b,color,size)}</w:p>'
def cell(content,width,b=False,fill=None,size=14):
    shd=f'<w:shd w:fill="{fill}"/>' if fill else ''
    margin='<w:tcMar><w:top w:w="90" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar>'
    borders='<w:tcBorders><w:top w:val="single" w:sz="4" w:color="D9E2F3"/><w:left w:val="single" w:sz="4" w:color="D9E2F3"/><w:bottom w:val="single" w:sz="4" w:color="D9E2F3"/><w:right w:val="single" w:sz="4" w:color="D9E2F3"/></w:tcBorders>'
    if isinstance(content,list):
        body=''.join(para(x,False,'FFFFFF' if fill=='1F4E78' else '000000',size,25) for x in content)
    else: body=para(content,b,'FFFFFF' if fill=='1F4E78' else '000000',size,40)
    return f'<w:tc><w:tcPr><w:tcW w:w="{width}" w:type="dxa"/>{margin}{shd}{borders}</w:tcPr>{body}</w:tc>'
def row(vals,head=False,idx=0):
    fill='1F4E78' if head else ('F4F7FB' if idx%2==0 else 'FFFFFF')
    return '<w:tr>'+''.join(cell(v,W[i],head,fill,15 if head else (13 if i==3 else 14)) for i,v in enumerate(vals))+'</w:tr>'
ct='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'''
rels='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'''
styles='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Microsoft YaHei" w:eastAsia="Microsoft YaHei"/><w:sz w:val="20"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>'''
sect='<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="650" w:right="600" w:bottom="650" w:left="600"/></w:sectPr>'
body=para('CRM平台功能清单',True,'1F4E78',40,80)+para('依据：20261211-CRM平台-SRS需求规格说明书-V1.0  |  编制日期：2026-12-14',False,'666666',16,100)+para(f'本清单按一级模块和二级菜单汇总，共 {len(groups)} 项；每行的功能概述合并该菜单下的页面功能，保留主要业务动作和规则。',False,'000000',18,120)
grid='<w:tblGrid>'+''.join(f'<w:gridCol w:w="{w}"/>' for w in W)+'</w:tblGrid>'
rows_xml=[row(['序号','一级模块','二级菜单','功能概述'],True)]
for i,g in enumerate(groups,1): rows_xml.append(row([i,g[0],g[1],['• '+x for x in g[2]]],False,i))
table='<w:tbl><w:tblPr><w:tblW w:w="16900" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblLook w:val="04A0"/></w:tblPr>'+grid+''.join(rows_xml)+'</w:tbl>'
body+=table+para('说明：功能概述按菜单汇总；页面按钮级细节仍以 SRS 第 3.3 节和第 3.5 节为准。',False,'666666',14,60)+sect
doc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'</w:body></w:document>'
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml',ct); z.writestr('_rels/.rels',rels); z.writestr('word/document.xml',doc); z.writestr('word/styles.xml',styles)
print('menu groups',len(groups),'out',out)


