import {createIcons,ArrowLeft,ShieldCheck,KeyRound} from 'lucide'
import './recovery.css'

const errors={
 invalid:'Ingresá un correo válido o un número con código de país. En Paraguay también podés usar 09xx xxx xxx.',
 denied:'Iniciá sesión nuevamente para ver tus contactos.',
 current:'Revisá tu contraseña actual. Si hiciste varios intentos, esperá unos minutos.',
 password:'Elegí una contraseña diferente de al menos 8 caracteres.',
 mismatch:'El contacto o la clave no coinciden, o la clave ya fue utilizada.'
}
const fallback='No pudimos completar la solicitud. Revisá tu conexión y volvé a intentar.'
const input=(name,label,placeholder,type='text',autocomplete='off',required=true)=>`
 <label>${label}<input name="${name}" type="${type}" autocomplete="${autocomplete}" autocapitalize="none" spellcheck="false" placeholder="${placeholder}" ${required?'required':''}></label>`

export async function recovery(client,reset=false,onReset){
 const dialog=document.createElement('dialog')
 dialog.className='recovery'
 document.body.append(dialog)
 const get=s=>dialog.querySelector(s)
 let waiting=false
 dialog.addEventListener('cancel',e=>{if(waiting)e.preventDefault()})
 dialog.onclose=()=>dialog.remove()
 dialog.showModal()
 const draw=(title,description,body,action,icon='shield-check')=>{
  dialog.innerHTML=`<form>
   <div class="recovery-head"><button type="button" aria-label="Volver" data-back><i data-lucide="arrow-left"></i></button>Virum<i data-lucide="${icon}"></i></div>
   <h1>${title}</h1><p>${description}</p>${body}
   <small role="alert"></small>
   ${action?`<button class="primary">${action}</button>`:''}
  </form>`
  get('[data-back]').onclick=()=>{if(!waiting)dialog.close()}
  get('form').onsubmit=submit
  createIcons({root:dialog,icons:{ArrowLeft,ShieldCheck,KeyRound}})
  dialog.scrollTop=0
 }
 async function call(body){
  const {data,error}=await client.functions.invoke('virum-recovery',{body})
  if(error||!['saved','reset','profile'].includes(data?.code))throw Error(errors[data?.code]||fallback)
  return data
 }
 async function submit(e){
  e.preventDefault()
  if(waiting)return
  const values=Object.fromEntries(new FormData(e.target))
  const alert=get('[role=alert]')
  alert.textContent=''
  if(reset){
   if(values.password!==values.repeat){alert.textContent='Las contraseñas no coinciden.';return}
   if(values.password.trim().length<8||new TextEncoder().encode(values.password).length>72){
    alert.textContent='Usá al menos 8 caracteres. Si tu contraseña es muy larga, acortala.'
    return
   }
   delete values.repeat
  }else if(!values.email.trim()&&!values.phone.trim()){
   alert.textContent='Agregá tu correo, tu teléfono o ambos.'
   return
  }
  waiting=true
  const button=get('.primary'),label=button.textContent
  button.disabled=true
  button.textContent='Guardando…'
  try{
   const result=await call({action:reset?'reset':'save',...values})
   if(reset){
    dialog.close()
    onReset(result.username)
    return
   }
   draw('Guardá tu clave','La vas a necesitar junto con tu correo o teléfono para cambiar la contraseña.',
    `<code tabindex="0"></code><p class="hint">Guardala fuera de Virum. Solo se muestra ahora y sirve una vez. Cualquier clave anterior dejó de funcionar.</p>
     <button type="button" class="primary" data-done>Ya la guardé</button>`,null,'key-round')
   get('code').textContent=result.backup.toUpperCase().match(/.{4}/g).join('-')
   get('[data-done]').onclick=()=>dialog.close()
  }catch(err){
   alert.textContent=err.message
   button.disabled=false
   button.textContent=label
  }finally{waiting=false}
 }
 if(reset){
  draw('Recuperá tu cuenta','Usá el contacto guardado y la clave de respaldo que generaste en Virum. No enviamos códigos por correo ni SMS.',
   input('identifier','Correo o teléfono','Correo o número registrado')+
   input('backup','Clave de respaldo','8 grupos de 4 caracteres','text','off')+
   input('password','Nueva contraseña','Mínimo 8 caracteres','password','new-password')+
   input('repeat','Repetí la contraseña','Confirmá tu contraseña','password','new-password'),
   'Cambiar contraseña','key-round')
  return
 }
 draw('Datos de recuperación','Consultando tus contactos…','',null)
 try{
  const profile=await call({action:'read'})
  if(!dialog.open)return
  draw('Datos de recuperación','Agregá uno o ambos contactos. Para recuperar el acceso también vas a necesitar tu clave de respaldo.',
   input('email','Correo electrónico','nombre@correo.com','email','email',false)+
   input('phone','Teléfono','Ej. 0981 123 456','tel','tel',false)+
   input('password','Contraseña actual','Confirmá tu identidad','password','current-password')+
   `<p class="hint">${profile.active?'Tenés una clave activa. Si guardás, la nueva la reemplazará.':'Al guardar, vas a recibir una clave de un solo uso en esta pantalla.'}</p>`,
   profile.active?'Guardar y reemplazar clave':'Guardar y generar clave')
  get('[name=email]').value=profile.email
  get('[name=phone]').value=profile.phone
 }catch(err){
  if(dialog.open)get('[role=alert]').textContent=err.message
  if(dialog.open)get('p').textContent='Volvé a Configuración para reintentar.'
 }
}
