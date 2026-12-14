import {emptyBundle,localDate,validDate,viewDay,effectiveTime} from './observations.js';
import {authors} from './plot.js';
const DAY=86400000, MIN='1970-01-01', MAX='9999-12-30';
const epoch=d=>Date.parse(d+'T00:00:00Z');
export const shiftDate=(d,n)=>new Date(Math.max(epoch(MIN),Math.min(epoch(MAX),epoch(d)+n*DAY))).toISOString().slice(0,10);
export function indexWorkspace(data){
 const index=new Map();
 function at(date){if(!index.has(date))index.set(date,emptyBundle());return index.get(date);}
 for(const r of data.children)at(localDate(r[5])).children.push(r);
 for(const r of data.observations)at(localDate(effectiveTime(r))).observations.push(r);
 const days=new Map();
 for(const [date,b] of index)if(validDate(date))days.set(date,viewDay(b,date));
 return days;
}
export function projectDay(index,date){return index.get(date)||{rows:[]};}
export const contextLabel=ctx=>ctx?({school:'Учебный день',weekend:'Выходной',vacation:'Каникулы',holiday:'Праздник',free:'Свободный день по плану'}[ctx.kind]):'Контекст не указан';
export function workspaceAuthors(data){
 const map=authors(data), counts=new Map(),seen=new Map();
 for(const p of map.values()){const k=p.name;counts.set(k,(counts.get(k)||0)+1);}
 return new Map([...map].map(([id,p])=>{const k=p.name,n=(seen.get(k)||0)+1;seen.set(k,n);return [id,{...p,label:p.name+(counts.get(k)>1?' · '+n:'')}];}));
}
// Shared display label for the selected point and the chronology.
export function recordLabel(people,row){
 const person=people.get(row.authorId);
 return row.name===person.name?person.label:row.name;
}
