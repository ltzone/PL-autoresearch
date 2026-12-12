import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";

const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const epochName = /^V\d+[a-zA-Z0-9_-]*$/;
const timestamp = () => new Date().toISOString();
const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
const entries = dir => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(".json")) : [];

function check(ok, message) {
  if (!ok) throw new Error(message);
}
function string(s, max, label, optional = false) {
  check(typeof s === "string" && s.length <= max && (optional || s.trim()), "Invalid " + label);
  return s;
}
function id(s) {
  check(typeof s === "string" && uuid.test(s), "Invalid record ID");
  return s;
}
function save(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  // Publish a complete file only once, even if another process retries this request.
  const tmp = file + "." + randomUUID() + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n", { mode: 0o600, flag: "wx", flush: true });
  try { fs.linkSync(tmp, file); } finally { fs.unlinkSync(tmp); }
}

function validateReply(r, c) {
  check(r?.schema === "pl-response/1" && r.case_id === c.id && r.digest === c.digest,
    "Reply does not match this frozen case");
  check(r.consent === "internal-replay-v1", "Internal replay consent required");
  check(["fresh", "familiar", "historical"].includes(r.exposure), "Choose prior exposure");
  check(["local", "offline"].includes(r.channel), "Unknown collection channel");
  check(typeof r.reviewer === "string" && /^[a-zA-Z0-9_-]{2,48}$/.test(r.reviewer), "Use a reviewer code");
  check(typeof r.started_at === "string" && Number.isFinite(Date.parse(r.started_at)) &&
    typeof r.finished_at === "string" && Date.parse(r.finished_at) >= Date.parse(r.started_at), "Invalid session times");
  check(Number.isSafeInteger(r.active_ms) && r.active_ms >= 0, "Invalid active time");
  check(["intervene", "pass", "unsure"].includes(r.decision), "Choose a decision");
  check(Array.isArray(r.steps) && r.steps.length <= 100 &&
    (r.decision === "intervene" ? r.steps.length > 0 : r.steps.length === 0), "Invalid reply sequence");
  let prev = 0;
  const steps = r.steps.map(s => {
    check(["question", "observation", "example", "suggestion", "other"].includes(s.kind), "Invalid step type");
    check(Number.isSafeInteger(s.at_ms) && s.at_ms >= prev && s.at_ms <= r.active_ms, "Invalid step order");
    prev = s.at_ms;
    return { kind: s.kind, text: string(s.text, 30000, "step"), at_ms: s.at_ms };
  });
  check(r.rating === null || ["R0","R1","R2","R3","R4"].includes(r.rating), "Invalid rating");
  return {
    schema: r.schema, id: id(r.id), case_id: c.id, digest: c.digest, channel: r.channel,
    reviewer: r.reviewer, exposure: r.exposure, consent: r.consent, started_at: r.started_at,
    finished_at: r.finished_at, active_ms: r.active_ms, steps, decision: r.decision,
    rating: r.rating, rationale: string(r.rationale, 30000, "private note", true)
  };
}

// Keep the input schema separate from the curator's record. No spread of private fields.
export function playback(c, reply, count, epoch) {
  check(Number.isInteger(count) && count >= 0 && count <= reply.steps.length, "Invalid prefix length");
  return {
    schema: "pl-playback/1", skill_epoch: epoch,
    question: c.title, context: c.context,
    expert_messages: reply.steps.slice(0, count).map(step => step.text)
  };
}

export function benchmark(root) {
  const base = path.join(root, "research/replay_bench/interventions/private");
  const cases = path.join(base, "cases");
  const replies = path.join(base, "replies");
  const snapshots = path.join(root, "skills/snapshots");
  const caseFile = key => path.join(cases, id(key) + ".json");
  const replyFile = key => path.join(replies, id(key) + ".json");
  const digest = c => hash([c.schema, c.id, c.title, c.context]);
  function get(key) {
    const c = read(caseFile(key));
    check(c.id === key && c.digest === digest(c), "Frozen context failed integrity check");
    return c;
  }
  function create(body) {
    const task = body.task_id ?? null;
    if (task !== null) check(typeof task === "string" && /^R-\d+$/.test(task), "Invalid source task");
    let parent = null;
    if (body.parent_id) parent = get(body.parent_id).id;
    const c = {
      schema: "pl-case/1", id: randomUUID(), created_at: timestamp(),
      title: string(body.title, 300, "research question"),
      context: string(body.context, 500000, "pre-intervention state"),
      task_id: task, parent_id: parent,
      source: string(body.source ?? "", 500, "source note", true)
    };
    c.digest = digest(c);
    save(caseFile(c.id), c);
    return c;
  }
  function submit(body) {
    const c = get(body.case_id);
    const r = validateReply(body, c);
    const file = replyFile(r.id);
    if (fs.existsSync(file)) {
      const old = read(file);
      check(hash(old.response) === hash(r), "Response ID already used for different content");
      return { id: r.id, duplicate: true };
    }
    save(file, { received_at: timestamp(), response: r });
    return { id: r.id, duplicate: false };
  }
  function epochs() {
    if (!fs.existsSync(snapshots)) return [];
    return fs.readdirSync(snapshots).filter(e => {
      if (!epochName.test(e)) return false;
      const dir = path.join(snapshots, e);
      const manifest = path.join(dir, "manifest.json");
      return fs.existsSync(manifest) && read(manifest).epoch === e &&
        fs.existsSync(path.join(dir, "active")) && fs.existsSync(path.join(dir, "registry.json"));
    }).sort((a,b) => a.localeCompare(b, "en", { numeric:true }));
  }
  const records = () => entries(replies).map(f => read(path.join(replies, f)))
    .sort((a,b) => a.received_at.localeCompare(b.received_at));
  function list() {
    const index = new Map(entries(cases).map(f => {
      const { context, ...c } = get(f.slice(0,-5));
      return [c.id, { ...c, replies: 0 }];
    }));
    const reviewers = new Set();
    for (const {response: r} of records()) {
      index.get(r.case_id).replies++;
      reviewers.add(r.reviewer);
    }
    return { cases: [...index.values()].sort((a,b) => b.created_at.localeCompare(a.created_at)),
      reviewers: reviewers.size, epochs: epochs() };
  }
  function detail(key) {
    const c = get(key);
    return { ...c, replies: records().filter(x => x.response.case_id === key)
      .map(x => ({...validateReply(x.response, c), received_at:x.received_at})) };
  }
  function exportInput(key, responseId, count, epoch) {
    check(epochs().includes(epoch), "Select a frozen skill snapshot");
    const c = get(key);
    const r = validateReply(read(replyFile(responseId)).response, c);
    return playback(c, r, count, epoch);
  }
  return { get, create, submit, list, detail, exportInput };
}

// Only this allowlist crosses the collaborator boundary.
const template = fs.readFileSync(new URL("./reviewer.html", import.meta.url), "utf8");
const script = template.split("<script>")[1].split("</script>")[0];
const scriptHash = createHash("sha256").update(script).digest("base64");
export function packet({ id, title, context, digest }, offline) {
  const data = JSON.stringify({ id, title, context, digest, offline }).replaceAll("<", "\\u003c");
  return template.replace("__HASH__", scriptHash)
    .replace("__CONNECT__", offline ? "'none'" : "'self'")
    .replace("__DATA__", () => data);
}
