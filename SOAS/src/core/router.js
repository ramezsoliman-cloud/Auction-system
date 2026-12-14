// Minimal front controller: an ordered route table of [method, pattern, handler].
export class Router {
  #routes = [];
  add(method, pattern, handler) {
    const keys = [];
    const regex = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '(\\d+)'; }) + '/?$');
    this.#routes.push({ method, regex, keys, handler });
    return this;
  }
  get = (p, h) => this.add('GET', p, h);
  post = (p, h) => this.add('POST', p, h);
  match(method, path) {
    for (const r of this.#routes) {
      if (r.method !== method) continue;
      const m = r.regex.exec(path);
      if (m) return { handler: r.handler, params: Object.fromEntries(r.keys.map((k, i) => [k, Number(m[i + 1])])) };
    }
    return null;
  }
  knows(path) { return this.#routes.some(r => r.regex.test(path)); }
}
