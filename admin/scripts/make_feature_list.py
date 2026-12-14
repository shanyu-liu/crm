import re, os, json
from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.section import WD_ORIENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

src=Path(r'F:\Crm\docs\01-需求与规划\20261211-CRM平台-SRS需求规格说明书-V1.0.md')
outdir=Path(r'F:\临时'); outdir.mkdir(parents=True,exist_ok=True)
out=outdir/'CRM平台-功能清单-V1.0.docx'
text=src.read_text(encoding='utf-8')
# extract 3.3 table
start=text.index('### 3.3 页面功能清单')
end=text.index('### 3.4 页面访问权限', start)
chunk=text[start:end]
lines=chunk.splitlines()
header_i=next(i for i,l in enumerate(lines) if l.startswith('| 终端 | 一级菜单 |'))
rows=[]
prev=['PC端','','','','']
for l in lines[header_i+2:]:
    if not l.strip().startswith('|'): break
    cells=[c.strip() for c in l.strip().strip('|').split('|')]
    if len(cells)<5: continue
    cells=cells[:5]
    for i,c in enumerate(cells):
        if c=='^': cells[i]=prev[i]
    prev=cells
    rows.append(cells)
# remove accidental separators
rows=[r for r in rows if r[0] and r[3] and r[3] != '子功能']

# styles helpers
def shade(cell, fill):
    tcPr=cell._tc.get_or_add_tcPr(); shd=tcPr.find(qn('w:shd'))
    if shd is None: shd=OxmlElement('w:shd'); tcPr.append(shd)
    shd.set(qn('w:fill'),fill)
def borders(cell, color='D9E2F3', sz='4'):
    tc=cell._tc; tcPr=tc.get_or_add_tcPr(); b=tcPr.first_child_found_in('w:tcBorders')
    if b is None: b=OxmlElement('w:tcBorders'); tcPr.append(b)
    for edge in ('top','left','bottom','right','insideH','insideV'):
        e=b.find(qn('w:'+edge))
        if e is None: e=OxmlElement('w:'+edge); b.append(e)
        e.set(qn('w:val'),'single'); e.set(qn('w:sz'),sz); e.set(qn('w:color'),color)
def set_cell_text(cell, s, bold=False, color='000000', size=8.5):
    cell.text=''; p=cell.paragraphs[0]; p.paragraph_format.space_after=Pt(0); p.paragraph_format.line_spacing=1.05
    run=p.add_run(str(s)); run.bold=bold; run.font.name='Microsoft YaHei'; run._element.rPr.rFonts.set(qn('w:eastAsia'),'Microsoft YaHei'); run.font.size=Pt(size); run.font.color.rgb=RGBColor.from_string(color)
    cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
    borders(cell)

doc=Document(); sec=doc.sections[0]; sec.orientation=WD_ORIENT.LANDSCAPE; sec.page_width,sec.page_height=Inches(11.69), Inches(8.27); sec.left_margin=Inches(.45); sec.right_margin=Inches(.45); sec.top_margin=Inches(.5); sec.bottom_margin=Inches(.5)
styles=doc.styles; styles['Normal'].font.name='Microsoft YaHei'; styles['Normal']._element.rPr.rFonts.set(qn('w:eastAsia'),'Microsoft YaHei'); styles['Normal'].font.size=Pt(10)
# title
p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_after=Pt(4)
r=p.add_run('CRM平台功能清单'); r.bold=True; r.font.name='Microsoft YaHei'; r._element.rPr.rFonts.set(qn('w:eastAsia'),'Microsoft YaHei'); r.font.size=Pt(20); r.font.color.rgb=RGBColor(31,78,121)
p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_after=Pt(12)
r=p.add_run('依据：20261211-CRM平台-SRS需求规格说明书-V1.0  |  编制日期：2026-12-14'); r.font.size=Pt(9); r.font.color.rgb=RGBColor(89,89,89)
# summary
p=doc.add_paragraph(); p.paragraph_format.space_after=Pt(8); r=p.add_run(f'本清单按需求说明书 3.3 页面功能清单逐项整理，共 {len(rows)} 项，覆盖工作台、线索、商机、招投标、合同、客户及系统配置。'); r.font.size=Pt(10)
# table
t=doc.add_table(rows=1, cols=6); t.alignment=WD_TABLE_ALIGNMENT.CENTER; t.autofit=False
widths=[.45,1.15,1.35,1.65,5.5,1.0]
headers=['序号','终端','一级模块','二级模块','功能名称与描述','来源']
for i,h in enumerate(headers):
    c=t.rows[0].cells[i]; c.width=Inches(widths[i]); shade(c,'1F4E78'); set_cell_text(c,h,True,'FFFFFF',9)
for idx,rw in enumerate(rows,1):
    tr=t.add_row().cells
    vals=[idx,rw[0],rw[1],rw[2],f'{rw[3]}：{rw[4]}', 'SRS 3.3']
    for i,v in enumerate(vals):
        tr[i].width=Inches(widths[i]); shade(tr[i], 'F4F7FB' if idx%2==0 else 'FFFFFF'); set_cell_text(tr[i],v,False,'000000',8.2)
# repeat header
trPr=t.rows[0]._tr.get_or_add_trPr(); rep=OxmlElement('w:tblHeader'); rep.set(qn('w:val'),'true'); trPr.append(rep)
# footer
for section in doc.sections:
    footer=section.footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.CENTER; run=footer.add_run('CRM平台功能清单  |  V1.0'); run.font.size=Pt(8); run.font.color.rgb=RGBColor(127,127,127)
doc.save(out)
print(json.dumps({'rows':len(rows),'out':str(out)},ensure_ascii=False))
