import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {createHash, timingSafeEqual} from 'node:crypto'
import vm from 'node:vm'
import {cats, methods} from '../mobile/model.mjs'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const owner = crypto.randomUUID(), other = crypto.randomUUID()
const key = crypto.randomUUID() + crypto.randomUUID()
const hash = createHash('sha256').update(key).digest('hex')
const edge = read('supabase/functions/virum-excel/index.ts')
const expense = (changes = {}) => ({
  id:crypto.randomUUID(), owner,
  payload:{type:'Gasto', date:'2027-01-01', category:'Ahorro', amount:1234,
    method:'Débito', note:'=1+1', created:1, privateField:true, ...changes}
})
const a = expense(), b = expense(), c = expense({method:'Crédito',category:'Otros',created:2})
const old = {...a, id:'mg-g-0004'}
const page = [old, {...expense(),owner:other}, expense({type:'Ingreso'}), expense({type:'Pago TC'}),
  expense({deleted:true}), {...a,id:'settings'}, a, b, c]
let handler, requests = 0, pages = [page]
const ctx = vm.createContext({
  crypto, TextEncoder, Response, URL, URLSearchParams, AbortSignal, timingSafeEqual,
  Deno:{serve:f => {handler=f}, env:{get:name => name==='SUPABASE_URL'?'https://example.invalid':'mock'}},
  fetch:async (url,opts) => {
    assert.equal(url.searchParams.get('owner'),'eq.'+owner)
    assert.equal(url.searchParams.get('payload->>type'),'eq.Gasto')
    assert.equal(opts.headers.apikey,'mock')
    requests++
    return Response.json(pages.shift())
  }
})
const invoke = token => handler(new Request('https://example.invalid/?owner='+other,{
  method:'POST', headers:{'x-virum-reader':token}
}))
const run = source => vm.runInContext(stripTypeScriptTypes(source.replace(/^import .*$/m,'')),ctx)
run('{\n'+edge+'\n}')
assert.equal((await invoke(key)).status,503)
run(edge.replace('__OWNER_UUID__', owner).replace('__READER_SHA256__', hash))
assert.equal((await invoke('')).status,401)
assert.equal((await invoke('z'.repeat(72))).status,401)
assert.equal(requests,0)
const res = await invoke(key)
assert.equal(res.status,200)
const {expenses} = await res.json()
assert.deepEqual(expenses.map(e=>e.id).sort(),[a.id,b.id,c.id].sort())
assert.ok(expenses.every(e=> !('owner' in e) && !('privateField' in e)))
pages = [Array.from({length:500},()=>expense()),[c]]
assert.equal((await (await invoke(key)).json()).expenses.length,501)
assert.equal(requests,3)

