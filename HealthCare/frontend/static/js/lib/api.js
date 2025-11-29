async function request(method, path, body) {
  // Faz chamada fetch padrao com JSON e trata erro simples.
  const options = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body !== undefined) {
    options.body = JSON.stringify(body);
  } else {
    delete options.headers["Content-Type"];
  }
  const resp = await fetch(path, options);
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const message = data?.error || JSON.stringify(data) || resp.statusText;
    throw new Error(message);
  }
  return data;
}

// Faz GET retornando JSON ou erro padrao.
export const apiGet = (path) => request("GET", path);
// Envia POST com JSON.
export const apiPost = (path, body) => request("POST", path, body);
// Envia PUT com JSON.
export const apiPut = (path, body) => request("PUT", path, body);
// Faz DELETE sem corpo.
export const apiDelete = (path) => request("DELETE", path);
