import React,{useEffect,useMemo,useState,useRef} from 'react';
import {Input} from '@openai/apps-sdk-ui/components/Input';
import {Btn,Icon} from './ui';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import {localDate,localTime,effectiveTime,readAll,validDate} from './observations.js';
import {DayPlot,Dot} from './plot.jsx';
import {RecordContent} from './record.jsx';
import {indexWorkspace,projectDay,workspaceAuthors,contextLabel,shiftDate,recordLabel} from './workspace.js';
import './workspace.css';
import {schoolContext} from './school-plan.js';
const emptyData={children:[],observations:[]};
const dateFmt=new Intl.DateTimeFormat('ru-RU',{weekday:'short',day:'numeric',month:'long',timeZone:'UTC'});
const fmt=d=>dateFmt.format(new Date(d+'T00:00:00Z'));
const weekday=d=>new Intl.DateTimeFormat('ru-RU',{weekday:'short',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
const minute=v=>`${String(Math.floor(v/60)).padStart(2,'0')}:${String(v%60).padStart(2,'0')}`;
const weekStart=d=>shiftDate(d,-((new Date(d+'T00:00:00Z').getUTCDay()+6)%7));
export function ObservationView({p,refreshKey=0,day,setDay}){
 const [data,setData]=useState(null),[error,fail]=useState(false),[selection,select]=useState([]),list=useRef(null);
 useEffect(()=>{let live=true,seq=0;const read=()=>{const id=++seq;readAll(p).then(b=>{if(live&&id===seq){setData(b);fail(false)}}).catch(()=>{if(live&&id===seq)fail(true)})};read();window.addEventListener('focus',read);return()=>{live=false;window.removeEventListener('focus',read)}},[p,refreshKey]);
 const index=useMemo(()=>indexWorkspace(data||emptyData),[data]),people=useMemo(()=>workspaceAuthors(data||emptyData),[data]);
 const raw=projectDay(index,day),ctx=schoolContext(day),view={...raw,context:ctx},start=weekStart(day),dates=[...new Set(Array.from({length:7},(_,i)=>shiftDate(start,i)))];
 const picked=selection.filter(id=>view.rows.some(r=>r.id===id));
 function choose(d){if(!validDate(d))return;setDay(d);select([])}
 function pick(ids){select(ids);if(ids.length)requestAnimationFrame(()=>{const el=[...list.current?.querySelectorAll('[data-row]')||[]].find(n=>n.dataset.row===ids[0]);el?.scrollIntoView({block:'nearest',behavior:'auto'})})}
 return <section className="observation-view p02-reader" aria-label="Наблюдения"><div className="day-navigation"><Icon label="Предыдущая неделя" onClick={()=>choose(shiftDate(day,-7))}><ChevronLeft/></Icon><label className="day-picker"><span aria-hidden="true">{fmt(day)}</span><Input aria-label="Выбрать дату" type="date" min="1970-01-01" max="9999-12-30" value={day} onChange={e=>choose(e.target.value)}/></label><Icon label="Следующая неделя" onClick={()=>choose(shiftDate(day,7))}><ChevronRight/></Icon></div>
 <div className="week-strip" role="group" aria-label="Дни недели">{dates.map(d=><Btn key={d} className="week-day" variant="ghost" aria-current={day===d?'date':undefined} aria-label={fmt(d)+(index.get(d)?.rows.length?' · есть записи':'')} onClick={()=>choose(d)}><span>{weekday(d)}</span><b>{Number(d.slice(-2))}</b><i className={index.get(d)?.rows.length?'has-records':''}/></Btn>)}</div>
 {error?<p role="alert">Не удалось открыть записи.</p>:!data?<p role="status">Загрузка…</p>:<>{ctx&&<p className="school-label">{ctx.kind==='event'?'Школьное мероприятие':contextLabel(ctx)}{ctx.kind==='school'?' · '+minute(ctx.startMinute)+'–'+minute(ctx.endMinute):''} (по плану)</p>}
 {view.rows.length===0?<p className="day-empty">Нет отметок</p>:<><div className="v-key" aria-label="Авторы">{[...people.values()].filter(a=>a.child&&view.rows.some(r=>r.authorId===a.id)).map(a=><span key={a.id}><Dot person={a}/>{a.label} · самооценка</span>)}</div><DayPlot key={day} people={people} view={view} selection={picked} set={pick}/>
 <section className="w-chronology" aria-label="Записи дня"><h2>Записи</h2><ol ref={list} className="p02-list">{view.rows.map(r=><li key={r.id} data-row={r.id} data-selected={picked.includes(r.id)}><span className="p02-time">{localTime(effectiveTime(r)).slice(11)}</span><div><Btn size="sm" variant="ghost" className="w-record" aria-pressed={picked.includes(r.id)} onClick={()=>select([r.id])}><Dot person={people.get(r.authorId)}/><strong>{recordLabel(people,r)}{r.role==='child'?' · самооценка':''}</strong></Btn><RecordContent row={r}/></div></li>)}</ol></section></> }</>}
 </section>;
}
