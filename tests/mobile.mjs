import assert from 'node:assert/strict'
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
