import React,{useRef,useLayoutEffect} from 'react'
import {Btn} from './ui'
import {ACTIVITY,STATES,localTime,effectiveTime} from './observations'
import {plot,percent} from './plot.js'
import {detailMatch,recordLabel} from './workspace.js'
import {RecordContent} from './record.jsx'
import './plot.css'
const colors=['blue','orange','purple','green','pink']
export const paths=['M-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0','M0 -6L6 0L0 6L-6 0Z','M-5 -5H5V5H-5Z','M0 -6L6 5H-6Z','M-2 -6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z']
export const tone=p=>({ '--lightInk':'var(--'+colors[p.index%5]+'-600)','--darkInk':'var(--'+colors[p.index%5]+'-300)' })
export function Dot({person}){
 return <svg aria-hidden="true" className="v-dot" width={person.child?18:14} height={person.child?18:14} viewBox="-8 -8 16 16" style={tone(person)}><path d={paths[(person.index+Math.floor(person.index/5))%5]} fill="currentColor" stroke="var(--bg)" strokeWidth="1.3"/></svg>
}
const labels=[...STATES].reverse().concat(['Дела','Как обычно','Сложно','Не начал или прервал','Заметки'])
const top=y=>y*10+'%'
export function DayPlot({people,view,selection,set,detail,zoom}){
 const area=useRef(null),scroll=useRef(null),previous=useRef(1)
 const {rows,context}=view,{marks,lines}=plot(rows)
 const who=m=>people.get(m.row.authorId)
 const priority=(a,b)=>Number(who(a.to||a).child)-Number(who(b.to||b).child)
 const counts=new Map()
 const key=m=>m.t+'-'+m.y
 for(const m of marks)counts.set(key(m),(counts.get(key(m))||0)+1)
 const chosen=rows.filter(r=>selection.includes(r.id))
 const first=rows.indexOf(chosen[0])
 useLayoutEffect(()=>{
  const el=scroll.current;if(!el)return;
  if(zoom===1)el.scrollLeft=0;
  else if(chosen.length){const mark=marks.find(m=>m.row.id===chosen[0].id);if(mark&&area.current){const left=area.current.getBoundingClientRect().left-el.getBoundingClientRect().left+el.scrollLeft;el.scrollLeft=left+area.current.clientWidth*mark.x/100-el.clientWidth/2;}}
  else if(previous.current!==zoom)el.scrollLeft=(el.scrollWidth-el.clientWidth)/2;
  previous.current=zoom;
 },[zoom,selection])
 function pick(e){
  const box=area.current.getBoundingClientRect()
  const near=marks.filter(m=>Math.hypot(box.left+box.width*m.x/100-e.clientX,box.top+box.height*m.y/10-e.clientY)<=18)
  set([...new Set(near.map(m=>m.row.id))])
 }
 function move(d){
  if(!rows.length)return;
  const i=first<0?(d>0?0:rows.length-1):(first+d+rows.length)%rows.length
  set([rows[i].id])
 }
 return <section className="v-day" aria-label="Динамика за сутки">
 <div className="v-scroll" ref={scroll} tabIndex={zoom>1?0:undefined} aria-label="Прокрутка графика" data-zoom={zoom}><div className="v-frame" style={{width:zoom*100+'%'}} onClick={pick}>
 <div ref={area} className="v-area" role="img" aria-label="Самочувствие, дела и заметки за сутки. Все записи доступны ниже.">
 {context?.kind==='school'&&<div className="v-school" style={{left:percent(context.startMinute)+'%',width:percent(context.endMinute-context.startMinute)+'%'}}/>}
 {labels.map((s,i)=><div key={i} className={'v-guide g'+i} style={{top:top(i)}}><span>{s}</span></div>)}
 {[0,6,12,18,24].map(h=><span key={h} data-hour={h} className="v-hour" style={{left:percent(60*h)+'%'}}>{String(h).padStart(2,'0')}</span>)}
 <svg aria-hidden="true" className="v-lines" width="100%" height="100%">
 {lines.sort(priority).map(({from:a,to:b,long})=><line key={b.row.id} data-from={a.row.id} data-to={b.row.id} x1={a.x+'%'} x2={b.x+'%'} y1={top(a.y)} y2={top(b.y)} style={tone(who(b))} stroke="currentColor" strokeWidth={long?1:who(b).child?2.5:1.7} strokeDasharray={long?'4 4':undefined} opacity={detail?0.55:1}/>)}
 </svg>
 {marks.sort(priority).map(m=><span key={m.row.id+':'+m.y} data-record={m.row.id} data-level={m.y} className={'v-mark'+(counts.get(key(m))>1?' multi':'')+(selection.includes(m.row.id)?' picked':'')+(!detailMatch(m.row,detail)?' muted':'')} style={{left:m.x+'%',top:top(m.y)}}><Dot person={who(m)}/></span>)}
 </div></div></div>
 <div className="v-nav"><Btn size="sm" variant="ghost" aria-label="Предыдущая запись" onClick={()=>move(-1)}>‹</Btn><span>{first<0?'Выберите точку':(first+1)+' из '+rows.length}</span><Btn size="sm" variant="ghost" aria-label="Следующая запись" onClick={()=>move(1)}>›</Btn></div>
 <div aria-live="polite">{chosen.length>1&&<p>Отметки рядом: выберите нужную</p>}{chosen.map(r=><div className="v-item" key={r.id}><Dot person={people.get(r.authorId)}/> <b>{recordLabel(people,r)}</b> · {localTime(effectiveTime(r)).slice(11)}{chosen.length>1?<Btn size="sm" variant="ghost" onClick={()=>set([r.id])}>Открыть запись</Btn>:<RecordContent row={r}/>}</div>)}</div>
 <p className="v-help">Точки — отметки. Линия показывает порядок, пунктир — перерыв больше 4 часов.{[...counts.values()].some(n=>n>1)?' Контур — несколько отметок в одной точке.':''}{context?.kind==='school'?' Фон — занятия по плану.':''}</p>
 </section>
}
