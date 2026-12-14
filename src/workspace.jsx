import React,{useEffect,useMemo,useReducer,useState,useRef} from 'react';
import {Input} from '@openai/apps-sdk-ui/components/Input';
import {Select} from '@openai/apps-sdk-ui/components/Select';
import {Btn} from './ui';
import {details} from './data.js';
import {localDate,localTime,effectiveTime,readAll} from './observations.js';
import {plot,percent} from './plot.js';
import {DayPlot,Dot,paths,tone} from './plot.jsx';
import {RecordContent} from './record.jsx';
import {initWorkspace,reduceWorkspace,rangeOK,pageDates,projectDay,indexWorkspace,workspaceAuthors,detailMatch,statusDay,contextLabel,recordLabel} from './workspace.js';
import './workspace.css';
const dateLabel=new Intl.DateTimeFormat('ru-RU',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const label=d=>dateLabel.format(new Date(d+'T00:00:00Z'));
const minute=v=>`${String(Math.floor(v/60)).padStart(2,'0')}:${String(v%60).padStart(2,'0')}`;
const ordered=(people,a,b)=>Number(people.get((a.to||a).row.authorId).child)-Number(people.get((b.to||b).row.authorId).child);
const emptyData={legacy:[],observations:[],contexts:[]};
function MiniPlot({view,people,detail}){
 const {marks,lines}=plot(view.rows),mood=marks.filter(m=>m.y<5),other=marks.filter(m=>m.y>=6),ctx=view.context;
 return <svg className="w-mini" viewBox="-3 0 246 62" aria-hidden="true" preserveAspectRatio="none">
 {ctx?.kind==='school'&&<rect x={percent(ctx.startMinute)*2.4} y="0" width={percent(ctx.endMinute-ctx.startMinute)*2.4} height="62" fill="currentColor" opacity=".08"/>}
 {[5,16,27,38,49].map(y=><line key={y} x1="0" x2="240" y1={y} y2={y} stroke="currentColor" opacity=".09"/>)}
 {lines.sort((a,b)=>ordered(people,a,b)).map(l=><line key={l.to.row.id} className="w-trace" style={tone(people.get(l.to.row.authorId))} x1={l.from.x*2.4} x2={l.to.x*2.4} y1={5+11*l.from.y} y2={5+11*l.to.y} stroke="currentColor" strokeWidth={people.get(l.to.row.authorId).child?2:1.5} strokeDasharray={l.long?'3 3':undefined} opacity={detail?0.48:1}/>)}
 {[...mood.sort((a,b)=>ordered(people,a,b)),...other.sort((a,b)=>ordered(people,a,b))].map(m=>{const p=people.get(m.row.authorId);return <path key={m.row.id+':'+m.y} className="w-trace" d={paths[(p.index+Math.floor(p.index/5))%5]} transform={`translate(${m.x*2.4} ${m.y<5?5+11*m.y:57}) scale(${p.child ? .62 : .48})`} style={tone(p)} fill="currentColor" stroke="var(--bg)" strokeWidth="1" opacity={detailMatch(m.row,detail)?1:.28}/>;})}
 </svg>;
}
function PeriodControl({state,dispatch}){
 const [a,A]=useState(state.start),[b,B]=useState(state.end);
 const ok=rangeOK(a,b),dirty=a!==state.start||b!==state.end;
 return <form className="w-period" onSubmit={e=>{e.preventDefault();if(ok)dispatch({type:'period',start:a,end:b});}}>
 <div><label htmlFor="w-start">С</label><Input id="w-start" type="date" min="1970-01-01" max="9999-12-30" value={a} onChange={e=>A(e.target.value)}/></div>
 <div><label htmlFor="w-end">По</label><Input id="w-end" type="date" min="1970-01-01" max="9999-12-30" value={b} onChange={e=>B(e.target.value)}/></div>
 <Btn size="sm" type="submit" disabled={!ok||!dirty}>Применить</Btn>
 {!ok&&<p role="alert">Проверьте границы периода.</p>}
 </form>;
}
function Overview({state,index,people,dispatch,openDay}){
 const dates=pageDates(state);
 return <section className="w-overview" aria-label="Обзор периода">
 <h2>Дни</h2><div className="w-page"><Btn size="sm" variant="ghost" aria-label="Предыдущие семь дней" disabled={state.page===0} onClick={()=>dispatch({type:'page',delta:-1})}>‹</Btn><span>{label(dates[0])} — {label(dates.at(-1))}</span><Btn size="sm" variant="ghost" aria-label="Следующие семь дней" disabled={dates.at(-1)===state.end} onClick={()=>dispatch({type:'page',delta:1})}>›</Btn></div>
 <div className="w-days">{dates.map(date=>{const view=projectDay(index,date,state.hidden),status=statusDay(view),hits=state.detail?view.rows.filter(r=>detailMatch(r,state.detail)).length:0;return <Btn key={date} size="lg" variant="ghost" className="w-day" aria-current={state.day===date?'date':undefined} aria-label={`${date} · ${contextLabel(view.context)} · ${status==='empty'?'Нет отметок':status==='filtered'?'Авторы скрыты':view.rows.length+' записей'}${state.detail?' · '+hits+' совпадений':''}`} onClick={()=>openDay(date)}><span className="w-day-inner"><span className="w-day-label"><strong>{label(date)}</strong><small>{contextLabel(view.context)}</small></span><span className="w-day-plot">{status==='records'?<MiniPlot view={view} people={people} detail={state.detail}/>:<span className="w-empty-mini">{status==='empty'?'Нет отметок':'Авторы скрыты'}</span>}{state.detail&&hits>0&&<small>{hits} совп.</small>}</span></span></Btn>;})}</div>
 <p className="w-axis">00 — 24 ч · те же 5 уровней · нижняя дорожка: дела и заметки</p>
 </section>;
}
function Chronology({view,people,state,dispatch}){
 return <section aria-label="Записи дня" className="w-chronology"><h2>Записи дня</h2>{state.detail&&<p>{view.rows.filter(r=>detailMatch(r,state.detail)).length} совпадений · остальные записи сохранены</p>}<ol className="p02-list">{view.rows.map(r=>{const selected=state.selection.includes(r.id),matched=detailMatch(r,state.detail);return <li key={r.id} data-row={r.id} data-selected={selected} data-match={matched}>
 <span className="p02-time">{localTime(effectiveTime(r)).slice(11)}<small>{r.eventAt==null?'Запись':'Событие'}</small></span><div><Btn size="sm" variant="ghost" className="w-record" aria-pressed={selected} aria-label={`Выбрать запись ${recordLabel(people,r)} ${localTime(effectiveTime(r)).slice(11)}`} onClick={()=>dispatch({type:'select',ids:[r.id]})}><Dot person={people.get(r.authorId)}/><strong>{recordLabel(people,r)}</strong></Btn><RecordContent row={r}/></div>
 </li>;})}</ol></section>;
}
// SDK Select does not forward aria-label to the interactive trigger.
function labelDetail(node) {
 const trigger = node?.querySelector('[role="button"]');
 if (trigger) trigger.setAttribute('aria-labelledby', 'w-detail-label');
}
export function PsychologistWorkspace({p}){
 const [state,dispatch]=useReducer(reduceWorkspace,undefined,()=>initWorkspace(localDate(Date.now()))),[data,setData]=useState(null),[error,fail]=useState(false),dayRef=useRef(null),overviewRef=useRef(null);
 useEffect(()=>{let live=true,sequence=0;function read(){const id=++sequence;readAll(p).then(b=>{if(live&&id===sequence){setData(b);fail(false);}}).catch(()=>{if(live&&id===sequence)fail(true);});}read();window.addEventListener('focus',read);return()=>{live=false;window.removeEventListener('focus',read);};},[p]);
 const index=useMemo(()=>indexWorkspace(data||emptyData),[data]),people=useMemo(()=>workspaceAuthors(data||emptyData),[data]);
 const view=projectDay(index,state.day,state.hidden),status=statusDay(view),ctx=view.context;
 const selection=useMemo(()=>state.selection.filter(id=>view.rows.some(r=>r.id===id)),[state.selection,state.day,state.hidden,index]);
 const openDay=date=>{dispatch({type:'day',day:date});if(window.matchMedia('(max-width: 800px)').matches)requestAnimationFrame(()=>dayRef.current?.scrollIntoView({block:'start'}));};
 return <section className="p02-reader w-workspace" aria-label="Рабочее пространство наблюдений">
 <div className="w-top"><div><h1>Наблюдения</h1><p>Время Тбилиси · записи независимых авторов</p></div><PeriodControl state={state} dispatch={dispatch}/></div>
 {error?<p role="alert">Не удалось открыть записи.</p>:!data?<p role="status">Загрузка…</p>:<>
 <div className="w-controls"><div className="w-authors" role="group" aria-label="Авторы">{[...people.values()].map(person=><Btn size="sm" key={person.id} variant={state.hidden.includes(person.id)?'ghost':'soft'} aria-pressed={!state.hidden.includes(person.id)} onClick={()=>dispatch({type:'author',id:person.id})}><Dot person={person}/>{person.label}</Btn>)}</div><div className="w-detail" ref={labelDetail}><label id="w-detail-label">Выделить переживание</label><Select optionClassName="w-detail-option" name="w-detail" aria-label="Выделить переживание" block value={state.detail||'all'} options={[{value:'all',label:'Все записи'},...Object.entries(details).map(([value,label])=>({value,label}))]} onChange={({value})=>dispatch({type:'detail',value:!value||value==='all'?'':value})}/></div></div>
 <div className="w-columns"><div ref={overviewRef} className="w-left"><Overview state={state} index={index} people={people} dispatch={dispatch} openDay={openDay}/></div>
 <div className="w-right" ref={dayRef}><div className="w-day-head"><h2>{label(state.day)} · {state.day.slice(0,4)}</h2><Btn className="w-back" variant="ghost" size="sm" onClick={()=>overviewRef.current?.scrollIntoView({block:'start'})}>К дням</Btn></div>
 <div className="p02-context"><p>{contextLabel(ctx)}{ctx?.kind==='school'?' · '+minute(ctx.startMinute)+'–'+minute(ctx.endMinute):''}</p>{ctx&&<small>Переданный план «Расписона» · {ctx.revision} · снимок {localTime(ctx.capturedAt).replace('T',' ')}</small>}</div>
 {status==='empty'?<p>Нет отметок</p>:status==='filtered'?<p>Записи есть. Выбранные авторы скрыты.</p>:<>
 <div className="w-zoom" role="group" aria-label="Масштаб графика">{[1,2,4].map(value=><Btn size="sm" variant={state.zoom===value?'soft':'ghost'} key={value} aria-pressed={state.zoom===value} onClick={()=>dispatch({type:'zoom',value})}>{value}×</Btn>)}</div>
 <DayPlot key={state.day} people={people} view={view} selection={selection} set={ids=>dispatch({type:'select',ids})} detail={state.detail} zoom={state.zoom}/>
 <Chronology view={view} people={people} state={state} dispatch={dispatch}/></>}
 </div></div></>}
 </section>;
}
