export function el(tag, attrs = {}, inner = "") {
  // Cria elemento HTML com atributos e filhos opcionais.
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (key === "class") node.className = value;
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2), value);
    } else if (value !== undefined && value !== null) {
      node.setAttribute(key, value);
    }
  });
  if (typeof inner === "string") {
    node.innerHTML = inner;
  } else if (Array.isArray(inner)) {
    inner.forEach((child) => child && node.appendChild(child));
  } else if (inner instanceof Node) {
    node.appendChild(inner);
  }
  return node;
}

export function clear(node) {
  // Remove todos os filhos de um elemento.
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function txt(value = "") {
  // Cria um TextNode simples a partir de qualquer valor.
  return document.createTextNode(String(value));
}
