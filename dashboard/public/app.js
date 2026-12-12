import { renderBench } from "/bench.js";
import { renderMarkdown, escapeHtml } from "/markdown.js";
import { buildDemoState } from "/demo-data.js";

const RATINGS = [
  { id: "R0", label: "R0", desc: "Wrong / no real progress" },
  { id: "R1", label: "R1", desc: "Correct but trivial / orthogonal" },
  { id: "R2", label: "R2", desc: "Useful local insight / counterexample / simplification" },
  { id: "R3", label: "R3", desc: "Strong independent direction worth investing in" },
  { id: "R4", label: "R4", desc: "Potential core contribution of a PL paper" },
];

const ACTIONS = ["Continue", "Branch", "Archive"];

const state = {
  tab: "inbox",
  blinded: true,
  demoMode: false,
  data: null,
  selectedId: null,
  readerTier: "card", // card | brief | full
  artifactsCache: {},
  inboxFilters: {
    readState: "all", // unread | reviewed | all
    generator: "ALL",
    stage: "ALL",
  },
  reviewDraft: {
    rating: "R2",
    action: "Continue",
    feedback: "",
    distillSkill: false,
    skillCategory: "design",
    branchTitle: "",
    branchGenerator: "Simplification",
  },
  lastRevealedReview: null,
  timer: {
    taskId: null,
    running: true,
    seconds: { card: 0, brief: 0, full: 0 },
  },
};

const $main = document.getElementById("app-main");
const $unreadBadge = document.getElementById("inbox-unread-badge");
const $demoBanner = document.getElementById("demo-banner");
const $toast = document.getElementById("toast");

function showToast(msg) {
  $toast.textContent = msg;
  $toast.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => $toast.classList.add("hidden"), 3200);
}

