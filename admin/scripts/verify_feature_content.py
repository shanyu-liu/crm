import zipfile,xml.etree.ElementTree as ET,os
p=os.environ['CHECK_DOC']; ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
with zipfile.ZipFile(p) as z: root=ET.fromstring(z.read('word/document.xml'))
texts=[t.text or '' for t in root.findall('.//w:t',ns)]
print('size',os.path.getsize(p),'table rows',[len(t.findall('./w:tr',ns)) for t in root.findall('.//w:tbl',ns)])
for term in ['典型使用场景','招标','审批','回写原业务']:
 print(term,any(term in x for x in texts))
print('longest text cell chars',max((len(x) for x in texts),default=0))
