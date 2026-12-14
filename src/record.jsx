import React from 'react';
import {STATES,SOURCES,localTime} from './observations.js';
import {details} from './data.js';
import {signLabel} from './signs.js';
export function RecordContent({row:r}){
 return <>{r.score!=null&&<p>{r.role==='child'?'Самооценка':'Оценка взрослого'}: {STATES[r.score]}</p>}{r.detail&&<p>{details[r.detail]}</p>}{r.signs?.length>0&&<p>{r.signs.map(signLabel).join('; ')}</p>}{r.note&&<div className="p02-note">{r.note}</div>}{r.source&&<small>{SOURCES[r.source]}</small>}{r.eventAt!=null&&<small>Внесено: {localTime(r.createdAt).replace('T',' ')}</small>}</>;
}
