// Synthetic regression checks only. No external calls or database writes.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import ts from 'typescript';
const source = fs.readFileSync('artifacts/api-server/src/routes/admin.ts','utf8');
const fragment = source.slice(source.indexOf('async function sendExpoPushMessages'), source.indexOf('router.get("/admin/session"'));
for (const tickets of [[], [{status:'ok'}], [{status:'error',details:{error:'DeviceNotRegistered'}},{status:'ok'}]]) {
  const context={fetch:async()=>({ok:true,json:async()=>({data:tickets})})};
  vm.runInNewContext(ts.transpileModule(fragment,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText,context);
  const counts=await context.sendExpoPushMessages(['synthetic-a','synthetic-b'],'test','test',{log:{warn(){},error(){}}});
  assert.equal(counts.acceptedCount+counts.failedCount,2);
}
console.log('PASS: each recipient counted once with missing, partial and mixed Expo tickets (mock only).');
const routes=fs.readFileSync('artifacts/api-server/src/routes/account-sync.ts','utf8');
assert.match(routes,/protocol !== 2/);
assert.match(routes,/expectedUpdatedAt/);
assert.match(routes,/\.for\("update"\)/);
assert.match(routes,/status\(409\)/);
console.log('PASS: source guards for versioned writes, row lock and conflict response.');
for(const file of ['app/body-progress.tsx','app/(tabs)/coach.tsx']) {
 const text=fs.readFileSync(`artifacts/macro-tracker/${file}`,'utf8');
 assert.match(text,/usePrivateOwner/);assert.match(text,/owner\.key/);assert.match(text,/owner\.active/);assert.match(text,/owner\.signal/);
}
console.log('PASS: source guards for owner-scoped sensitive storage and request cancellation; not a device isolation test.');
