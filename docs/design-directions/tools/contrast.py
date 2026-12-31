# Reads what contrast.js measured on every screen and says what falls short. usage: contrast.py contrast-after-d.json [more files]
import json, sys, collections
T = collections.defaultdict(lambda: {'n': 0, 'r': 99, 'at': set(), 'scr': set(), 'need': 4.5}); R = collections.defaultdict(lambda: {'n': 0, 'rim': 99, 'face': 99, 'label': 99, 'at': set()}); nt = nf = 0
for f in sys.argv[1:]:
  for scr, m in json.load(open(f)).items():
    for t in m['text']:
      if t['off']: continue
      nt += 1
      if t['r'] < t['need']: nf += 1; k = (t['fg'], t['bg'], t['need']); T[k]['n'] += 1; T[k]['r'] = min(T[k]['r'], t['r']); T[k]['at'].add(t['at'][-60:]); T[k]['scr'].add(scr)
    for r in m['rims']:
      if r['off']: continue
      k = (r['kind'], r['rimc'], r['facec'], r['bg']); R[k]['n'] += 1; R[k]['rim'] = r['rim']; R[k]['face'] = r['face']; R[k]['label'] = min(R[k]['label'], r['label']); R[k]['at'].add(r['at'][-50:])
print(f'texts measured {nt}, below AA {nf} in {len(T)} pairs of ink and ground')
for k, v in sorted(T.items(), key=lambda x: -x[1]['n'])[:40]: print(f"  {v['r']:.2f} (needs {k[2]}) {k[0]} on {k[1]} ×{v['n']} | {', '.join(sorted(v['scr']))[:50]} | {' ; '.join(sorted(v['at'])[:2])}")
print('rims and faces, by kind (rim against the ground, face against the ground, worst label on the face):')
for k, v in sorted(R.items(), key=lambda x: (x[0][0], -x[1]['n'])):
  if v['n'] >= 3 or k[0] in ('field', 'primary'): print(f"  {k[0]:8} rim {k[1] or '-':8} {v['rim']:.2f} | face {k[2]} {v['face']:.2f} | label {v['label']:.2f} | on {k[3]} ×{v['n']} | {' ; '.join(sorted(v['at'])[:2])}")
