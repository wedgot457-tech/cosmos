const escapeAttr = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function safeStyle(attrs) {
  const match = attrs.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  if (!match) return "";
  const raw = (match[1] || match[2] || match[3] || "").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'");
  const keep = [];
  for (const rule of raw.split(";")) {
    const split = rule.indexOf(":");
    if (split < 0) continue;
    const name = rule.slice(0, split).trim().toLowerCase();
    const value = rule.slice(split + 1).trim();
    const valid = name === "font-family" && /^[a-z0-9 _'",-]{1,100}$/i.test(value)
      || name === "font-size" && /^(?:\d{1,3}(?:\.\d{1,2})?(?:px|pt|em|rem|%)|small|medium|large|x-large|xx-large)$/i.test(value)
      || name === "font-weight" && /^(?:normal|bold|[1-9]00)$/i.test(value)
      || name === "font-style" && /^(?:normal|italic|oblique)$/i.test(value)
      || name === "text-decoration" && /^(?:none|underline|line-through|overline)$/i.test(value)
      || name === "color" && /^(?:#[0-9a-f]{3,8}|[a-z]{1,24}|rgba?\([0-9.,%\s]+\))$/i.test(value);
    if (valid) keep.push(`${name}:${value}`);
  }
  return keep.length ? ` style="${escapeAttr(keep.join(";"))}"` : "";
}

function cleanRichText(value) {
  return String(value || "").slice(0, 400)
    .replace(/<font\b([^>]*)>/gi, (_tag, attrs) => { const face = attrs.match(/\bface\s*=\s*(?:"([^"]*)"|\x27([^\x27]*)\x27|([^\s>]+))/i); const name = face && (face[1] || face[2] || face[3] || ""); return name && /^[a-z0-9 _\x27,-]{1,100}$/i.test(name) ? `<span style="font-family:${escapeAttr(name)}">` : "<span>"; })
    .replace(/<\/font\s*>/gi, "</span>")
    .replace(/<\s*(\/?)\s*(span|b|strong|i|em|u|br)\b([^>]*)>/gi, (_tag, closing, name, attrs) => {
      name = name.toLowerCase();
      if (closing) return name === "br" ? "" : `</${name}>`;
      if (name === "br") return "<br>";
      return `<${name}${name === "span" ? safeStyle(attrs) : ""}>`;
    })
    .replace(/<(?!\/?(?:span|b|strong|i|em|u|br)\b)[^>]*>/gi, "");
}

module.exports = { cleanRichText };
