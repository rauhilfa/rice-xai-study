import csv, io, textwrap, sys, os
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
plt.rcParams['font.family'] = 'DejaVu Sans'
from PIL import Image
import numpy as np
D = sys.argv[1]; IMG = os.path.join(D, 'images')
LABEL = {'Bacterial Blight': 'Bacterial leaf blight', 'Brown Spot': 'Brown spot', 'Healthy': 'Healthy leaf', 'Tungro': 'Tungro'}
SYM = {'garis kuning keabuan yang memanjang dari tepi atau ujung daun': 'greyish-yellow streaks extending from the leaf edge or tip',
       'bercak bulat lonjong berwarna cokelat dengan tepi kekuningan': 'oval brown spots with yellowish margins',
       'warna hijau merata tanpa bercak': 'uniform green colour without spots',
       'warna kuning hingga oranye yang dimulai dari ujung daun': 'yellow to orange discolouration starting at the leaf tip'}
V = {'atas': 'upper', 'bawah': 'lower'}; H = {'kiri': 'left', 'kanan': 'right'}
def region(r):
    p = r.split()
    if p == ['tengah']: return 'central'
    if len(p) == 2: return f"{V[p[0]]}-{H[p[1]]}"
    return V.get(p[0]) or H[p[0]]
def en_text(t):
    assert t.startswith('AI melihat ') and t.endswith(' daun.'), t
    body = t[len('AI melihat '):-len(' daun.')]
    sym, reg = body.split(' di bagian ')
    return f'The AI noticed {SYM[sym]} in the {region(reg)} part of the leaf.'
rows = list(csv.DictReader(open(os.path.join(D, 'manifest_id.csv'), encoding='utf-8')))
out = []
for r in rows:
    src = Image.open(os.path.join(IMG, r['file'])).convert('RGB')
    pic = np.asarray(src.crop((24, 16, 456, 447)))
    fig = plt.figure(figsize=(4, 5.4), dpi=150)
    ax = fig.add_axes([0.05, 0.31, 0.9, 0.665]); ax.imshow(pic); ax.axis('off')
    conf = float(r['ai_conf'])
    fig.text(0.05, 0.255, f"AI suggestion: {LABEL[r['ai_pred']]}", fontsize=11.5, weight='bold')
    fig.text(0.05, 0.205, f"Confidence: {conf:.0%}", fontsize=10.5)
    exp = ''
    if r['condition'] == 'K2':
        fig.text(0.05, 0.145, 'Red = areas that influenced the AI most', fontsize=9.5)
    if r['condition'] == 'K3':
        exp = en_text(r['explanation_text'])
        fig.text(0.05, 0.165, '\n'.join(textwrap.wrap(exp, 46)), fontsize=9.5, va='top')
    buf = io.BytesIO(); fig.savefig(buf, format='png'); plt.close(fig)
    im = Image.open(buf).convert('RGB').resize(src.size, Image.LANCZOS)
    fn = r['file'].replace('_id.jpg', '_en.jpg')
    im.save(os.path.join(IMG, fn), quality=80, optimize=True)
    out.append({**r, 'lang': 'en', 'file': fn, 'explanation_text': exp})
with open(os.path.join(D, 'manifest_en.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=rows[0].keys()); w.writeheader(); w.writerows(out)
print(len(out), 'images')
