import {createIcons,ArrowRight,ArrowLeft,Check,UserRound,Wallet,CreditCard,Banknote} from 'lucide'
import {salaries,methods,plan} from './model.mjs'
import logo from './virum.jpeg'
import './welcome.css'

const format=n=>n.toLocaleString('de-DE')
const money=n=>'G. '+format(n)
const icon=id=>`<i data-lucide="${id}"></i>`
const title=(headline,sub)=>`<h1 tabindex="-1">${headline}</h1><p>${sub}</p>`
export const brand=`<span class="brand"><img src="${logo}" alt=""></span>Virum`

export function welcome(settings,finish,cancel){
 const form=document.createElement('form')
 form.className='welcome'
 form.setAttribute('aria-label','Configurar Virum')
 document.body.append(form)
 const editing=!!settings.welcomed
 const profile={
  name:settings.name||'',salary:settings.salary||0,
  percent:settings.percent||0,preferred:settings.preferred||methods[0]
 }
 let step=0,variable=editing&&!profile.salary,saving=false
 const find=s=>form.querySelector(s)
 const intro=()=>`
  <div class="identity">
   <div class="orbit" aria-hidden="true"><i></i><i></i><i></i><img src="${logo}" alt=""></div>
   <h1 tabindex="-1">Virum</h1>
   <p>Tu presupuesto, a tu medida.</p>
  </div>
  <label class="nickname">¿Cómo te llamamos? <small>Opcional</small>
   <span>${icon('user-round')}<input name="nickname" maxlength="32" autocomplete="given-name" placeholder="Tu nombre"></span>
  </label>`
 const income=()=>title('¿Cuánto cobrás al mes?','Elegí una referencia de Paraguay o escribí lo que recibís en mano.')+`
  <label class="amount">Sueldo mensual
   <span>G.<input name="salary" type="text" inputmode="numeric" placeholder="Otro monto" autocomplete="off" maxlength="24"></span>
  </label>
  <div class="picks">${salaries.map(([label,hint,n])=>`
   <button type="button" data-salary="${n}"><span>${label}<small>${hint}</small></span><b>${money(n)}</b></button>`).join('')}
   <button type="button" data-salary="0"><span>Mis ingresos varían<small>Usar los cobros que registre cada mes</small></span>${icon('check')}</button>
  </div>`
 const choices=(key,items,labels)=>`<div class="choices">${items.map((x,i)=>`<button type="button" data-${key}="${x}">${labels[i]}</button>`).join('')}</div>`
 const preferences=()=>title('Armá tu plan','Elegí cuánto querés ahorrar cada mes. Podés cambiarlo cuando quieras.')+`
  <h3>Meta de ahorro</h3>
  ${choices('percent',[0,5,10,15,20],['0%','5%','10%','15%','20%'])}
  <div class="estimate" aria-live="polite"></div>
  <h3>¿Cómo solés pagar?</h3>
  ${choices('preferred',methods,methods.map((x,i)=>icon(['wallet','banknote','credit-card'][i])+x))}
  <small>Lo seleccionaremos al cargar una compra.</small>`
 const review=()=>title('Tu plan está listo','Revisá los datos antes de empezar.')+`
  <div class="estimate"></div>
  <dl>${[['Nombre',''],['Sueldo mensual',profile.salary?money(profile.salary):'Variable'],['Meta de ahorro',profile.percent+'%'],['Medio de pago',profile.preferred]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
  <small>El sueldo define tu presupuesto. Cuando cobres, registrá el ingreso una sola vez. Los presupuestos que ajustaste a mano se conservan.</small>`

 function update(){
  for(const button of form.querySelectorAll('[data-salary],[data-percent],[data-preferred]')){
   const key=Object.keys(button.dataset)[0]
   const active=key==='salary'&&!profile.salary?variable:String(profile[key])===button.dataset[key]
   button.setAttribute('aria-pressed',String(active))
  }
  if(step>=2){
   const {salary,percent}=profile
   const {budget,savings}=plan(salary,percent)
   find('.estimate').innerHTML=`<small>Presupuesto mensual</small>
    <strong>${salary?money(budget):(100-percent)+'% de tus ingresos'}</strong>
    <div class="meter"><i style="width:${percent}%"></i></div>
    <span>Para ahorrar <b>${salary?money(savings):percent+'%'}</b></span>`
  }
 }
 function draw(back=false){
  const body=[intro,income,preferences,review][step]()
  form.innerHTML=`
   ${step?`<div class="w-head"><button type="button" aria-label="Volver" data-back>${icon('arrow-left')}</button><strong>${brand}</strong><span>${step} / 3</span></div>
   <div class="progress"><i style="width:${step*100/3}%"></i></div>`:''}
   <div class="w-step ${back?'return':''}">${body}</div>
   <div class="w-actions">
    <small role="alert"></small>
    <button class="primary">${step===3?(editing?'Guardar cambios':'Entrar a Virum'):step?'Continuar':'Empezar'} ${icon(step===3?'check':'arrow-right')}</button>
    ${step===0?`<button type="button" data-skip>${editing?'Cancelar':'Configurar después'}</button>`:''}
   </div>`
  if(step===0)find('input').value=profile.name
  if(step===1)find('input').value=profile.salary?format(profile.salary):''
  if(step===3)find('dd').textContent=profile.name.trim()||'Sin definir'
  update()
  createIcons({root:form,icons:{ArrowRight,ArrowLeft,Check,UserRound,Wallet,CreditCard,Banknote}})
  window.scrollTo(0,0)
  find('h1').focus({preventScroll:true})
 }
 function error(msg){find('[role=alert]').textContent=msg}
 async function done(data){
  saving=true
  form.inert=true
  try{
   await finish({...data,welcomed:true})
   form.remove()
   window.scrollTo(0,0)
  }catch{
   error('No se pudo guardar. Volvé a intentar.')
   form.inert=false
   saving=false
  }
 }
 form.oninput=({target,inputType,data})=>{
  if(step===0)profile.name=target.value
  if(step!==1)return
  error('')
  variable=false
  const raw=target.value
  const pos=raw.slice(0,target.selectionStart).replace(/\D/g,'').length
  const valid=/^(\d+|\d{1,3}(\.\d{3})+)$/.test(raw)||(/^[\d.]+$/.test(raw)&&(inputType?.startsWith('delete')||inputType==='insertText'&&/^\d$/.test(data)))
  const digits=raw.replace(/\D/g,'')
  profile.salary=valid&&digits.length<=12?Number(digits):0
  if(profile.salary){
   target.value=format(profile.salary)
   let cursor=0
   for(let count=0;cursor<target.value.length&&count<pos;cursor++)if(target.value[cursor]!=='.')count++
   target.setSelectionRange(cursor,cursor)
  }else if(raw)error('Ingresá un monto positivo de hasta 12 dígitos, sin decimales.')
  update()
 }
 form.onclick=e=>{
  const button=e.target.closest('button[type=button]')
  if(!button||saving)return
  const d=button.dataset
  if('skip' in d){
   if(editing){form.remove();cancel();return}
   return done({})
  }
  if('back' in d){step--;return draw(true)}
  if('salary' in d){
   profile.salary=+d.salary
   variable=!profile.salary
   find('input').value=variable?'':format(profile.salary)
   error('')
  }
  if('percent' in d)profile.percent=+d.percent
  if('preferred' in d)profile.preferred=d.preferred
  update()
 }
 form.onsubmit=e=>{
  e.preventDefault()
  if(saving)return
  if(step===1&&!profile.salary&&!variable){
   error('Ingresá un sueldo o elegí una opción.')
   find('input').focus()
   return
  }
  if(step===3)return done({...profile,name:profile.name.trim()})
  step++
  draw()
 }
 draw()
}
