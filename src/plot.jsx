import React,{useRef} from 'react'
import {STATES} from './observations'
import {plot,percent} from './plot.js'
import './plot.css'
const colors=['blue','orange','purple','green','pink']
export const paths=['M-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0','M0 -6L6 0L0 6L-6 0Z','M-5 -5H5V5H-5Z','M0 -6L6 5H-6Z','M-2 -6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z']
export const tone=p=>({ '--lightInk':'var(--'+colors[(p.marker??p.index)%5]+'-600)','--darkInk':'var(--'+colors[(p.marker??p.index)%5]+'-300)' })
export function Dot({person}){
 return <svg aria-hidden="true" className="v-dot" width={person.child?18:14} height={person.child?18:14} viewBox="-8 -8 16 16" style={tone(person)}><path d={paths[Math.floor((person.marker??person.index)%25/5)]} fill="currentColor" stroke="var(--bg)" strokeWidth="1.3"/></svg>
}
const labels=[...STATES].reverse().concat(['Взрослые'])
export function DayPlot({people,view,selection,set}){
 const area=useRef(null)
 const {rows,context}=view,{marks,lines}=plot(rows)
 const hasChild=rows.some(r=>r.role==='child')
 const who=m=>people.get(m.row.authorId)
 const adults=[...new Set(marks.filter(m=>m.y===5).map(who))]
 const units=(hasChild?5:0)+adults.length
 const guideIndices=hasChild?[0,1,2,3,4]:[]
 const level=m=>m.y===5?(hasChild?5:.25)+adults.indexOf(who(m)):m.y
 const top=y=>y/units*100+'%'
 const [width,setWidth]=React.useState(0)
 React.useLayoutEffect(()=>{
  const obs=new ResizeObserver(()=>setWidth(area.current?.clientWidth||0))
  obs.observe(area.current);return()=>obs.disconnect()
 },[])
 const groups=[],last=new Map()
 for(const m of marks){
  const lane=level(m)+"-"+m.row.authorId,prev=last.get(lane)
  if(prev&&width&&(m.x-prev.first.x)*width/100<(prev.items.length>1?18:12))prev.items.push(m)
  else{const g={first:m,items:[m]};groups.push(g);last.set(lane,g)}
 }
 function pick(e){
  const box=area.current.getBoundingClientRect()
  const near=marks.filter(m=>Math.hypot(box.left+box.width*m.x/100-e.clientX,box.top+box.height*level(m)/units-e.clientY)<=18)
  set([...new Set(near.map(m=>m.row.id))])
 }
 return <section className="v-day" aria-label="Динамика за сутки">
 <div className="v-scroll"><div className="v-frame" onClick={pick}>
 <div ref={area} className="v-area" style={{height:`calc(${units} * var(--unit))`}} role="img" aria-label="Самочувствие и наблюдения за сутки. Все записи доступны ниже.">
 {context?.kind==='school'&&<div className="v-school" style={{left:percent(context.startMinute)+'%',width:percent(context.endMinute-context.startMinute)+'%'}}/>}
 {guideIndices.map(i=><div key={i} className={'v-guide g'+i} style={{top:top(i)}}><span>{labels[i]}</span></div>)}
 {adults.map((a,i)=><div key={a.id} className="v-guide g5" style={{top:top((hasChild?5:.25)+i)}}><span title={a.label}><Dot person={a}/>{a.label}</span></div>)}
 {[0,6,12,18,24].map(h=><span key={h} data-hour={h} className="v-hour" style={{left:percent(60*h)+'%'}}>{String(h).padStart(2,'0')}</span>)}
 <svg aria-hidden="true" className="v-lines" width="100%" height="100%">
 {lines.map(({from:a,to:b,long})=><line key={b.row.id} data-from={a.row.id} data-to={b.row.id} x1={a.x+'%'} x2={b.x+'%'} y1={top(a.y)} y2={top(b.y)} style={tone(who(b))} stroke="currentColor" strokeWidth={long?1:who(b).child?2.5:1.7} strokeDasharray={long?'4 4':undefined}/>)}
 </svg>
 {groups.map(({first:m,items})=><span key={m.row.id} className={'v-cluster'+(items.some(t=>selection.includes(t.row.id))?' picked':'')} style={{left:m.x+'%',top:top(level(m))}} onClick={e=>{e.stopPropagation();set(items.map(t=>t.row.id))}}>
 {items.map((t,i)=><span key={t.row.id} data-record={t.row.id} data-level={t.y} className="v-mark" hidden={i!==0}>{!i&&<Dot person={who(t)}/>}</span>)}
 {items.length>1&&<b>{items.length}</b>}</span>)}
 </div></div></div>
 <p className="v-help">{hasChild?'Между отметками состояние неизвестно.':'Отметки взрослых — отдельные события.'}{lines.some(l=>l.long)?' Пунктир — перерыв больше 4 часов.':''}{groups.some(g=>g.items.length>1)?' Число — близкие отметки.':''}{context?.kind==='school'?' Фон — занятия по плану.':''}</p>
 </section>
}
