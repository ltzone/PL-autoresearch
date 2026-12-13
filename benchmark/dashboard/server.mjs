#!/usr/bin/env node
/**
 * PL-Autoresearch Local Dashboard Server (Node 22+, zero external dependencies).
 * Strictly bound to 127.0.0.1. Never reads or modifies admin/.
 */

import http from "node:http";
import { benchmark, packet } from "./benchmark.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "../..");
const PUBLIC_DIR = path.join(__dirname, "public");

const bench = benchmark(ROOT);
const PORT = Number(process.env.PORT || 4317);
const HOST = "127.0.0.1";

const PATHS = {
  litPapers: path.join(ROOT, "literature", "papers"),
  litIndex: path.join(ROOT, "literature", "index.json"),
  litMatrix: path.join(ROOT, "literature", "feature_matrix.json"),
  backlog: path.join(ROOT, "research", "backlog.json"),
  graph: path.join(ROOT, "research", "graph.json"),
  reviews: path.join(ROOT, "research", "reviews.jsonl"),
  events: path.join(ROOT, "research", "events.jsonl"),
  explorations: path.join(ROOT, "explorations"),
  template: path.join(ROOT, "explorations", "_template"),
  skillsRegistry: path.join(ROOT, "skills", "registry.json"),
  skillsActive: path.join(ROOT, "skills", "active"),
  skillsSnapshots: path.join(ROOT, "skills", "snapshots"),
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

function nowIso() {
  return new Date().toISOString();
}

function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf-8");
}

function readJsonlSafe(filePath) {
  try {
    const raw = fs.readFileSync(filePath, "utf-8");
    return raw
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

function appendJsonl(filePath, obj) {
  fs.appendFileSync(filePath, JSON.stringify(obj) + "\n", "utf-8");
}

function readTextSafe(filePath, fallback = "") {
  try {
    return fs.readFileSync(filePath, "utf-8");
  } catch {
    return fallback;
  }
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function listLeanFiles(dir, baseDir = dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".lake") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listLeanFiles(full, baseDir));
    } else if (entry.name.endsWith(".lean")) {
      out.push(path.relative(baseDir, full));
    }
  }
  return out.sort();
}

function loadExplorations() {
  if (!fs.existsSync(PATHS.explorations)) return [];
  const entries = fs.readdirSync(PATHS.explorations, { withFileTypes: true });
  const list = [];
  for (const ent of entries) {
    if (!ent.isDirectory() || ent.name.startsWith("_") || ent.name.startsWith(".")) continue;
    const dir = path.join(PATHS.explorations, ent.name);
    const metaPath = path.join(dir, "meta.json");
    if (!fs.existsSync(metaPath)) continue;
    const meta = readJsonSafe(metaPath, null);
    if (!meta) continue;
    const prediction = readJsonSafe(path.join(dir, "prediction.json"), null);
    const leanDir = path.join(dir, "lean");
    const leanFiles = listLeanFiles(leanDir);
    list.push({
      ...meta,
      prediction,
      artifacts: {
        has_card: fs.existsSync(path.join(dir, "card.md")),
        has_brief: fs.existsSync(path.join(dir, "brief.md")),
        has_report: fs.existsSync(path.join(dir, "report.md")),
        has_trajectory: fs.existsSync(path.join(dir, "trajectory.jsonl")),
        lean_files: leanFiles,
      },
    });
  }
  return list.sort((a, b) => String(b.created_at || b.id).localeCompare(String(a.created_at || a.id)));
}

function scanUnindexedPapers(indexData) {
  if (!fs.existsSync(PATHS.litPapers)) return [];
  const indexed = new Set((indexData.papers || []).map((p) => p.filename).filter(Boolean));
  return fs
    .readdirSync(PATHS.litPapers)
    .filter((f) => f.endsWith(".txt") && !indexed.has(f))
    .sort()
    .map((filename) => {
      const full = path.join(PATHS.litPapers, filename);
      const stat = fs.statSync(full);
      return { filename, bytes: stat.size };
    });
}

