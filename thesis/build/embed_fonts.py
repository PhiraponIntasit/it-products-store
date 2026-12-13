"""Embed TH Sarabun New (regular + bold) in the .docx, so Word lays the book out the same on a computer
without the font (no substitute font, so no shifted tables, clipped Thai marks or different line breaks).
Word's obfuscated-font format (ECMA-376): the first 32 bytes are XORed with the GUID key, bytes reversed."""
import os, re, sys, uuid, zipfile, shutil

FONTS = os.path.expanduser('~/.fonts')
FILES = {'embedRegular': 'THSarabunNew-webfont.ttf', 'embedBold': 'THSarabunNew_bold-webfont.ttf'}
FAMILY = 'TH Sarabun New'

def obfuscate(data, guid):
    hexs = guid.replace('-', '')
    key = bytes(int(hexs[i:i + 2], 16) for i in range(30, -1, -2))
    b = bytearray(data)
    for j in range(32): b[j] ^= key[j % 16]
    return bytes(b)

def main(path):
    tmp = path + '.tmp'
    zin = zipfile.ZipFile(path)
    names = zin.namelist()
    embeds, rels = [], []
    for n, (tag, fn) in enumerate(FILES.items(), 1):
        guid = str(uuid.uuid4()).upper()
        embeds.append((tag, f'rIdFont{n}', guid, f'fonts/font{n}.odttf', obfuscate(open(os.path.join(FONTS, fn), 'rb').read(), guid)))
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as zout:
        for name in names:
            data = zin.read(name)
            if name == '[Content_Types].xml':
                t = data.decode()
                if 'Extension="odttf"' not in t:
                    t = t.replace('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
                        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>', 1)
                data = t.encode()
            elif name == 'word/fontTable.xml':
                t = data.decode()
                emb = ''.join(f'<w:{tag} r:id="{rid}" w:fontKey="{{{guid}}}"/>' for tag, rid, guid, _, _ in embeds)
                font = f'<w:font w:name="{FAMILY}"><w:charset w:val="DE"/><w:family w:val="swiss"/><w:pitch w:val="variable"/>{emb}</w:font>'
                t = re.sub(r'<w:font w:name="' + re.escape(FAMILY) + r'"[^>]*/>|<w:font w:name="' + re.escape(FAMILY) + r'".*?</w:font>', '', t, flags=re.S)
                if 'xmlns:r=' not in t.split('>', 2)[1]:
                    t = t.replace('<w:fonts ', '<w:fonts xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ', 1)
                t = re.sub(r'<w:fonts([^>]*?)/>', r'<w:fonts\1></w:fonts>', t, count=1)
                t = t.replace('</w:fonts>', font + '</w:fonts>')
                data = t.encode()
            elif name == 'word/_rels/fontTable.xml.rels':
                continue  # rewritten below with the embedded fonts
            elif name == 'word/settings.xml':
                t = data.decode()
                if '<w:embedTrueTypeFonts' not in t:
                    t = re.sub(r'(<w:settings[^>]*>)', r'\1<w:embedTrueTypeFonts/>', t, count=1)
                data = t.encode()
            zout.writestr(name, data)
        if 'word/fontTable.xml' not in names:
            raise SystemExit('no fontTable.xml')
        old = zin.read('word/_rels/fontTable.xml.rels').decode() if 'word/_rels/fontTable.xml.rels' in names else ''
        keep = ''.join(re.findall(r'<Relationship [^>]*/>', old))
        zout.writestr('word/_rels/fontTable.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + keep
            + ''.join(f'<Relationship Id="{rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="{tgt}"/>' for _, rid, _, tgt, _ in embeds) + '</Relationships>')
        for _, _, _, tgt, data in embeds: zout.writestr('word/' + tgt, data)
    zin.close(); shutil.move(tmp, path)
    print('embedded', FAMILY, len(embeds), 'styles')

if __name__ == '__main__': main(sys.argv[1])
