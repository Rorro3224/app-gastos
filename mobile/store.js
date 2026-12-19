import {Capacitor} from '@capacitor/core'
import {CapacitorSQLite as sql} from '@capacitor-community/sqlite'
import {createClient} from '@supabase/supabase-js'
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const cloud=url&&key?createClient(url,key,{auth:{detectSessionInUrl:false}}):null
export let username=''
const database='bolsillo',native=Capacitor.isNativePlatform()
let user='local'
export async function init(){
 if(native){
 await sql.createConnection({database,version:1,encrypted:false,mode:'no-encryption',readonly:false})
 await sql.open({database})
 await sql.execute({database,statements:'CREATE TABLE IF NOT EXISTS state (owner TEXT PRIMARY KEY, body TEXT NOT NULL);'})
 }
 if(cloud){
  const {data:{session},error}=await cloud.auth.getSession()
  if(error)throw error
  user=session?.user.id||'local'
  username=session?.user.email?.split('@')[0]||''
  cloud.auth.onAuthStateChange((event,current)=>{
   if((current?.user.id||'local')!==user){
    document.body.replaceChildren()
    location.reload()
   }
  })
 }
 return user
}
export async function read(){
 const raw=native?(await sql.query({database,statement:'SELECT body FROM state WHERE owner=?',values:[user]})).values[0]?.body:localStorage.getItem('bolsillo:'+user)
 return raw?JSON.parse(raw):{}
}
export async function save(data){
 const body=JSON.stringify(data)
 if(native)await sql.run({database,statement:'INSERT OR REPLACE INTO state(owner,body) VALUES(?,?)',values:[user,body]})
 else localStorage.setItem('bolsillo:'+user,body)
}
export async function sync(data){
 if(!cloud||user==='local')return data
 const dirty=Object.entries(data).filter(([,v])=>v.dirty)
 if(dirty.length){
 const {error}=await cloud.from('records').upsert(dirty.map(([id,{dirty,...payload}])=>({owner:user,id,payload})))
 if(error)throw error
 }
 const result=Object.create(null)
 for(let from=0;;from+=500){
 const {data:page,error}=await cloud.from('records').select('owner,id,payload').eq('owner',user).order('id').range(from,from+499)
 if(error)throw error
 for(const r of page){
   if(r.owner!==user)throw Error('Cuenta incorrecta')
   const {dirty,...payload}=r.payload
   result[r.id]=payload
  }
 if(page.length<500)break
 }

 if(dirty.some(([id])=>!Object.hasOwn(result,id)))throw Error('Guardado sin confirmar')
 return result
}
