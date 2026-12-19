// Public beta registration. Accept only our application's publishable key.
// Neither the client nor the request chooses an email address, role or metadata.
const project = Deno.env.get('SUPABASE_URL')!
const publicKeys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}')
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const headers = {
 'Access-Control-Allow-Origin':'*',
 'Access-Control-Allow-Methods':'POST, OPTIONS',
 'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type',
 'Cache-Control':'no-store'
}
const reply = (status:number, code:string)=>Response.json({code},{status,headers})

Deno.serve(async req=>{
 if(req.method==='OPTIONS') return new Response(null,{status:204,headers})
 if(req.method!=='POST') return reply(405,'method')
 const key=req.headers.get('apikey')
 if(!key || !Object.values(publicKeys).includes(key)) return reply(401,'key')
 if(Number(req.headers.get('content-length'))>2048) return reply(413,'size')
 const body=await req.json().catch(()=>null)
 const name=body?.username, password=body?.password
 if(typeof name!=='string'||!/^[a-z][a-z0-9_]{3,23}$/.test(name)||
    typeof password!=='string'||password.length<8||password.trim().length<8||
    new TextEncoder().encode(password).length>72) return reply(400,'invalid')
 const authHeaders={'Content-Type':'application/json',apikey:service,Authorization:'Bearer '+service}
 try{
  const quota=await fetch(project+'/rest/v1/rpc/virum_registration_slot',{method:'POST',headers:authHeaders,body:'{}'})
  if(!quota.ok) return reply(503,'unavailable')
  if(await quota.json()!==true) return reply(429,'limit')
  // .invalid aliases do not identify real mailboxes. No mail is sent.
  const response=await fetch(project+'/auth/v1/admin/users',{
   method:'POST',headers:authHeaders,
   body:JSON.stringify({email:name+'@users.virum.invalid',password,email_confirm:true})
  })
  if(response.ok) return reply(201,'created')
  const reason=await response.json().catch(()=>({}))
  if(['email_exists','user_already_exists'].includes(reason.code||reason.error_code)) return reply(409,'taken')
  if(response.status===429) return reply(429,'limit')
  return reply(503,'unavailable')
 }catch{ return reply(503,'unavailable') }
})
