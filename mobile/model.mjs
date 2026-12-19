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
 const list=rows.filter(r=>r.date.startsWith(month))
 const sum=(rs,t)=>rs.reduce((a,r)=>a+(r.type===t?r.amount:0),0)
 const spent=sum(list,'Gasto'), income=sum(list,'Ingreso')
 const base=settings.salary||income
 const budget=settings['budget'+month]??plan(base,settings.percent||0).budget
 const balance=method=>{const rs=rows.filter(r=>r.method===method);return sum(rs,'Ingreso')-sum(rs,'Gasto')-sum(rs,'Pago TC')}
 const debt=(settings.debt||0)-balance('Crédito')-sum(rows,'Pago TC')
 return {list,spent,income,budget,remaining:budget-spent,debt,available:(settings.limit||0)-debt,debit:(settings.debit||0)+balance('Débito'),cash:(settings.cash||0)+balance('Efectivo')}
}
