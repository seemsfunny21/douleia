'use strict';
/* push.js must stay identical to the inline Web Push client in index.html,
   so the cached/standalone copy never drifts behind the page copy. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const push=fs.readFileSync(path.join(root,'push.js'),'utf8');
const scripts=[...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const inline=scripts.find(s=>s.includes('DouleiaPushDiagnostics'));
assert.ok(inline,'Inline push client exists in index.html');
assert.equal(push.trim(),inline.trim(),'push.js matches the inline push client');
new vm.Script(push,{filename:'push.js'});
console.log('Douleia push.js sync passed');
