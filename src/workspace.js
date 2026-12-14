// P04 read-only projection and one selection state. P02 storage and P03 plot math unchanged.
import {emptyBundle,localDate,validDate,viewDay,effectiveTime} from './observations.js';
import {authors} from './plot.js';
export const PAGE_DAYS=7;
const DAY=86400000, MIN='1970-01-01', MAX='9999-12-30';
const epoch=d=>Date.parse(d+'T00:00:00Z');
export const shiftDate=(d,n)=>new Date(Math.max(epoch(MIN),Math.min(epoch(MAX),epoch(d)+n*DAY))).toISOString().slice(0,10);
export const distance=(a,b)=>Math.round((epoch(b)-epoch(a))/DAY);
export const rangeOK=(a,b)=>validDate(a)&&validDate(b)&&a<=b;
export function initWorkspace(today){
 if(!validDate(today))throw Error('Invalid date');
 return {start:shiftDate(today,-6),end:today,day:today,page:0,hidden:[],detail:'',selection:[],zoom:1};
}
const pageFor=(s,day)=>Math.floor(distance(s.start,day)/PAGE_DAYS);
const maxPage=s=>pageFor(s,s.end);
export function pageDates(s){
 const start=shiftDate(s.start,s.page*PAGE_DAYS),n=Math.min(PAGE_DAYS,distance(start,s.end)+1);
 return Array.from({length:n},(_,i)=>shiftDate(start,i));
}
export function reduceWorkspace(s,a){
 switch(a.type){
  case 'period': {
   if(!rangeOK(a.start,a.end))return s;
   const day=s.day>=a.start&&s.day<=a.end?s.day:a.end;
   const next={...s,start:a.start,end:a.end,day,selection:day===s.day?s.selection:[],zoom:day===s.day?s.zoom:1};
   return {...next,page:pageFor(next,day)};
  }
  case 'day': {
   if(!validDate(a.day)||a.day<s.start||a.day>s.end)return s;
   if(a.day===s.day)return {...s,page:pageFor(s,a.day)};
   return {...s,day:a.day,page:pageFor(s,a.day),selection:[],zoom:1};
  }
  case 'page': {
   if(!Number.isInteger(a.delta))return s;
   const page=Math.max(0,Math.min(maxPage(s),s.page+a.delta));
   if(page===s.page)return s;
   const day=shiftDate(s.start,page*PAGE_DAYS);
   return {...s,page,day,selection:[],zoom:1};
  }
  case 'author': {
   const hidden=s.hidden.includes(a.id)?s.hidden.filter(id=>id!==a.id):[...s.hidden,a.id];
   // Selection refers to records currently displayed; clear rather than retain a hidden record.
   return {...s,hidden,selection:[]};
  }
  case 'detail': return {...s,detail:a.value};
  case 'select': return {...s,selection:[...new Set(a.ids)]};
  case 'zoom': return [1,2,4].includes(a.value)?{...s,zoom:a.value}:s;
  default:return s;
 }
}
// Index each input row once. Call accepted viewDay on each date's small bundle, not entire history for every day.
export function indexWorkspace(data){
 const index=new Map();
 function at(date){if(!index.has(date))index.set(date,emptyBundle());return index.get(date);}
 for(const r of data.legacy)at(localDate(r[5])).legacy.push(r);
 for(const r of data.observations)at(localDate(effectiveTime(r))).observations.push(r);
 for(const r of data.contexts)at(r.date).contexts.push(r);
 const days=new Map();
 for(const [date,b] of index)if(validDate(date))days.set(date,viewDay(b,date));
 return days;
}
export function projectDay(index,date,hidden=[]){
 const raw=index.get(date)||{rows:[],context:null};
 const rows=raw.rows.filter(r=>!hidden.includes(r.authorId));
 return {rows,context:raw.context,total:raw.rows.length};
}
export const detailMatch=(r,detail)=>!detail||(r.role==='child'&&r.detail===detail);
export const statusDay=view=>view.total===0?'empty':view.rows.length===0?'filtered':'records';
export const contextLabel=ctx=>ctx?({school:'Учебный день',weekend:'Выходной',vacation:'Каникулы',holiday:'Праздник',free:'Свободный день по плану'}[ctx.kind]):'Контекст не указан';
export function workspaceAuthors(data){
 const map=authors(data), counts=new Map(),seen=new Map();
 for(const p of map.values()){const k=p.name+'\0'+p.child;counts.set(k,(counts.get(k)||0)+1);}
 return new Map([...map].map(([id,p])=>{const k=p.name+'\0'+p.child,n=(seen.get(k)||0)+1;seen.set(k,n);return [id,{...p,label:p.name+' · '+(p.child?'Ребёнок':'Родитель')+(counts.get(k)>1?' '+n:'')}];}));
}
// Shared display label for the selected point and the chronology.
export function recordLabel(people,row){
 const person=people.get(row.authorId);
 return row.name===person.name?person.label:row.name+' · '+(row.role==='child'?'Ребёнок':'Родитель')+' (в списке: '+person.label+')';
}
