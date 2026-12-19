import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'

// Exercise the real Supabase JS client without contacting a project or sending email.
const origin='https://virum-test.supabase.co'
process.env.VITE_SUPABASE_URL=origin
process.env.VITE_SUPABASE_PUBLISHABLE_KEY='sb_publishable_test_only'
const server=await createServer({server:{host:'127.0.0.1',port:4195,strictPort:true}})
await server.listen()
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||undefined})
const users=new Map(),records=new Map()
const a='demo_a',b='demo_b'
const password=crypto.randomUUID()
let offline=false
async function mock(route){
 const req=route.request(),url=new URL(req.url())
 const send=(json,status=200)=>route.fulfill({status,json})
 const body=req.postDataJSON()
 if(url.pathname==='/functions/v1/virum-register'){
  const user={id:crypto.randomUUID(),email:body.username+'@users.virum.invalid'}
  users.set(user.email,user)
  return send({code:'created'},201)
 }
 if(url.pathname==='/auth/v1/token'){
  const user=users.get(body.email)
  if(!user||body.password!==password)return send({code:'invalid_credentials',message:'Invalid login'},400)
  return send({access_token:user.id,refresh_token:crypto.randomUUID(),expires_in:3600,token_type:'bearer',user})
 }
 if(url.pathname==='/auth/v1/logout')return route.fulfill({status:204})
 if(url.pathname==='/rest/v1/records'){
  if(offline)return send({message:'Unavailable'},400)
  const id=req.headers().authorization.slice(7)
  if(!records.has(id))records.set(id,new Map())
  const rows=records.get(id)
  if(req.method()==='POST'){
   for(const r of body){
    assert.equal(r.owner,id)
    assert.ok(!('dirty' in r.payload))
    rows.set(r.id,r)
   }
   return route.fulfill({status:201})
  }
  assert.equal(url.searchParams.get('owner'),'eq.'+id)
  return send([...rows.values()])
 }
 throw Error(url.pathname)
}
try{
 const p=await browser.newPage({viewport:{width:384,height:830},hasTouch:true,isMobile:true})
 p.setDefaultTimeout(8000)
 await p.route(origin+'/**',mock)
 p.on('pageerror',e=>console.error(e.message))
 await p.goto('http://127.0.0.1:4195')
 const submit=()=>p.tap('.account .primary')
 const action=id=>p.locator('[data-action="'+id+'"]').first().tap()
 const waitSaved=()=>p.waitForSelector('footer:text("Sincronizado")')
 async function signup(username){
  await p.tap('[data-mode=up]')
  await p.fill('[name=username]',username)
  await p.fill('[name=password]',password)
  await p.fill('[name=repeat]','different')
  await submit()
  assert.match(await p.innerText('[role=alert]'),/coinciden/)
  await p.fill('[name=repeat]',password)
  await submit()
  await p.waitForSelector('.identity')
 }
 async function login(username){
  await p.fill('[name=username]',username)
  await p.fill('[name=password]',password)
  await submit()
 }
 async function logout(){
  await action('settings')
  await action('account')
  await p.waitForSelector('.account')
 }
 await p.waitForSelector('.account')
 if(process.env.ACCOUNT_PREVIEW)await p.screenshot({path:process.env.ACCOUNT_PREVIEW,animations:'disabled'})
 await signup(a)
 await p.fill('[name=nickname]','Demo A')
 await p.tap('.welcome .primary')
 await p.tap('[data-salary="3044000"]')
 for(let i=0;i<3;i++)await p.tap('.welcome .primary')
 await waitSaved()
 offline=true
 await action('Gasto')
 await p.fill('[name=amount]','1000')
 await p.fill('[name=note]','Demo gasto')
 await p.tap('dialog .primary')
 await p.waitForSelector('footer:text("Sin sincronizar")')
 offline=false
 await action('sync')
 await waitSaved()
 await logout()
 await signup(b)
 await p.tap('[data-skip]')
 await waitSaved()
 assert.doesNotMatch(await p.innerText('main'),/Demo/)
 await logout()
 await p.evaluate(()=>localStorage.clear())
 await p.reload()
 await login(a)
 await waitSaved()
 assert.match(await p.innerText('main'),/Demo A/)
 assert.match(await p.innerText('main'),/Demo gasto/)
 assert.equal(await p.innerText('article h1'),'G. 3.043.000')
 console.log('Accounts: registration, session, offline retry, separation and restore passed')
}finally{await browser.close();await server.close()}