function fmtSec(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function activeData() {
  return state.demoMode ? buildDemoState() : state.data;
}

async function fetchState() {
  const res = await fetch("/api/state");
  if (!res.ok) throw new Error("Failed to load dashboard state");
  state.data = await res.json();
  syncUnreadBadge();
  render();
}

function syncUnreadBadge() {
  const d = activeData();
  if (!d) return;
  const unread = (d.explorations || []).filter((e) => !e.review?.reviewed && e.status !== "queued").length;
  $unreadBadge.textContent = String(unread);
}

async function loadArtifacts(taskId) {
  if (!taskId) return null;
  if (state.demoMode) {
    const exp = (activeData().explorations || []).find((e) => e.id === taskId);
    return exp?._demo_docs || { card_md: "", brief_md: "", report_md: "", trajectory: [], lean_files: [] };
  }
  if (state.artifactsCache[taskId]) return state.artifactsCache[taskId];
  const res = await fetch(`/api/explorations/${encodeURIComponent(taskId)}/artifacts`);
  if (!res.ok) return null;
  const art = await res.json();
  state.artifactsCache[taskId] = art;
  return art;
}

function resetTimerFor(taskId) {
  state.timer = {
    taskId,
    running: true,
    seconds: { card: 0, brief: 0, full: 0 },
  };
}

// Per-second active reading timer for Inbox
setInterval(() => {
  if (state.tab !== "inbox" || !state.selectedId || !state.timer.running) return;
  if (document.hidden) return;
  if (state.timer.taskId !== state.selectedId) {
    resetTimerFor(state.selectedId);
  }
  state.timer.seconds[state.readerTier] = (state.timer.seconds[state.readerTier] || 0) + 1;
  const el = document.getElementById("live-timer-readout");
  if (el) {
    const t = state.timer.seconds;
    el.textContent = `Card ${fmtSec(t.card)} · Brief ${fmtSec(t.brief)} · Full ${fmtSec(t.full)}`;
  }
}, 1000);

function statusPill(status) {
  const map = {
    queued: ["Queued", "pill"],
    running: ["Running", "pill pill-accent"],
    ready_for_review: ["Ready for Review", "pill pill-warn"],
    verified: ["Verified", "pill pill-ok"],
    archived: ["Archived", "pill"],
    failed: ["Failed / Refuted", "pill pill-danger"],
  };
  const [label, cls] = map[status] || [status || "unknown", "pill"];
  return `<span class="${cls}">${escapeHtml(label)}</span>`;
}

function ratingPill(rating) {
  if (!rating) return "";
  const cls =
    rating === "R4" || rating === "R3"
      ? "pill pill-ok"
      : rating === "R2"
        ? "pill pill-accent"
        : rating === "R1"
          ? "pill pill-warn"
          : "pill pill-danger";
  return `<span class="${cls}">${escapeHtml(rating)}</span>`;
}

async function selectExploration(taskId) {
  state.selectedId = taskId;
  state.readerTier = "card";
  state.lastRevealedReview = null;
  resetTimerFor(taskId);
  await loadArtifacts(taskId);
  render();
}

function openNewTaskModal(prefill = {}) {
  const backdrop = document.getElementById("task-modal-backdrop");
  const form = document.getElementById("new-task-form");
  form.reset();
  if (prefill.title) form.elements.title.value = prefill.title;
  if (prefill.generator) form.elements.generator.value = prefill.generator;
  if (prefill.matrix_cell) form.elements.matrix_cell.value = prefill.matrix_cell;
  backdrop.classList.remove("hidden");
}

function closeNewTaskModal() {
  document.getElementById("task-modal-backdrop").classList.add("hidden");
}

/* ==================== RENDERERS ==================== */

function render() {
  syncUnreadBadge();
  $demoBanner.classList.toggle("hidden", !state.demoMode);
  const d = activeData();
  if (!d) {
    $main.innerHTML = `<div class="empty-state"><h3>Loading workspace…</h3></div>`;
    return;
  }

  if (state.tab === "inbox") renderInbox(d);
  else if (state.tab === "bench") renderBench($main, state.demoMode, showToast);
  else if (state.tab === "map") renderMap(d);
  else if (state.tab === "tree") renderTree(d);
  else if (state.tab === "skills") renderSkills(d);
  else if (state.tab === "metrics") renderMetrics(d);
}

function renderInbox(d) {
  const all = d.explorations || [];
  const filtered = all.filter((e) => {
    if (state.inboxFilters.readState === "unread" && e.review?.reviewed) return false;
    if (state.inboxFilters.readState === "reviewed" && !e.review?.reviewed) return false;
    if (state.inboxFilters.generator !== "ALL" && e.generator !== state.inboxFilters.generator) return false;
    if (state.inboxFilters.stage !== "ALL" && e.stage !== state.inboxFilters.stage) return false;
    return true;
  });

  if (state.selectedId && !all.some((e) => e.id === state.selectedId)) {
    state.selectedId = null;
  }
  if (!state.selectedId && filtered.length > 0) {
    state.selectedId = filtered[0].id;
    resetTimerFor(state.selectedId);
    loadArtifacts(state.selectedId).then(() => render());
  }

  const selected = all.find((e) => e.id === state.selectedId) || null;
  const artifacts = selected
    ? state.demoMode
      ? selected._demo_docs
      : state.artifactsCache[selected.id]
    : null;

  const generators = ["ALL", "Combination", "Simplification", "Generalization", "Explanation", "Unification", "Counterexample", "Application", "Analogy"];

  const headerHtml = `
    <div class="section-bar">
      <div>
        <h2 class="section-title">Research Inbox</h2>
        <p class="section-sub">Progressive 3-tier review (Card → 2–3p Brief → Full &amp; Lean) with automatic reading-time telemetry</p>
      </div>
      <div class="filter-row">
        <select class="select-sm" id="f-read-state">
          <option value="all" ${state.inboxFilters.readState === "all" ? "selected" : ""}>All (${all.length})</option>
          <option value="unread" ${state.inboxFilters.readState === "unread" ? "selected" : ""}>Unread</option>
          <option value="reviewed" ${state.inboxFilters.readState === "reviewed" ? "selected" : ""}>Reviewed</option>
        </select>
        <select class="select-sm" id="f-generator">
          ${generators.map((g) => `<option value="${g}" ${state.inboxFilters.generator === g ? "selected" : ""}>${g === "ALL" ? "All Generators" : g}</option>`).join("")}
        </select>
        <select class="select-sm" id="f-stage">
          ${["ALL", "E1", "E2", "E3"].map((s) => `<option value="${s}" ${state.inboxFilters.stage === s ? "selected" : ""}>${s === "ALL" ? "All Depths" : s}</option>`).join("")}
        </select>
        <button class="btn btn-primary btn-sm" id="btn-open-new-task">+ New Task</button>
      </div>
    </div>
  `;

  if (all.length === 0) {
    $main.innerHTML =
      headerHtml +
      `<div class="empty-state">
        <h3>Inbox is clean — ready for Pilot Run 1</h3>
        <p>No exploration workspaces exist under <code>explorations/</code> yet. Drop your DIT <code>.txt</code> papers into <code>literature/papers/</code>, queue tasks via <strong>+ New Task</strong> or <code>scripts/new_exploration.py</code>, or toggle <strong>Preview Sample Data</strong> in the top bar to test-drive the review flow.</p>
        <button class="btn btn-primary" id="btn-empty-new-task">+ Queue First Exploration</button>
      </div>`;
    bindInboxEvents();
    return;
  }

  const listHtml = filtered.length
    ? filtered
        .map((e) => {
          const isSel = e.id === state.selectedId;
          const showMeta = !state.blinded || e.review?.reviewed;
          return `
            <div class="inbox-card ${isSel ? "selected" : ""}" data-select-id="${escapeHtml(e.id)}">
              <div class="inbox-card-head">
                <span class="pill pill-mono">${escapeHtml(e.id)}</span>
                <div style="display:flex;gap:5px;align-items:center;">
                  ${ratingPill(e.review?.latest_rating)}
                  ${statusPill(e.status)}
                </div>
              </div>
              <div class="inbox-card-title">${escapeHtml(e.title)}</div>
              <div class="inbox-card-finding">${escapeHtml(e.summary?.finding || e.summary?.question || "Awaiting exploration summary…")}</div>
              <div class="inbox-card-meta">
                <span class="pill pill-accent">${escapeHtml(e.generator || "—")}</span>
                <span class="pill">${escapeHtml(e.stage || "E1")} · ${escapeHtml(e.level || "L2")}</span>
                ${showMeta && e.skill_epoch ? `<span class="pill pill-purple">${escapeHtml(e.skill_epoch)}</span>` : `<span class="pill">Blinded</span>`}
                ${e.lean_audit ? `<span class="pill ${e.lean_audit.sorry_count === 0 ? "pill-ok" : "pill-warn"}">Lean: ${e.lean_audit.sorry_count} sorry</span>` : ""}
              </div>
            </div>
          `;
        })
        .join("")
    : `<div class="panel" style="color:var(--text-muted)">No explorations match the current filters.</div>`;

  let readerHtml = `<div class="empty-state"><h3>Select a research card</h3><p>Click any exploration on the left to inspect its Card, Brief, or Lean artifacts.</p></div>`;
  if (selected) {
    const showSensitive = !state.blinded || selected.review?.reviewed || state.lastRevealedReview?.task_id === selected.id;
    const t = state.timer.seconds;
    let bodyContent = "";
    if (!artifacts) {
      bodyContent = `<p style="color:var(--text-muted)">Loading artifacts…</p>`;
    } else if (state.readerTier === "card") {
      bodyContent = `<div class="md-body">${renderMarkdown(artifacts.card_md)}</div>`;
    } else if (state.readerTier === "brief") {
      bodyContent = `<div class="md-body">${renderMarkdown(artifacts.brief_md)}</div>`;
    } else {
      const leanSection = (artifacts.lean_files || []).length
        ? `<h3>Lean 4 Files (${artifacts.lean_files.length})</h3>` +
          artifacts.lean_files
            .map((lf) => `<p><code>${escapeHtml(lf.path)}</code></p><pre><code>${escapeHtml(lf.content)}</code></pre>`)
            .join("")
        : `<p style="color:var(--text-muted)">No Lean 4 files in <code>explorations/${escapeHtml(selected.id)}/lean/</code>.</p>`;
      const trajSection = (artifacts.trajectory || []).length
        ? `<h3>Trajectory Log (${artifacts.trajectory.length} events)</h3>` +
          `<ul>${artifacts.trajectory
            .map((ev) => `<li><code>${escapeHtml(ev.phase || ev.event || "step")}</code> — ${escapeHtml(ev.note || JSON.stringify(ev))}</li>`)
            .join("")}</ul>`
        : "";
      const auditSection = selected.lean_audit
        ? `<h3>Lean Structural Audit</h3><pre><code>${escapeHtml(JSON.stringify(selected.lean_audit, null, 2))}</code></pre>`
        : "";
      bodyContent = `<div class="md-body">${renderMarkdown(artifacts.report_md || "_No full report written yet._")}${trajSection}${auditSection}${leanSection}</div>`;
    }

    const predHtml =
      showSensitive && selected.prediction
        ? `<div class="calibration-banner">
            <strong>Agent Pre-Review Prediction (Unblinded):</strong>
            Predicted <code>${escapeHtml(selected.prediction.predicted_rating || "—")}</code> ·
            Recommendation: <strong>${escapeHtml(selected.prediction.recommendation || "—")}</strong> ·
            Confidence: <code>${Math.round((selected.prediction.confidence || 0) * 100)}%</code> ·
            Epoch: <code>${escapeHtml(selected.skill_epoch || "V0")}</code> ·
            Population: <code>${escapeHtml(selected.population || "—")}</code>
            ${selected.prediction.rationale ? `<div style="margin-top:4px;color:var(--text-muted)">${escapeHtml(selected.prediction.rationale)}</div>` : ""}
          </div>`
        : `<div class="calibration-banner" style="background:var(--surface-subtle);border-color:var(--border);color:var(--text-muted)">
            <strong>Blinded Mode Active:</strong> Skill epoch, population, and agent self-prediction are hidden until you submit a review (or toggle Blinded Review off).
          </div>`;

    readerHtml = `
      <div class="reader-pane">
        <div class="reader-header">
          <div class="reader-title-row">
            <div>
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                <span class="pill pill-mono">${escapeHtml(selected.id)}</span>
                <span class="pill pill-accent">${escapeHtml(selected.generator)}</span>
                <span class="pill">${escapeHtml(selected.stage)} · ${escapeHtml(selected.level)}</span>
                ${selected.matrix_cell ? `<span class="pill pill-mono">${escapeHtml(selected.matrix_cell)}</span>` : ""}
                ${statusPill(selected.status)}
                ${ratingPill(selected.review?.latest_rating)}
              </div>
              <h3 class="reader-title">${escapeHtml(selected.title)}</h3>
              ${artifacts && !state.demoMode ? '<button type="button" class="btn btn-sm btn-ghost" id="capture-case">Prepare a replay case →</button>' : ""}
            </div>
          </div>
          ${predHtml}
        </div>

        <div class="tier-bar">
          <div class="tier-tabs">
            <button class="tier-btn ${state.readerTier === "card" ? "active" : ""}" data-tier="card">1. Card (15–30s)</button>
            <button class="tier-btn ${state.readerTier === "brief" ? "active" : ""}" data-tier="brief">2. Review Brief (3–8m)</button>
            <button class="tier-btn ${state.readerTier === "full" ? "active" : ""}" data-tier="full">3. Full Report &amp; Lean</button>
          </div>
          <div class="timer-box">
            <span id="live-timer-readout">Card ${fmtSec(t.card)} · Brief ${fmtSec(t.brief)} · Full ${fmtSec(t.full)}</span>
            <button class="btn btn-ghost btn-sm" id="btn-toggle-timer">${state.timer.running ? "⏸" : "▶"}</button>
          </div>
        </div>

        <div class="reader-body">${bodyContent}</div>

        <form class="review-box" id="review-form">
          <h4>
            <span>Expert Review &amp; Feedback</span>
            <span style="font-weight:400;font-size:11.5px;color:var(--text-muted)">Logged to research/reviews.jsonl</span>
          </h4>
          <div class="rating-group">
            ${RATINGS.map(
              (r) => `<button type="button" class="choice-btn ${state.reviewDraft.rating === r.id ? "active" : ""}" data-rating="${r.id}" title="${escapeHtml(r.desc)}">${r.label}</button>`
            ).join("")}
            <span style="font-size:12px;color:var(--text-muted);align-self:center;margin-left:4px;">
              ${escapeHtml(RATINGS.find((r) => r.id === state.reviewDraft.rating)?.desc || "")}
            </span>
          </div>
          <div class="action-group">
            ${ACTIONS.map(
              (a) => `<button type="button" class="choice-btn ${state.reviewDraft.action === a ? "active" : ""}" data-action="${a}">${a}</button>`
            ).join("")}
          </div>
          ${
            state.reviewDraft.action === "Branch"
              ? `<div class="form-grid-2" style="margin-bottom:10px;">
                  <label class="field">
                    <span>Follow-up Branch Question</span>
                    <input type="text" id="rv-branch-title" value="${escapeHtml(state.reviewDraft.branchTitle)}" placeholder="e.g., Does ordinary <: suffice in U-MergeL/R?" required />
                  </label>
                  <label class="field">
                    <span>Branch Generator</span>
                    <select id="rv-branch-gen">
                      ${generators.slice(1).map((g) => `<option ${state.reviewDraft.branchGenerator === g ? "selected" : ""}>${g}</option>`).join("")}
                    </select>
                  </label>
                </div>`
              : ""
          }
          <label class="field" style="margin-bottom:10px;">
            <span>Intuitive Guidance / Critique (will feed Skill Distillation if checked)</span>
            <textarea id="rv-feedback" rows="3" placeholder="e.g., U-MergeL/R doesn't need <:₁; derive the side-condition from what elimination actually requires...">${escapeHtml(state.reviewDraft.feedback)}</textarea>
          </label>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <label class="toggle-chip">
                <input type="checkbox" id="rv-distill" ${state.reviewDraft.distillSkill ? "checked" : ""} />
                <span>Queue Candidate Skill from Feedback</span>
              </label>
              ${
                state.reviewDraft.distillSkill
                  ? `<select class="select-sm" id="rv-skill-cat">
                      <option value="design" ${state.reviewDraft.skillCategory === "design" ? "selected" : ""}>design</option>
                      <option value="ideation" ${state.reviewDraft.skillCategory === "ideation" ? "selected" : ""}>ideation</option>
                      <option value="verification" ${state.reviewDraft.skillCategory === "verification" ? "selected" : ""}>verification</option>
                    </select>`
                  : ""
              }
            </div>
            <button type="submit" class="btn btn-accent">${state.demoMode ? "Simulate Review (Demo)" : "Submit Review"}</button>
          </div>
        </form>
      </div>
    `;
  }

  $main.innerHTML = `${headerHtml}<div class="inbox-layout"><div class="inbox-list">${listHtml}</div><div>${readerHtml}</div></div>`;
  bindInboxEvents();
  document.getElementById("capture-case")?.addEventListener("click", () => {
    state.tab = "bench";
    updateTabButtons();
    renderBench($main, false, showToast, {
      task_id:selected.id, title:selected.title,
      context: [artifacts.card_md, artifacts.brief_md].filter(Boolean).join("\n\n")
    });
  });
}

function bindInboxEvents() {
  document.getElementById("f-read-state")?.addEventListener("change", (e) => {
    state.inboxFilters.readState = e.target.value;
    render();
  });
  document.getElementById("f-generator")?.addEventListener("change", (e) => {
    state.inboxFilters.generator = e.target.value;
    render();
  });
  document.getElementById("f-stage")?.addEventListener("change", (e) => {
    state.inboxFilters.stage = e.target.value;
    render();
  });
  document.getElementById("btn-open-new-task")?.addEventListener("click", () => openNewTaskModal());
  document.getElementById("btn-empty-new-task")?.addEventListener("click", () => openNewTaskModal());

  document.querySelectorAll("[data-select-id]").forEach((el) => {
    el.addEventListener("click", () => selectExploration(el.getAttribute("data-select-id")));
  });
  document.querySelectorAll("[data-tier]").forEach((el) => {
    el.addEventListener("click", () => {
      state.readerTier = el.getAttribute("data-tier");
      render();
    });
  });
  document.getElementById("btn-toggle-timer")?.addEventListener("click", () => {
    state.timer.running = !state.timer.running;
    render();
  });

  document.querySelectorAll("[data-rating]").forEach((el) => {
    el.addEventListener("click", () => {
      state.reviewDraft.rating = el.getAttribute("data-rating");
      render();
    });
  });
  document.querySelectorAll("[data-action]").forEach((el) => {
    el.addEventListener("click", () => {
      state.reviewDraft.action = el.getAttribute("data-action");
      render();
    });
  });
  document.getElementById("rv-feedback")?.addEventListener("input", (e) => {
    state.reviewDraft.feedback = e.target.value;
  });
  document.getElementById("rv-branch-title")?.addEventListener("input", (e) => {
    state.reviewDraft.branchTitle = e.target.value;
  });
  document.getElementById("rv-branch-gen")?.addEventListener("change", (e) => {
    state.reviewDraft.branchGenerator = e.target.value;
  });
  document.getElementById("rv-distill")?.addEventListener("change", (e) => {
    state.reviewDraft.distillSkill = e.target.checked;
    render();
  });
  document.getElementById("rv-skill-cat")?.addEventListener("change", (e) => {
    state.reviewDraft.skillCategory = e.target.value;
  });

  document.getElementById("review-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!state.selectedId) return;
    if (state.demoMode) {
      state.lastRevealedReview = { task_id: state.selectedId };
      showToast("Demo review simulated (no files modified).");
      render();
      return;
    }
    const t = state.timer.seconds;
    const payload = {
      task_id: state.selectedId,
      rating: state.reviewDraft.rating,
      action: state.reviewDraft.action,
      feedback: state.reviewDraft.feedback,
      reading_seconds: { ...t, total: (t.card || 0) + (t.brief || 0) + (t.full || 0) },
      blinded: state.blinded,
      distill_skill: state.reviewDraft.distillSkill,
      skill_category: state.reviewDraft.skillCategory,
      branch_title: state.reviewDraft.branchTitle,
      branch_generator: state.reviewDraft.branchGenerator,
    };
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const out = await res.json();
    if (!res.ok) {
      showToast(`Error: ${out.error}`);
      return;
    }
    state.lastRevealedReview = { task_id: state.selectedId };
    state.reviewDraft.feedback = "";
    state.reviewDraft.branchTitle = "";
    state.reviewDraft.distillSkill = false;
    delete state.artifactsCache[state.selectedId];
    let msg = `Review saved (${payload.rating} · ${payload.action})`;
    if (out.spawned_task) msg += ` → spawned ${out.spawned_task.id}`;
    if (out.candidate_skill) msg += ` + skill ${out.candidate_skill.id}`;
    showToast(msg);
    await fetchState();
  });
}

