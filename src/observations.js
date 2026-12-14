// VIBE P02 · extended observations. Legacy RC5 codec and record layout are not rewritten.
import * as legacy from './data.js';
export const LIMIT = 3000;
export const NOTE_LIMIT = 500;
export const STATES = ['Очень плохо','Плохо','Нейтрально','Хорошо','Очень хорошо'];
export const ACTIVITY = ['Как обычно','С затруднениями','Не начал или прервал'];
export const SOURCES = Object.freeze({direct:'Личное наблюдение',remote:'Дистанционное общение',child_report:'Со слов ребёнка',other_report:'Со слов другого человека'});
const UUID = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
const MAX_TIME = 253402214400000;
const timestamp = x => Number.isSafeInteger(x) && x >= 0 && x < MAX_TIME;
const nullableLevel = (x, max) => x === null || Number.isInteger(x) && x >= 0 && x <= max;
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const assert = (yes,msg='Invalid') => { if (!yes) throw Error(msg); };
const exact = (x, keys) => x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x,k));
const textOK = x => typeof x === 'string' && x === x.trim() && x.length <= NOTE_LIMIT && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(x);
export const blank = () => ({score:null,activity:null,note:'',source:null,eventAt:null});
export const hasContent = r => r.score !== null || r.activity !== null || !!r.note.trim();
const fields = ['id','authorId','authorName','createdAt','createdOffset','score','activity','note','source','eventAt'];
export function observation(r) {
  assert(exact(r,fields));
  assert(typeof r.id === 'string' && UUID.test(r.id) && typeof r.authorId === 'string' && UUID.test(r.authorId));
  assert(legacy.nameOK(r.authorName) && timestamp(r.createdAt) && Number.isInteger(r.createdOffset) && Math.abs(r.createdOffset)<=840);
  assert(nullableLevel(r.score,4) && nullableLevel(r.activity,2) && textOK(r.note));
  assert(r.source===null || typeof r.source==='string' && Object.hasOwn(SOURCES,r.source));
  assert(r.eventAt===null || timestamp(r.eventAt));
  assert(hasContent(r));
  return Object.fromEntries(fields.map(k=>[k,r[k]]));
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
const contextFields = ['schema','date','kind','startMinute','endMinute','origin','revision','capturedAt'];
export function contextRecord(r) {
  assert(exact(r,contextFields) && r.schema===1 && validDate(r.date));
  assert(['school','weekend','vacation','holiday','free'].includes(r.kind));
  assert(r.origin==='raspison-school' && typeof r.revision==='string' && /^[A-Za-z0-9._-]{1,80}$/.test(r.revision) && timestamp(r.capturedAt));
  assert(r.kind==='school' ? Number.isInteger(r.startMinute)&&Number.isInteger(r.endMinute)&&r.startMinute>=0&&r.endMinute<=1440&&r.endMinute>r.startMinute : r.startMinute===null&&r.endMinute===null);
  return Object.fromEntries(contextFields.map(k=>[k,r[k]]));
}
export const emptyBundle = () => ({legacy:[],observations:[],contexts:[]});
export function bundle(b) {
  assert(exact(b,['legacy','observations','contexts']) && Object.values(b).every(Array.isArray));
  return {legacy:b.legacy.map(legacy.valid),observations:b.observations.map(observation),contexts:b.contexts.map(contextRecord)};
}
const total = b=>b.legacy.length+b.observations.length+b.contexts.length;
const encode = b=>'VIBE3:'+JSON.stringify(b);
export async function packAll(input) {
  const b=bundle(input);
  if(!b.observations.length&&!b.contexts.length) return legacy.pack(b.legacy);
  // Every part is VIBE3 if any extension is present. Never export a silent lossy subset.
  const out=[]; let group=emptyBundle();
  for(const k of Object.keys(b)) for(const v of b[k]) {
    let next={...group,[k]:[...group[k],v]};
    if(encode(next).length>LIMIT) { assert(total(group)>0); out.push(encode(group)); group=emptyBundle(); next={...group,[k]:[v]}; }
    assert(encode(next).length<=LIMIT); group=next;
  }
  if(total(group)) out.push(encode(group)); return out;
}
export async function unpackAll(text,secret) {
  assert(typeof text==='string' && text.length<=8192);
  const s=text.trim(); assert(s.length<=LIMIT);
  if(!s.startsWith('VIBE3:')) return {...emptyBundle(),legacy:await legacy.unpack(text,secret)};
  const b=bundle(JSON.parse(s.slice(6))); assert(total(b)>0); return b;
}
const legacyRecord = r=>({id:r[0],time:r[5],row:r.slice(0,7),...(r[7]?{detail:r[7]}:{})});
const expand = x=>legacy.valid(x.detail?[...x.row,x.detail]:x.row);
function combine(a,b) {
  assert(same(a.slice(0,7),b.slice(0,7))&&(!a[7]||!b[7]||a[7]===b[7]),'Conflict'); return a[7]?a:b;
}
const O='o:', C='c:';
const range = prefix=>IDBKeyRange.bound(prefix,prefix+'\uffff');
function all(reqs,fn) {
  const results=[];let left=reqs.length;
  reqs.forEach((r,i)=>{r.onsuccess=()=>{results[i]=r.result;if(--left===0)fn(...results);};});
}
function guard(tx,fn) { try {fn();} catch {tx.abort();} }
const canView = p=>p && ['parent','viewer'].includes(p.role);
const own = (p,r)=>p?.role==='parent'&&p.id===r.authorId;
// Uses the same real IDB transaction as RC5 history/meta, plus additive P02 store.
export const parentRepo = {
  async add(input) {
    const r=observation(input);
    await legacy.runP02((h,m,s,end,tx)=>all([m.get('profile'),h.get(r.id),s.get(O+r.id)],(p,old,ext)=>guard(tx,()=>{
      assert(own(p,r)&&p.name===r.authorName&&!old&&!ext); s.add({row:r,locked:false},O+r.id);
    })));
  },
  async edit(before,after) {
    const a=observation(before),b=observation(after);
    assert(fields.slice(0,5).every(k=>a[k]===b[k]));
    await legacy.runP02((h,m,s,end,tx)=>all([m.get('profile'),s.get(O+a.id)],(p,x)=>guard(tx,()=>{
      assert(own(p,a)&&x&&!x.locked&&same(observation(x.row),a));s.put({row:b,locked:false},O+b.id);
    })));
  },
  async undo(before) {
    const r=observation(before);
    await legacy.runP02((h,m,s,end,tx)=>all([m.get('profile'),s.get(O+r.id)],(p,x)=>guard(tx,()=>{
      assert(own(p,r)&&x&&!x.locked&&same(observation(x.row),r));s.delete(O+r.id);
    })));
  },
};
function read(p, lock) {
  if(p.role==='child') { assert(lock,'Forbidden'); return legacy.snapshot(p).then(rows=>({...emptyBundle(),legacy:rows})); }
  assert(canView(p)&&(!lock||p.role==='parent'),'Forbidden');
  return legacy.runP02((h,m,s,end,tx)=>all([m.get('profile'),h.getAll(),s.getAll(range(O)),s.getAll(range(C))],(profile,old,extended,contexts)=>guard(tx,()=>{
    assert(profile?.id===p.id&&profile.role===p.role);
    const b=bundle({legacy:old.map(expand),observations:extended.map(x=>x.row),contexts});
    if(lock){ m.delete('undo'); for(const x of extended) if(!x.locked)s.put({row:observation(x.row),locked:true},O+x.row.id); }
    end(b);
  })),lock?'readwrite':'readonly');
}
export const readAll = p=>read(p,false);
export async function prepareTransfer(p) {
  const b=await read(p,true); return {messages:await packAll(b),counts:{legacy:b.legacy.length,observations:b.observations.length,contexts:b.contexts.length},authors:[...new Set([...b.legacy.map(r=>r[2]),...b.observations.map(r=>r.authorName)])]};
}
export async function mergeAll(input,p) {
  const b=bundle(input); assert(total(b)>0&&canView(p));
  let reason;
  try {
    return await legacy.runP02((h,m,s,end,tx)=>all([m.get('profile'),h.getAll(),s.getAll(range(O)),s.getAll(range(C))],(profile,history,extended,contexts)=>{
      try {
        assert(profile?.id===p.id&&profile.role===p.role,'Forbidden');
        const old=new Map(history.map(x=>[x.id,expand(x)]));
        const obs=new Map(extended.map(x=>[x.row.id,{row:observation(x.row),locked:x.locked}]));
        const ctx=new Map(contexts.map(x=>[x.date,contextRecord(x)]));
        const lChanges=new Map(),oChanges=new Map(),cChanges=new Map();
        let added=0,updated=0,duplicate=0,contextAdded=0;
        // Validate the entire message before scheduling any writes.
        for(const r of b.legacy) {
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
        for(const r of b.contexts) {
          const a=ctx.get(r.date);assert(!a||same(a,r),'Conflict');
          if(!a){contextAdded++;cChanges.set(r.date,r);}else duplicate++;
          ctx.set(r.date,r);
        }
        m.delete('undo');
        for(const [id,r] of lChanges)h.put(legacyRecord(r));
        for(const [id,x] of oChanges)s.put(x,O+id);
        for(const [date,r] of cChanges)s.put(r,C+date);
        end({added,updated,duplicate,contextAdded});
      }catch(e){reason=e.message;tx.abort();}
    }));
  }catch(e){throw Error(reason||e.message);}
}
export function viewDay(input,date) {
  const b=bundle(input);assert(validDate(date));
  const rows=[...b.legacy.map(r=>({id:r[0],authorId:r[1],name:r[2],role:r[3],score:r[4],createdAt:r[5],eventAt:null,createdOffset:r[6],activity:null,note:'',source:null,detail:r[7]??null,legacy:true})),...b.observations.map(r=>({id:r.id,authorId:r.authorId,name:r.authorName,role:'parent',score:r.score,createdAt:r.createdAt,eventAt:r.eventAt,createdOffset:r.createdOffset,activity:r.activity,note:r.note,source:r.source,detail:null,legacy:false}))].filter(r=>localDate(effectiveTime(r))===date).sort((a,b)=>effectiveTime(a)-effectiveTime(b)||a.createdAt-b.createdAt||a.id.localeCompare(b.id));
  return {rows,context:b.contexts.find(r=>r.date===date)||null};
}
