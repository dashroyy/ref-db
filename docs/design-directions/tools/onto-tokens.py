#!/usr/bin/env python3
# Brings every colour that a rule of the game's stylesheet names by hand onto the tokens of the system (the ramp --g0…--g20, paper --w0…--w8, the roles),
# and every size of text onto the scale (--label, --small, --text, --big, --lead, --read, --show, --huge, --giant).
# It can be run again at any time, for example after a merge that brought in rules written before the system: what is already a token is left alone.
# usage: python3 docs/design-directions/tools/onto-tokens.py [--check] src/pages/game/index.astro      (--check changes nothing and lists what it would change)
import re, sys
check = '--check' in sys.argv; path = [a for a in sys.argv[1:] if not a.startswith('--')][0]; page = open(path).read()
i0 = page.index('<style is:global>') + 17; i1 = page.rindex('</style>'); css = page[i0:i1]
G = [(0, 0), (.055, 1), (.085, 2), (.105, 3), (.125, 4), (.168, 5), (.222, 6), (.25, 7), (.275, 8), (.30, 9), (.36, 10), (.40, 11), (.49, 12), (.57, 13), (.65, 14), (.72, 15), (.80, 16), (.86, 17), (.925, 18), (.955, 19), (1, 20)]  # lightness of a grey as it was written, and its step
W = [(1, 0), (.965, 1), (.925, 2), (.865, 3), (.835, 4), (.77, 5), (.70, 6), (.595, 7), (.455, 8)]
FIX = {  # colours with a job
  '#262d34': '--changed', '#303b45': '--pick', '#2e3b48': '--pick', '#435362': '--pick-up', '#2a3540': '--pick-down', '#2b4560': '--on', '#436788': '--on-up', '#4a6a88': '--on-up', '#263f55': '--on-down', '#6b93b8': '--on-edge',
  '#5b8fbf': '--sel-edge', '#7fadd6': '--sel-edge', '#3473ad': '--sel-up', '#1f4c74': '--sel-down', '#2a5d92': '--sel', '#4d8fca': '--sel', '#e8765f': '--fire-edge', '#dc4a2e': '--fire-up', '#9c2b14': '--fire-down',
  '#ffd0c5': '--bad-soft', '#ff6a4d': '--alarm', '#2a2718': '--own', '#dfe5ea': '--ink', '#dfe6ec': '--ink', '#cfd6dc': '--ink', '#1d5a94': '--acc', '#6f93b5': '--bar', '#c98b4b': '--bar2', '#e2c044': '--mk', '#dfe8f1': '--ink',
  '#9c988c': '--w7', '#cdc9bd': '--w5', '#b8b4a7': '--w6', '#a5a194': '--w7', '#d5d2c8': '--w4', '#a9a69c': '--w6', '#e4e0d6': '--w3' }
RGB = { (131, 188, 236): '--acc', (255, 106, 77): '--alarm', (226, 192, 68): '--mk', (120, 200, 140): '--good', (131, 199, 149): '--good', (43, 101, 156): '--sel' }
def rgb(h):
  h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) in (3, 4) else h; return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)), (int(h[6:8], 16) / 255 if len(h) == 8 else None)
def name(c):
  """The token of a colour written by hand, or None for a drawing's colour."""
  l = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; ch = max(c) - min(c)
  if c[0] - c[2] >= 5 and l >= .55 and ch <= 30 and c[0] >= c[1] >= c[2]: return '--w%d' % min(W, key=lambda s: abs(s[0] - l))[1]
  if ch <= 10: return '--g%d' % min(G, key=lambda s: abs(s[0] - l))[1]
  return None
done = []
def mix(tok, a): return f'var({tok})' if a is None or a >= 1 else f'color-mix(in srgb, var({tok}) {round(a * 100, 1):g}%, transparent)'
def hexrep(m):
  h = m.group(0).lower(); c, a = rgb(h); h6 = '#%02x%02x%02x' % c; t = FIX.get(h6) or name(c)
  if not t: return m.group(0)
  done.append(h); return mix(t, a)
