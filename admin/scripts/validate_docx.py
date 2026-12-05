import zipfile,xml.etree.ElementTree as ET,os
p=os.environ['CHECK_DOC']
with zipfile.ZipFile(p) as z:
    ET.fromstring(z.read('word/document.xml'))
    ET.fromstring(z.read('[Content_Types].xml'))
print('docx XML valid:', os.path.getsize(p), 'bytes')