function renderMap(d) {
  const matrix = d.literature?.matrix || { rows: [], columns: [], cells: {} };
  const papers = d.literature?.index?.papers || [];
  const unindexed = d.literature?.unindexed_txt || [];
  const explorations = d.explorations || [];

  const expByCell = {};
  for (const e of explorations) {
    if (!e.matrix_cell) continue;
    (expByCell[e.matrix_cell] ||= []).push(e);
  }

  const unindexedAlert = unindexed.length
    ? `<div class="panel" style="margin-bottom:16px;background:var(--warn-soft);border-color:#f0d7a8;">
        <strong>${unindexed.length} unindexed <code>.txt</code> paper(s) detected in <code>literature/papers/</code>:</strong>
        <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">
          ${unindexed.map((u) => `<span class="pill pill-mono">${escapeHtml(u.filename)}</span>`).join("")}
        </div>
        <div style="margin-top:6px;font-size:12px;color:#78350f;">Ask an agent to index these files into <code>literature/index.json</code> and initialize <code>literature/feature_matrix.json</code>.</div>
      </div>`
    : !matrix.initialized_from_corpus
      ? `<div class="panel" style="margin-bottom:16px;background:var(--accent-soft);border-color:#c7d9fe;">
          <strong>Matrix Skeleton Ready:</strong> Drop your group's DIT paper <code>.txt</code> files into <code>literature/papers/</code>, then run an initialization pass to populate published cells and open gaps automatically.
        </div>`
      : "";

  const tableHtml = `
    <div class="matrix-wrap">
      <table class="matrix-table">
        <thead>
          <tr>
            <th>Semantics / Foundation</th>
            ${(matrix.columns || []).map((c) => `<th>${escapeHtml(c.label)}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${(matrix.rows || [])
            .map(
              (r) => `
              <tr>
                <td class="matrix-row-head">
                  <strong>${escapeHtml(r.label)}</strong>
                  <div class="matrix-row-desc">${escapeHtml(r.description || "")}</div>
                </td>
                ${(matrix.columns || [])
                  .map((c) => {
                    const key = `${r.id}:${c.id}`;
                    const cell = (matrix.cells || {})[key] || {};
                    const linkedExp = expByCell[key] || [];
                    const status = cell.status || (linkedExp.length ? "exploring" : "unexplored");
                    const dot =
                      status === "published"
                        ? '<span class="status-dot-pub">● Published</span>'
                        : status === "exploring"
                          ? '<span class="status-dot-exp">◐ Exploring</span>'
                          : '<span class="status-dot-gap">○ Unexplored</span>';
                    const badges = [
                      ...(cell.papers || []).map((p) => `<span class="pill pill-ok pill-mono">${escapeHtml(p)}</span>`),
                      ...linkedExp.map((ex) => `<span class="pill pill-warn pill-mono">${escapeHtml(ex.id)}</span>`),
                    ].join(" ");
                    return `
                      <td class="matrix-cell" data-cell-key="${escapeHtml(key)}" data-cell-label="${escapeHtml(r.label + " × " + c.label)}">
                        <div class="cell-status">${dot}</div>
                        ${cell.note ? `<div class="cell-note">${escapeHtml(cell.note)}</div>` : ""}
                        ${badges ? `<div style="margin-top:6px;display:flex;gap:4px;flex-wrap:wrap;">${badges}</div>` : ""}
                      </td>
                    `;
                  })
                  .join("")}
              </tr>
            `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;

  const papersHtml = papers.length
    ? `<table class="data-table">
        <thead><tr><th>ID</th><th>Title</th><th>Year / Venue</th><th>Calculus</th><th>File</th></tr></thead>
        <tbody>
          ${papers
            .map(
              (p) => `<tr>
                <td><code>${escapeHtml(p.id)}</code></td>
                <td><strong>${escapeHtml(p.title)}</strong></td>
                <td>${escapeHtml(p.year || "")} ${escapeHtml(p.venue || "")}</td>
                <td><span class="pill pill-mono">${escapeHtml(p.calculus || "—")}</span></td>
                <td><code>${escapeHtml(p.filename || "—")}</code></td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`
    : `<p style="color:var(--text-muted);margin:0;">No indexed papers in <code>literature/index.json</code> yet.</p>`;

  $main.innerHTML = `
    <div class="section-bar">
      <div>
        <h2 class="section-title">Research Map · DIT Feature Matrix</h2>
        <p class="section-sub">Click any cell to queue a new exploration anchored at that semantics × feature intersection</p>
      </div>
      <div class="filter-row">
        <span class="pill pill-ok">● Published</span>
        <span class="pill pill-warn">◐ Exploring</span>
        <span class="pill">○ Unexplored</span>
      </div>
    </div>
    ${unindexedAlert}
    ${tableHtml}
    <div class="panel" style="margin-top:18px;">
      <h3 style="margin:0 0 12px;font-size:15px;">Indexed Literature Corpus (${papers.length})</h3>
      ${papersHtml}
    </div>
  `;

  document.querySelectorAll("[data-cell-key]").forEach((td) => {
    td.addEventListener("click", () => {
      const key = td.getAttribute("data-cell-key");
      const label = td.getAttribute("data-cell-label");
      openNewTaskModal({
        title: `Explore ${label}`,
        generator: "Combination",
        matrix_cell: key,
      });
    });
  });
}

function renderTree(d) {
  const nodes = d.graph?.nodes || [];
  const edges = d.graph?.edges || [];

  const header = `
    <div class="section-bar">
      <div>
        <h2 class="section-title">Research Tree &amp; Lineage (DAG)</h2>
        <p class="section-sub">Tracks how questions branch from autonomous exploration, human feedback, counterexamples, and knowledge transfer</p>
      </div>
      <button class="btn btn-primary btn-sm" id="tree-new-task">+ New Root Task</button>
    </div>
  `;

  if (nodes.length === 0) {
    $main.innerHTML =
      header +
      `<div class="empty-state">
        <h3>No research lineage recorded yet</h3>
        <p>As explorations run and spawn follow-ups via Continue / Branch or counterexample discovery, their DAG lineage appears here automatically.</p>
      </div>`;
    document.getElementById("tree-new-task")?.addEventListener("click", () => openNewTaskModal());
    return;
  }

  const nodeById = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const childrenMap = {};
  const hasParent = new Set();
  for (const ed of edges) {
    (childrenMap[ed.source] ||= []).push({ target: ed.target, relation: ed.relation });
    hasParent.add(ed.target);
  }
  const roots = nodes.filter((n) => !hasParent.has(n.id));

  const renderBranch = (id, relation, visited = new Set()) => {
    const n = nodeById[id];
    if (!n || visited.has(id)) return "";
    const nextVisited = new Set(visited);
    nextVisited.add(id);
    const kids = childrenMap[id] || [];
    return `
      <div>
        <div class="dag-node-row" data-jump-id="${escapeHtml(n.id)}">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${relation ? `<span class="pill pill-purple">↳ ${escapeHtml(relation)}</span>` : ""}
            <span class="pill pill-mono">${escapeHtml(n.id)}</span>
            <strong>${escapeHtml(n.title)}</strong>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="pill pill-accent">${escapeHtml(n.generator || "—")}</span>
            <span class="pill">${escapeHtml(n.stage || "E1")}</span>
            <span class="pill">${escapeHtml(n.provenance || "autonomous")}</span>
            ${ratingPill(n.rating)}
            ${statusPill(n.status)}
          </div>
        </div>
        ${kids.length ? `<div class="dag-children">${kids.map((k) => renderBranch(k.target, k.relation, nextVisited)).join("")}</div>` : ""}
      </div>
    `;
  };

  $main.innerHTML =
    header +
    `<div class="tree-grid">
      ${roots.map((r) => `<div class="dag-root-group">${renderBranch(r.id, null)}</div>`).join("")}
    </div>`;

  document.getElementById("tree-new-task")?.addEventListener("click", () => openNewTaskModal());
  document.querySelectorAll("[data-jump-id]").forEach((el) => {
    el.addEventListener("click", () => {
      state.tab = "inbox";
      updateTabButtons();
      selectExploration(el.getAttribute("data-jump-id"));
    });
  });
}

function renderSkills(d) {
  const reg = d.skills?.registry || { current_epoch: "V0", epochs: [], skills: [] };
  const skills = reg.skills || [];
  const epochs = reg.epochs || [];

  const header = `
    <div class="section-bar">
      <div>
        <h2 class="section-title">Skill Evolution</h2>
        <p class="section-sub">Distilled PL design &amp; verification knowledge, origin feedback, applications, and incorrect generalizations</p>
      </div>
      <div class="filter-row">
        <span class="pill pill-purple">Current Epoch: ${escapeHtml(reg.current_epoch || "V0")}</span>
        <button class="btn btn-primary btn-sm" id="btn-freeze-epoch">Freeze New Epoch Snapshot</button>
      </div>
    </div>
  `;

  const epochsBar = `
    <div class="panel" style="margin-bottom:16px;">
      <strong style="font-size:13px;">Frozen Skill Epochs (for Held-Out Transfer Tests)</strong>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
        ${epochs
          .map(
            (ep) => `<div class="pill" style="padding:5px 10px;">
              <strong>${escapeHtml(ep.id)}</strong> · ${(ep.skill_ids || []).length} skills
              ${ep.note ? `· <span style="color:var(--text-faint)">${escapeHtml(ep.note)}</span>` : ""}
            </div>`
          )
          .join("")}
      </div>
    </div>
  `;

  const skillsBody = skills.length
    ? `<div class="skills-grid">
        ${skills
          .map((s) => {
            const stCls =
              s.status === "Validated"
                ? "pill-ok"
                : s.status === "Candidate"
                  ? "pill-warn"
                  : s.status === "Revised"
                    ? "pill-accent"
                    : "pill";
            const apps = (s.applications || []).length
              ? `<div class="skill-apps">
                  <strong style="font-size:11.5px;color:var(--text-muted)">Subsequent Applications</strong>
                  ${s.applications
                    .map((a) => {
                      const bad = /incorrect/i.test(a.outcome || "");
                      return `<div>
                        <span class="pill pill-mono">${escapeHtml(a.task_id)}</span>
                        <span class="pill ${bad ? "pill-danger" : "pill-ok"}">${escapeHtml(a.outcome)}</span>
                        <span style="color:var(--text-muted)">${escapeHtml(a.note || "")}</span>
                      </div>`;
                    })
                    .join("")}
                </div>`
              : `<div style="font-size:12px;color:var(--text-faint)">No subsequent applications logged yet.</div>`;

            return `
              <div class="skill-card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div style="display:flex;gap:6px;align-items:center;">
                    <span class="pill pill-mono">${escapeHtml(s.id)}</span>
                    <span class="pill pill-purple">${escapeHtml(s.category || "design")}</span>
                  </div>
                  <span class="pill ${stCls}">${escapeHtml(s.status)}</span>
                </div>
                <strong style="font-size:14.5px;">${escapeHtml(s.title)}</strong>
                <div style="font-size:12px;color:var(--text-muted)">Origin: <code>${escapeHtml(s.origin_task_id || "—")}</code></div>
                ${s.human_feedback ? `<div class="skill-quote"><strong>Human feedback:</strong> ${escapeHtml(s.human_feedback)}</div>` : ""}
                <div style="font-size:12.8px;"><strong>Distilled principle:</strong> ${escapeHtml(s.distilled_principle)}</div>
                ${apps}
                ${
                  !state.demoMode
                    ? `<div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap;">
                        ${["Candidate", "Validated", "Revised", "Deprecated"]
                          .map(
                            (st) => `<button class="btn btn-ghost btn-sm" data-skill-id="${escapeHtml(s.id)}" data-skill-status="${st}" ${s.status === st ? "disabled" : ""}>${st}</button>`
                          )
                          .join("")}
                      </div>`
                    : ""
                }
              </div>
            `;
          })
          .join("")}
      </div>`
    : `<div class="empty-state">
        <h3>No distilled skills yet (Epoch ${escapeHtml(reg.current_epoch || "V0")})</h3>
        <p>When you review an exploration in the Inbox and check <strong>Queue Candidate Skill from Feedback</strong>, candidate principles appear here for validation and epoch snapshotting.</p>
      </div>`;

  $main.innerHTML = header + epochsBar + skillsBody;

  document.getElementById("btn-freeze-epoch")?.addEventListener("click", async () => {
    if (state.demoMode) {
      showToast("Disable Preview Mode to freeze a real skill epoch.");
      return;
    }
    const nextNum = epochs.length;
    const epoch = prompt("New immutable epoch label (e.g. V1, V2):", `V${nextNum}`);
    if (!epoch) return;
    const note = prompt("Short note for this epoch snapshot:", "") || "";
    const res = await fetch("/api/skills/snapshot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ epoch, note }),
    });
    const out = await res.json();
    if (!res.ok) return showToast(`Error: ${out.error}`);
    showToast(`Frozen immutable snapshot ${out.epoch}`);
    await fetchState();
  });

  document.querySelectorAll("[data-skill-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-skill-id");
      const status = btn.getAttribute("data-skill-status");
      const res = await fetch(`/api/skills/${encodeURIComponent(id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) return showToast("Failed to update skill status");
      showToast(`Skill ${id} → ${status}`);
      await fetchState();
    });
  });
}

