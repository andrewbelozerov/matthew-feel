import { test } from "node:test";
import assert from "node:assert/strict";
import { mark, details, valid } from "../src/data.js";
import {packAll,unpackAll,emptyBundle} from "../src/observations.js";
const pack=children=>packAll({...emptyBundle(),children});
const unpack=async text=>(await unpackAll(text)).children;
const person = { id: crypto.randomUUID(), name: "Тест", role: "child" };
const rows = Array.from({ length: 5 }, (_, i) => mark(person, i)).flatMap(
  (r) => [
    r,
    ...Object.keys(details).map((code) => [...mark(person, r[4]), code]),
  ],
);
test("35 states and partial batches", async () => {
  assert.equal(rows.length, 35);
  const parts = await pack(rows);
  assert(parts.length > 1 && parts.every((s) => s.length <= 3000));
  assert.deepEqual(
    (await Promise.all(parts.map((s) => unpack(" " + s + " ")))).flat(),
    rows,
  );
  assert.match((await pack([rows[0]]))[0], /^VIBE:/);
  assert.match((await pack([rows[1]]))[0], /^VIBE:/);
});
test("invalid data", async () => {
  const text = (await pack([rows[1]]))[0];
  for (const s of [
    "",
    "other",
    text.slice(0, -1),
    text.replace("VIBE:", "VIBE1:"),
    text.replace("VIBE:", "VIBE3:"),
    text.replace("worried", "unknown"),
    "x".repeat(9000),
  ])
    await assert.rejects(unpack(s));
  for (const [i, v] of [
    [0, ""],
    [2, " "],
    [3, "x"],
    [4, 5],
    [5, -1],
    [6, 841],
    [7, null],
  ])
    assert.throws(() => valid(rows[1].with(i, v)));
});
