import zipfile, os
from pathlib import Path
from xml.sax.saxutils import escape
src=Path(r'F:\Crm\docs\01-需求与规划\20261211-CRM平台-SRS需求规格说明书-V1.0.md')
out=Path(r'F:\临时\CRM平台-功能清单-V1.0.docx')
text=src.read_text(encoding='utf-8')
start=text.index('### 3.2 需求功能清单')
end=text.index('### 3.3 页面功能清单', start)
lines=text[start:end].splitlines()
hi=next(i for i,l in enumerate(lines) if l.startswith('| 一级菜单 | 二级菜单 | 功能说明 |'))
rows=[]; prev=['','','']
for line in lines[hi+2:]:
    if not line.strip().startswith('|'): break
    cells=[x.strip() for x in line.strip().strip('|').split('|')]
    if len(cells)<3: continue
    cells=cells[:3]
    for i,x in enumerate(cells):
        if x=='^': cells[i]=prev[i]
    prev=cells
    rows.append(cells)
rows=[r for r in rows if r[1] and r[2]]
# Word helpers
W=['700','2600','2800','10800']
def tx(s,b=False,color='000000',size=16):
    bold='<w:b/>' if b else ''
    return f'<w:r><w:rPr>{bold}<w:color w:val="{color}"/><w:sz w:val="{size}"/><w:rFonts w:ascii="Microsoft YaHei" w:eastAsia="Microsoft YaHei"/></w:rPr><w:t xml:space="preserve">{escape(str(s))}</w:t></w:r>'
def p(s,b=False,color='000000',size=16,align=None):
    jc=f'<w:jc w:val="{align}"/>' if align else ''
    return f'<w:p><w:pPr>{jc}<w:spacing w:after="80"/></w:pPr>{tx(s,b,color,size)}</w:p>'
def cell(s,width,b=False,fill=None,size=14):
    shd=f'<w:shd w:fill="{fill}"/>' if fill else ''
    margin='<w:tcMar><w:top w:w="100" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:bottom w:w="100" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tcMar>'
    borders='<w:tcBorders><w:top w:val="single" w:sz="4" w:color="D9E2F3"/><w:left w:val="single" w:sz="4" w:color="D9E2F3"/><w:bottom w:val="single" w:sz="4" w:color="D9E2F3"/><w:right w:val="single" w:sz="4" w:color="D9E2F3"/></w:tcBorders>'
    return f'<w:tc><w:tcPr><w:tcW w:w="{width}" w:type="dxa"/>{margin}{shd}{borders}</w:tcPr>{p(s,b,"FFFFFF" if fill=="1F4E78" else "000000",size)}</w:tc>'
def row(vals,head=False,idx=0):
    fill='1F4E78' if head else ('F4F7FB' if idx%2==0 else 'FFFFFF')
    return '<w:tr>'+''.join(cell(v,W[i],head,fill,16 if head else 14) for i,v in enumerate(vals))+'</w:tr>'
ct='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'''
rels='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'''
styles='''<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Microsoft YaHei" w:eastAsia="Microsoft YaHei"/><w:sz w:val="20"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>'''
sect='<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="720" w:right="650" w:bottom="720" w:left="650"/></w:sectPr>'
title=p('CRM平台功能清单',True,'1F4E78',40,'center')
sub=p('依据：20261211-CRM平台-SRS需求规格说明书-V1.0  |  编制日期：2026-12-14',False,'666666',16,'center')
intro=p(f'本清单按需求说明书第 3.2 节，以一级模块和二级菜单为单位汇总，共 {len(rows)} 项。',False,'000000',18)
grid='<w:tblGrid>'+''.join(f'<w:gridCol w:w="{w}"/>' for w in W)+'</w:tblGrid>'
table='<w:tbl><w:tblPr><w:tblW w:w="16900" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr>'+grid+row(['序号','一级模块','二级菜单','功能概述'],True)+''.join(row([i,r[0],r[1],r[2]],False,i) for i,r in enumerate(rows,1))+'</w:tbl>'
body=title+sub+intro+table+p('说明：每个二级菜单汇总为一行，功能概述保留需求说明书的业务范围，不展开页面按钮级操作。',False,'666666',14)+sect
doc='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'</w:body></w:document>'
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml',ct); z.writestr('_rels/.rels',rels); z.writestr('word/document.xml',doc); z.writestr('word/styles.xml',styles)
print('rows',len(rows),'out',out)
