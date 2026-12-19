// A small Python (and TOML) highlighter that builds DOM nodes, never HTML
// strings: comments, strings (docstrings too), decorators, keywords, numbers.
const KEYWORDS = new Set(("False None True and as assert async await break class continue def del elif else except finally for from " +
  "global if import in is lambda nonlocal not or pass raise return try while with yield self cls super print len range").split(" "));

const PY = /(#[^\n]*)|([rbfu]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|(^[ \t]*@[\w.]+)|\b(\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b|\b([A-Za-z_]\w*)\b/gm;

export function highlight(src: string): Node[] {
  const nodes: Node[] = [];
  let last = 0;
  for (const m of src.matchAll(PY)) {
    const i = m.index ?? 0;
    let cls = "";
    if (m[1]) cls = "c";
    else if (m[2]) cls = "s";
    else if (m[3]) cls = "p";
    else if (m[4]) cls = "n";
    else if (m[5] && KEYWORDS.has(m[5])) cls = "k";
    if (!cls) continue;
    if (i > last) nodes.push(document.createTextNode(src.slice(last, i)));
    const s = document.createElement("span");
    s.className = cls;
    s.textContent = m[0];
    nodes.push(s);
    last = i + m[0].length;
  }
  if (last < src.length) nodes.push(document.createTextNode(src.slice(last)));
  return nodes;
}
