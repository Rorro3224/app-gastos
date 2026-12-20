export const cats=['Alimentación','Transporte','Servicios','Salud','Uso personal','Cuotas','Ahorro','Otros']
export const methods=['Débito','Efectivo','Crédito']
// Paraguay, julio 2026. Fuentes y períodos de referencia en README.
const minimum=3044000
export const salaries=[
 ['Mínimo con IPS','Estimado tras descontar 9%',Math.round(minimum*0.91)],
 ['Mínimo bruto','Desde julio de 2026',minimum],
 ['Ingreso promedio','Aprox. · Paraguay, 1.er trim. 2026',3400000],
 ['Promedio de cotizantes','IPS · Diciembre de 2024',4264630]
]
export function plan(salary,percent){
 const savings=Math.round(salary*percent/100)
 return {savings,budget:salary-savings}
}
export function totals(rows,month,settings){
 const list=[],byCategory=cats.map((category,index)=>({category,index,amount:0,items:[]}))
 let spent=0,income=0,debt=settings.debt||0,debit=settings.debit||0,cash=settings.cash||0
 for(const r of rows){
  const delta=r.type==='Ingreso'?r.amount:-r.amount
  if(r.method==='Débito')debit+=delta
  if(r.method==='Efectivo')cash+=delta
  if(r.method==='Crédito')debt-=delta
  if(r.type==='Pago TC')debt-=r.amount
  if(!r.date.startsWith(month))continue
  list.push(r)
  if(r.type==='Ingreso')income+=r.amount
  if(r.type!=='Gasto')continue
  spent+=r.amount
  const group=byCategory[cats.indexOf(r.category)]??byCategory.at(-1)
  group.amount+=r.amount
  group.items.push(r)
 }
 const base=settings.salary||income
 const budget=settings['budget'+month]??plan(base,settings.percent||0).budget
 const groups=byCategory.filter(g=>g.amount>0).sort((a,b)=>b.amount-a.amount)
 return {list,spent,income,budget,remaining:budget-spent,debt,available:(settings.limit||0)-debt,debit,cash,groups}
}
