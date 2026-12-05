import zipfile,xml.etree.ElementTree as ET,os
p=os.environ['CHECK_DOC'];ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
with zipfile.ZipFile(p) as z: root=ET.fromstring(z.read('word/document.xml'))
rows=root.findall('.//w:tbl/w:tr',ns); text=''.join(root.itertext())
print('table rows including header:',len(rows));print('grid widths:',[x.attrib.get('{%s}w'%ns['w']) for x in root.findall('.//w:tblGrid/w:gridCol',ns)]);print('contains source:', '来源' in text); print('contains detailed action:', '筛选' in text and '操作日志' in text);print('bytes:',os.path.getsize(p))
