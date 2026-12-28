import assert from 'node:assert/strict'
import {monthly,compare,validateCounts} from '../src/lib/monthly.js'
import {monthlyPdf} from '../src/lib/monthlyPdf.js'
const item=(id,n,p)=>({approval:'Aprovado',date:'2027-01-02',t:{id,mandatory:id===1,target_value:'90%',coverage_target:90},r:{status:'Realizado',completed:'2027-01-02',eligible:n,graduates:p,person_hours:n*2,responses:n,satisfied:p,assessed:n,passed:p,measured:'2027-01-10',achieved:true}})
const rows=[item(1,10,10),item(2,90,45)]
const stats=monthly(rows,'2027-01',50,'2027-01-31')
assert.deepEqual(stats.metrics.map(x=>x.value),[100,55,100,4,55,55,100,100])
assert.ok(monthly(rows,'2027-02',0).metrics.every(m=>m.value===null))
assert.ok(validateCounts({responses:1,satisfied:2},12))
assert.ok(validateCounts({assessed:3,passed:1},2))
assert.ok(validateCounts({assessed:3,passed:null},4))
assert.ok(!validateCounts({responses:0,satisfied:0},0))
const table=compare(stats,null)
const report=monthlyPdf({period:'2027-01-01',sector:'',analysis:{facts:'Exemplo de análise'},actions:[{what:'Revisar os registros',phase:'Planejar',when:'2027-02-20'}]},table,stats.summary)
assert.equal(report.getNumberOfPages(),2)
if(process.argv[2])report.save(process.argv[2])
rows[0].r.person_hours=null
assert.equal(monthly(rows,'2027-01',50).metrics[3].value,null)
console.log('OK')