function loadActiveSkillDocs() {
  const docs = {};
  if (!fs.existsSync(PATHS.skillsActive)) return docs;
  for (const cat of ["ideation", "design", "verification"]) {
    const dir = path.join(PATHS.skillsActive, cat);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".md")).sort()) {
      docs[`${cat}/${f}`] = readTextSafe(path.join(dir, f));
    }
  }
  return docs;
}

function buildState() {
  const litIndex = readJsonSafe(PATHS.litIndex, { papers: [] });
  const litMatrix = readJsonSafe(PATHS.litMatrix,
    readJsonSafe(path.join(ROOT, "templates", "literature", "feature_matrix.json"),
      { rows: [], columns: [], cells: {} }));
  const backlog = readJsonSafe(PATHS.backlog, { next_id: 1, tasks: [] });
  const graph = readJsonSafe(PATHS.graph, { nodes: [], edges: [] });
  const reviews = readJsonlSafe(PATHS.reviews);
  const events = readJsonlSafe(PATHS.events);
  const skillsRegistry = readJsonSafe(PATHS.skillsRegistry, { current_epoch: "V0", epochs: [], skills: [] });
  const explorations = loadExplorations();

  return {
    server_time: nowIso(),
    literature: {
      index: litIndex,
      matrix: litMatrix,
      unindexed_txt: scanUnindexedPapers(litIndex),
    },
    explorations,
    backlog,
    graph,
    reviews,
    events,
    skills: {
      registry: skillsRegistry,
      active_docs: loadActiveSkillDocs(),
    },
  };
}

function createExplorationRecord({
  title,
  generator = "Simplification",
  level = "L2",
  stage = "E1",
  population = "B-distilled",
  provenance = "human",
  parent_ids = [],
  matrix_cell = null,
  budget_minutes = null,
  tags = [],
  notes = "",
}) {
  const backlog = readJsonSafe(PATHS.backlog, { schema_version: 1, next_id: 1, tasks: [] });
  const graph = readJsonSafe(PATHS.graph, { schema_version: 1, nodes: [], edges: [] });
  const registry = readJsonSafe(PATHS.skillsRegistry, { current_epoch: "V0" });

  const nextNum = Number(backlog.next_id || 1);
  const taskId = `R-${String(nextNum).padStart(4, "0")}`;
  const targetDir = path.join(PATHS.explorations, taskId);
  if (fs.existsSync(targetDir)) {
    throw new Error(`Exploration directory ${taskId} already exists`);
  }

  fs.cpSync(PATHS.template, targetDir, { recursive: true });

  const ts = nowIso();
  const budget = budget_minutes || { E1: 20, E2: 90, E3: 240 }[stage] || 20;
  const skillEpoch = registry.current_epoch || "V0";

  const metaPath = path.join(targetDir, "meta.json");
  const meta = readJsonSafe(metaPath, {});
  Object.assign(meta, {
    id: taskId,
    title,
    generator,
    level,
    stage,
    status: "queued",
    population,
    skill_epoch: skillEpoch,
    matrix_cell,
    tags,
    parent_ids,
    provenance,
    created_at: ts,
    budget_minutes: budget,
  });
  if (notes) {
    meta.summary = { ...(meta.summary || {}), question: notes };
  }
  writeJson(metaPath, meta);

  for (const md of ["card.md", "brief.md", "report.md"]) {
    const p = path.join(targetDir, md);
    if (fs.existsSync(p)) {
      const txt = fs.readFileSync(p, "utf-8").replaceAll("<ID>", taskId).replaceAll("<Title>", title);
      fs.writeFileSync(p, txt, "utf-8");
    }
  }

  backlog.next_id = nextNum + 1;
  backlog.tasks = backlog.tasks || [];
  backlog.tasks.push({
    id: taskId,
    title,
    generator,
    level,
    stage,
    status: "queued",
    population,
    skill_epoch: skillEpoch,
    provenance,
    parent_ids,
    matrix_cell,
    budget_minutes: budget,
    created_at: ts,
  });
  writeJson(PATHS.backlog, backlog);

  graph.nodes = graph.nodes || [];
  graph.edges = graph.edges || [];
  graph.nodes.push({
    id: taskId,
    title,
    generator,
    stage,
    status: "queued",
    provenance,
    rating: null,
    created_at: ts,
  });
  for (const pid of parent_ids) {
    graph.edges.push({
      source: pid,
      target: taskId,
      relation: provenance,
      created_at: ts,
    });
  }
  writeJson(PATHS.graph, graph);

  appendJsonl(PATHS.events, {
    timestamp: ts,
    event: "task_created",
    task_id: taskId,
    stage,
    generator,
    population,
    skill_epoch: skillEpoch,
    provenance,
    parent_ids,
  });

  return meta;
}

