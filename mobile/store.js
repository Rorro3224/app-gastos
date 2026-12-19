import {Capacitor} from '@capacitor/core'
import {CapacitorSQLite as sql} from '@capacitor-community/sqlite'
import {deviceStorage} from './sqlite.mjs'
import {createClient} from '@supabase/supabase-js'
const url=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const cloud=url&&key?createClient(url,key,{auth:{detectSessionInUrl:false}}):null
export let username=''
const device=Capacitor.isNativePlatform()?deviceStorage(sql,'bolsillo'):null
let user='local'
export async function init(){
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
 const raw=device?await device.read(user):localStorage.getItem('bolsillo:'+user)
 return raw?JSON.parse(raw):{}
}
export async function save(data){
 const body=JSON.stringify(data)
 if(device)await device.save(user,body)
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
