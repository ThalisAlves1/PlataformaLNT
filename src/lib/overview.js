import {coverage} from './goals.js'

export function overview(rows,today,limit=''){
  return rows.filter(a=>a.r.status!=='Cancelado').map(a=>{
    const {gap,rate,target}=coverage(a)
    const missed=a.r.status==='Realizado'&&a.r.measured&&a.r.achieved===false&&a.t.target_value?.trim()
    const date=a.due||a.date
    const late=a.alert.includes('atraso')
    const soon=a.alert.includes('7 dias')
    const risk=gap<0&&Number(limit)>0&&-gap<=Number(limit)+1e-9
    const color=missed||late||(gap<0&&!risk)?'red':risk||soon?'amber':gap>=0&&gap!==null?'green':'gray'
    const reasons=[a.alert,missed?'Eficácia abaixo da meta':'',gap<0?(risk?'Cobertura em atenção':'Cobertura abaixo da meta'):''].filter(Boolean)
    return {a,date,color,rate,target,reasons,late,soon,today:soon&&date===today,below:!!missed||gap<0}
  }).sort((x,y)=>Number(y.late)-Number(x.late)||Number(y.today)-Number(x.today)||Number(y.below)-Number(x.below)||(x.date||'').localeCompare(y.date||''))
}
