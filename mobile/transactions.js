import {createIcons,ChevronLeft,ChevronRight,X} from 'lucide'
import {cats,methods} from './model.mjs'
import {format,formatAmount,beforeAmount,parseAmount} from './amount.mjs'
import './transactions.css'

export const pictures=['utensils','bus','receipt','heart-pulse','shopping-bag','wallet','coins','ellipsis']
const colors=['#f8c64f','#74cbb8','#9aabff','#f68c90','#c699ee','#f59860','#aacf71','#95b6c9']
const icon=name=>`<i data-lucide="${name}"></i>`
const pad=n=>String(n).padStart(2,'0')
const localDate=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`
export const today=()=>localDate(new Date())
const dayLabel=new Intl.DateTimeFormat('es-PY',{day:'numeric',month:'short',year:'numeric'})
const months=new Intl.DateTimeFormat('es-PY',{month:'long',year:'numeric'})
const percent=new Intl.NumberFormat('es-PY',{style:'percent',maximumFractionDigits:1})
const ratio=n=>n<0.001?'<0,1 %':percent.format(n)
const atNoon=date=>new Date(date+'T12:00:00')

export function amountField(name,title,value){
 const number=value==null||value===''?'':format(Number(value))
 return `<label class="currency">${title}<span>Gs.<input name="${name}" value="${number}" placeholder="0" type="text" data-money inputmode="numeric" autocomplete="off" enterkeyhint="done"></span></label>`
}
export function bindAmounts(form){
 for(const input of form.querySelectorAll('[data-money]')){
  input.onbeforeinput=beforeAmount
  input.oninput=e=>{
   const value=formatAmount(e)
   input.setCustomValidity(value===null?'Usá hasta 12 dígitos, sin decimales.':'')
   input.classList.toggle('long',input.value.length>11)
  }
  input.classList.toggle('long',input.value.length>11)
 }
}
export function values(form){
 const fields=Object.fromEntries(new FormData(form))
 for(const input of form.querySelectorAll('[data-money]')){
  const n=parseAmount(input.value)
  if(n===null)throw Error('Ingresá un monto válido, sin decimales.')
  fields[input.name]=n
 }
 return fields
}

function options(key,title,items,icons,selected){
 return `<fieldset class="pick ${key}"><legend>${title}</legend><div>
  ${items.map((label,i)=>`<label style="--accent:${key==='category'?colors[i]:'#ffda67'}">
   <input type="radio" name="${key}" value="${label}" ${label===selected?'checked':''}>
   <span>${icon(icons[i])}${label}</span>
  </label>`).join('')}
 </div></fieldset>`
}
function calendar(input,now,yesterday,choose){
 const picker=document.createElement('dialog')
 picker.className='calendar'
 picker.setAttribute('aria-label','Elegir fecha')
 document.body.append(picker)
 let month=atNoon(input.value)
 month.setDate(1)
 const draw=()=>{
  const year=month.getFullYear(),index=month.getMonth()
  const last=new Date(month)
  last.setMonth(index+1,0)
  const offset=(month.getDay()+6)%7,count=last.getDate()
  const heading=months.format(month)
  picker.innerHTML=`<h2>Elegí la fecha<button type="button" data-close aria-label="Cerrar calendario">${icon('x')}</button></h2>
   <div class="cal-nav">
    <button data-step="-1" aria-label="Mes anterior" ${year===1&&index===0?'disabled':''}>${icon('chevron-left')}</button>
    <strong aria-live="polite">${heading[0].toUpperCase()+heading.slice(1)}</strong>
    <button data-step="1" aria-label="Mes siguiente" ${year===9999&&index===11?'disabled':''}>${icon('chevron-right')}</button>
   </div>
   <div class="cal-grid">
    ${['Lu','Ma','Mi','Ju','Vi','Sá','Do'].map(d=>`<small>${d}</small>`).join('')}
    ${Array.from({length:count},(_,n)=>{
     const day=`${String(year).padStart(4,'0')}-${pad(index+1)}-${pad(n+1)}`
     return `<button data-day="${day}" aria-label="${dayLabel.format(atNoon(day))}" aria-pressed="${day===input.value}" ${day===now?'aria-current="date"':''} ${n===0?'style="grid-column:'+(offset+1)+'"':''}>${n+1}</button>`
    }).join('')}
   </div>
   <div class="cal-short"><button data-day="${now}">Hoy</button><button data-day="${yesterday}">Ayer</button></div>`
  createIcons({icons:{ChevronLeft,ChevronRight,X},root:picker})
 }
 picker.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.step){
   month.setMonth(month.getMonth()+Number(b.dataset.step))
   draw()
   picker.querySelector('[data-step="'+b.dataset.step+'"]').focus({preventScroll:true})
   return
  }
  if(b.dataset.day)choose(b.dataset.day)
  picker.close()
 }
 picker.onclose=()=>picker.remove()
 draw()
 picker.showModal()
}

export function entry(type,r,preferred){
 const expense=type==='Gasto',payment=type==='Pago TC'
 const optionsForType=expense?methods:methods.slice(0,2)
 const method=r.method||(expense?preferred:null)
 return amountField('amount','Monto en guaraníes',r.amount)+
  options('method',payment?'Pagué desde':expense?'Medio de pago':'Recibí en',optionsForType,['wallet','banknote','credit-card'],optionsForType.includes(method)?method:methods[0])+
  (expense?options('category','Categoría',cats,pictures,r.category?(cats.includes(r.category)?r.category:'Otros'):cats[0]):'')+
  `<fieldset class="when"><legend>Fecha</legend><input type="hidden" name="date">
   <div><button type="button" data-quick="today">Hoy</button><button type="button" data-quick="yesterday">Ayer</button>
   <button type="button" data-calendar aria-label="Elegir fecha">${icon('calendar-days')}<span></span></button></div>
  </fieldset>`
}
export function bindDate(form,date){
 const input=form.elements.namedItem('date')
 const now=today(),prev=atNoon(now)
 prev.setDate(prev.getDate()-1)
 const yesterday=localDate(prev)
 const open=form.querySelector('[data-calendar]')
 function select(value){
  input.value=value
  open.querySelector('span').textContent=dayLabel.format(atNoon(value))
  open.setAttribute('aria-pressed',value!==now&&value!==yesterday)
  open.setAttribute('aria-label','Elegir fecha, '+dayLabel.format(atNoon(value)))
  for(const b of form.querySelectorAll('[data-quick]')){
   const d=b.dataset.quick==='today'?now:yesterday
   b.setAttribute('aria-pressed',value===d)
   b.onclick=()=>select(d)
  }
 }
 open.onclick=()=>calendar(input,now,yesterday,select)
 select(date||now)
}

function pie(groups,spent,selected){
 let angle=-Math.PI/2
 const labels=[]
 const point=a=>[100+92*Math.cos(a),100+92*Math.sin(a)].join(' ')
 const slices=groups.map(g=>{
  const start=angle,part=g.amount/spent
  angle+=part*Math.PI*2
  if(part>=0.1){
   const mid=(start+angle)/2,radius=groups.length===1?0:30
   labels.push('<span style="left:'+(50+radius*Math.cos(mid))+'%;top:'+(50+radius*Math.sin(mid))+'%">'+icon(pictures[g.index])+'</span>')
  }
  const attrs=`fill="${colors[g.index]}" data-slice="${g.index}" opacity="${!selected||selected===g?1:0.36}"`
  return groups.length===1?`<circle cx="100" cy="100" r="92" ${attrs}/>`:
   `<path d="M100 100 L${point(start)} A92 92 0 ${part>0.5?1:0} 1 ${point(angle)} Z" ${attrs}/>`
 }).join('')
 return `<div class="pie-plot" aria-hidden="true"><svg class="expense-pie" viewBox="0 0 200 200">${slices}</svg>${labels.join("")}</div>`
}
export function report(t,money,index,list){
 const {groups,spent}=t,selected=groups.find(g=>g.index===index),focus=selected||groups[0]
 const total=`<small>Gastos del mes</small><h1>${money(spent)}</h1>`
 const visual=focus?`<div class="pie-layout">
   ${pie(groups,spent,selected)}
   <div class="pie-caption" style="--accent:${colors[focus.index]}" aria-live="polite">
    <small>${selected?'Selección':'Mayor gasto'}</small>
    <b>${focus.category}</b><strong>${ratio(focus.amount/spent)}</strong>
    <span>${money(focus.amount)}</span>
    ${selected?'<button data-slice="all">Ver todas</button>':''}
   </div>
  </div>`:`<div class="no-expenses">${icon('chart-pie')}<b>Sin gastos este mes</b><small>Al registrar un gasto vas a ver su categoría acá.</small></div>`
 return `<article class="monthly">${total}${visual}
   <div class="pair"><div><small>Ingresos</small>${money(t.income)}</div><div><small>Disponible del presupuesto</small>${money(t.remaining)}</div></div>
   <div class="spread">${t.budget?Math.round(spent/t.budget*100)+'% usado':'Sin presupuesto'}<button data-action="budget">Ajustar presupuesto</button></div>
  </article>`+(groups.length?`<h2>Gastos por categoría</h2>
   ${groups.map(g=>`<button class="row report-row" data-slice="${g.index}" aria-expanded="${selected===g}" style="--accent:${colors[g.index]}">
    <span class="badge">${icon(pictures[g.index])}</span><span>${g.category}<small>${g.items.length} ${g.items.length===1?'gasto':'gastos'} · ${ratio(g.amount/spent)}</small></span>
    <b>${money(g.amount)}</b>${icon(selected===g?'chevron-up':'chevron-down')}
   </button>${selected===g?'<div class="breakdown">'+list(g.items)+'</div>':''}`).join('')}`:'')
}
