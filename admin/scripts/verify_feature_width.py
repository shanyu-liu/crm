import zipfile,xml.etree.ElementTree as ET,os
p=os.environ['CHECK_DOC'];ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
with zipfile.ZipFile(p) as z: root=ET.fromstring(z.read('word/document.xml'))
for t in root.findall('.//w:tbl',ns):
 grid=[int(c.attrib['{%s}w'%ns['w']]) for c in t.findall('./w:tblGrid/w:gridCol',ns)]
 total=int(t.find('./w:tblPr/w:tblW',ns).attrib['{%s}w'%ns['w']])
 print('grid sum',sum(grid),'table width',total,'columns',grid)
print('landscape',root.find('.//w:sectPr/w:pgSz',ns).attrib)
print('docx bytes',os.path.getsize(p))