def rgbrep(m):
  p = [float(x) for x in re.findall(r'[\d.]+', m.group(0))]; c = tuple(int(x) for x in p[:3]); a = p[3] if len(p) > 3 else None
  if c in ((0, 0, 0), (255, 255, 255)): return m.group(0)  # a shadow or a sheen: they have tokens of their own (--lift-1, --lift-2, --sheen)
  t = RGB.get(c) or name(c)
  if not t: return m.group(0)
  done.append(m.group(0)); return mix(t, a)
def part(text):  # a piece of the sheet outside comments and outside the two blocks that define the tokens
  text = re.sub(r'var\(--[a-z0-9-]+,\s*(#[0-9a-fA-F]{3,8})\)', lambda m: m.group(0) if not (FIX.get(m.group(1).lower()) or name(rgb(m.group(1))[0])) else (done.append(m.group(1)) or m.group(0).split(',')[0] + ')'), text)  # var(--sel, #2a5d92): the token is always there
  def decl(m):  # a line that defines a token of a part (--you: #1b5a94) is a definition and stays
    return m.group(0)
  out, pos = '', 0
  for m in re.finditer(r'#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)', text):
    before = text[max(0, m.start() - 40):m.start()]
    out += text[pos:m.start()]; pos = m.end()
    if re.search(r'--[a-z0-9-]+:\s*$', before) or re.search(r'url\([^)]*$', text[max(0, m.start() - 400):m.start()]): out += m.group(0)
    else: out += hexrep(m) if m.group(0).startswith('#') else rgbrep(m)
  return out + text[pos:]
SIZE = {'1rem': '--label', '1.1rem': '--label', '1.15rem': '--small', '1.2rem': '--small', '1.35rem': '--text', '1.5rem': '--big', '1.65rem': '--big', '1.7rem': '--big', '1.8rem': '--big', '2rem': '--lead', '2.2rem': '--lead', '2.4rem': '--read', '2.6rem': '--read',
  '2.8rem': '--show', '3rem': '--show', '3.2rem': '--show', '3.6rem': '--show', '4rem': '--huge', '4.4rem': '--huge', '4.8rem': '--huge', '6rem': '--giant', '6.4rem': '--giant', '8rem': '--giant'}  # a size of text as it was written, and its step of the scale
PHONE = {'1.1rem': '--label', '1.2rem': '--label', '1.3rem': '--small', '1.35rem': '--small', '1.5rem': '--text', '1.65rem': '--big', '1.7rem': '--big', '1.8rem': '--big'}  # in a rule for the phone the steps are larger: a size written there keeps what it was
sized = []
def sizes(text):
  """Every innermost rule by itself: a rule for the phone (.phone in its selector) by the phone's steps, any other by the scale."""
  def rule(m):
    table = PHONE if '.phone' in m.group(1) else SIZE
    def one(v):
      v2 = v.strip()
      if v2 in table: sized.append(v2); return f'var({table[v2]})'
      if table is SIZE and re.fullmatch(r'calc\(1\.\d+ \* var\(--text\)\)', v2): sized.append(v2); return 'var(--text)'
      if v2 in ('0.74em', '0.86em'): sized.append(v2); return '0.8em'
      return v
    body = re.sub(r'(font-size:\s*)([^;}!]+)', lambda q: q.group(1) + one(q.group(2)), m.group(2))
    body = re.sub(r'((?:^|[;{\s])font:\s*(?:(?:\d00|italic|normal)\s+)*)(\d*\.?\d+rem)(?=[\s/])', lambda q: q.group(1) + one(q.group(2)), body)
    return m.group(1) + '{' + body + '}'
  return re.sub(r'([^{}]*)\{([^{}]*)\}', rule, text)
keep = []
def hold(m): keep.append(m.group(0)); return f'\x00{len(keep) - 1}\x00'
t = re.sub(r'/\*.*?\*/', hold, css, flags=re.S); t = re.sub(r'(?m)^  :root \{.*?^  \}', hold, t, count=1, flags=re.S); t = re.sub(r'(?m)^  \.sheet \{[^}]*\}', hold, t, count=1)
t = sizes(part(t)); t = re.sub(r'\x00(\d+)\x00', lambda m: keep[int(m.group(1))], t)
print(len(done), 'colours by hand brought onto tokens,', len(set(done)), 'different;', len(sized), 'sizes of text brought onto the scale,', len(set(sized)), 'different')
if check: print(' '.join(sorted(set(done)))[:3000])
else: open(path, 'w').write(page[:i0] + t + page[i1:])