function renderMetrics(d) {
  const exps = d.explorations || [];
  const reviews = d.reviews || [];
  const tasks = d.backlog?.tasks || [];

  const ratingCounts = { R0: 0, R1: 0, R2: 0, R3: 0, R4: 0 };
  let r3Plus = 0;
  let autonomousR3Plus = 0;
  for (const e of exps) {
    const r = e.review?.latest_rating;
    if (r && r in ratingCounts) {
      ratingCounts[r]++;
      if (r === "R3" || r === "R4") {
        r3Plus++;
        if (e.provenance === "autonomous") autonomousR3Plus++;
      }
    }
  }

  const totalUsd = exps.reduce((acc, e) => acc + Number(e.cost?.estimated_usd || 0), 0);
  const totalReviewSec = reviews.reduce((acc, rv) => acc + Number(rv.reading_seconds?.total || 0), 0);
  const expertHours = totalReviewSec / 3600;
  const expertEfficiency = expertHours > 0 ? (r3Plus / expertHours).toFixed(2) : "—";
  const researchYield = totalUsd > 0 ? (r3Plus / totalUsd).toFixed(2) : "—";

  const calibrated = reviews.filter((r) => r.agent_predicted_rating && r.rating);
  const exactMatches = calibrated.filter((r) => r.agent_predicted_rating === r.rating).length;
  const calRate = calibrated.length ? `${Math.round((exactMatches / calibrated.length) * 100)}%` : "—";

  const maxRatingCount = Math.max(1, ...Object.values(ratingCounts));

  // Generator breakdown
  const genStats = {};
  for (const e of exps) {
    const g = e.generator || "Unknown";
    genStats[g] ||= { total: 0, r3plus: 0 };
    genStats[g].total++;
    if (["R3", "R4"].includes(e.review?.latest_rating)) genStats[g].r3plus++;
  }

  $main.innerHTML = `
    <div class="section-bar">
      <div>
        <h2 class="section-title">Backlog &amp; Experiment Metrics</h2>
        <p class="section-sub">Live pilot telemetry computed directly from explorations/, research/reviews.jsonl, and research/backlog.json</p>
      </div>
      <button class="btn btn-primary btn-sm" id="metrics-new-task">+ Queue Exploration</button>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">Explorations (Total / Reviewed)</div>
        <div class="kpi-value">${exps.length} / ${exps.filter((e) => e.review?.reviewed).length}</div>
        <div class="kpi-sub">Queued in backlog: ${tasks.filter((t) => t.status === "queued").length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">High-Value Outcomes (R3+)</div>
        <div class="kpi-value">${r3Plus}</div>
        <div class="kpi-sub">Autonomous R3+: ${autonomousR3Plus}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Expert Efficiency (R3+ / hr)</div>
        <div class="kpi-value">${expertEfficiency}</div>
        <div class="kpi-sub">Logged review time: ${fmtSec(totalReviewSec)} (${reviews.length} reviews)</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Research Yield (R3+ / USD)</div>
        <div class="kpi-value">${researchYield}</div>
        <div class="kpi-sub">Logged compute cost: $${totalUsd.toFixed(2)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Agent–Expert Exact Calibration</div>
        <div class="kpi-value">${calRate}</div>
        <div class="kpi-sub">${exactMatches}/${calibrated.length} matched predicted R-level</div>
      </div>
    </div>

    <div class="metrics-2col">
      <div class="panel">
        <h3 style="margin:0 0 12px;font-size:14.5px;">Expert Rating Distribution (R0–R4)</h3>
        ${Object.entries(ratingCounts)
          .map(
            ([k, v]) => `
            <div class="bar-row">
              <strong>${k}</strong>
              <div class="bar-track"><div class="bar-fill" style="width:${(v / maxRatingCount) * 100}%"></div></div>
              <span style="text-align:right;font-family:var(--font-mono)">${v}</span>
            </div>`
          )
          .join("")}
      </div>

      <div class="panel">
        <h3 style="margin:0 0 12px;font-size:14.5px;">Yield by Idea Generator</h3>
        ${
          Object.keys(genStats).length
            ? `<table class="data-table">
                <thead><tr><th>Generator</th><th>Runs</th><th>R3+</th></tr></thead>
                <tbody>
                  ${Object.entries(genStats)
                    .map(([g, st]) => `<tr><td>${escapeHtml(g)}</td><td>${st.total}</td><td><strong>${st.r3plus}</strong></td></tr>`)
                    .join("")}
                </tbody>
              </table>`
            : `<p style="color:var(--text-muted);margin:0;">No completed explorations yet.</p>`
        }
      </div>
    </div>

    <div class="panel">
      <h3 style="margin:0 0 12px;font-size:14.5px;">Research Backlog (${tasks.length})</h3>
      ${
        tasks.length
          ? `<table class="data-table">
              <thead><tr><th>ID</th><th>Title</th><th>Generator</th><th>Stage</th><th>Epoch</th><th>Provenance</th><th>Status</th></tr></thead>
              <tbody>
                ${tasks
                  .slice()
                  .reverse()
                  .map(
                    (t) => `<tr>
                      <td><code>${escapeHtml(t.id)}</code></td>
                      <td>${escapeHtml(t.title)}</td>
                      <td><span class="pill pill-accent">${escapeHtml(t.generator)}</span></td>
                      <td>${escapeHtml(t.stage)}</td>
                      <td><code>${escapeHtml(t.skill_epoch || "V0")}</code></td>
                      <td>${escapeHtml(t.provenance || "—")}</td>
                      <td>${statusPill(t.status)}</td>
                    </tr>`
                  )
                  .join("")}
              </tbody>
            </table>`
          : `<p style="color:var(--text-muted);margin:0;">Backlog is empty. Click <strong>+ Queue Exploration</strong> or click a cell on the Research Map.</p>`
      }
    </div>
  `;

  document.getElementById("metrics-new-task")?.addEventListener("click", () => openNewTaskModal());
}

