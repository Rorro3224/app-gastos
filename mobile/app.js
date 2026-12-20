import '@fontsource/manrope/latin-600.css'
import '@fontsource/manrope/latin-800.css'
import './style.css'
import {format} from './amount.mjs'
import {amountField,bindAmounts,values,entry,bindDate,report,pictures,today} from './transactions.js'
import {welcome,brand} from './welcome.js'
import {createIcons,House,ChartNoAxesColumn,CreditCard,Plus,Settings2,ChevronLeft,ChevronRight,ArrowUpRight,ArrowDownLeft,Utensils,Bus,HeartPulse,ShoppingBag,Wallet,Coins,Ellipsis,Receipt,History,X,Check,Eye,EyeOff,ChevronUp,ChevronDown,CalendarDays,Banknote,ChartPie} from 'lucide'
import {cats,totals} from './model.mjs'
import {init,read,save,cloud,sync,username} from './store.js'
import {account} from './account.js'
import {recovery} from './recovery.js'
const icons={House,ChartNoAxesColumn,CreditCard,Plus,Settings2,ChevronLeft,ChevronRight,ArrowUpRight,ArrowDownLeft,Utensils,Bus,HeartPulse,ShoppingBag,Wallet,Coins,Ellipsis,Receipt,History,X,Check,Eye,EyeOff,ChevronUp,ChevronDown,CalendarDays,Banknote,ChartPie}
const $=s=>document.querySelector(s),main=$('main'),dlg=$('dialog'),nav=$('nav')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const monthLabel=new Intl.DateTimeFormat('es-PY',{month:'long',year:'numeric'})
let selectedCategory=null
let month=today().slice(0,7),page=0,db={},user,hidden=false,busy=false,filter='',message
const icon=name=>'<i data-lucide="'+name+'"></i>'
const btn=(a,label,cls='')=>'<button type="button" class="'+cls+'" data-action="'+esc(a)+'">'+label+'</button>'
const money=n=>hidden?'••••':'G. '+format(n)
const date=d=>d?d.split('-').reverse().join('/'):'Sin definir'
function toast(msg){clearTimeout(message);$('output').textContent=msg;message=setTimeout(()=>$('output').textContent='',4200)}
// All committed changes and sync results replace db rather than mutating it.
let cachedDb,cachedRows,summary,summaryMonth
function rows(){
 if(cachedDb!==db){
  cachedRows=Object.entries(db).filter(([id,r])=>id!=='settings'&&!r.deleted).map(([id,r])=>({...r,id})).sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created)
  cachedDb=db
  summary=null
 }
 return cachedRows
}
const settings=()=>db.settings||{}
function stats(){
 const data=rows()
 if(!summary||summaryMonth!==month){
  summary=totals(data,month,settings())
  summaryMonth=month
 }
 return summary
}
function list(rs){return rs.map(r=>btn('edit:'+r.id,'<span class="badge">'+icon(r.type==='Ingreso'?'arrow-down-left':r.type==='Pago TC'?'credit-card':pictures[cats.indexOf(r.category)]||'receipt')+'</span><span>'+esc(r.note||r.category||r.type)+'<small>'+date(r.date).slice(0,5)+' · '+esc(r.method)+'</small></span><b class="'+(r.type==='Ingreso'?'green':'')+'">'+(r.type==='Ingreso'?'+ ':'')+money(r.amount)+'</b>','row')).join('')||'<div class="empty">'+icon('receipt')+'<strong>Sin movimientos</strong>Usá el botón + para registrar una operación.</div>'}
function section(label,extra=''){return '<h2>'+label+extra+'</h2>'}
function render(){
 const t=stats(),s=settings(),budget=t.budget,ratio=budget?t.spent/budget:0
 const label=monthLabel.format(new Date(month+'-01T12:00'))
 let html='<header><strong>'+brand+'</strong>'+btn('hide',icon(hidden?'eye-off':'eye'),'round')+btn('settings',icon('settings-2'),'round')+'</header>'+
 (page===0&&s.name?'<div class="greeting">Hola, '+esc(s.name)+'</div>':'')+
 (page===3?'':'<div class="month">'+btn('prev',icon('chevron-left'))+label[0].toUpperCase()+label.slice(1)+btn('next',icon('chevron-right'))+'</div>')
 const hero='<article><small>Disponible del presupuesto</small><h1>'+money(t.remaining)+'</h1><div class="track"><i style="width:'+Math.min(100,ratio*100)+'%"></i></div><div class="spread">'+(budget?Math.round(ratio*100)+'% usado':'Sin presupuesto')+btn('budget','Ajustar presupuesto')+'</div><div class="pair"><div><small>'+icon('arrow-down-left')+' Ingresos</small>'+money(t.income)+'</div><div><small>'+icon('arrow-up-right')+' Gastos</small>'+money(t.spent)+'</div></div></article>'
 if(page===0)html+=hero+'<div class="quick">'+btn('Gasto',icon('arrow-up-right')+'Gasto')+btn('Ingreso',icon('arrow-down-left')+'Ingreso')+btn('Pago TC',icon('credit-card')+'Pago TC')+'</div>'+section('Últimos movimientos',btn('page1','Ver todos'))+list(t.list.slice(0,5))
 if(page===1)html+=section('Movimientos')+'<div class="filters">'+['','Gasto','Ingreso','Pago TC'].map(f=>btn('filter:'+f,f||'Todos',f===filter?'active':'')).join('')+'</div>'+list(t.list.filter(r=>!filter||r.type===filter))
 if(page===2)html+=report(t,money,selectedCategory,list)
 if(page===3)html+=section('Mis cuentas',btn('settings','Configurar'))+'<article><small>Tarjeta de crédito</small><h1>'+money(t.available)+'</h1>Línea disponible<div class="pair"><div><small>Deuda actual</small>'+money(t.debt)+'</div><div><small>Límite</small>'+money(s.limit||0)+'</div></div></article>'+[['Cierre',date(s.close)],['Vencimiento',date(s.due)],['Débito',money(t.debit)],['Efectivo',money(t.cash)]].map(([k,v])=>'<p class="spread">'+k+'<b>'+v+'</b></p>').join('')+btn('Pago TC','Registrar pago de tarjeta','primary')+section('Últimos pagos')+list(rows().filter(r=>r.type==='Pago TC').slice(0,4))
 html+='<footer>'+ (user==='local'?'Guardado en este dispositivo':syncStatus()+btn('sync','Sincronizar'))+'</footer>'
 main.innerHTML=html
 nav.innerHTML=['Inicio','Historial','+','Informes','Cuentas'].map((n,i)=>btn(i===2?'Gasto':'page'+(i>2?i-1:i),icon(['house','history','plus','chart-no-axes-column','credit-card'][i])+(i===2?'':n),i===2?'fab':page===(i>2?i-1:i)?'active':'')).join('')
 for(const root of [main,nav])createIcons({icons,root})
}
const field=(name,title,value='',type='text')=>type==='number'?amountField(name,title,value):'<label>'+title+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" maxlength="100"></label>'
function modal(title,body,fn,submit='Guardar',movement=false){
 clearTimeout(message)
 $('output').textContent=''
 dlg.classList.toggle('movement',movement)
 dlg.innerHTML='<form>'+section(title,btn('close',icon('x')))+body+'<button class="primary">'+(movement?icon('check'):'')+submit+'</button></form>'
 const form=dlg.querySelector('form')
 const saveButton=form.querySelector('.primary')
 form.querySelector('[data-action=close]').setAttribute('aria-label','Cerrar')
 bindAmounts(form)
 form.onsubmit=async e=>{
  e.preventDefault()
  if(busy)return
  busy=saveButton.disabled=true
  try{await fn(values(form))}
  catch(err){toast(err.message)}
  finally{busy=saveButton.disabled=false}
 }
 dlg.append($('output'));dlg.showModal();dlg.scrollTop=0;createIcons({icons,root:dlg})
 return form
}
dlg.onclose=()=>document.body.append($('output'))
let queue=Promise.resolve();function persist(data){queue=queue.catch(()=>{}).then(()=>save(data));return queue}
async function commit(id,value){
 const next={...db,[id]:{...value,dirty:true}}
 await persist(next);db=next;dlg.close();render();toast('Guardado en el dispositivo');refresh()
}
let syncing,retry,disconnected=false
const pending=()=>Object.values(db).some(r=>r.dirty)
const syncStatus=()=>disconnected?'Sin sincronizar':pending()?'Cambios pendientes':'Sincronizado'
function refresh(){
 if(user==='local')return
 if(syncing)return syncing
 clearTimeout(retry)
 syncing=exchange().finally(()=>{
  syncing=null
  if(disconnected||pending())retry=setTimeout(refresh,disconnected?60000:1000)
 })
 return syncing
}
async function exchange(){
 try{
  const snapshot=db,result=await sync(snapshot)
  if(snapshot===db&&!busy){
   await persist(result)
   if(snapshot===db)db=result
  }
  disconnected=false
  return true
 }catch{
  disconnected=true
  return false
 }finally{
  if($('main header'))render()
 }
}
async function logout(){
 if(pending()||syncing){
  await refresh()
  if(pending())return toast('Hay cambios pendientes. Conectate y sincronizá antes de salir.')
 }
 const {error}=await cloud.auth.signOut({scope:'local'})
 if(error)toast('No se pudo cerrar la sesión. Volvé a intentar.')
}
function edit(type,id=crypto.randomUUID()){
 const r=db[id]||{}
 const form=modal(r.type?'Editar · '+type:type,entry(type,r,settings().preferred)+field('note','Descripción opcional',r.note)+(type==='Pago TC'?'<small>Registra un pago ya realizado. No mueve dinero en el banco.</small>':'')+(r.type?btn('remove:'+id,'Eliminar movimiento','danger'):''),v=>{
 if(!Number.isSafeInteger(+v.amount)||+v.amount<1||!v.date)throw Error('Ingresá un monto y una fecha válidos.')
 month=v.date.slice(0,7);return commit(id,{...v,type,amount:+v.amount,created:r.created||Date.now()})
 },'Guardar '+(type==='Pago TC'?'pago':type.toLowerCase()),true)
 bindDate(form,r.date||today())
}
document.onclick=async e=>{
 const slice=e.target.closest('[data-slice]')
 if(slice&&!busy){
  const index=Number(slice.dataset.slice)
  selectedCategory=Number.isInteger(index)&&selectedCategory!==index?index:null
  render()
  return
 }
 const a=e.target.closest('button')?.dataset.action;if(!a||busy)return
 const [action,id]=a.split(':'),s=settings()
 if(action==='close')return dlg.close()
 if(action==='edit')return edit(db[id].type,id)
 if(action==='remove'){if(confirm('¿Eliminar este movimiento?'))await commit(id,{deleted:true});return}
 if(['Gasto','Ingreso','Pago TC'].includes(a))return edit(a)
 if(a==='budget')return modal('Presupuesto mensual',field('limit','Límite de gastos (Gs)',stats().budget,'number')+'<small>Dejá el campo vacío para volver al plan mensual.</small>',v=>commit('settings',{...s,['budget'+month]:v.limit===''?null:+v.limit}))
 if(a==='profile'){dlg.close();return setup()}
 if(a==='contacts'){dlg.close();return recovery(cloud)}
 if(a==='settings')return modal('Configuración',(cloud?'<small>'+esc(username||'Solo en este dispositivo')+'</small>'+btn('account',user==='local'?'Iniciar sesión':'Cerrar sesión')+(user==='local'?'':btn('contacts','Correo, teléfono y recuperación '+icon('chevron-right'))):'')+btn('profile','Editar mi perfil y plan '+icon('chevron-right'))+'<small>Saldos iniciales antes de registrar movimientos</small>'+[['debit','Débito'],['cash','Efectivo'],['limit','Límite de crédito'],['debt','Deuda inicial de TC']].map(([k,l])=>field(k,l,s[k]||0,'number')).join('')+field('close','Cierre de tarjeta',s.close,'date')+field('due','Vencimiento',s.due,'date')+(cloud?'':'<small>Modo local · Los datos se conservan solo en este dispositivo.</small>'),v=>commit('settings',{...s,...v,debit:+v.debit,cash:+v.cash,limit:+v.limit,debt:+v.debt}))
 if(a==='account'){
  dlg.close()
  if(user==='local')return location.reload()
  return logout()
 }
 if(a==='sync'){
  toast('Sincronizando…')
  const ok=await refresh()
  return toast(ok?syncStatus():'No pudimos sincronizar. Tus cambios siguen en el dispositivo.')
 }
 if(a==='retry')return openDashboard()
 if(a==='restart')return location.reload()
 if(a==='hide')hidden=!hidden
 if(a==='prev'||a==='next'||a.startsWith('page'))selectedCategory=null
 if(a.startsWith('page')){page=+a.slice(-1);filter='';window.scrollTo(0,0)}
 if(action==='filter')filter=id
 if(a==='prev'||a==='next'){const [y,m]=month.split('-').map(Number);month=new Date(Date.UTC(y,m-1+(a==='next'?1:-1),1)).toISOString().slice(0,7)}
 render()
}
function setup(){
 const show=()=>{main.inert=nav.inert=false;render()}
 main.inert=nav.inert=true
 welcome(settings(),async profile=>{
  await commit('settings',{...settings(),...profile})
  main.inert=nav.inert=false
  if(cloud&&sessionStorage.getItem('setupContacts')===username){
   sessionStorage.removeItem('setupContacts')
   recovery(cloud)
  }
 },show)
}
async function openDashboard(){
 if(user!=='local'){
  main.textContent='Cargando tu cuenta…'
  const ok=await refresh()
  if(!ok&&!settings().welcomed){
   clearTimeout(retry)
   main.innerHTML='<h1>No pudimos cargar tu cuenta</h1><small>Comprobá tu conexión para recuperar tus datos.</small>'+btn('retry','Reintentar','primary')+btn('account','Cerrar sesión')
   return
  }
 }
 if(!settings().welcomed)setup()
 else render()
 window.addEventListener('online',refresh)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
}
async function start(){
 let stage='comprobar la sesión'
 try{
  user=await init()
  if(cloud&&user==='local'){
   account(cloud)
   return
  }
  stage='abrir el almacenamiento'
  db=await read()
  stage='cargar tu perfil'
  await openDashboard()
 }catch{
  main.inert=false
  main.innerHTML='<h1>No pudimos '+stage+'</h1><p>Volvé a intentar sin borrar los datos de Virum.</p>'+btn('restart','Reintentar','primary')+(user&&user!=='local'?btn('account','Cerrar sesión'):'')
 }
}
start()
