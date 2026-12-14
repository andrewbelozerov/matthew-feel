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
const labels=[...STATES].reverse().concat(['Записи'])
export function DayPlot({people,view,selection,set}){
 const area=useRef(null)
 const {rows,context}=view,{marks,lines}=plot(rows)
 const hasObservations=rows.some(r=>r.note||r.signs?.length),units=hasObservations?6:5;
 const guideIndices=hasObservations?[0,1,2,3,4,5]:[0,1,2,3,4];
 const level=y=>y,top=y=>y/units*100+'%';
 const who=m=>people.get(m.row.authorId)
 const priority=(a,b)=>Number(who(a.to||a).child)-Number(who(b.to||b).child)
 const counts=new Map()
 const key=m=>m.t+'-'+m.y
 for(const m of marks)counts.set(key(m),(counts.get(key(m))||0)+1)
 function pick(e){
  const box=area.current.getBoundingClientRect()
  const near=marks.filter(m=>Math.hypot(box.left+box.width*m.x/100-e.clientX,box.top+box.height*level(m.y)/units-e.clientY)<=18)
  set([...new Set(near.map(m=>m.row.id))])
 }
 return <section className="v-day" aria-label="Динамика за сутки">
 <div className="v-scroll"><div className="v-frame" onClick={pick}>
 <div ref={area} className="v-area" style={{height:`calc(${units} * var(--unit))`}} role="img" aria-label="Самочувствие и наблюдения за сутки. Все записи доступны ниже.">
 {context?.kind==='school'&&<div className="v-school" style={{left:percent(context.startMinute)+'%',width:percent(context.endMinute-context.startMinute)+'%'}}/>}
 {guideIndices.map(i=><div key={i} className={'v-guide g'+i} style={{top:top(i)}}><span>{labels[i]}</span></div>)}
 {[0,6,12,18,24].map(h=><span key={h} data-hour={h} className="v-hour" style={{left:percent(60*h)+'%'}}>{String(h).padStart(2,'0')}</span>)}
 <svg aria-hidden="true" className="v-lines" width="100%" height="100%">
 {lines.sort(priority).map(({from:a,to:b,long})=><line key={b.row.id} data-from={a.row.id} data-to={b.row.id} x1={a.x+'%'} x2={b.x+'%'} y1={top(a.y)} y2={top(b.y)} style={tone(who(b))} stroke="currentColor" strokeWidth={long?1:who(b).child?2.5:1.7} strokeDasharray={long?'4 4':undefined}/>)}
 </svg>
 {marks.sort(priority).map(m=><span key={m.row.id+':'+m.y} data-record={m.row.id} data-level={m.y} className={'v-mark'+(counts.get(key(m))>1?' multi':'')+(selection.includes(m.row.id)?' picked':'')} style={{left:m.x+'%',top:top(m.y)}}><Dot person={who(m)}/></span>)}
 </div></div></div>
 <p className="v-help">Между отметками состояние неизвестно.{lines.some(l=>l.long)?' Пунктир — перерыв больше 4 часов.':''}{[...counts.values()].some(n=>n>1)?' Контур — несколько отметок в одной точке.':''}{context?.kind==='school'?' Фон — занятия по плану.':''}</p>
 </section>
}
