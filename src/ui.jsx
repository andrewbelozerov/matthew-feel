import React, { useState, useRef, useEffect } from "react";
import { Button } from "@openai/apps-sdk-ui/components/Button";
import { Input } from "@openai/apps-sdk-ui/components/Input";
import { Textarea } from "@openai/apps-sdk-ui/components/Textarea";
import { ChevronLeft, ChevronRight } from "lucide-react";
import * as db from "./data";
import { unpackAll, mergeAll } from "./observations";
import {roleLabel,profileRoleOK} from "./profile-policy.js";
import {RadioGroup} from "@openai/apps-sdk-ui/components/RadioGroup";
export const Btn = (props) => (
  <Button color="primary" size="xl" type="button" {...props} />
);
export const Icon = ({ label, children, ...props }) => (
  <Btn variant="ghost" aria-label={label} uniform className="icon" {...props}>
    {children}
  </Btn>
);
const privateInput = {
  autoComplete: "off",
  autoCorrect: "off",
  spellCheck: false,
  autoCapitalize: "none",
  size: "xl",
};
export const standalone = () =>
  navigator.standalone || matchMedia("(display-mode: standalone)").matches;
export function Install({next}){return next?<m-install ref={el=>{if(el)el.proceed=next}}/>:<m-install manual=""/>}
export function Profile({p,done}){
 const [role,setRole]=useState(p?.role||''),[name,setName]=useState(p?.name||''),[msg,error]=useState(''),[busy,lock]=useState(false),[correctable,setCorrectable]=useState(!p);
 useEffect(()=>{let active=true;if(p)db.canCorrectProfile(p).then(v=>{if(active)setCorrectable(v)}).catch(()=>{if(active)setCorrectable(false)});return()=>{active=false}},[p]);
 async function submit(e){e.preventDefault();if(busy||!profileRoleOK(role))return;if(!db.nameOK(name.trim()))return error('Введите имя или псевдоним.');lock(true);try{const value={id:p?.id||crypto.randomUUID(),role,name:name.trim()};await db.saveProfile(value,p);done(value)}catch{error('Не удалось сохранить. Если уже есть записи, тип пользователя изменить нельзя.');lock(false)}}
 return <form className="flow" onSubmit={submit}>{!p&&<h1>Кто вы?</h1>}{correctable?<RadioGroup className="profile-roles" direction="col" orientation="vertical" aria-label="Тип пользователя" value={role} onChange={setRole}>{['child','adult'].map(r=><RadioGroup.Item key={r} block value={r}>{roleLabel(r)}</RadioGroup.Item>)}</RadioGroup>:<p>{roleLabel(role)}</p>}
 <label htmlFor="name">Имя</label><Input {...privateInput} id="name" value={name} onChange={e=>setName(e.target.value)} maxLength={32} placeholder="Имя или псевдоним"/>
 <p>Тип пользователя можно изменить только до появления записей.</p><p role="alert">{msg}</p><Btn type="submit" disabled={busy||!profileRoleOK(role)||!db.nameOK(name.trim())}>{p?'Сохранить':'Начать'}</Btn></form>;
}
export function Receive({p,onReceived}){
 const [text,change]=useState(''),[msg,set]=useState(''),[busy,lock]=useState(false),[manual,setManual]=useState(false),guard=useRef(false);
 async function read(value){if(guard.current)return;guard.current=true;lock(true);try{const rows=await unpackAll(value),{added,updated}=await mergeAll(rows,p);change('');setManual(false);set((added+updated?'Записи добавлены: '+(added+updated):'Новых записей нет.'));onReceived?.()}catch(e){set(e.message==='Conflict'?'Записи различаются. Ничего не добавлено.':'Не удалось добавить записи. Проверьте сообщение.');setManual(true);change(value)}finally{guard.current=false;lock(false)}}
 async function paste(){if(guard.current)return;guard.current=true;lock(true);let value;try{value=await navigator.clipboard.readText()}catch{setManual(true);set('Вставьте сообщение в поле ниже.')}finally{guard.current=false;lock(false)}if(value?.trim())read(value);else if(value!==undefined){setManual(true);set('Буфер обмена пуст.')}}
 return <div className="flow"><p>Скопируйте сообщение Vibe из чата.</p><Btn disabled={busy} onClick={paste}>Вставить</Btn>{manual&&<><label htmlFor="received">Сообщение</label><Textarea {...privateInput} id="received" rows={4} autoResize={false} readOnly={busy} value={text} onChange={e=>change(e.target.value)}/><Btn disabled={busy||!text.trim()} onClick={()=>read(text)}>Добавить</Btn></>}<p role="status">{msg}</p></div>;
}
export function Send({batch,preview,adult}){
 const [i,move]=useState(0),[busy,lock]=useState(false),[msg,set]=useState(''),[manual,show]=useState(false),ref=useRef(),guard=useRef(false);
 if(batch===undefined)return <p role="status">Подготовка записей…</p>;
 if(!batch?.length)return <p role="status">{batch?'За эту неделю нет записей.':'Не удалось подготовить записи.'}</p>;
 const value=batch[i];
 async function copy(){if(guard.current)return;guard.current=true;lock(true);try{await navigator.clipboard.writeText(value);set('Скопировано. Вставьте в чат.')}catch{show(true);set('Выделите сообщение и скопируйте.')}finally{lock(false);guard.current=false}}
 async function send(){if(guard.current)return;guard.current=true;lock(true);try{await navigator.share({text:value})}catch(e){if(e.name!=='AbortError'){show(true);set('Используйте копирование.')}}finally{lock(false);guard.current=false}}
 function step(n){move(n);set('');show(false)}
 return <div className="flow">{preview&&<p>{adult?"Записи за неделю: ":"Ваши записи за неделю: "}{preview.counts.children+preview.counts.observations}</p>}<p>Отправляйте только доверенным людям: сообщения не зашифрованы.</p>{batch.length>1&&<><div className="line"><Icon label="Предыдущее сообщение" disabled={!i||busy} onClick={()=>step(i-1)}><ChevronLeft/></Icon><span>{i+1} из {batch.length}</span><Icon label="Следующее сообщение" disabled={i===batch.length-1||busy} onClick={()=>step(i+1)}><ChevronRight/></Icon></div><p>Отправьте все части.</p></>}{navigator.share&&<Btn disabled={busy} onClick={send}>Отправить</Btn>}<Btn variant={navigator.share?'outline':'solid'} disabled={busy} onClick={copy}>Копировать</Btn>{manual&&<Textarea {...privateInput} ref={ref} readOnly aria-label="Сообщение Vibe" value={value} rows={4} autoResize={false} onClick={e=>e.target.select()}/>}<p role="status">{msg}</p></div>;
}
