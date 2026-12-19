export const cats=['Alimentación','Transporte','Servicios','Salud','Uso personal','Cuotas','Ahorro','Otros']
export const methods=['Débito','Efectivo','Crédito']
export function totals(rows,month,settings){
 const list=rows.filter(r=>r.date.startsWith(month))
 const sum=(rs,t)=>rs.reduce((a,r)=>a+(r.type===t?r.amount:0),0)
 const spent=sum(list,'Gasto'), income=sum(list,'Ingreso')
 const balance=method=>{const rs=rows.filter(r=>r.method===method);return sum(rs,'Ingreso')-sum(rs,'Gasto')-sum(rs,'Pago TC')}
 const debt=(settings.debt||0)-balance('Crédito')-sum(rows,'Pago TC')
 return {list,spent,income,remaining:(settings['budget'+month]??income)-spent,debt,available:(settings.limit||0)-debt,debit:(settings.debit||0)+balance('Débito'),cash:(settings.cash||0)+balance('Efectivo')}
}
