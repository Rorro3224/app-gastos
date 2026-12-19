import {createIcons,UserRound,LockKeyhole,Eye,EyeOff,ArrowRight,ShieldCheck} from 'lucide'
import {brand} from './welcome.js'
import './account.css'
import {recovery} from './recovery.js'

const icons={UserRound,LockKeyhole,Eye,EyeOff,ArrowRight,ShieldCheck}
const messages={
 invalid_credentials:'El usuario o la contraseña no coinciden.',
 invalid:'Revisá el usuario y la contraseña.',
 taken:'Ese usuario ya está en uso. Probá con otro.',
 limit:'Se alcanzó el límite de registros. Intentá más tarde.',
 over_request_rate_limit:'Demasiados intentos. Esperá unos minutos.',
 unavailable:'No pudimos crear tu cuenta. Volvé a intentar en unos minutos.'
}

export function account(client){
 const form=document.createElement('form')
 form.className='account'
 document.body.append(form)
 const get=selector=>form.querySelector(selector)
 let signup=false,busy=false,username=''
 function draw(){
  const action=signup?'Crear cuenta':'Iniciar sesión'
  form.innerHTML=`
   <strong class="wordmark">${brand}</strong>
   <div class="account-body">
    <h1>${signup?'Creá tu cuenta':'Te damos la bienvenida'}</h1>
    <p>${signup?'Guardá tus gastos y ajustes en tu cuenta personal.':'Ingresá para ver tu presupuesto y tus movimientos.'}</p>
    <div class="account-tabs">
     <button type="button" aria-pressed="${!signup}" data-mode="in">Iniciar sesión</button>
     <button type="button" aria-pressed="${signup}" data-mode="up">Crear cuenta</button>
    </div>
    <p class="notice" role="status"></p>
    <label>Nombre de usuario
     <span><i data-lucide="user-round"></i><input type="text" name="username" autocomplete="username" spellcheck="false" autocapitalize="none" maxlength="24" required placeholder="Ej. mi_usuario"></span>
    </label>
    <label>Contraseña
     <span><i data-lucide="lock-keyhole"></i><input name="password" autocomplete="${signup?'new':'current'}-password" type="password" required ${signup?'minlength="8"':''} placeholder="${signup?'Mínimo 8 caracteres':'Tu contraseña'}">
     <button type="button" data-show aria-label="Mostrar contraseña"><i data-lucide="eye"></i></button></span>
    </label>
    ${signup?'<label>Repetí la contraseña<span><i data-lucide="lock-keyhole"></i><input type="password" name="repeat" autocomplete="new-password" required placeholder="Confirmá tu contraseña"></span></label>':''}
    ${signup?'<label class="enroll"><input type="checkbox" name="enroll">Agregar correo o teléfono al terminar la bienvenida</label>':''}
    <small role="alert"></small>
    <button class="primary">${action}<i data-lucide="arrow-right"></i></button>
    ${signup?'':'<button type="button" data-forgot>Olvidé mi contraseña</button>'}
   </div>
   <small class="privacy"><i data-lucide="shield-check"></i> Cerrá sesión si compartís este dispositivo.</small>`
  get('[name=username]').value=username
  createIcons({icons,root:form})
 }
 form.onclick=e=>{
  const button=e.target.closest('button[type=button]')
  if(!button||busy)return
  if(button.hasAttribute('data-forgot')){
   return recovery(client,true,name=>{
    username=name||''
    draw()
    get('.notice').textContent='Contraseña actualizada. Iniciá sesión y generá otra clave de respaldo en Configuración.'
   })
  }
  if(button.dataset.mode){
   username=get('[name=username]').value
   signup=button.dataset.mode==='up'
   draw()
  }else{
   const input=get('[name=password]'),show=input.type==='password'
   input.type=show?'text':'password'
   button.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña')
   button.innerHTML=`<i data-lucide="${show?'eye-off':'eye'}"></i>`
   createIcons({icons,root:form})
  }
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(busy)return
  const fields=new FormData(form),password=fields.get('password')
  username=fields.get('username').trim().toLowerCase()
  const errorText=get('[role=alert]')
  errorText.textContent=''
  if(!/^[a-z][a-z0-9_]{3,23}$/.test(username)){
   errorText.textContent='Usá de 4 a 24 letras sin tildes, números o guion bajo. Empezá con una letra.'
   return
  }
  if(signup&&(password.trim().length<8||new TextEncoder().encode(password).length>72)){
   errorText.textContent='Usá al menos 8 caracteres y hasta 72 bytes.'
   return
  }
  if(signup&&password!==fields.get('repeat')){
   errorText.textContent='Las contraseñas no coinciden.'
   return
  }
  busy=true
  const submit=get('.primary')
  submit.disabled=true
  submit.textContent=signup?'Creando cuenta…':'Ingresando…'
  try{
   if(signup){
    const result=await client.functions.invoke('virum-register',{body:{username,password}})
    if(result.error){
     const cause=await result.error.context?.json?.().catch(()=>null)
     throw new Error('Registro',{cause:cause?.code})
    }
    if(result.data?.code!=='created')throw Error('Registro')
    if(fields.has('enroll'))sessionStorage.setItem('setupContacts',username)
    signup=false
    draw()
    get('.primary').disabled=true
    get('.primary').textContent='Ingresando…'
   }
   const {data,error}=await client.auth.signInWithPassword({email:username+'@users.virum.invalid',password})
   if(error)throw error
   if(!data.session)throw Error('Sesión no disponible')
  }catch(err){
   get('[role=alert]').textContent=messages[err.code||err.cause]||(err.status?'No pudimos completar la solicitud. Revisá tus datos.':'No pudimos conectar. Revisá tu conexión y volvé a intentar.')
   get('.primary').disabled=false
   get('.primary').textContent=signup?'Crear cuenta':'Iniciar sesión'
  }finally{busy=false}
 }
 draw()
}
