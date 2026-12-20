import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
import './virum-excel.mjs';
const read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
const backend=read('backend.js');
function fixture(){
 const rows=Array.from({length:996},()=>Array(7).fill(''));let writes=0,flushFail=false,lockAvailable=true,release=0;
 const sh={getRange:(...args)=>args[0]==='A5:G1000'?{getValues:()=>rows.map(r=>r.slice())}:{setNumberFormat:()=>{},setValues:a=>{writes++;rows[args[0]-5]=a[0].slice();rows[args[0]-5][1]=rows[args[0]-5][1].replace(/^'/,'');}}};
 const c=vm.createContext({Date,console,Utilities:{formatDate:d=>d.toISOString().slice(0,10)},SpreadsheetApp:{flush:()=>{if(flushFail){flushFail=false;throw Error('Connection lost after commit');}}},LockService:{getScriptLock:()=>({tryLock:()=>lockAvailable,releaseLock:()=>release++})}});
 vm.runInContext(backend,c);c.owner_=()=>{};c.book_=()=>({getSheetByName:()=>sh});c.categories_=()=>['Alimentación','Transporte'];
 c.sync_=()=>{throw Error('Must not export while committing purchase');};
 return{c,rows,get writes(){return writes},set flushFail(v){flushFail=v},set lockAvailable(v){lockAvailable=v}};
}
const p={id:'purchase-test-reference-0001',date:'2026-12-12',description:'Almuerzo',category:'Alimentación',payment:'Efectivo',amount:15000};
let f=fixture();let r=f.c.savePurchase(p);assert.equal(r.saved,true);assert.equal(f.writes,1);assert.equal(f.c.getPurchaseStatus(p).saved,true);assert.equal(f.c.savePurchase(p).alreadyRegistered,true);assert.equal(f.writes,1);
f.rows[0][1]='Edited later';assert.equal(f.c.savePurchase(p).purchase.description,'Edited later');assert.equal(f.writes,1);
f=fixture();f.flushFail=true;assert.throws(()=>f.c.savePurchase(p),/after commit/);assert.equal(f.c.getPurchaseStatus(p).saved,true);assert.equal(f.c.savePurchase(p).alreadyRegistered,true);assert.equal(f.writes,1);
f=fixture();assert.equal(f.c.getPurchaseStatus(p).missing,true);assert.equal(f.writes,0);for(const bad of[{amount:0},{category:'Invalid'},{date:'2026-02-30'}]){assert.equal(f.c.savePurchase({...p,...bad}).rejected,true);assert.equal(f.writes,0);}assert.equal(f.c.savePurchase(p).saved,true);
f=fixture();f.lockAvailable=false;assert.throws(()=>f.c.getPurchaseStatus(p),/guardando/);assert.throws(()=>f.c.savePurchase(p),/guardándose/);assert.equal(f.writes,0);
f=fixture();f.rows[0]=[46357,'','','','',null,'existing-id-0000001'];assert.equal(f.c.savePurchase(p).row,6);
const groups=f.c.monthlyGroups_([[new Date('2026-11-30T12:00:00Z'),'','','',5],[new Date('2026-12-02T12:00:00Z'),'','','',7],[new Date('2026-11-01T12:00:00Z'),'','','',8]],[[46358,'','','35000']],[[46393,46352,714599]],'2027-01-01');
assert.deepEqual(Object.keys(groups).sort(),['2026-11','2026-12','2027-01']);assert.equal(groups['2026-11'].expenses[0].row,7);assert.equal(groups['2026-11'].payments.length,1);assert.equal(groups['2026-12'].incomes.length,1);
const plan=f.c.monthlyPlan_('2026-12',groups['2026-12']);assert.equal(plan.rows[7][0],"=IF('Gastos'!A6=\"\",\"\",'Gastos'!A6)");assert.match(plan.rows[2][1],/DATE\(2026,13,1\)/);assert.ok(plan.rows.every(r=>r.length===7));assert.ok(plan.rows.some(r=>r[0]==='Sin movimientos registrados.'));
// Exercise actual client callbacks, with no network or financial writes.
function clientFixture(){
 const els=new Map(),el=id=>{if(!els.has(id))els.set(id,{value:'',textContent:'',disabled:false,style:{}});return els.get(id);};let calls=[],notice='',sent,stored=p;
 const c=vm.createContext({console,clearTimeout:()=>{},setTimeout:()=>1,crypto:{randomUUID:()=> 'fresh-reference-0000001'},document:{querySelectorAll:()=>[]},$:el,money:n=>'G. '+n,shortDate:s=>s,busy:false,pending:{...p},pendingCard:null,selected:'',appToday:'2026-12-12',ready:true,setBusy:v=>c.busy=v,notify:s=>notice=s,storePending:v=>{c.pending=v;stored=v},render:()=>{c.busy=false},failure:()=>{}});
 c.google={script:{get run(){const h={};return{withSuccessHandler(fn){h.ok=fn;return this;},withFailureHandler(fn){h.fail=fn;return this;},getPurchaseStatus(payload){calls.push({name:'status',payload,...h});},savePurchase(payload){sent=payload;calls.push({name:'save',payload,...h});},getAppData(){calls.push({name:'data',...h});},syncExcel(){calls.push({name:'sync',...h});}}}}};
 vm.runInContext(read('purchase-client.js'),c);return{c,el,calls,get notice(){return notice},get sent(){return sent},get stored(){return stored}};
}
let u=clientFixture();u.c.checkPending();assert.equal(u.calls[0].name,'status');u.calls[0].ok({saved:true});assert.equal(u.stored,null);assert.equal(u.calls[1].name,'data');assert.equal(u.calls.filter(x=>x.name==='save').length,0);
u=clientFixture();u.c.checkPending();u.calls[0].ok({missing:true});assert.equal(u.el('amount').value,'15000');assert.equal(u.c.busy,false);u.el('amount').value='16000';u.el('form').onsubmit({preventDefault(){}});assert.equal(u.sent.id,p.id);assert.equal(u.sent.amount,16000);u.calls.at(-1).ok({rejected:true,message:'Review date'});assert.equal(u.stored.id,p.id);assert.equal(u.c.busy,false);
u=clientFixture();u.c.checkPending();u.calls[0].fail(Error('offline'));assert.equal(u.stored.id,p.id);assert.equal(u.c.busy,false);assert.match(u.notice,/Conservamos/);
console.log('PASS: atomic save; no export during save; lost response recovery; repeated ID and edited row; missing, rejected and locked requests; numeric dates; month/year grouping; monthly formulas; client saved/missing/rejected/offline recovery with same ID.');
