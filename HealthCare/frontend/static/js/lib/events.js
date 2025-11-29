const bus = new EventTarget();

export function emit(event, detail) {
  // Dispara um evento global simples com dados extras.
  bus.dispatchEvent(new CustomEvent(event, { detail }));
}

export function on(event, handler) {
  // Escuta um evento global e devolve funcao para desinscrever.
  const listener = (evt) => handler(evt.detail);
  bus.addEventListener(event, listener);
  return () => bus.removeEventListener(event, listener);
}
