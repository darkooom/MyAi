/** h("button", { class: "main", onclick }, "Text") — text is always text, never markup. */
export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key.startsWith("on")) e.addEventListener(key.slice(2), value);
    else if (key in e && key !== "list" && key !== "form") e[key] = value;
    else e.setAttribute(key === "class" ? "class" : key, value === true ? "" : value);
  }
  if (props.class) e.className = props.class;
  e.append(...kids.flat(9).filter((k) => k != null && k !== false));
  return e;
}
export function download(name, type, content) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  h("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export function pickFile(accept, multiple = false) {
  return new Promise((done) => {
    const input = h("input", { type: "file", accept, multiple });
    input.addEventListener("change", () => done([...input.files]));
    input.addEventListener("cancel", () => done([]));
    input.click();
  });
}
