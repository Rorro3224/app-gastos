import assert from 'node:assert/strict'
import {format,parseAmount} from '../mobile/amount.mjs'
import {totals,plan,salaries} from '../mobile/model.mjs'
const rows=[['2026-11-30','Gasto','Crédito',60],['2026-12-01','Pago TC','Débito',50],['2026-12-02','Ingreso','Débito',200],['2026-12-02','Gasto','Efectivo',20]].map(([date,type,method,amount])=>({date,type,method,amount}))
const t=totals(rows,'2026-12',{limit:500,cash:100})
assert.deepEqual([t.spent,t.income,t.remaining,t.debt,t.available,t.debit,t.cash],[20,200,180,10,490,150,80])
assert.equal(totals(rows,'2026-11',{}).spent,60)
assert.equal(salaries[0][2],2770040)
assert.deepEqual(plan(101,15),{budget:86,savings:15})
const monthly=settings=>totals(rows,'2026-12',settings)
const fixed=monthly({salary:500,percent:10})
assert.deepEqual([fixed.budget,fixed.remaining,fixed.income,fixed.debit],[450,430,200,150])
assert.equal(monthly({salary:0,percent:10}).remaining,160)
assert.equal(monthly({salary:500,percent:10,'budget2026-12':0}).remaining,-20)
assert.equal(monthly({salary:500,percent:10,'budget2026-12':null}).remaining,430)
for(const [n,label] of [[0,'0'],[1000,'1.000'],[10000,'10.000'],[123456789012,'123.456.789.012']]){
 assert.equal(format(n),label)
 assert.equal(parseAmount(label),n)
}
assert.equal(parseAmount(''),'')
for(const bad of ['10.00','1.2.3','3,25','-1','1e6','1000000000000'])assert.equal(parseAmount(bad),null)
const categories=totals([...rows,
 {date:'2026-12-04',amount:80,type:'Gasto',method:'Débito',category:'Salud'},
 {date:'2026-12-05',amount:10,type:'Gasto',method:'Crédito',category:'Salud'}
],'2026-12',{})
assert.deepEqual(categories.groups.map(g=>[g.category,g.amount,g.items.length]),[['Salud',90,2],['Otros',20,1]])
assert.equal(categories.groups.reduce((n,g)=>n+g.amount,0),categories.spent)
assert.deepEqual(totals(rows,'2027-01',{}).groups,[])
