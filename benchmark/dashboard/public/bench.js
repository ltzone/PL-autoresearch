import { escapeHtml as esc } from "/markdown.js";

const base = "/api/bench/cases";
let current;
async function api(url, body) {
  const res = await fetch(url, body ? {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)
  } : {});
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;

export async function renderBench(main, demo, toast, draft) {
  main.innerHTML = '<div class="bench"></div>';
  const root = main.firstChild;
  if (demo) {
    root.innerHTML = '<div class="empty-state"><h3>Replay Lab is private</h3>Turn off sample preview to work with frozen cases.</div>';
    return;
  }
  const $ = q => root.querySelector(q);
  const safe = fn => async e => {
    try { await fn(e); } catch (err) { toast(err.message); }
  };
  let data;
  try { data = await api(base); } catch (err) { root.textContent = err.message; return; }
  const {cases, reviewers, epochs} = data;
  current = cases.find(c => c.id === current)?.id ?? cases[0]?.id;
  root.innerHTML = `
    <div class="section-bar">
      <div><h2 class="section-title">Replay Lab</h2>
      <div class="section-sub">${cases.length} frozen cases　·　${cases.reduce((n,c)=>n+c.replies,0)} responses　·　${reviewers} reviewer codes</div></div>
      <div class="filter-row">
        <input type="file" multiple hidden accept=".json" id="returns">
        <button class="btn" id="import">Import responses</button>
        <button class="btn btn-primary" id="new">+ New case</button>
      </div>
    </div>
    <div role="status" id="import-result"></div>
    <div class="bench-layout">
      <div><input class="input-sm" type="search" placeholder="Find a case…" aria-label="Find a case">
        <div class="case-list">${cases.map(c=>`<button data-case="${esc(c.id)}"><small>${esc(c.digest.slice(0,8))}　·　${c.replies} replies</small>${esc(c.title)}</button>`).join("") ||
          '<p>Capture the question and the exact material available just before the expert responds. A pasted exchange works without a project or a model connection.</p>'}</div>
      </div>
      <div class="panel" id="case-panel"></div>
    </div>`;
  const panel = $("#case-panel");
  function highlight(key) {
    root.querySelectorAll("[data-case]").forEach(b=>b.classList.toggle("chosen",b.dataset.case===key));
  }
  function editor(seed = {}) {
    highlight(null);
    panel.innerHTML = `<form class="form-stack">
      <h3>Freeze a decision point</h3>
      <p>Only the question and context below go to reviewers. Remove identifying details, later results and the target reply before freezing.</p>
      <label class="field"><span>Research question</span><input required maxlength="300" name="title" value="${esc(seed.title)}"></label>
      <label class="field"><span>Context shown verbatim · Unicode or plain text</span>
      <textarea required maxlength="500000" rows="13" name="context" placeholder="Paste the relevant definitions, earlier exchange and latest model response…">${esc(seed.context)}</textarea></label>
      <label class="field"><span>Previous decision point · private link only</span><select name="parent_id">${option("","Independent case")}${cases.map(c=>option(c.id,c.title)).join("")}</select></label>
      <label class="field"><span>Private source note · optional</span><input name="source" maxlength="500" placeholder="Session alias, turn, model, original prompt version…"></label>
      <div class="filter-row"><button class="btn btn-accent">Freeze case</button>
      <small>Saved locally. Nothing is shared automatically.</small></div>
    </form>`;
    if (seed.parent_id) $("form").elements.parent_id.value = seed.parent_id;
    $("form").onsubmit = safe(async e=>{
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.currentTarget));
      const created = await api(base,{...body,task_id:seed.task_id});
      current = created.id;
      if (root.isConnected) await renderBench(main,false,toast);
    });
  }
  let revision=0;
  async function open(key) {
    const request = ++revision;
    const c = await api(base+"/"+key);
    if (request !== revision || !root.isConnected) return;
    current=key;
    highlight(key);
    panel.innerHTML = `<small>FROZEN　·　${esc(c.digest.slice(0,12))}　·　${esc(new Date(c.created_at).toLocaleString())}</small>
      <h3>${esc(c.title)}</h3>
      <p>${esc([c.task_id,c.source].filter(Boolean).join(" · "))}</p>
      <div class="filter-row">
        <a class="btn btn-accent" target="_blank" rel="noopener" href="${base}/${key}/review">Respond locally ↗</a>
        <a class="btn" href="${base}/${key}/offline" download>Download offline review</a>
        <button class="btn btn-ghost" id="next">+ Next checkpoint</button>
        ${c.parent_id?'<button class="btn btn-ghost" id="parent">← Previous checkpoint</button>':""}
      </div>
      <details><summary>Read frozen context</summary><pre>${esc(c.context)}</pre></details>
      <div id="playback"></div>`;
    $("#next").onclick=()=>editor({parent_id:c.id,title:c.title});
    if ($("#parent")) $("#parent").onclick=safe(()=>open(c.parent_id));
    const play = $("#playback");
    if (!c.replies.length) {
      play.innerHTML = '<h3>Awaiting responses</h3><p>Send the offline HTML file to each reviewer. They can open it without installing anything and return a JSON file. Import those files above, or refresh after a local review.</p>';
      return;
    }
    play.innerHTML = `<h3>Responses</h3>
      <select class="select-sm" aria-label="Response" id="reply">${c.replies.map((r,i)=>option(i,`${r.reviewer} · ${r.exposure} · ${r.decision} · ${new Date(r.received_at).toLocaleString()}`)).join("")}</select>
      <div id="trace"></div>`;
    function trace() {
      const r=c.replies[Number($("#reply").value)];
      $("#trace").innerHTML = `<p>${esc(r.channel)} · ${(r.active_ms/1000).toFixed(1)} s foreground · ${esc(r.rating||"Unrated")}</p>
        ${r.exposure!=="fresh"?"<p>Prior exposure reported. Keep separate from first encounters.</p>":""}
        <div class="prefix"><strong>Messages available to model</strong>
        <div id="cuts" class="filter-row">${Array.from({length:r.steps.length+1},(_,i)=>`<button class="btn btn-sm" data-cut="${i}">${i===0?"None":i===r.steps.length?"All ("+i+")":"First "+i}</button>`).join("")}</div>
        <pre id="included"></pre>
        <div class="filter-row"><select aria-label="Replay skill epoch" class="select-sm" id="epoch">${option("","Pin a skill epoch…")}${epochs.map(e=>option(e,e)).join("")}</select>
        <button disabled class="btn btn-primary" id="export">Download model input</button></div>
        ${epochs.length?"":"<p>Freeze a snapshot in Skill Evolution to enable export.</p>"}</div>
        <details><summary>Curator only · complete trace and evaluation</summary>
        ${r.steps.map(s=>`<small>+${(s.at_ms/1000).toFixed(1)} s · ${esc(s.kind)}</small><pre>${esc(s.text)}</pre>`).join("")}
        <p>${esc(r.rationale)}</p></details>`;
      let count=0;
      function cut(n) {
        count=n;
        play.querySelectorAll("[data-cut]").forEach(b=>b.classList.toggle("btn-accent",Number(b.dataset.cut)===n));
        $("#included").textContent = n ? r.steps.slice(0,n).map(s=>s.text).join("\n\n") : "Question and frozen context only.";
      }
      play.querySelectorAll("[data-cut]").forEach(b=>b.onclick=()=>cut(Number(b.dataset.cut)));
      cut(0);
      $("#epoch").onchange=()=>$("#export").disabled=!$("#epoch").value;
      $("#export").onclick=safe(async()=>{
        const query=new URLSearchParams({reply:r.id,count,epoch:$("#epoch").value});
        const input=await api(base+"/"+key+"/input?"+query);
        const a=document.createElement("a");
        a.href=URL.createObjectURL(new Blob([JSON.stringify(input,null,2)],{type:"application/json"}));
        a.download="model-input.json";
        a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),15000);
      });
    }
    $("#reply").onchange=trace;
    trace();
  }
  $("#new").onclick=()=>{revision++; editor();};
  root.querySelectorAll("[data-case]").forEach(b=>b.onclick=safe(()=>open(b.dataset.case)));
  $('input[type="search"]').oninput=e=>{
    for (const b of root.querySelectorAll("[data-case]")) b.hidden=!b.textContent.toLowerCase().includes(e.target.value.toLowerCase());
  };
  $("#import").onclick=()=>$("#returns").click();
  $("#returns").onchange=safe(async e=>{
    const messages=[];
    for (const file of Array.from(e.target.files)) {
      try {
        const out=await api("/api/bench/responses", JSON.parse(await file.text()));
        messages.push(file.name+" · "+(out.duplicate?"already saved":"imported"));
      } catch (err) {messages.push(file.name+" · "+err.message);}
    }
    if (!root.isConnected) return;
    await renderBench(main,false,toast);
    const status=main.querySelector("#import-result");
    if (status) status.textContent=messages.join("\n");
  });
  if (draft || !current) editor(draft);
  else await safe(()=>open(current))();
}
