// VIBE · current diary model and weekly text exchange.
import * as db from './data.js';
import {signsOK,canonicalSigns} from './signs.js';
export const LIMIT = 3000;
export const NOTE_LIMIT = 500;
export const STATES = ['Очень плохо','Плохо','Нейтрально','Хорошо','Очень хорошо'];
export const SOURCES = Object.freeze({direct:'Личное наблюдение',remote:'Дистанционное общение',child_report:'Со слов ребёнка',other_report:'Со слов другого человека'});
const UUID = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
const MAX_TIME = 253402214400000;
const timestamp = x => Number.isSafeInteger(x) && x >= 0 && x < MAX_TIME;
const nullableLevel = (x, max) => x === null || Number.isInteger(x) && x >= 0 && x <= max;
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const assert = (yes,msg='Invalid') => { if (!yes) throw Error(msg); };
const exact = (x, keys) => x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x,k));
const textOK = x => typeof x === 'string' && x === x.trim() && x.length <= NOTE_LIMIT && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(x);
export const blank = () => ({score:null,signs:[],note:'',source:null,eventAt:null});
export const hasContent = r => r.score !== null || r.signs.length > 0 || !!r.note.trim();
const fields = ['id','authorId','authorName','createdAt','createdOffset','score','signs','note','source','eventAt'];
export function observation(r) {
  assert(exact(r,fields));
  assert(typeof r.id === 'string' && UUID.test(r.id) && typeof r.authorId === 'string' && UUID.test(r.authorId));
  assert(db.nameOK(r.authorName) && timestamp(r.createdAt) && Number.isInteger(r.createdOffset) && Math.abs(r.createdOffset)<=840);
  assert(nullableLevel(r.score,4) && Array.isArray(r.signs) && (!r.signs.length || signsOK(r.signs)) && textOK(r.note));
  assert(r.source===null || typeof r.source==='string' && Object.hasOwn(SOURCES,r.source));
  assert(r.eventAt===null || (timestamp(r.eventAt) && r.score===null && !r.signs.length));
  assert(hasContent(r));
  return Object.fromEntries(fields.map(k=>[k,k==='signs'?canonicalSigns(r.signs):r[k]]));
}
const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
export function validDate(s) {
  if(typeof s !== 'string' || !dayPattern.test(s) || s<'1970-01-01' || s>'9999-12-30') return false;
  const t=Date.parse(s+'T00:00:00Z'); return Number.isFinite(t) && new Date(t).toISOString().slice(0,10)===s;
}
const f = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tbilisi',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function parts(t) { return Object.fromEntries(f.formatToParts(new Date(t)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value])); }
export function localTime(t) { const p=parts(t); return `${p.year.padStart(4,'0')}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`; }
export function localDate(t) { return localTime(t).slice(0,10); }
export function parseLocal(s) {
  if(s==='') return null;
  assert(typeof s==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(s) && validDate(s.slice(0,10)), 'Неверное время события');
  const wanted=s.length===16?s+':00':s;
  const target=Date.parse(wanted+'Z'); assert(Number.isFinite(target),'Неверное время события');
  // Solve against IANA time zone; round-trip rules out invalid/nonexistent local times.
  let t=target;
  for(let i=0;i<4;i++) { const delta=target-Date.parse(localTime(t)+'Z'); if(!delta) break; t+=delta; }
  assert(timestamp(t)&&localTime(t)===wanted,'Неверное время события');
  return t;
}
export const effectiveTime = r => r.eventAt ?? r.createdAt;
// Calendar weeks in the same Tbilisi date convention as the diary.
const DAY_MS=86400000, MIN_DAY='1970-01-01', MAX_DAY='9999-12-30';
const dayISO=t=>new Date(t).toISOString().slice(0,10);
export function transferWeek(date){
  assert(validDate(date));
  const t=Date.parse(date+'T00:00:00Z');
  const monday=t-((new Date(t).getUTCDay()+6)%7)*DAY_MS;
  return {start:dayISO(Math.max(Date.parse(MIN_DAY+'T00:00:00Z'),monday)),end:dayISO(Math.min(Date.parse(MAX_DAY+'T00:00:00Z'),monday+6*DAY_MS))};
}
export function adjacentWeek(date,delta){
  assert(validDate(date)&&[-1,1].includes(delta));
  const week=transferWeek(date),edge=delta<0?week.start:week.end;
  return dayISO(Math.max(Date.parse(MIN_DAY+'T00:00:00Z'),Math.min(Date.parse(MAX_DAY+'T00:00:00Z'),Date.parse(edge+'T00:00:00Z')+delta*DAY_MS)));
}
const inWeek=(day,week)=>day>=week.start&&day<=week.end;
export function selectTransferWeek(input,date){
  const week=transferWeek(date);
  return {children:input.children.filter(r=>inWeek(localDate(r[5]),week)),observations:input.observations.filter(r=>inWeek(localDate(effectiveTime(r)),week))};
}
export const emptyBundle = () => ({children:[],observations:[]});
export function bundle(b) {
  assert(exact(b,['children','observations']) && Object.values(b).every(Array.isArray));
  return {children:b.children.map(db.valid),observations:b.observations.map(observation)};
}
const total = b=>b.children.length+b.observations.length;
const PREFIX='VIBE:';
const encode = b=>PREFIX+JSON.stringify(b);
export async function packAll(input) {
  const b=bundle(input),out=[];let group=emptyBundle();
  for(const k of Object.keys(b))for(const v of b[k]){
    let next={...group,[k]:[...group[k],v]};
    if(encode(next).length>LIMIT){assert(total(group)>0);out.push(encode(group));group=emptyBundle();next={...group,[k]:[v]};}
    assert(encode(next).length<=LIMIT);group=next;
  }
  if(total(group))out.push(encode(group));return out;
}
export async function unpackAll(text) {
  assert(typeof text==='string' && text.length<=8192);
  const s=text.trim();assert(s.length<=LIMIT&&s.startsWith(PREFIX));
  const b=bundle(JSON.parse(s.slice(PREFIX.length)));assert(total(b)>0);return b;
}
const childRecord = r=>({id:r[0],time:r[5],row:r.slice(0,7),...(r[7]?{detail:r[7]}:{})});
const expand = x=>db.valid(x.detail?[...x.row,x.detail]:x.row);
function combine(a,b) {
  assert(same(a.slice(0,7),b.slice(0,7))&&(!a[7]||!b[7]||a[7]===b[7]),'Conflict'); return a[7]?a:b;
}
function all(reqs,fn) {
  const results=[];let left=reqs.length;
  reqs.forEach((r,i)=>{r.onsuccess=()=>{results[i]=r.result;if(--left===0)fn(...results);};});
}
function guard(tx,fn) { try {fn();} catch {tx.abort();} }
const canView = p=>p?.role==='adult';
const own = (p,r)=>p?.role==='adult'&&p.id===r.authorId;
// All writes use a single transaction across the diary stores.
export const adultRepo = {
  async add(input) {
    const r=observation(input);
    await db.runDiary((h,m,s,end,tx)=>all([m.get('profile'),h.get(r.id),s.get(r.id)],(p,old,ext)=>guard(tx,()=>{
      assert(own(p,r)&&p.name===r.authorName&&!old&&!ext); s.add({row:r,locked:false},r.id);
    })));
  },
  async edit(before,after) {
    const a=observation(before),b=observation(after);
    assert(fields.slice(0,5).every(k=>a[k]===b[k]));
    await db.runDiary((h,m,s,end,tx)=>all([m.get('profile'),s.get(a.id)],(p,x)=>guard(tx,()=>{
      assert(own(p,a)&&x&&!x.locked&&same(observation(x.row),a));s.put({row:b,locked:false},b.id);
    })));
  },
  async undo(before) {
    const r=observation(before);
    await db.runDiary((h,m,s,end,tx)=>all([m.get('profile'),s.get(r.id)],(p,x)=>guard(tx,()=>{
      assert(own(p,r)&&x&&!x.locked&&same(observation(x.row),r));s.delete(r.id);
    })));
  },
};
function read(p, date=null) {
  const sending=date!==null,week=sending?transferWeek(date):null;
  if(p.role==='child'){assert(sending,'Forbidden');return db.snapshot(p,r=>inWeek(localDate(r[5]),week)).then(children=>({...emptyBundle(),children}));}
  assert(canView(p),'Forbidden');
  return db.runDiary((h,m,s,end,tx)=>all([m.get('profile'),h.getAll(),s.getAll()],(profile,old,extended)=>guard(tx,()=>{
    assert(profile?.id===p.id&&profile.role===p.role);
    const allRows=bundle({children:old.map(expand),observations:extended.map(x=>x.row)});
    const b=sending?selectTransferWeek(allRows,date):allRows;
    if(sending){
      const ids=new Set(b.observations.map(r=>r.id));
      const req=m.get('undo');req.onsuccess=()=>{if(b.children.some(r=>r[0]===req.result))m.delete('undo');};
      for(const x of extended)if(!x.locked&&ids.has(x.row.id))s.put({row:observation(x.row),locked:true},x.row.id);
    }
    end(b);
  })),sending?'readwrite':'readonly');
}
export const readAll = p=>read(p);
export async function prepareTransfer(p,date) {
  assert(validDate(date));const b=await read(p,date);
  return {messages:await packAll(b),counts:{children:b.children.length,observations:b.observations.length}};
}
export async function mergeAll(input,p) {
  const b=bundle(input); assert(total(b)>0&&canView(p));
  let reason;
  try {
    return await db.runDiary((h,m,s,end,tx)=>all([m.get('profile'),h.getAll(),s.getAll()],(profile,history,extended)=>{
      try {
        assert(profile?.id===p.id&&profile.role===p.role,'Forbidden');
        const old=new Map(history.map(x=>[x.id,expand(x)]));
        const obs=new Map(extended.map(x=>[x.row.id,{row:observation(x.row),locked:x.locked}]));
        const lChanges=new Map(),oChanges=new Map();
        let added=0,updated=0,duplicate=0;
        // Validate the entire message before scheduling any writes.
        for(const r of b.children) {
          assert(!obs.has(r[0]),'Conflict'); const a=old.get(r[0]);
          const n=a?combine(a,r):r;
          if(!a){added++;lChanges.set(r[0],n);}else if(!same(a,n)){updated++;lChanges.set(r[0],n);}else duplicate++;
          old.set(r[0],n);
        }
        for(const r of b.observations) {
          assert(!old.has(r.id),'Conflict'); const a=obs.get(r.id);
          assert(!a||same(a.row,r),'Conflict');
          if(a)duplicate++;else added++;
          if(!a||!a.locked)oChanges.set(r.id,{row:r,locked:true});
          obs.set(r.id,{row:r,locked:true});
        }
        m.delete('undo');
        for(const [id,r] of lChanges)h.put(childRecord(r));
        for(const [id,x] of oChanges)s.put(x,id);
        end({added,updated,duplicate});
      }catch(e){reason=e.message;tx.abort();}
    }));
  }catch(e){throw Error(reason||e.message);}
}
export function viewDay(input,date) {
  const b=bundle(input);assert(validDate(date));
  const rows=[...b.children.map(r=>({id:r[0],authorId:r[1],name:r[2],role:'child',score:r[4],createdAt:r[5],eventAt:null,createdOffset:r[6],note:'',source:null,detail:r[7]??null,signs:[]})),...b.observations.map(r=>({...r,name:r.authorName,role:'adult',detail:null}))].filter(r=>localDate(effectiveTime(r))===date).sort((a,b)=>effectiveTime(a)-effectiveTime(b)||a.createdAt-b.createdAt||a.id.localeCompare(b.id));
  return {rows};
}
