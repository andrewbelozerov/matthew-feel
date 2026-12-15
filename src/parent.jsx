import React,{forwardRef,useEffect,useImperativeHandle,useRef,useReducer,useState} from 'react';
import {Smile,CircleCheck,Activity,Hourglass,MessageCircle,Hand,Check} from 'lucide-react';
import {Textarea} from '@openai/apps-sdk-ui/components/Textarea';
import {Btn} from './ui';
import {SIGNS,SIGN_IDS} from './signs.js';
import {NOTE_LIMIT} from './observations.js';
import {AdultSession} from './parent-session.js';
import './p02.css';
const icons={cheerful:Smile,usual:CircleCheck,nervous:Activity,slow:Hourglass,speech:MessageCircle,hands:Hand};
export const AdultRecorder=forwardRef(function AdultRecorder({p},ref){
 const [,refresh]=useReducer(v=>v+1,0),model=useRef(null),nav=useRef(false),busy=useRef(false),[message,msg]=useState(''), [switching,setSwitching]=useState(false);
 if(!model.current)model.current=new AdultSession(p,{notify:refresh});
 const s=model.current;s.profile=p;
 const {row,draft,canUndo,errors}=s.state;
 const text=draft??row?.note??'';
 const editor=useRef(null);
 useEffect(()=>{
  const field=editor.current.querySelector('textarea');
  const reveal=()=>{if(document.activeElement===field)field.scrollIntoView({block:'nearest'})};
  window.visualViewport?.addEventListener('resize',reveal);
  return ()=>window.visualViewport?.removeEventListener('resize',reveal);
 },[]);
 function change(e){
  if(nav.current||busy.current)return;
  s.updateDraft(e.target.value);
  s.run({type:'saveDraft',keepDraft:true});
 }
 function flush(){
  if(s.draft!==null)s.run({type:'saveDraft'});
 }
 async function invoke(op){
  if(nav.current||busy.current)return;busy.current=true;setSwitching(true);msg('');flush();
  try{
   const result=await s.run(op);
   if(result==='dirty')msg('Комментарий не сохранён.');
   if(result==='blocked'||result==='stale')msg('Отмена или изменение недоступны.');
   if(result==='unacknowledged')msg('Сначала подтвердите сообщение об ошибке.');
   return result;
  }finally{busy.current=false;setSwitching(false);}
 }
 useImperativeHandle(ref,()=>({finish:async()=>{
  if(nav.current)return false;nav.current=true;
  try{flush();const result=await s.run({type:'leave'});if(result==='dirty'){msg('Комментарий не сохранён.');return false;}if(result==='unacknowledged'){msg('Сначала подтвердите сообщение об ошибке.');return false;}if(result!=='closed')return false;msg('');return true;}finally{nav.current=false;}
 }}),[s]);
 useEffect(()=>{const listener=()=>{if(document.hidden){flush();s.run({type:'background'})}};document.addEventListener('visibilitychange',listener);return()=>document.removeEventListener('visibilitychange',listener)},[s]);
 useEffect(()=>{if(!row||!canUndo)return;const timer=setTimeout(refresh,Math.max(0,s.deadline-performance.now())+10);return()=>clearTimeout(timer)},[row,canUndo,s]);
 return <section className="adult-recorder" aria-label="Наблюдение взрослого">
  <h1>Что замечаете?</h1>
  <div className="adult-tiles" role="group" aria-label="Наблюдения">
   {SIGN_IDS.map(id=>{const Glyph=icons[id];return <Btn key={id} block size="xl" gutterSize="2xs" pill={false} variant={row?.sign===id?'solid':'soft'} className="adult-tile" data-recent={row?.sign===id} data-sign={id} disabled={switching} onClick={()=>invoke({type:'sign',value:id})}><span className="tile-content"><Glyph aria-hidden="true" size={32} strokeWidth={1.7}/><span>{SIGNS[id]}</span></span></Btn>})}
  </div>
  <div className="adult-feedback"><span role="status">{message||(switching?'Сохранение…':errors.length?'Не сохранено':row?<><Check aria-hidden="true" size={16}/> <span>Отмечено</span></>:'')}</span><Btn size="sm" variant="ghost" color="secondary" disabled={!canUndo||switching} className={!row?'adult-invisible':''} onClick={()=>invoke({type:'undo'})}>Отменить</Btn></div>
  {!!errors.length&&<div className="p02-errors" role="alert"><p>Не удалось сохранить изменение.</p><Btn size="sm" variant="ghost" onClick={()=>{s.dismiss();msg('');flush()}}>Понятно</Btn></div>}
  <div ref={editor} className="adult-comment">
   <Textarea aria-label="Комментарий" placeholder="Комментарий" value={text} maxLength={NOTE_LIMIT} rows={2} autoResize={false} disabled={!row||switching} onChange={change}/>
  </div>
 </section>;
});
