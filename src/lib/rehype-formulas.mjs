// The formulas after KaTeX. KaTeX writes each one three times: as MathML (for screen readers), as its LaTeX source, and as the
// layout that you see. The search took all three as text, so its excerpts showed every formula three times. The LaTeX source goes
// (nothing uses it), and the search skips the layout, and all of a formula that stands on its own line: its letters without the
// layout say nothing in a list of results.
export default function formulas() {
  const is = (node, name) => (node.properties?.className ?? []).includes(name);
  const walk = (node) => {
    if (is(node, 'katex-html') || is(node, 'katex-display')) node.properties['data-pagefind-ignore'] = '';
    if (is(node, 'katex-html')) return;
    if (node.children) { node.children = node.children.filter((c) => c.tagName !== 'annotation'); node.children.forEach(walk); }
  };
  return walk;
}