function nextStage(stage) {
  if (stage === "E1") return "E2";
  if (stage === "E2") return "E3";
  return "E3";
}

function handleReviewSubmission(body) {
  const {
    task_id,
    rating,
    action,
    feedback = "",
    reading_seconds = { card: 0, brief: 0, full: 0, total: 0 },
    blinded = true,
    distill_skill = false,
    skill_category = "design",
    branch_title = "",
    branch_generator = "Simplification",
  } = body;

  if (!task_id || !/^R-\d+$/.test(task_id)) {
    throw new Error("Invalid task_id");
  }
  const expDir = path.join(PATHS.explorations, task_id);
  const metaPath = path.join(expDir, "meta.json");
  if (!fs.existsSync(metaPath)) {
    throw new Error(`Exploration ${task_id} not found`);
  }

  const ts = nowIso();
  const meta = readJsonSafe(metaPath, {});
  const prediction = readJsonSafe(path.join(expDir, "prediction.json"), null);

  const reviewRecord = {
    timestamp: ts,
    task_id,
    rating,
    action,
    feedback,
    reading_seconds,
    blinded,
    distill_skill: Boolean(distill_skill),
    skill_epoch: meta.skill_epoch || null,
    population: meta.population || null,
    agent_predicted_rating: prediction?.predicted_rating || null,
    agent_confidence: prediction?.confidence ?? null,
  };
  appendJsonl(PATHS.reviews, reviewRecord);

  meta.review = {
    reviewed: true,
    latest_rating: rating,
    latest_action: action,
    reviewed_at: ts,
  };
  if (action === "Archive") {
    meta.status = "archived";
  }
  writeJson(metaPath, meta);

  const graph = readJsonSafe(PATHS.graph, { schema_version: 1, nodes: [], edges: [] });
  const node = (graph.nodes || []).find((n) => n.id === task_id);
  if (node) {
    node.rating = rating;
    if (action === "Archive") node.status = "archived";
    writeJson(PATHS.graph, graph);
  }

  const backlog = readJsonSafe(PATHS.backlog, { schema_version: 1, next_id: 1, tasks: [] });
  const bTask = (backlog.tasks || []).find((t) => t.id === task_id);
  if (bTask && action === "Archive") {
    bTask.status = "archived";
    writeJson(PATHS.backlog, backlog);
  }

  let spawnedTask = null;
  if (action === "Continue") {
    const promotedStage = nextStage(meta.stage || "E1");
    spawnedTask = createExplorationRecord({
      title: `${meta.title} (${promotedStage})`,
      generator: meta.generator || "Simplification",
      level: meta.level || "L2",
      stage: promotedStage,
      population: meta.population || "B-distilled",
      provenance: "feedback-induced",
      parent_ids: [task_id],
      matrix_cell: meta.matrix_cell || null,
      tags: meta.tags || [],
      notes: feedback,
    });
  } else if (action === "Branch" && branch_title.trim()) {
    spawnedTask = createExplorationRecord({
      title: branch_title.trim(),
      generator: branch_generator || meta.generator || "Simplification",
      level: meta.level || "L2",
      stage: "E1",
      population: meta.population || "B-distilled",
      provenance: "feedback-induced",
      parent_ids: [task_id],
      matrix_cell: meta.matrix_cell || null,
      notes: feedback,
    });
  }

  let candidateSkill = null;
  if (distill_skill && feedback.trim()) {
    const registry = readJsonSafe(PATHS.skillsRegistry, { schema_version: 1, current_epoch: "V0", epochs: [], skills: [] });
    const nextSkillNum = (registry.skills || []).length + 1;
    const skillId = `S-${String(nextSkillNum).padStart(3, "0")}`;
    candidateSkill = {
      id: skillId,
      title: `Candidate from ${task_id}`,
      category: skill_category,
      status: "Candidate",
      origin_task_id: task_id,
      human_feedback: feedback.trim(),
      distilled_principle: "(Pending distillation pass from human feedback)",
      applications: [],
      created_at: ts,
      updated_at: ts,
    };
    registry.skills = registry.skills || [];
    registry.skills.push(candidateSkill);
    writeJson(PATHS.skillsRegistry, registry);
  }

  appendJsonl(PATHS.events, {
    timestamp: ts,
    event: "human_review_submitted",
    task_id,
    rating,
    action,
    reading_seconds_total: reading_seconds?.total || 0,
    spawned_task_id: spawnedTask?.id || null,
    candidate_skill_id: candidateSkill?.id || null,
  });

  return { review: reviewRecord, spawned_task: spawnedTask, candidate_skill: candidateSkill };
}

