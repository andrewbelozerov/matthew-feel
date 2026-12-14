import React, {forwardRef,useEffect,useImperativeHandle,useRef,useReducer,useState} from 'react';
import {SIGNS,SIGN_IDS,LEVELS} from './signs.js';
import { Select } from '@openai/apps-sdk-ui/components/Select';
import { Input } from '@openai/apps-sdk-ui/components/Input';
import { Textarea } from '@openai/apps-sdk-ui/components/Textarea';
import { Btn } from './ui';
import { SOURCES, NOTE_LIMIT } from './observations.js';
import { AdultSession } from './parent-session.js';
import './p02.css';
import {RegisterFrame,RecorderActions} from "./registrar";
const sourceOptions=[{value:'unknown',label:'Не указан'},...Object.entries(SOURCES).map(([value,label])=>({value,label}))];
const opNames={score:'Оценка состояния',sign:'Признак поведения',clear:'Снятие оценки',saveDraft:'Наблюдение',undo:'Отмена'};
export const AdultRecorder=forwardRef(function AdultRecorder({p},ref){
  const [,refresh]=useReducer(v=>v+1,0), model=useRef(null), nav=useRef(false), [message,msg]=useState(''), [expanded,expand]=useState(false),[more,setMore]=useState(false);
  if(!model.current)model.current=new AdultSession(p,{notify:refresh});
  const s=model.current;s.profile=p;
  const {row,draft,dirty,pending,canUndo,errors}=s.state;
  const d=draft||s.baseDraft();
  const invoke=async op=>{
    if(nav.current)return;
    msg('');const result=await s.run(op);
    if(result==='invalid')msg('Отметка должна содержать оценку или наблюдение.');
    if(result==='blocked')msg('Отмена недоступна. Сначала завершите черновик или создайте новую отметку.');
    if(result==='dated')msg('Для наблюдения за другим временем создайте новую отметку.');
    if(result==='dirty')msg('Сохраните или отмените черновик.');
    if(result==='unacknowledged')msg('Есть несохранённые изменения. Проверьте сообщения.');
    if(result==='closed'||result==='undone'||op.type==='saveDraft'&&['saved','noop'].includes(result)&&!s.dirty||op.type==='discard')expand(false);
    return result;
  };
  useImperativeHandle(ref,()=>({finish:async()=>{
    if(nav.current)return false;nav.current=true;
    try{
      const v=await s.run({type:'leave'});
      if(v==='dirty'){msg('Сохраните или отмените черновик.');return false;}
      if(v==='unacknowledged'){msg('Есть несохранённые изменения. Проверьте сообщения.');return false;}
      if(v!=='closed')return false;expand(false);msg('');return true;
    }finally{nav.current=false;}
  }}),[s]);
  useEffect(()=>{
    const listener=()=>{if(document.hidden)s.run({type:'background'}).then(v=>{if(v==='closed')expand(false);});};
    document.addEventListener('visibilitychange',listener);
    return ()=>document.removeEventListener('visibilitychange',listener);
  },[s]);
  useEffect(()=>{if(!row||!canUndo)return;const timer=setTimeout(refresh,Math.max(0,s.deadline-performance.now())+10);return ()=>clearTimeout(timer);},[row,canUndo,s]);
  const update=patch=>{if(!nav.current){s.updateDraft(patch);msg('');}};
  return <RegisterFrame title="Что замечаете?" label="Наблюдение взрослого" value={row?.score} onChange={value=>invoke({type:'score',value})} right={<div className="adult-matrix" role="group" aria-label="Наблюдения">
    <Btn className="usual-mark" variant={row?.signs?.some(e=>e[0]==='usual')?'solid':'outline'} aria-pressed={!!row?.signs?.some(e=>e[0]==='usual')} onClick={()=>invoke({type:'sign',value:'usual',level:null})}>Как обычно</Btn>
    <div className="matrix-head" aria-hidden="true">{[1,2,3].map(n=><span key={n}>{LEVELS[n]}</span>)}</div>
    {SIGN_IDS.filter(id=>id!=='usual').map(id=><div className="matrix-row" key={id} role="group" aria-label={SIGNS[id]}><span className="matrix-label">{SIGNS[id]}</span><div className="matrix-levels">{[1,2,3].map(level=>{const active=!!row?.signs?.some(e=>e[0]===id&&e[1]===level);return <Btn key={level} className="matrix-cell" variant="ghost" aria-label={`${SIGNS[id]}: ${LEVELS[level]}`} aria-pressed={active} onClick={()=>invoke({type:'sign',value:id,level})}><svg aria-hidden="true" viewBox="0 0 30 30" width="28" height="28"><circle cx="15" cy="15" r={3.5+level*3} stroke="currentColor" strokeWidth="1.5" fill={active?'currentColor':'none'}/></svg></Btn>})}</div></div>)}
  </div>}>
    <RecorderActions status={message||(pending?'Сохранение…':errors.length?'Не все изменения сохранены':dirty?'Есть черновик':row?'Отмечено':'')} undoable={!!row&&canUndo} hasRow={!!row} onUndo={()=>invoke({type:'undo'})} onNew={()=>invoke({type:'new'})}/>
    {!!errors.length&&<div className="p02-errors" role="alert">{errors.map((e,i)=><p key={i}>{opNames[e.operation]||'Изменение'}: не сохранено.</p>)}<Btn size="sm" variant="ghost" onClick={()=>s.dismiss()}>Понятно</Btn></div>}
    <div className="adult-extra">
      {row?.score!=null&&(row.signs?.length||row.note)&&<div className="adult-clear"><Btn size="sm" variant="ghost" color="secondary" onClick={()=>invoke({type:'clear',field:'score'})}>Снять оценку</Btn></div>}
      <Btn variant="ghost" color="secondary" onClick={()=>{if(expanded&&dirty){msg('Сохраните или отмените черновик.');return;}if(!expanded){update({});setMore(false);}expand(!expanded);}} aria-expanded={expanded}>{row?.note?'Наблюдение':'Добавить наблюдение'}</Btn>
      {!expanded&&row?.note&&<p className="p02-note">{row.note}</p>}
      {expanded&&<div className="p02-draft"><label htmlFor="p02-note">Что произошло?</label><Textarea id="p02-note" value={d.note} maxLength={NOTE_LIMIT} rows={3} autoResize={false} onChange={e=>update({note:e.target.value})}/>
        <Btn size="sm" color="secondary" variant="ghost" aria-expanded={more} onClick={()=>setMore(v=>!v)}>Время и источник</Btn>
        {more&&<><label>Источник информации</label><Select name="p02-source" aria-label="Источник информации" block value={d.source??'unknown'} options={sourceOptions} onChange={({value})=>update({source:value==='unknown'||!value?null:value})}/>{row?.score!=null||!!row?.signs?.length?<small>Отметка относится к текущему времени. Для прошлого события создайте новую запись.</small>:<><label htmlFor="p02-time">Время события (Тбилиси)</label><Input id="p02-time" type="datetime-local" step="1" value={d.eventLocal} onChange={e=>update({eventLocal:e.target.value})}/></>}</>}
        <div className="p02-buttons"><Btn variant="ghost" color="secondary" disabled={pending>0} onClick={()=>invoke({type:'discard'})}>Не сохранять</Btn><Btn disabled={!dirty||pending>0} onClick={()=>invoke({type:'saveDraft'})}>Сохранить</Btn></div>
      </div>}
    </div>
  </RegisterFrame>;
});
