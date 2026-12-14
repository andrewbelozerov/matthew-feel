import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initWorkspace,reduceWorkspace,pageDates,rangeOK,shiftDate,indexWorkspace,projectDay,workspaceAuthors,detailMatch,statusDay,contextLabel,recordLabel} from '../src/workspace.js';
import {viewDay,localTime,effectiveTime} from '../src/observations.js';
import {plot} from '../src/plot.js';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const b=JSON.parse(readFileSync(new URL('./fixtures/p04.json',import.meta.url),'utf8'));
const ix=indexWorkspace(b),day=d=>projectDay(ix,`2026-12-${d}`);
const copy=JSON.stringify(b);
const now='2026-12-14',base=()=>initWorkspace(now),reduce=(s,...acts)=>acts.reduce(reduceWorkspace,s);
test('U01 overview: unfavorable day remains visible even with many parental observations',()=>{
 let s=reduce(base(),{type:'period',start:'2026-12-08',end:now});assert.equal(pageDates(s).length,7);
 const found=pageDates(s).filter(d=>projectDay(ix,d).rows.some(r=>r.role==='child'&&r.score===0));assert.deepEqual(found,['2026-12-08']);
 s=reduce(s,{type:'day',day:found[0]});assert.equal(s.day,found[0]);assert.equal(plot(day('08').rows).marks.filter(m=>m.row.id===id(10)).length,1);
});
test('U02 detail highlights without changing data or line topology',()=>{
 const s=reduce(base(),{type:'detail',value:'stomach'}),v=day('08');assert.equal(s.detail,'stomach');assert.deepEqual(v.rows.filter(r=>detailMatch(r,s.detail)).map(r=>r.id),[id(10)]);assert.equal(v.rows.length,4);assert.deepEqual(plot(v.rows),plot(viewDay(b,'2026-12-08').rows));assert.equal(JSON.stringify(b),copy);
});
test('U03 event versus planned school start, no invented context',()=>{
 const v=day('08'),row=v.rows.find(r=>r.id===id(10));assert.equal(localTime(effectiveTime(row)).slice(11),'12:24:00');assert.equal(v.context.startMinute,780);assert.equal(v.context.endMinute,1080);assert.equal(780-(12*60+24),36);assert.equal(day('09').context,null);
});
test('U04 opposite scores and coincident parents do not merge',()=>{
 const v=day('08'),p=plot(v.rows),authors=workspaceAuthors(b);assert.equal(v.rows.length,4);assert.equal(p.marks.filter(m=>m.y===0).length,2);assert.equal(p.marks.filter(m=>m.y===4).length,1);assert.notEqual(authors.get(id(2)).label,authors.get(id(3)).label);assert(p.lines.every(l=>l.from.row.authorId===l.to.row.authorId));
});
test('U05 exact original record, late entry, one selection and reverse selection',()=>{
 const r=day('09').rows.find(r=>r.id===id(22));assert.equal(localTime(effectiveTime(r)),'2026-12-09T10:00:00');assert.equal(localTime(r.createdAt),'2026-12-10T19:00:12');assert.equal(r.authorId,id(2));let s=reduce(base(),{type:'day',day:'2026-12-09'},{type:'select',ids:[r.id,r.id]});assert.deepEqual(s.selection,[r.id]);s=reduce(s,{type:'author',id:id(2)});assert.deepEqual(s.selection,[]);assert(!projectDay(ix,s.day,s.hidden).rows.some(r=>r.authorId===id(2)));
});
test('U06 empty, filtered, neutral and unknown versus known day',()=>{
 assert.equal(statusDay(day('11')),'empty');assert.equal(statusDay(day('09')),'records');assert.equal(day('09').rows.find(r=>r.id===id(12)).score,2);assert.equal(contextLabel(day('11').context),'Контекст не указан');assert.equal(contextLabel(day('12').context),'Выходной');assert.equal(statusDay(projectDay(ix,'2026-12-12',[id(2)])),'filtered');
});
test('N01 seven days inclusive and period boundaries',()=>{const s=base();assert.deepEqual(pageDates(s),['2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-14']);assert.equal(s.day,now);});
test('N02 arbitrary range with bounded paging and retained selected day',()=>{let s=reduce(base(),{type:'period',start:'2026-11-01',end:'2026-12-20'});assert.equal(s.day,now);assert.equal(s.page,6);assert.equal(pageDates(s)[0],'2026-12-13');s=reduce(s,{type:'page',delta:1});assert.equal(s.day,'2026-12-20');assert.deepEqual(pageDates(s),['2026-12-20']);assert.equal(reduce(s,{type:'page',delta:1}),s);s=reduce(s,{type:'page',delta:-1});assert.equal(s.day,'2026-12-13');});
test('N03 invalid dates and reversed range no mutation',()=>{const s=base();assert(!rangeOK('2026-02-30',now));assert(!rangeOK(now,'2026-12-13'));assert.equal(reduce(s,{type:'period',start:now,end:'2026-12-13'}),s);assert.equal(reduce(s,{type:'day',day:'2026-12-01'}),s);});
test('N04 leap day, year boundary, min and max limits',()=>{assert.equal(shiftDate('2028-02-28',1),'2028-02-29');assert.equal(shiftDate('2026-12-31',1),'2027-01-01');assert.equal(shiftDate('1970-01-01',-1),'1970-01-01');assert.equal(shiftDate('9999-12-30',1),'9999-12-30');assert.equal(pageDates(initWorkspace('1970-01-01')).length,1);});
test('N05 period preserves author and detail, changes selection only when necessary',()=>{let s=reduce(base(),{type:'author',id:id(3)},{type:'detail',value:'stomach'},{type:'select',ids:[id(14)]},{type:'zoom',value:4});s=reduce(s,{type:'period',start:'2026-12-07',end:now});assert.deepEqual(s.selection,[id(14)]);assert.equal(s.zoom,4);s=reduce(s,{type:'period',start:'2026-12-08',end:'2026-12-12'});assert.deepEqual(s.selection,[]);assert.equal(s.zoom,1);assert.deepEqual(s.hidden,[id(3)]);assert.equal(s.detail,'stomach');});
test('N06 zoom preserves record and raw coordinates',()=>{let s=reduce(base(),{type:'select',ids:[id(14)]});const p=plot(day('14').rows);for(const z of [2,4,1]){s=reduce(s,{type:'zoom',value:z});assert.equal(s.zoom,z);assert.deepEqual(s.selection,[id(14)]);assert.deepEqual(plot(day('14').rows),p);}assert.equal(reduce(s,{type:'zoom',value:3}),s);});
test('N07 author filter stable identities, no reassigning colors',()=>{const map=workspaceAuthors(b);const v=projectDay(ix,'2026-12-08',[id(2)]);assert.equal(v.rows.length,3);assert.equal(v.total,4);assert.equal(map.get(id(3)).index,2);assert.equal(workspaceAuthors(b).get(id(3)).index,2);});
test('N08 exact projection P02 and immutable data for all dates',()=>{for(const d of pageDates(base())){const v=projectDay(ix,d);assert.deepEqual({rows:v.rows,context:v.context},viewDay(b,d));}assert.equal(JSON.stringify(b),copy);});
// Existing P03 fixture data unchanged; compare actual plot output against old P02 view for every date.
const fixtures=JSON.parse(readFileSync(new URL('./fixtures/p03.json',import.meta.url),'utf8'));
for(const [name,input] of Object.entries(fixtures))test('R-P03 '+name,()=>{const saved=JSON.stringify(input),indexed=indexWorkspace(input);for(const d of ['2026-12-13','2026-12-14','2026-12-15']){const projected=projectDay(indexed,d),original=viewDay(input,d);assert.deepEqual({rows:projected.rows,context:projected.context},original);assert.deepEqual(plot(projected.rows),plot(original.rows));}assert.equal(JSON.stringify(input),saved);});

// R10: alias change must not replace the name saved in the individual observation.
test('R10 original author name in selected record and chronology',()=>{
 const renamed=structuredClone(b);renamed.legacy[1][2]='Новое имя';const people=workspaceAuthors(renamed);const r=projectDay(indexWorkspace(renamed),'2026-12-08').rows.find(x=>x.id===id(11));assert.equal(r.name,'Новое имя');assert(recordLabel(people,r).startsWith(r.name+' · '));assert.equal(people.get(r.authorId).label,'Саша · Ребёнок');assert.equal(recordLabel(people,projectDay(indexWorkspace(renamed),'2026-12-08').rows.find(x=>x.id===id(10))),'Саша · Ребёнок');
});