function handleSkillUpdate(skillId, body) {
  const registry = readJsonSafe(PATHS.skillsRegistry, { schema_version: 1, current_epoch: "V0", epochs: [], skills: [] });
  const skill = (registry.skills || []).find((s) => s.id === skillId);
  if (!skill) throw new Error(`Skill ${skillId} not found`);

  if (body.status) skill.status = body.status;
  if (typeof body.title === "string" && body.title.trim()) skill.title = body.title.trim();
  if (typeof body.distilled_principle === "string") skill.distilled_principle = body.distilled_principle;
  if (body.add_application) {
    skill.applications = skill.applications || [];
    skill.applications.push({
      task_id: body.add_application.task_id || "",
      outcome: body.add_application.outcome || "Applied successfully",
      note: body.add_application.note || "",
      recorded_at: nowIso(),
    });
  }
  skill.updated_at = nowIso();
  writeJson(PATHS.skillsRegistry, registry);
  return skill;
}

function handleSkillSnapshot(body) {
  const epoch = String(body.epoch || "").trim();
  if (!epoch || !/^V\d+[a-zA-Z0-9_-]*$/.test(epoch)) {
    throw new Error("Epoch must look like V1, V2, ...");
  }
  const snapDir = path.join(PATHS.skillsSnapshots, epoch);
  if (fs.existsSync(snapDir)) {
    throw new Error(`Snapshot ${epoch} already exists (immutable)`);
  }
  const registry = readJsonSafe(PATHS.skillsRegistry, { schema_version: 1, current_epoch: "V0", epochs: [], skills: [] });
  const ts = nowIso();

  fs.mkdirSync(snapDir, { recursive: true });
  fs.cpSync(PATHS.skillsActive, path.join(snapDir, "active"), { recursive: true });
  fs.copyFileSync(PATHS.skillsRegistry, path.join(snapDir, "registry.json"));

  const activeIds = (registry.skills || [])
    .filter((s) => ["Candidate", "Validated", "Revised"].includes(s.status))
    .map((s) => s.id);
  const manifest = { epoch, created_at: ts, note: body.note || "", skill_ids: activeIds };
  writeJson(path.join(snapDir, "manifest.json"), manifest);

  registry.current_epoch = epoch;
  registry.epochs = (registry.epochs || []).filter((e) => e.id !== epoch);
  registry.epochs.push({ id: epoch, created_at: ts, note: body.note || "", skill_ids: activeIds });
  writeJson(PATHS.skillsRegistry, registry);

  appendJsonl(PATHS.events, {
    timestamp: ts,
    event: "skill_snapshot_created",
    epoch,
    skill_count: activeIds.length,
    note: body.note || "",
  });

  return manifest;
}

function getExplorationArtifacts(taskId) {
  if (!/^R-\d+$/.test(taskId)) throw new Error("Invalid exploration ID");
  const dir = path.join(PATHS.explorations, taskId);
  if (!fs.existsSync(dir)) throw new Error("Exploration not found");
  const leanDir = path.join(dir, "lean");
  const leanFiles = listLeanFiles(leanDir).map((rel) => ({
    path: rel,
    content: readTextSafe(path.join(leanDir, rel)),
  }));
  return {
    meta: readJsonSafe(path.join(dir, "meta.json"), {}),
    prediction: readJsonSafe(path.join(dir, "prediction.json"), null),
    card_md: readTextSafe(path.join(dir, "card.md")),
    brief_md: readTextSafe(path.join(dir, "brief.md")),
    report_md: readTextSafe(path.join(dir, "report.md")),
    trajectory: readJsonlSafe(path.join(dir, "trajectory.jsonl")),
    lean_files: leanFiles,
  };
}

