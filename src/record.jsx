import React from 'react';
import {STATES} from './observations.js';
import {details} from './data.js';
import {SIGNS} from './signs.js';
export function RecordContent({row:r}){
 return <>{r.role==='child'&&<p>{STATES[r.score]}</p>}{r.detail&&<p>{details[r.detail]}</p>}{r.role==='adult'&&<p>{SIGNS[r.sign]}</p>}{r.note&&<div className="p02-note">{r.note}</div>}</>;
}
