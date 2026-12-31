# The census of colours set by hand in the page's styles, outside the token blocks. usage: census.py index.astro [list]
import re, sys, collections
a = open(sys.argv[1]).read(); css = a[a.index('<style is:global>') + 17:a.rindex('</style>')]; css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
css = re.sub(r'(^|\n)\s*(:root|\.sheet) \{[^}]*\}', r'\1', css)  # the token blocks
def rgb(h):
  h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) in (3, 4) else h; return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
c = collections.Counter(m.lower() for m in re.findall(r'#[0-9a-fA-F]{3,8}\b', css)); cols = collections.Counter()
for h, n in c.items(): cols[rgb(h)] += n
neu = {k: v for k, v in cols.items() if max(k) - min(k) <= 10}; rest = {k: v for k, v in cols.items() if max(k) - min(k) > 10}
print('hex by hand:', len(cols), 'different,', sum(cols.values()), 'uses | neutral', len(neu), sum(neu.values()), '| coloured', len(rest), sum(rest.values()), '| rgb()/rgba()', len(set(re.findall(r'rgba?\([^)]*\)', css))), len(re.findall(r'rgba?\([^)]*\)', css)), '| var() uses', len(re.findall(r'var\(--', css)))
fs = collections.Counter(m.strip() for m in re.findall(r'font-size:\s*([^;}]+)', css)); fl = collections.Counter(m.strip() for m in re.findall(r'[;{\s]font:\s*([^;}]+)', css)); sizes = set(fs) | {re.sub(r'^(?:\d00 |italic )*', '', f).split('/')[0].split(' var(--ui')[0].split(' var(--title')[0].split(' var(--stencil')[0].strip() for f in fl}
print('font-size values', len(fs), '| font: lines', len(fl), '| sizes in both', len(sizes))
print('radius values', sorted(set(m.strip() for m in re.findall(r'border-radius:\s*([^;}]+)', css))))
print('transitions', len(re.findall(r'transition:', css)), 'durations', sorted(set(re.findall(r'(?:animation|transition)[^;}]*?(\d*\.?\d+m?s)\b', css))))
print('disabled opacities', sorted(set(re.findall(r'(?::disabled|\[aria-disabled=.true.\])[^{]*\{[^}]*opacity:\s*([\d.]+)', css))), '| !important', css.count('!important'))
if len(sys.argv) > 2:
  for k, v in sorted(rest.items(), key=lambda x: -x[1]): print('#%02x%02x%02x' % k, v, end='  ')
  print(); print('sizes:', sorted(sizes))
