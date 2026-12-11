import json, subprocess, re, sys
txt = subprocess.run(['pdftotext', 'thesis.pdf', '-'], capture_output=True, text=True).stdout
pages = [[l.strip() for l in p.split('\n') if l.strip()] for p in txt.split('\f')]
meta = json.load(open('meta.json'))
label = []
for p in pages:
    lab = p[0] if p and (re.fullmatch(r'\d+', p[0]) or re.fullmatch(r'[ก-ฮ]{1,2}', p[0])) else ''
    label.append(lab)
out = {}
def find(pred, start=0):
    for i in range(start, len(pages)):
        if any(pred(l) for l in pages[i][1:]): return i
    return None
for k in ['บทคัดย่อ', 'ABSTRACT', 'กิตติกรรมประกาศ']:
    i = find(lambda l, k=k: l == k); out['fm:' + k] = label[i]
body0 = find(lambda l: l == 'บทที่ 1')
cur = body0
norm = lambda s: re.sub(r'\s+', '', s)
for n, t in enumerate(meta['toc']):
    if t['lvl'] == 0:
        key = t['key']
    else:
        key = t['text']
    i = find(lambda l, key=key: norm(l) == norm(key) or (t['lvl'] and norm(l).startswith(norm(key))), cur)
    if i is None: print('MISSING toc', t, file=sys.stderr); continue
    out['toc:%d' % n] = label[i]; cur = i
for f in meta['figs']:
    i = find(lambda l, f=f: l.startswith('รูปที่ %d แสดง' % f['n']), body0)
    if i is None: print('MISSING fig', f, file=sys.stderr); continue
    out['fig:%d' % f['n']] = label[i]
for t in meta['tbls']:
    i = find(lambda l, t=t: l.startswith('ตารางที่ %d ' % t['n']) and norm(l)[len('ตารางที่%d' % t['n']):][:6] == norm(t['cap'])[:6], body0)
    if i is None: print('MISSING tbl', t, file=sys.stderr); continue
    out['tbl:%d' % t['n']] = label[i]
json.dump(out, open('pages.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), 'entries; body starts at pdf page', body0 + 1, '; total', len(pages) - 1)
