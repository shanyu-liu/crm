import zipfile,xml.etree.ElementTree as ET,os
p=os.environ['CHECK_DOC']; ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
with zipfile.ZipFile(p) as z:
 root=ET.fromstring(z.read('word/document.xml'))
 rows=root.findall('.//w:tbl/w:tr',ns)
 print('docx valid; table rows including header:',len(rows),'file bytes:',os.path.getsize(p))
