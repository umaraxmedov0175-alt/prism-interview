const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {stripTypeScriptTypes} = require('node:module');
const source = fs.readFileSync(path.join(__dirname,'../src/lib/supabase/redirect.ts'),'utf8');
const {safeReturnPath} = new Function(stripTypeScriptTypes(source).replace(/export /g,'')+'\nreturn {safeReturnPath};')();
test('auth return paths remain on the application origin', () => {
  for (const bad of [null,'https://evil.example/','//evil.example','/\\evil.example','/\n/evil.example']) assert.equal(safeReturnPath(bad),'/app');
  assert.equal(safeReturnPath('/app/practice/new?track=consulting'),'/app/practice/new?track=consulting');
});
