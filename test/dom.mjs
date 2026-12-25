// Shared headless page for the play-through tests (jsdom + @napi-rs/canvas).
// DR3_DEPS=/path/with/node_modules points at where jsdom and @napi-rs/canvas are installed.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

export let fail = 0;
export const ok = (c, msg) => { if (!c) { fail++; console.log('FAIL', msg); } else console.log('ok  ', msg); };
export const wait = ms => new Promise(res => setTimeout(res, ms));

export async function page() {
  const req = createRequire(process.env.DR3_DEPS ? process.env.DR3_DEPS.replace(/\/?$/, '/') : import.meta.url);
  const { JSDOM } = req('jsdom');
  const { createCanvas, Image } = req('@napi-rs/canvas');
  globalThis.Image = Image; // effects decode their data-URI sprites for the native renderer
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script[^>]*><\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/?debug', pretendToBeVisual: true });
  const w = dom.window;
  // Browser drawImage/createPattern accept DOM canvases. The native test renderer only accepts
  // native canvas objects, so unwrap the backing canvas here (not in production code).
  const wrapped = new WeakSet();
  w.HTMLCanvasElement.prototype.getContext = function () {
    if (!this._c) this._c = createCanvas(this.width || 300, this.height || 150);
    const ctx = this._c.getContext('2d');
    if (!wrapped.has(ctx)) {
      wrapped.add(ctx);
      for (const method of ['drawImage', 'createPattern']) {
        const native = ctx[method].bind(ctx);
        ctx[method] = (source, ...args) => {
          if (source instanceof w.HTMLCanvasElement) { if (!source._c) source.getContext('2d'); source = source._c; }
          return native(source, ...args);
        };
      }
    }
    return ctx;
  };
  w.HTMLCanvasElement.prototype.toDataURL = function () { return this._c ? this._c.toDataURL() : 'data:,'; };
  for (const k of ['window', 'document', 'localStorage', 'navigator', 'location', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'HTMLElement', 'Event']) {
    try { globalThis[k] = k === 'window' ? w : w[k]; } catch { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
  }
  const errors = [];
  w.addEventListener('error', e => errors.push(String(e.error || e.message)));
  process.on('unhandledRejection', e => errors.push('rejection: ' + e));
  await import('../js/main.js');
  (await import('../js/rage.js')).RAGE.ms = 60; // the tap-to-charge window, shortened for tests
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const tool = a => $(`[data-a="${a}"]`).click();
  return { w, $, $$, tool, errors, S: w.__dr3.S, dr3: w.__dr3 };
}
export function done(name, errors) {
  ok(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  console.log(fail ? `${fail} ${name} checks failed` : `all ${name} checks passed`);
  process.exit(fail ? 1 : 0);
}
