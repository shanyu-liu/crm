import zipfile,xml.etree.ElementTree as ET,os
p=os.environ['CHECK_DOC'];ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
with zipfile.ZipFile(p) as z: root=ET.fromstring(z.read('word/document.xml'))
tables=root.findall('.//w:tbl',ns); print('tables:',len(tables)); print('table row counts:',[len(t.findall('./w:tr',ns)) for t in tables]); print('headings:',[t.text for t in root.findall('.//w:t',ns) if t.text in ['一、功能模块概览','二、核心业务流转','三、模块关系说明','四、共性支撑逻辑']]); print('bytes:',os.path.getsize(p))
