import React, {forwardRef,useEffect,useImperativeHandle,useRef,useReducer,useState} from 'react';
import { RadioGroup } from '@openai/apps-sdk-ui/components/RadioGroup';
import { Select } from '@openai/apps-sdk-ui/components/Select';
import { Input } from '@openai/apps-sdk-ui/components/Input';
import { Textarea } from '@openai/apps-sdk-ui/components/Textarea';
import { Btn } from './ui';
import { STATES, ACTIVITY, SOURCES, NOTE_LIMIT, localTime } from './observations.js';
import { ParentSession } from './parent-session.js';
import './p02.css';
const light=['#27835D','#56836B','#737373','#A36E2F','#B64E5C'];
const dark=['#78C8A5','#ADD2B7','#B0B0B0','#E2B877','#E8939B'];
const sourceOptions=[{value:'unknown',label:'Не указан'},...Object.entries(SOURCES).map(([value,label])=>({value,label}))];
const opNames={score:'Оценка состояния',activity:'Оценка деятельности',clear:'Снятие оценки',saveDraft:'Наблюдение',undo:'Отмена'};
export const ParentRecorder=forwardRef(function ParentRecorder({p},ref){
  const [,refresh]=useReducer(v=>v+1,0), model=useRef(null), nav=useRef(false), [message,msg]=useState(''), [expanded,expand]=useState(false);
  if(!model.current)model.current=new ParentSession(p,{notify:refresh});
  const s=model.current;s.profile=p;
  const {row,draft,dirty,pending,canUndo,errors}=s.state;
  const d=draft||s.baseDraft();
  const invoke=async op=>{
    if(nav.current)return;
    msg('');const result=await s.run(op);
    if(result==='invalid')msg('Отметка должна содержать оценку или наблюдение.');
    if(result==='blocked')msg('Отмена недоступна. Сначала завершите черновик или создайте новую отметку.');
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
  return <section className="p02-recorder" aria-label="Наблюдение родителя">
    <h1>Как выглядит состояние ребёнка?</h1>
    <div className="p02-scales">
      <div className="p02-scale"><span className="p02-label">Самочувствие</span><div className="faces" role="group" aria-label="Самочувствие ребёнка со стороны">
        {[4,3,2,1,0].map((value,i)=>{const active=row?.score===value,ink=active?'var(--ink)':'currentColor';return <Btn key={value} className="face" style={{'--light':light[i],'--dark':dark[i]}} variant="ghost" aria-pressed={active} aria-label={STATES[value]} onClick={()=>invoke({type:'score',value})}>
          <svg viewBox="0 0 56 56" aria-hidden="true" fill="none" strokeWidth="2.2" strokeLinecap="round"><circle cx="28" cy="28" r="24" stroke="currentColor" fill={active?'currentColor':'none'}/><circle cx="20" cy="22" r="2" fill={ink}/><circle cx="36" cy="22" r="2" fill={ink}/><path d={`M16 34 Q28 ${50-8*i} 40 34`} stroke={ink}/></svg>
        </Btn>;})}
      </div>{row?.score!=null&&(row.activity!=null||row.note)&&<Btn color="secondary" size="sm" variant="ghost" onClick={()=>invoke({type:'clear',field:'score'})} aria-label="Снять оценку самочувствия">Снять</Btn>}</div>
      <div className="p02-scale"><span className="p02-label">Обычные дела</span><RadioGroup direction="col" orientation="vertical" className="details p02-activity" aria-label="Обычные дела" value={row?.activity==null?'':String(row.activity)} onChange={value=>invoke({type:'activity',value:Number(value)})}>
        {ACTIVITY.map((t,i)=><RadioGroup.Item key={i} block value={String(i)} className="detail"><span>{t}{i===2&&<small>Из-за затруднений</small>}</span></RadioGroup.Item>)}
      </RadioGroup>{row?.activity!=null&&(row.score!=null||row.note)&&<Btn color="secondary" size="sm" variant="ghost" aria-label="Снять оценку деятельности" onClick={()=>invoke({type:'clear',field:'activity'})}>Снять</Btn>}</div>
    </div>
    <Btn variant="ghost" color="secondary" onClick={()=>{if(expanded&&dirty){msg('Сохраните или отмените черновик.');return;}if(!expanded)update({});expand(!expanded);}} aria-expanded={expanded}>{row?.note?'Наблюдение':'Добавить наблюдение'}</Btn>
    {!expanded&&row?.note&&<p className="p02-note">{row.note}</p>}
    {expanded&&<div className="p02-draft">
      <label htmlFor="p02-note">Что произошло? · до 500 знаков</label><Textarea id="p02-note" value={d.note} maxLength={NOTE_LIMIT} rows={3} autoResize={false} onChange={e=>update({note:e.target.value})}/>
      <label>Источник информации</label><Select name="p02-source" aria-label="Источник информации" block value={d.source??'unknown'} options={sourceOptions} onChange={({value})=>update({source:value==='unknown'||!value?null:value})}/>
      <label htmlFor="p02-time">Время события · Тбилиси (необязательно)</label><Input id="p02-time" type="datetime-local" step="1" value={d.eventLocal} onChange={e=>update({eventLocal:e.target.value})}/>
      <div className="p02-buttons"><Btn variant="ghost" color="secondary" disabled={pending>0} onClick={()=>invoke({type:'discard'})}>Не сохранять</Btn><Btn disabled={!dirty||pending>0} onClick={()=>invoke({type:'saveDraft'})}>Сохранить</Btn></div>
    </div>}
    <div className="p02-status" aria-live="polite">{message|| (pending?'Сохранение…':errors.length?'Не все изменения сохранены':dirty?'Есть черновик':row?'Отмечено':'')}</div>
    {!!errors.length&&<div className="p02-errors" role="alert">{errors.map((e,i)=><p key={i}>{opNames[e.operation]||'Изменение'}: не сохранено.</p>)}<Btn size="sm" variant="ghost" onClick={()=>s.dismiss()}>Понятно</Btn></div>}
    <div className="p02-buttons">{row&&canUndo&&<Btn variant="ghost" onClick={()=>invoke({type:'undo'})}>Отменить</Btn>}{row&&<Btn variant="soft" onClick={()=>invoke({type:'new'})}>Новая отметка</Btn>}</div>
  </section>;
});
