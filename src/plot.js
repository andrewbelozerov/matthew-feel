import {effectiveTime,localTime} from './observations.js'
export const percent = minutes => minutes/14.4
export function minute(t){
 const [h,m,s]=localTime(t).slice(11).split(':').map(Number)
 return h*60+m+(s+t%1000/1000)/60
}
export function markerKey(id){let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)%25;}
export function authors(data){
 const people=new Map()
 for(const [id,name,role] of [...data.children.map(r=>r.slice(1,4)),...data.observations.map(r=>[r.authorId,r.authorName,'adult'])]){
  if(!people.has(id))people.set(id,{id,name,child:role==='child'})
 }
 const list=[...people.values()].sort((a,b)=>Number(b.child)-Number(a.child)||a.id.localeCompare(b.id))
 return new Map(list.map((p,i)=>[p.id,{...p,index:i,marker:markerKey(p.id)}]))
}
export function plot(rows,gaps=[]){
 const marks=[],lines=[],last=new Map()
 for(const row of rows){
  const t=effectiveTime(row),x=percent(minute(t)),id=row.authorId
  if(row.role==='child'&&row.score!=null){
   const point={row,x,t,y:4-row.score},prev=last.get(id)
   if(prev&&localTime(prev.t).slice(0,10)===localTime(t).slice(0,10)&&
     !gaps.some(g=>g.authorId===id&&g.start<t&&g.end>prev.t))
    lines.push({from:prev,to:point,long:t-prev.t>14400000})
   last.set(id,point);marks.push(point)
  }
  if(row.role==='adult'&&row.sign)marks.push({row,t,x,y:5})
 }
 return {marks,lines}
}
