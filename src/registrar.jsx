import React from 'react';
import {Btn} from './ui';
export const light=['#27835D','#56836B','#737373','#A36E2F','#B64E5C'];
export const dark=['#78C8A5','#ADD2B7','#B0B0B0','#E2B877','#E8939B'];
const names=['Очень плохо','Плохо','Нейтрально','Хорошо','Очень хорошо'];
export function Faces({value,onChange,label='Выбрать оценку'}){
 return <div className="faces" role="group" aria-label={label}>{[4,3,2,1,0].map((score,i)=>{const active=value===score,ink=active?'var(--ink)':'currentColor';return <Btn key={score} variant="ghost" className="face" style={{'--light':light[i],'--dark':dark[i]}} aria-label={names[score]} aria-pressed={active} onClick={()=>onChange(score)}><svg viewBox="0 0 56 56" aria-hidden="true" fill="none" strokeWidth="2.2" strokeLinecap="round"><circle cx="28" cy="28" r="24" stroke="currentColor" fill={active?'currentColor':'none'}/><circle cx="20" cy="22" r="2" fill={ink}/><circle cx="36" cy="22" r="2" fill={ink}/><path d={`M16 34 Q28 ${50-8*i} 40 34`} stroke={ink}/></svg></Btn>})}</div>;
}
export function RegisterFrame({title,label,value,onChange,right,children}){
 return <section className="scaleBox shared-register" aria-label={label}><h1 aria-live="polite"><span>{title}</span><span aria-hidden="true">Как выглядит состояние ребёнка?</span><span aria-hidden="true">Что чувствуешь?</span></h1><div className="register"><Faces value={value} onChange={onChange}/>{right}</div>{children}</section>;
}
export function RecorderActions({status,undoable,hasRow,onUndo,onNew}){
 return <div className="actions shared-actions"><span role="status">{status}</span>{undoable&&<Btn size="lg" gutterSize="xs" variant="ghost" onClick={onUndo}>Отменить</Btn>}{hasRow&&<Btn size="lg" gutterSize="xs" variant="soft" onClick={onNew}>Новая отметка</Btn>}</div>;
}