function serveStatic(reqPath, res) {
  const safePath = reqPath === "/" ? "/index.html" : reqPath;
  const fullPath = path.resolve(PUBLIC_DIR, "." + safePath);
  if (!fullPath.startsWith(PUBLIC_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  const ext = path.extname(fullPath);
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": "no-store",
  });
  fs.createReadStream(fullPath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${HOST}:${PORT}`);
    const pathname = url.pathname;

    if (pathname.startsWith("/api/bench/")) {
      const host = req.headers.host;
      if (!/^(127[.]0[.]0[.]1|localhost)(:[0-9]+)?$/.test(host) ||
          (req.headers.origin && req.headers.origin !== "http://" + host) ||
          (req.method === "POST" && req.headers["content-type"]?.split(";")[0] !== "application/json")) {
        return sendJson(res, 403, { error: "Local benchmark access only" });
      }
      if (pathname === "/api/bench/cases") {
        if (req.method === "GET") return sendJson(res, 200, bench.list());
        if (req.method === "POST") return sendJson(res, 201, bench.create(await parseBody(req)));
      }
      if (pathname === "/api/bench/responses" && req.method === "POST") {
        return sendJson(res, 200, bench.submit(await parseBody(req)));
      }
      const match = pathname.match(/^\/api\/bench\/cases\/([a-f0-9-]+)(?:\/(review|offline|input))?$/);
      if (match && req.method === "GET") {
        const [, key, mode] = match;
        if (!mode) return sendJson(res, 200, bench.detail(key));
        if (mode === "input") {
          const q = url.searchParams;
          if (!q.has("count")) throw new Error("Missing prefix length");
          return sendJson(res, 200, bench.exportInput(key, q.get("reply"), Number(q.get("count")), q.get("epoch")));
        }
        const offline = mode === "offline";
        const html = packet(bench.get(key), offline);
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
          "X-Frame-Options": "DENY",
          ...(offline ? {"Content-Disposition": `attachment; filename="case-${key}.html"`} : {})
        });
        return res.end(html);
      }
      return sendJson(res, 404, { error: "Unknown benchmark route" });
    }

    if (req.method === "GET" && pathname === "/api/state") {
      return sendJson(res, 200, buildState());
    }

    const artifactMatch = pathname.match(/^\/api\/explorations\/(R-\d+)\/artifacts$/);
    if (req.method === "GET" && artifactMatch) {
      return sendJson(res, 200, getExplorationArtifacts(artifactMatch[1]));
    }

    if (req.method === "POST" && pathname === "/api/tasks") {
      const body = await parseBody(req);
      if (!body.title || !String(body.title).trim()) {
        return sendJson(res, 400, { error: "title is required" });
      }
      const created = createExplorationRecord(body);
      return sendJson(res, 201, created);
    }

    if (req.method === "POST" && pathname === "/api/reviews") {
      const body = await parseBody(req);
      const result = handleReviewSubmission(body);
      return sendJson(res, 201, result);
    }

    const skillMatch = pathname.match(/^\/api\/skills\/(S-\d+)$/);
    if (req.method === "POST" && skillMatch) {
      const body = await parseBody(req);
      const updated = handleSkillUpdate(skillMatch[1], body);
      return sendJson(res, 200, updated);
    }

    if (req.method === "POST" && pathname === "/api/skills/snapshot") {
      const body = await parseBody(req);
      const snap = handleSkillSnapshot(body);
      return sendJson(res, 201, snap);
    }

    if (req.method === "GET") {
      return serveStatic(pathname, res);
    }

    sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    sendJson(res, 400, { error: err.message || "Request failed" });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`PL-Autoresearch Dashboard running at http://${HOST}:${server.address().port}`);
  console.log(`Workspace root: ${ROOT}`);
});
