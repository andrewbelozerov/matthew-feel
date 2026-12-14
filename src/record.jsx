import React from 'react';
import {ACTIVITY,STATES,SOURCES,localTime} from './observations.js';
import {details} from './data.js';
export function RecordContent({row:r}){
 return <>
  <p>{r.role==='child'?'Самооценка':'Внешняя оценка'}: {r.score==null?'не указана':STATES[r.score]}</p>
  {r.detail&&<p>{r.role==='parent'?'Уточнение старой родительской записи: ':''}{details[r.detail]}</p>}
  {r.role==='parent'&&<><p>Обычные дела: {r.activity==null?'не указаны':ACTIVITY[r.activity]}</p>{r.note&&<div className="p02-note">{r.note}</div>}<small>Источник: {r.source==null?'не указан':SOURCES[r.source]}</small></>}
  {r.eventAt!=null&&<small>Внесено: {localTime(r.createdAt).replace('T',' ')}</small>}
 </>;
}
