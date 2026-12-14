const enc = new TextEncoder(),
  dec = new TextDecoder("utf-8", { fatal: true });
const bytes = (s) => enc.encode(s);
const base = (b) =>
  btoa(String.fromCharCode(...b))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
function assert(ok) {
  if (!ok) throw Error("Invalid");
}
function raw(s) {
  const b = Uint8Array.from(
    atob(s.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  assert(base(b) === s);
  return b;
}
async function keyText(b) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", b));
  return "K1-" + base([...b, ...hash.slice(0, 4)]);
}

export async function key(s) {
  assert(s.length === 51 && s.startsWith("K1-"));
  const b = raw(s.slice(3)).slice(0, 32);
  assert((await keyText(b)) === s);
  return crypto.subtle.importKey("raw", b, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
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
      ["child", "parent"].includes(role) &&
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
const prefix = "FEEL1:",
  limit = 3000,
  params = (iv) => ({
    name: "AES-GCM",
    iv,
    additionalData: bytes(prefix),
    tagLength: 128,
  });
const plain = "VIBE1:",
  extended = "VIBE2:";
const encode = (rows) =>
  (rows.some((r) => r.length === 8) ? extended : plain) + JSON.stringify(rows);
export async function pack(rows) {
  const out = [];
  let group = [];
  for (const r of rows) {
    valid(r);
    if (6 + JSON.stringify([...group, r]).length > limit) {
      assert(group.length);
      out.push(encode(group));
      group = [];
    }
    group.push(r);
  }
  if (group.length) out.push(encode(group));
  return out;
}
export async function unpack(text, secret) {
  assert(text.length <= 8192);
  const s = text.trim();
  assert(s.length <= limit);
  if (s.startsWith(plain) || s.startsWith(extended)) {
    const rows = JSON.parse(s.slice(6));
    assert(Array.isArray(rows) && rows.length);
    assert(!s.startsWith(plain) || rows.every((r) => r.length === 7));
    return rows.map(valid);
  }
  assert(secret && s.startsWith(prefix));
  const b = raw(s.slice(prefix.length)),
    k = await key(secret);
  const json = dec.decode(
    await crypto.subtle.decrypt(params(b.slice(0, 12)), k, b.slice(12)),
  );
  const items = JSON.parse(json);
  assert(
    Array.isArray(items) && items.length && JSON.stringify(items) === json,
  );
  return items.map(valid);
}
let current;
export function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("matthew-feel", 3);
    r.onupgradeneeded = (e) => {
      const db = r.result;
      if (e.oldVersion < 1) {
        db.createObjectStore("meta");
        db.createObjectStore("history", { keyPath: "id" });
      }
      if (e.oldVersion < 2)
        r.transaction.objectStore("history").createIndex("time", "time");
      if (e.oldVersion < 3) db.createObjectStore("p02");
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
export const save = (p) =>
  run((_, m, end, tx) => {
    m.get("profile").onsuccess = (e) => {
      const old = e.target.result;
      if (
        old &&
        (old.id !== p.id || old.role !== p.role || old.secret !== p.secret)
      )
        return tx.abort();
      m.put(p, "profile");
    };
  });
// Keep the RC3 tuple intact. RC3 only reads row, id and time.
const record = (r) => ({
  id: r[0],
  time: r[5],
  row: valid(r).slice(0, 7),
  ...(r[7] ? { detail: r[7] } : {}),
});
const expand = (x) => (x.detail ? [...x.row, x.detail] : x.row);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const add = (r) =>
  run((h, m) => {
    h.add(record(r));
    m.put(r[0], "undo");
  });
export const edit = (before, after) => {
  valid(after);
  assert(before.every((v, i) => i === 4 || i === 7 || v === after[i]));
  return run((h, m, end, tx) => {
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
  });
};
export const undo = (id) =>
  run((h, m, end, tx) => {
    m.get("undo").onsuccess = (e) => {
      if (e.target.result !== id) return tx.abort();
      h.delete(id);
      m.delete("undo");
    };
  });
export const snapshot = (p) =>
  run((h, m, end) => {
    m.delete("undo");
    h.index("time").getAll().onsuccess = (e) =>
      end(
        e.target.result
          .map(expand)
          .filter(
            (r) => p.role === "parent" || (r[1] === p.id && r[3] === "child"),
          ),
      );
  });
export const day = (a, b) =>
  run(
    (h, m, end) =>
      (h.index("time").getAll(IDBKeyRange.bound(a, b, false, true)).onsuccess =
        (e) => end(e.target.result.map(expand))),
    "readonly",
  );
// Partial order: an identical seven-field prefix may only be enriched.
function combine(a, b) {
  if (!same(a.slice(0, 7), b.slice(0, 7)) || (a[7] && b[7] && a[7] !== b[7]))
    throw Error("Conflict");
  return a[7] ? a : b;
}
export async function merge(rows) {
  const unique = new Map();
  for (const r of rows) {
    valid(r);
    unique.set(r[0], combine(unique.get(r[0]) || r, r));
  }
  let conflict = false;
  try {
    return await run((h, m, end, tx) => {
      let added = 0,
        updated = 0;
      m.delete("undo");
      for (const [id, r] of unique)
        h.get(id).onsuccess = ({ target }) => {
          if (!target.result) {
            h.add(record(r));
            added++;
          } else {
            const old = expand(target.result);
            let next;
            try {
              next = combine(old, r);
            } catch {
              conflict = true;
              return tx.abort();
            }
            if (!old[7] && next[7]) {
              h.put(record(next));
              updated++;
            }
          }
          end([added, rows.length - added - updated, updated]);
        };
    });
  } catch (error) {
    if (conflict) throw Error("Conflict");
    throw error;
  }
}

// P02 joins legacy history/meta and the additive store in one transaction.
export const runP02 = (fn, mode = "readwrite") =>
  run((h, m, end, tx) => fn(h, m, tx.objectStore("p02"), end, tx), mode, ["p02"]);
