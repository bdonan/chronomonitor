export const byId = (id) => document.getElementById(id);

export function element(tag, { text, className } = {}) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
