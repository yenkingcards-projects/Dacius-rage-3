import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = file => readFileSync(new URL('../'+file, import.meta.url),'utf8');
const legal=read('privacy.html'), html=read('index.html'), sw=read('sw.js');
assert.match(legal, /<h2 id="privacy-title">Privacy<\/h2>/);
assert.match(legal, /<h2 id="terms-title">Terms of use<\/h2>/);
assert.match(legal, /local storage/);
assert.doesNotMatch(legal, /<script\b|<iframe\b|<form\b|<img\b/i);
assert.match(html, /rel="privacy-policy" href="privacy\.html"/);
const isFour=html.includes('name="dr4-build"');
if(isFour){
 const ui=read('js/ui.js');
 assert.match(ui, /privacy-link" href="privacy\.html"/);
 assert.match(ui, /closest\?\.\('\.privacy-link'\)/);
 const build=html.match(/name="dr4-build" content="([^"]+)"/)?.[1];
 assert.ok(build && sw.includes("const RELEASE = '"+build+"'"));
 assert.match(sw,/u\.pathname === new URL\('privacy\.html', HOME\)\.pathname/);
}else{
 assert.match(read('js/main.js'), /class="privacy-links"><a href="privacy\.html"/);
 assert.match(sw, /'index\.html', 'privacy\.html'/);
}
console.log('PASS standalone notice, local links and offline cache routing.');
