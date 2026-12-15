import {DEFAULT_PRESETS,appendPreset} from "./presets.js";
import {maySaveProfile,profileRoleOK} from "./profile-policy.js";
function assert(ok) { if (!ok) throw Error("Invalid"); }
const uuid = (x) =>
  typeof x === "string" &&
  /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/.test(x);
export const nameOK = (x) =>
  typeof x === "string" &&
  x === x.trim() &&
  x.length <= 32 &&
  /[\p{L}\p{N}]/u.test(x) &&
  !/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(x);
export const details = Object.freeze({
  worried: "Волнуюсь",
  sad: "Грустно",
  company: "Хочется общения",
  angry: "Злюсь",
  tired: "Устал",
  stomach: "Болит живот",
});
export function valid(r) {
  assert(
    Array.isArray(r) &&
      (r.length === 7 ||
        (r.length === 8 &&
          typeof r[7] === "string" &&
          Object.hasOwn(details, r[7]))),
  );
  const [id, a, n, role, s, t, o] = r;
  assert(
    uuid(id) &&
      uuid(a) &&
      nameOK(n) &&
      role === "child" &&
      Number.isInteger(s) &&
      s >= 0 &&
      s <= 4 &&
      Number.isSafeInteger(t) &&
      t >= 0 &&
      t < 253402214400000 &&
      Number.isInteger(o) &&
      Math.abs(o) <= 840,
  );
  return r;
}
export function mark(p, s) {
  const d = new Date();
  return valid([
    crypto.randomUUID(),
    p.id,
    p.name,
    p.role,
    s,
    +d,
    -d.getTimezoneOffset() || 0,
  ]);
}
let current;
export function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("matthew-feel-premiere", 2);
    r.onupgradeneeded = (e) => {
      const db = r.result;
      if(e.oldVersion===0){
        db.createObjectStore("meta");
        const history = db.createObjectStore("history", { keyPath: "id" });
        history.createIndex("time", "time");
      }
      // The experimental matrix store is retained untouched; it is not reinterpreted.
      db.createObjectStore("events");
    };
    r.onerror = r.onblocked = () => reject(Error("Storage"));
    r.onsuccess = () => {
      current = r.result;
      current.onversionchange = () => current.close();
      resolve();
    };
  });
}
function run(fn, mode = "readwrite", extra = []) {
  return new Promise((ok, fail) => {
    const tx = current.transaction(["history", "meta", ...extra], mode);
    let result;
    tx.oncomplete = () => ok(result);
    tx.onabort = () => fail(Error("Storage or conflict"));
    try {
      fn(
        tx.objectStore("history"),
        tx.objectStore("meta"),
        (v) => (result = v),
        tx,
      );
    } catch {
      tx.abort();
    }
  });
}
export const profile = () =>
  run(
    (_, m, end) => (m.get("profile").onsuccess = (e) => end(e.target.result)),
    "readonly",
  );
function inspectProfile(h,m,s,fn){
  const reqs=[m.get('profile'),h.count(),s.count()],vals=[];let left=reqs.length;
  reqs.forEach((q,i)=>q.onsuccess=()=>{vals[i]=q.result;if(--left===0)fn(vals[0],vals[1]===0&&vals[2]===0);});
}
export const canCorrectProfile = p => runDiary((h,m,s,end)=>inspectProfile(h,m,s,(old,empty)=>end(!!old&&old.id===p.id&&old.role===p.role&&empty)),'readonly');
export const saveProfile = (p,expected) => runDiary((h,m,s,end,tx)=>inspectProfile(h,m,s,(old,empty)=>{
  if(!nameOK(p.name)||!uuid(p.id)||!profileRoleOK(p.role)|| (!!old!==!!expected) || (old&&(old.id!==expected.id||old.role!==expected.role||old.name!==expected.name)) || !maySaveProfile(old,p,empty))return tx.abort();
  if(old&&old.role!==p.role)m.delete('undo');
  m.put(p,'profile');end(p);
}));
// Compact child record; optional refinement is a separate field.
const record = (r) => ({
  id: r[0],
  time: r[5],
  row: valid(r).slice(0, 7),
  ...(r[7] ? { detail: r[7] } : {}),
});
const expand = (x) => (x.detail ? [...x.row, x.detail] : x.row);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function currentAuthor(m,tx,p,fn){
  if(!p)return tx.abort();
  m.get('profile').onsuccess=({target})=>{const a=target.result;if(a?.id!==p.id||a.role!==p.role)return tx.abort();try{fn();}catch{tx.abort();}};
}
export const add = (r,p) => run((h,m,end,tx)=>currentAuthor(m,tx,p,()=>{
  if(p&&(r[1]!==p.id||r[3]!==p.role))return tx.abort();
  h.add(record(r));m.put(r[0],'undo');
}));
export const edit = (before, after,p) => {
  valid(after);
  assert(before.every((v, i) => i === 4 || i === 7 || v === after[i]));
  return run((h, m, end, tx) => currentAuthor(m,tx,p,()=> {
    if(p&&(before[1]!==p.id||before[3]!==p.role))return tx.abort();
    h.get(before[0]).onsuccess = ({ target }) => {
      if (!target.result || !same(expand(target.result), before))
        return tx.abort();
      // Export closes score correction, but still permits a first refinement.
      m.get("undo").onsuccess = (e) => {
        if (
          e.target.result !== before[0] &&
          (before[4] !== after[4] || before[7])
        )
          return tx.abort();
        h.put(record(after));
      };
    };
  }));
};
export const undo = (id,p) =>
  run((h, m, end, tx) => currentAuthor(m,tx,p,()=> {
    m.get("undo").onsuccess = (e) => {
      if (e.target.result !== id) return tx.abort();
      h.delete(id);
      m.delete("undo");
    };
  }));
export const snapshot = (p, include=null) =>
  run((h, m, end,tx) => currentAuthor(m,tx,p,()=> {
    if(!include)m.delete("undo");
    h.index("time").getAll().onsuccess = (e) => {
      try {
        const rows=e.target.result.map(expand).filter(r=>(r[1] === p.id && r[3] === "child")&&(!include||include(r)));
        if(include){const req=m.get('undo');req.onsuccess=()=>{if(rows.some(r=>r[0]===req.result))m.delete('undo');};}
        end(rows);
      }catch{tx.abort();}
    };
  }));
export const day = (a, b) =>
  run(
    (h, m, end) =>
      (h.index("time").getAll(IDBKeyRange.bound(a, b, false, true)).onsuccess =
        (e) => end(e.target.result.map(expand))),
    "readonly",
  );
// Child and adult records share the same atomic transaction boundary.
export const runDiary = (fn, mode = "readwrite") =>
  run((h, m, end, tx) => fn(h, m, tx.objectStore("events"), end, tx), mode, ["events"]);

// Templates are local preferences, not observations and never exported.
export const commentPresets = p=>run((h,m,end,tx)=>currentAuthor(m,tx,p,()=>{
 m.get('presets:'+p.id).onsuccess=e=>end(e.target.result||[...DEFAULT_PRESETS]);
}),'readonly');
export const saveCommentPreset = (p,text)=>run((h,m,end,tx)=>currentAuthor(m,tx,p,()=>{
 const key='presets:'+p.id;
 m.get(key).onsuccess=e=>{try{const next=appendPreset(e.target.result||[...DEFAULT_PRESETS],text);m.put(next,key);end(next);}catch{tx.abort();}};
}));
