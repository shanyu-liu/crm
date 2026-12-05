import zipfile,xml.etree.ElementTree as ET
p=r'F:\临时\CRM平台-功能清单-V1.0.docx';ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
with zipfile.ZipFile(p) as z: root=ET.fromstring(z.read('word/document.xml'))
print('grid widths:',[x.attrib.get('{%s}w'%ns['w']) for x in root.findall('.//w:tblGrid/w:gridCol',ns)])
print('table width:',root.find('.//w:tblPr/w:tblW',ns).attrib)
print('section:',[(x.tag.split('}')[-1],x.attrib) for x in root.findall('.//w:sectPr/*',ns)])
