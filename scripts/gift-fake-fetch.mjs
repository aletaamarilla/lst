// Test helper: a fetch stand-in driven by a table. Never touches the network.
// An entry may be a function of the call; it may return a promise (late or never-resolving answers).
// `stall: true` answers the headers and never delivers the body, whatever the signal says.
export function fakeFetch(table) {
  const calls = [];
  async function fetchImpl(input, options = {}) {
    const url = new URL(String(input));
    const method = (options.method ?? 'GET').toUpperCase();
    const keyFull = `${method} ${url.pathname}${url.search}`;
    const keyPath = `${method} ${url.pathname}`;
    const key = keyFull in table ? keyFull : keyPath in table ? keyPath : null;
    if (!key) throw Error(`fakeFetch: ruta sin respuesta en la tabla: ${keyFull}`);
    const headers = Object.fromEntries(Object.entries(options.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    const call = {method, url: url.href, path: url.pathname, headers, body: options.body === undefined ? undefined : JSON.parse(options.body),
      signal: options.signal, redirect: options.redirect};
    calls.push(call);
    const entry = await (typeof table[key] === 'function' ? table[key](call) : table[key]);
    const {status = 200, json, stall = false} = entry;
    const never = () => new Promise(() => {});
    return {
      ok: status >= 200 && status < 300, status,
      json: stall ? never : async () => { if (json === undefined) throw Error('fakeFetch: sin cuerpo JSON'); return structuredClone(json); },
      text: stall ? never : async () => (json === undefined ? '' : JSON.stringify(json)),
    };
  }
  fetchImpl.calls = calls;
  return fetchImpl;
}