// Execute the actual Google batch and Drive export logic with in-memory services.
const source = read('src/Code.gs').split('const HTML_')[0] + '\n' + read('src/Virum.gs')
function fixture() {
  const rows = Array.from({length:996},()=>Array(7).fill(''))
  rows[0]=[46000,'manual','','',1234,'','old-id']
  const state = {expectedMd5:'initial',backupId:'backup',virumReader:key}
  const props = {
    getProperties:()=>({...state}), getProperty:k=>state[k],
    setProperty:(k,v)=>{state[k]=v}, setProperties:v=>Object.assign(state,v),
    deleteProperty:k=>{delete state[k]}
  }
  const f = {rows,state,md5:'initial',writes:0,uploads:0,items:expenses,locked:false,code:200}
  const sheet = {
    getMaxRows:()=>1000,
    getRange:(r,col,n,width)=>({
      getValues:()=>rows.map(r=>r.slice()), setNumberFormat:()=>{},
      setValues:batch=>{
        assert.equal(width,7)
        assert.equal(col,1)
        assert.equal(batch.length,n)
        f.writes++
        batch.forEach((v,i)=>{rows[r-5+i]=Array.from(v)})
      }
    })
  }
  const blob={setContentType(){return this},getContentType:()=>'',getBytes:()=>[]}
  const part=(name,text)=>({getName:()=>name,getDataAsString:()=>text})
  const script=vm.createContext({
    Date,console:{log:()=>{}},
    Utilities:{formatDate:d=>d.toISOString().slice(0,10),
      unzip:()=>[part('xl/workbook.xml','2027-01 Enero'),
        part('[Content_Types].xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml'),
        part('xl/sharedStrings.xml', f.stale?'':rows.map(r=>r[6]).join(','))],
      newBlob:()=>blob,zip:()=>blob},
    LockService:{getScriptLock:()=>({tryLock:()=>!f.locked&&(f.locked=true),releaseLock:()=>{f.locked=false}})},
    PropertiesService:{getScriptProperties:()=>props},
    UrlFetchApp:{fetch:(url,opt)=>{
      assert.equal(opt.headers['X-Virum-Reader'],key)
      assert.equal(opt.followRedirects,false)
      return {getResponseCode:()=>f.code,getContentText:()=>JSON.stringify({expenses:f.items})}
    }},
    SpreadsheetApp:{flush:()=>{if(f.lost)throw Error('lost')}},
    DriveApp:{getFileById:()=>({})}
  })
  vm.runInContext(source,script)
  script.owner_=()=>{}
  script.book_=()=>({getSheetByName:()=>sheet,getSheets:()=>[{getName:()=> '2027-01 Enero'}]})
  script.categories_=()=>['Inversión / ahorro','Otros / imprevistos','Alimentación','Transporte',
    'Servicios','Salud','Uso personal','Cuotas']
  script.ensureMonthlySheets_=()=>{}
  script.meta_=()=>({file:{md5Checksum:f.md5,mimeType:'application/vnd.ms-excel.sheet.macroenabled.12'},etag:'checked'})
  script.digest_=()=> 'export-'+f.writes
  script.api_=(_url,opt)=>{
    if(!opt)return {getBlob:()=>blob}
    assert.equal(opt.headers['If-Match'],'checked')
    f.uploads++
    f.md5=state.pendingMd5
    if(f.timeout)throw Error('timeout')
  }
  f.run=()=>script.sincronizarVirum()
  f.groups=()=>script.monthlyGroups_(rows,[],[],'2027-01-01')
  return f
}
let f=fixture()
f.items=[{id:old.id},...expenses,expenses[0]]
f.run()
assert.equal(f.writes,1)
assert.equal(f.uploads,1)
assert.equal(f.rows[0][6],'old-id')
assert.equal(f.rows[1][1],"'=1+1")
assert.deepEqual(f.rows[1].slice(2,5),['Inversión / ahorro','Débito / Transferencia',1234])
assert.deepEqual(f.rows[3].slice(2,4),['Otros / imprevistos','Tarjeta de crédito'])
assert.equal(f.groups()['2027-01'].expenses.length,3)
assert.match(f.rows[1][5],/YEAR\(A6\)/)
f.rows[1][1]='manual edit'
f.run()
assert.equal(f.rows[1][1],'manual edit')
assert.equal(f.writes,1)
assert.equal(f.uploads,1)
for (const fault of ['lost','stale','timeout']) {
  f=fixture()
  f[fault]=true
  assert.throws(f.run)
  assert.ok(f.state.virumPending)
  assert.equal(f.locked,false)
  f[fault]=false
  f.run()
  f.run()
  assert.equal(f.writes,1)
  assert.equal(f.rows.filter(r=>r[6]).length,4)
  assert.equal(f.state.virumPending,undefined)
  assert.equal(f.md5,f.state.expectedMd5)
}
f=fixture()
f.items=[{id:old.id}]
f.run()
assert.equal(f.uploads,0)
f.items=expenses
f.md5='external'
assert.throws(f.run,/cambió/)
f.md5='initial'
f.code=401
assert.throws(f.run,/401/)
f.code=200
f.locked=true
assert.throws(f.run,/ocupado/)
f.locked=false
f.rows.at(-1)[0]=46001
assert.throws(f.run,/Ampliá/)
assert.equal(f.writes,0)
f=fixture()
f.items=cats.flatMap(category=>methods.map(method=>({
  ...expenses[0], id:crypto.randomUUID(), category, method, note:''
})))
f.run()
assert.equal(f.rows.filter(r=>r[6]).length,1+cats.length*methods.length)
assert.equal(f.rows.filter(r=>r[3]==='Efectivo').length,cats.length)
f=fixture()
f.items=[expenses[0],{...expenses[1],date:'2027-02-30'}]
assert.throws(f.run,/fecha/)
assert.equal(f.writes,0)
f.items=expenses
f.rows[1][6]=a.id
f.run()
assert.equal(f.rows.filter(r=>r[6]===a.id).length,1)
assert.equal(f.rows.filter(r=>r[6]).length,4)
console.log('PASS: private Virum feed, pagination, owner isolation, migration exclusion, duplicate IDs, distinct equal purchases, monthly grouping, safe Drive retries and external changes.')
