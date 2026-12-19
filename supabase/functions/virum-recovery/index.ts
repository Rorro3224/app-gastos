const url=Deno.env.get('SUPABASE_URL')!
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const keys=Object.values(JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}'))
const admin={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'}
const headers={
 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS',
 'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type',
 'Cache-Control':'no-store'
}
const reply=(code:string,data:object={})=>Response.json({code,...data},{headers})
const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
const hash=async(value:string)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))))
function email(raw:string){
 const v=raw.trim().toLowerCase()
 return v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)?v:null
}
function phone(raw:string){
 let v=raw.replace(/[\s()-]/g,'')
 if(/^09\d{8}$/.test(v))v='+595'+v.slice(1)
 if(/^5959\d{8}$/.test(v))v='+'+v
 return /^\+[1-9]\d{7,14}$/.test(v)?v:null
}
async function confirmPassword(key:string,user:{email:string,id:string},password:string){
 const login=await fetch(url+'/auth/v1/token?grant_type=password',{
  method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
  body:JSON.stringify({email:user.email,password})
 })
 if(!login.ok)return false
 const check=await login.json()
 const closed=await fetch(url+'/auth/v1/logout?scope=local',{
  method:'POST',headers:{apikey:key,Authorization:'Bearer '+check.access_token}
 })
 return closed.ok&&check.user?.id===user.id
}

Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
 const key=req.headers.get('apikey')
 if(req.method!=='POST'||!key||!keys.includes(key))return reply('denied')
 if(Number(req.headers.get('content-length'))>4096)return reply('invalid')
 const body=await req.json().catch(()=>null)
 if(!body||typeof body!=='object')return reply('invalid')
 const string=(x:unknown)=>typeof x==='string'?x:''
 const password=string(body.password)
 const table=url+'/rest/v1/virum_recovery'
 try{
  if(body.action==='reset'){
   const raw=string(body.identifier)
   const identifier=email(raw)||phone(raw)
   const backup=string(body.backup).replace(/[\s-]/g,'').toLowerCase()
   if(!identifier||!/^[0-9a-f]{32}$/.test(backup))return reply('mismatch')
   if(password.trim().length<8||new TextEncoder().encode(password).length>72)return reply('password')
   const digest_hex=await hash(backup)
   const claim=await fetch(url+'/rest/v1/rpc/virum_claim_backup',{
    method:'POST',headers:admin,body:JSON.stringify({digest_hex,identifier})
   })
   if(!claim.ok)return reply('unavailable')
   const owner=await claim.json()
   if(!owner)return reply('mismatch')
   const changed=await fetch(url+'/auth/v1/admin/users/'+owner,{
    method:'PUT',headers:admin,body:JSON.stringify({password})
   })
   if(!changed.ok){
    // A rejected password leaves the code usable unless it has been replaced.
    const restored=await fetch(table+'?owner=eq.'+owner+'&backup_hash=is.null',{
     method:'PATCH',headers:admin,body:JSON.stringify({backup_hash:digest_hex})
    })
    return reply(restored.ok&&changed.status===422?'password':'unavailable')
   }
   const user=await changed.json()
   return reply('reset',{username:user.email?.split('@')[0]})
  }
  // Do not trust an owner or email supplied by the caller for account selection.
  const auth=req.headers.get('authorization')
  if(!auth)return reply('denied')
  const identity=await fetch(url+'/auth/v1/user',{headers:{apikey:key,Authorization:auth}})
  if(!identity.ok)return reply('denied')
  const user=await identity.json()
  if(body.action==='read'){
   const result=await fetch(table+'?select=email,phone,backup_hash&owner=eq.'+user.id,{headers:admin})
   if(!result.ok)return reply('unavailable')
   const [row]=await result.json()
   return reply('profile',{email:row?.email||'',phone:row?.phone||'',active:!!row?.backup_hash})
  }
  if(body.action!=='save')return reply('invalid')
  const mail=string(body.email).trim(),tel=string(body.phone).trim()
  const e=email(mail),p=phone(tel)
  if((mail&&!e)||(tel&&!p)||(!e&&!p))return reply('invalid')
  if(!password||!await confirmPassword(key,user,password))return reply('current')
  const backup=hex(crypto.getRandomValues(new Uint8Array(16)))
  const result=await fetch(table+'?on_conflict=owner',{
   method:'POST',headers:{...admin,Prefer:'resolution=merge-duplicates'},
   body:JSON.stringify({owner:user.id,email:e,phone:p,backup_hash:await hash(backup)})
  })
  if(!result.ok)return reply('unavailable')
  return reply('saved',{backup})
 }catch{return reply('unavailable')}
})
