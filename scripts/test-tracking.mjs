import assert from 'node:assert/strict'
import {trackingRows,totals,plus} from '../src/lib/tracking.js'
import {trainingGroups,trainingReport} from '../src/lib/trainingReports.js'
const plans=['Aprovado','Em elaboração','Substituído'].map(status=>({status,area:'Teste',trainings:[1,2,3,4,5].map(id=>({id,topic:'Exemplo',scheduled_date:'2027-01-08',effectiveness_days:30}))}))
const records={
  1:{status:'Realizado',completed:'2026-12-01',participants:2},
  2:{status:'Cancelado'},
  3:{status:'Realizado',completed:'2026-12-10',result:'95%',measured:'2026-12-31',achieved:true},
  4:{status:'Pendente',scheduled:'2027-01-09'}
}
const rows=trackingRows(plans,records,'2027-01-01')
assert.equal(rows.length,5)
assert.equal(rows.find(a=>a.t.id===1).alert,'Avaliação em atraso')
assert.equal(rows.find(a=>a.t.id===5).alert,'Treinamento em até 7 dias')
assert.equal(plus('2028-02-28',1),'2028-02-29')
assert.deepEqual(totals(rows),{completed:2,measured:1,achieved:1,pending:2,cancelled:1,alerts:2})
assert.equal(totals([]).alerts,0)
const groups=trainingGroups(plans,records)
assert.ok(trainingReport(groups,true).output().includes('95%'))
assert.ok(trainingReport(groups).output().includes('Realizado'))
console.log('OK')
