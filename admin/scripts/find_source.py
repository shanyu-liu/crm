import zipfile,xml.etree.ElementTree as ET,os
p=os.environ['CHECK_DOC'];ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
with zipfile.ZipFile(p) as z: root=ET.fromstring(z.read('word/document.xml'))
for t in root.findall('.//w:t',ns):
 if '来源' in (t.text or ''): print(t.text)
