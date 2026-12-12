import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { benchmark, packet } from "./benchmark.mjs";

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pl-benchmark-"));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const bench = benchmark(dir);
  const c = bench.create({title:"What follows?", context:"λᵢ </script> $&", source:"hidden-source"});
  const r = {
    schema:"pl-response/1", id:randomUUID(), case_id:c.id, digest:c.digest,
    reviewer:"expert-code", consent:"internal-replay-v1", channel:"offline", exposure:"fresh",
    started_at:"2026-01-01T00:00:00Z", finished_at:"2026-01-01T00:00:03Z", active_ms:2500,
    decision:"intervene", rating:"R3", rationale:"private-key",
    steps:[{kind:"question",text:"first",at_ms:500},{kind:"example",text:"second",at_ms:2000}]
  };
  return {dir,bench,c,r};
}

test("same snapshot supports independent replies and idempotent imports", t=>{
  const {bench,c,r}=fixture(t);
  const html=packet(c,true);
  assert(!html.includes(c.source));
  assert(!html.includes(c.context));
  assert(html.includes("connect-src 'none'"));
  assert.equal(bench.submit(r).duplicate,false);
  assert.equal(bench.submit(r).duplicate,true);
  assert.throws(()=>bench.submit({...r,rating:"R0"}),/already used/);
  bench.submit({...r,reviewer:"peer",id:randomUUID(),decision:"pass",steps:[]});
  assert.equal(bench.list().reviewers,2);
  assert.equal(bench.detail(c.id).replies.length,2);
  assert.equal(packet(bench.detail(c.id),true),html);
});

test("reject missing consent, wrong context, invalid time order and cross-case replay",t=>{
  const {bench,c,r}=fixture(t);
  for (const delta of [{consent:""},{digest:"other"},{active_ms:-1},{steps:r.steps.toReversed()},
    {steps:[]},{decision:"pass"},{id:"../escape"},{exposure:"unknown"}]) {
    assert.throws(()=>bench.submit({...r,...delta}));
  }
  assert.equal(bench.detail(c.id).replies.length,0);
  assert.throws(()=>bench.get("../escape"));
  assert.throws(()=>bench.create({title:"other",context:"x",parent_id:"../escape"}));
});

test("only the selected prefix and actual frozen epoch enter model input",t=>{
  const {dir,bench,c,r}=fixture(t);
  bench.submit(r);
  const input=n=>bench.exportInput(c.id,r.id,n,"V0");
  assert.throws(()=>input(0),/frozen/);
  const snap=path.join(dir,"skills/snapshots/V0");
  fs.mkdirSync(path.join(snap,"active"),{recursive:true});
  fs.writeFileSync(path.join(snap,"manifest.json"),'{"epoch":"V0"}');
  fs.writeFileSync(path.join(snap,"registry.json"),'{}');
  for (const n of [-1,0.5,3]) assert.throws(()=>input(n));
  for (const n of [0,1,2]) assert.deepEqual(input(n),{
    schema:"pl-playback/1",skill_epoch:"V0",question:c.title,context:c.context,
    expert_messages:["first","second"].slice(0,n)
  });
  const next=bench.create({title:"later",context:"next",parent_id:c.id});
  assert.throws(()=>bench.exportInput(next.id,r.id,0,"V0"),/match/);
  assert(!JSON.stringify(input(2)).includes("later"));
});
