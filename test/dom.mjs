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
  const { createCanvas } = req('@napi-rs/canvas');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script[^>]*><\/script>/g, '');
  const dom = new JSDOM(html, { url: 'http://localhost/?debug', pretendToBeVisual: true });
  const w = dom.window;
  w.HTMLCanvasElement.prototype.getContext = function () { if (!this._c) {
      this._c = createCanvas(this.width || 300, this.height || 150);
      // a page canvas drawn onto another one: hand over the real canvas behind it, as a browser would
      const x = this._c.getContext('2d'), di = x.drawImage; x.drawImage = function (img, ...a) { return di.call(this, img._c || img, ...a); };
    }
    return this._c.getContext('2d'); };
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