/* ==================== GLOBAL WIRING ==================== */

function updateTabButtons() {
  document.querySelectorAll("#nav-tabs .tab").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-tab") === state.tab);
  });
}

document.querySelectorAll("#nav-tabs .tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.tab = btn.getAttribute("data-tab");
    updateTabButtons();
    render();
  });
});

document.getElementById("blinded-toggle").addEventListener("change", (e) => {
  state.blinded = e.target.checked;
  render();
});

document.getElementById("demo-toggle").addEventListener("change", (e) => {
  state.demoMode = e.target.checked;
  state.selectedId = null;
  state.lastRevealedReview = null;
  render();
});

document.getElementById("refresh-btn").addEventListener("click", async () => {
  state.artifactsCache = {};
  await fetchState();
  showToast("Workspace state refreshed");
});

document.getElementById("close-task-modal").addEventListener("click", closeNewTaskModal);
document.getElementById("cancel-task-modal").addEventListener("click", closeNewTaskModal);
document.getElementById("task-modal-backdrop").addEventListener("click", (e) => {
  if (e.target.id === "task-modal-backdrop") closeNewTaskModal();
});

document.getElementById("new-task-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.demoMode) {
    showToast("Disable Preview Mode to create real exploration workspaces.");
    return;
  }
  const fd = new FormData(e.target);
  const payload = {
    title: String(fd.get("title") || "").trim(),
    generator: String(fd.get("generator") || "Simplification"),
    stage: String(fd.get("stage") || "E1"),
    level: String(fd.get("level") || "L2"),
    population: String(fd.get("population") || "B-distilled"),
    matrix_cell: String(fd.get("matrix_cell") || "").trim() || null,
    notes: String(fd.get("notes") || "").trim(),
    provenance: "human",
  };
  const res = await fetch("/api/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const out = await res.json();
  if (!res.ok) {
    showToast(`Error: ${out.error}`);
    return;
  }
  closeNewTaskModal();
  showToast(`Created exploration ${out.id}`);
  await fetchState();
});

fetchState().catch((err) => {
  $main.innerHTML = `<div class="empty-state"><h3>Failed to connect to dashboard server</h3><p>${escapeHtml(err.message)}</p></div>`;
});
