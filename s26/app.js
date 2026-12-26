"use strict";
/* ---------- student ---------- */
function student(el, db, preset) {
  let code, myId, uid = preset ? preset.uid : null, S, offs = [], shown = "", watching = "", draft = {}, saved = {}, chain = Promise.resolve();
  let scores = {};
  const SAVED = "Saved. You can change it until the question closes.";
  const recall = () => { try { return JSON.parse(store.get("score-" + code)) || {}; } catch { return {}; } };
  const leave = () => { offs.forEach(f => f()); offs = []; shown = watching = ""; S = null; draft = {}; saved = {}; scores = {}; };
  const Q = id => S.phase === "form" ? S.form[id] : S.q;
  function joinForm(msg) {
    const c = (location.hash.match(/^#join-(\d+)/) || [])[1] || "";
    el.innerHTML = phone("", "<h1>Join your class</h1>", `<form class="stackv">${msg ? `<p role="alert"><b>${esc(msg)}</b></p>` : ""}
      <label for="j-code">Session code<input id="j-code" inputmode="numeric" autocomplete="off" maxlength="5" required value="${esc(c)}"></label>
      <label for="j-id">Class ID<input id="j-id" autocomplete="off" autocapitalize="characters" maxlength="40" required value="${esc(store.get("id") || "")}"><small>${esc(CFG.idHint || "Enter the class ID your instructor gave you.")}</small></label>
      <button class="go">Join</button>${preset ? "" : '<p style="text-align:center"><a href="#teach" class="soft">Instructor sign-in</a></p>'}</form>`);
    $("form", el).onsubmit = async e => {
      e.preventDefault(); const b = $("button", el); b.disabled = true;
      try { await join($("#j-code", el).value.trim(), $("#j-id", el).value.trim()); } catch (x) { joinForm(/permission|network|firebase/i.test(x.message || "") ? "Could not join. Check your connection and try again." : x.message || "Could not join. Try again."); }
    };
  }
  async function join(c, id) {
    if (!/^\d{5}$/.test(c)) throw new Error("The session code has 5 digits.");
    id = canon(id); if (!id) throw new Error("Enter your class ID.");
    if (!preset) { await db.guest(); uid = db.uid; }
    const s = await db.get("sessions/" + c);
    if (!s) throw new Error("No session has that code. Check the screen and try again.");
    if (s.phase === "ended" && !s.next) throw new Error("That session has ended.");
    if (s.phase !== "ended") {
      try { await db.set(`claims/${c}/${id}`, uid); }
      catch { throw new Error("That class ID isn’t on the class list, or it is already in use on another device. Check it, or tell your instructor."); }
      await db.set(`players/${c}/${uid}`, { id, at: db.stamp() });
    }
    leave(); code = c; myId = id; store.set("id", id); if (!preset) history.replaceState(null, "", "#join-" + c);
    offs.push(db.on("sessions/" + c, v => { S = v; draw(); }));
  }
  const phone = (right, top, sheet) => `<div class="ph"><div class="sky hd"><div class="row" style="justify-content:space-between">${brandRow(24)}${right}</div><div>${top}</div></div><div class="sheet stackv">${sheet}</div></div>`;
  const calm = (top, last) => `<div class="ph sky">${brandRow(24)}<div class="mid">${top}</div><p class="last">${last}</p></div>`;
  const say = m => { const s = $("[data-saved]", el); if (s) s.textContent = m; };
  function send(id) {
    const c = code, v = enc(Q(id), draft[id]); if (v === undefined) { toast(is(Q(id), "num") ? "Enter a number." : "Enter an answer first."); return; }
    say("Saving…");
    chain = chain.catch(() => {}).then(() => db.set(`answers/${c}/${id}/${uid}`, { v, at: db.stamp() })).then(() => { if (c === code) { saved[id] = v; if (S.qid === id) say(SAVED); } }).catch(e => { say(saved[id] != null ? "Not saved. Your earlier answer still counts." : "Not saved. Try again."); oops(e); });
  }
  async function submitAll(b) {
    const ids = Object.keys(S.form), full = ids.filter(id => enc(S.form[id], draft[id]) !== undefined), c = code;
    if (!full.length) return toast("Answer at least one question first.");
    b.disabled = true; say("Sending…");
    try { for (const id of full) { const v = enc(S.form[id], draft[id]); await db.set(`answers/${c}/${id}/${uid}`, { v, at: db.stamp() }); saved[id] = v; } say(`Submitted ${full.length} of ${ids.length} answers. You can change them and submit again until your instructor closes this.`); b.textContent = "Submit again"; }
    catch (e) { say("Not everything was saved. Try again."); oops(e); }
    b.disabled = false;
  }
  function paint(id, focus) { const f = el.querySelector(`[data-f="${id}"]`); if (!f) return; f.innerHTML = field(Q(id), draft[id], S.phase === "open"); if (focus) f.querySelector(`[data-pick="${focus}"]`)?.focus({ preventScroll: true }); }
  async function drawForm() {
    const c = code, ids = Object.keys(S.form).sort((x, y) => x.slice(1) - y.slice(1)); el.innerHTML = "<p>Loading…</p>";
    await Promise.all(ids.map(async id => { const x = await db.get(`answers/${c}/${id}/${uid}`).catch(() => null); if (x) { saved[id] = x.v; draft[id] ??= dec(S.form[id], x.v); } }));
    if (c !== code || !S || S.phase !== "form") return;
    const any = Object.keys(saved).length;
    el.innerHTML = phone("", `<h1 class="${fit(S.title)}">${esc(S.title)}</h1>`, `${ids.map((id, i) => `<section class="qed"><span class="soft">Question ${i + 1} of ${ids.length}</span>${title(S.form[id])}<div class="stackv" data-f="${id}">${field(S.form[id], draft[id])}</div></section>`).join("")}<button class="go" data-all>${any ? "Submit again" : "Submit"}</button><p data-saved role="status">${any ? `Submitted ${any} of ${ids.length} answers.` : ""}</p>`);
  }
  function draw() {
    if (!S) { el.innerHTML = calm("<h1>Session closed</h1><p>This session was removed.</p>", ""); return; }
    if (S.next && S.phase === "ended") { const n = S.next, id = myId; if (shown === "next" + n) return; shown = "next" + n; join(n, id).catch(() => { leave(); if (!preset) { history.replaceState(null, "", "#join-" + n); joinForm("The next activity has started. Join again."); } }); return; }
    const p = S.phase, id = S.qid;
    if (id && watching !== id && p !== "form") {
      watching = id; let first = true; const c = code;
      offs.push(db.on(`answers/${c}/${id}/${uid}`, x => { if (c !== code || !x) { first = false; return; } saved[id] = x.v; if (first && watching === id) { draft[id] ??= dec(S.q, x.v); shown = ""; draw(); } first = false; }));
    }
    const key = [p, id, p === "open" ? S.endsAt : "", p === "shown" || p === "revealed" ? JSON.stringify([S.counts, saved[id]]) : ""].join("|");
    if (key === shown) return; const was = shown; shown = key;
    const q = S.q, mine = q ? saved[id] : null;
    if (p === "form") { if (!was.startsWith("form")) drawForm(); return; }
    if (p === "lobby") el.innerHTML = calm(`<h1>You’re in</h1><p><i>${esc(S.title)}</i></p>`, "Keep this page open. The first question will appear here.");
    else if (p === "ended") {
      const all = Object.values({ ...recall(), ...scores }), good = all.filter(Boolean).length;
      el.innerHTML = calm(`<h1>${S.form ? "Thank you" : "Quiz finished"}</h1>${all.length ? `<p>You got ${good} of ${all.length} right.</p>` : S.form ? "<p>This exit ticket is closed.</p>" : "<p>Thanks for taking part.</p>"}`, `${all.length ? "Your score counts the questions you answered on this device. " : ""}Keep this page open. If your instructor starts another activity today, it will appear here.`);
    } else {
      const clock = p === "open" && S.endsAt ? `<span class="clock" data-ends="${S.endsAt}"></span>` : "", top = `<p class="soft">Question ${S.n} of ${S.total}</p><h1 class="${fit(q.prompt)}">${md(q.prompt)}</h1>`;
      if (p === "open") {
        if (was.startsWith("open|" + id + "|")) { const t = $("[data-ends]", el); if (t && S.endsAt) { t.dataset.ends = S.endsAt; return; } }
        el.innerHTML = phone(clock, top, `<div class="stackv" data-f="${id}">${field(q, draft[id], true)}</div><p data-saved role="status" class="soft">${mine != null ? SAVED : ""}</p>`);
      } else {
        const full = { ...q, ...(S.key || {}) }, sc = p === "revealed" && scorable(full), ok = sc ? right(full, mine) : null;
        if (ok != null) { scores[id] = ok; store.set("score-" + code, JSON.stringify({ ...recall(), ...scores })); }
        el.innerHTML = phone(clock, top, `${p === "closed" ? '<p class="verdict">Question closed</p>' : sc ? `<p class="verdict">${ok == null ? "No answer saved" : ok ? "Correct" : "Not quite"}</p>` : ""}${mine != null ? `<p class="soft">Your answer: ${esc(sayValue(q, mine))}</p>` : sc ? "" : '<p class="soft">No answer saved.</p>'}${show(q, { mine: dec(q, mine), counts: p === "closed" ? null : S.counts, key: p === "revealed" ? S.key : null, bare: true })}`);
      }
    }
  }
  const idOf = t => t.closest("[data-f]")?.dataset.f, can = () => S && (S.phase === "open" || S.phase === "form");
  el.addEventListener("click", e => {
    if (!can()) return; const all = e.target.closest("[data-all]"); if (all) return void submitAll(all);
    const id = idOf(e.target); if (!id) return; if (e.target.closest("[data-send]")) return send(id);
    const b = e.target.closest("[data-pick]"); if (!b) return; const q = Q(id), k = b.dataset.pick, v = draft[id];
    if (is(q, "cb")) { const L = [...(v || [])], i = k === "o" ? L.findIndex(x => typeof x === "string") : L.indexOf(+k); if (i >= 0) L.splice(i, 1); else L.push(k === "o" ? "" : +k); draft[id] = L; }
    else if (is(q, "grid", "cbgrid")) { const [r, c] = k.split(",").map(Number), L = [...(v || q.rows.map(() => null))]; if (is(q, "grid")) L[r] = L[r] === c ? null : c; else { const x = [...(L[r] || [])], i = x.indexOf(c); if (i >= 0) x.splice(i, 1); else x.push(c); L[r] = x; } draft[id] = L; }
    else draft[id] = k === "o" ? (typeof v === "string" ? v : "") : +k;
    paint(id, k); if (k === "o") el.querySelector(`[data-f="${id}"] [data-txt=o]`)?.focus();
    if (S.phase === "open") { if (is(q, "mc", "line", "scale", "rating") && k !== "o") send(id); else say("Not saved yet."); }
  });
  el.addEventListener("input", e => {
    if (!can()) return; const id = idOf(e.target); if (!id) return; const q = Q(id), t = e.target;
    if (t.matches("[data-sel]")) { draft[id] = t.value === "" ? null : +t.value; if (S.phase === "open" && t.value !== "") send(id); return; }
    const k = t.dataset.txt; if (!k) return;
    if (k === "o" && is(q, "cb")) draft[id] = [...draft[id].filter(x => typeof x !== "string"), t.value];
    else if (k[0] === "w") { const L = [...(draft[id] || [])]; for (let i = 0; i < (q.max || 3); i++) L[i] ??= ""; L[+k.slice(1)] = t.value; draft[id] = L; }
    else draft[id] = t.value;
    if (S.phase === "open") say("Not saved yet.");
  });
  el.addEventListener("keydown", e => { if (e.key === "Enter" && S?.phase === "open" && e.target.matches("input[data-txt]")) { e.preventDefault(); send(idOf(e.target)); } });
  if (preset) return { join, reset: leave, at: () => S ? code : null };
  joinForm();
}

/* ---------- instructor ---------- */
const blank = () => ({ type: "mc", prompt: "", code: "", options: ["", ""], secs: 60, why: "" });
/* Fills in what a type needs, so a change of type never leaves a gap */
function fill(q) {
  if (is(q, "mc", "cb", "dd")) q.options = q.options?.length ? q.options : ["", ""];
  if (is(q, "cb")) q.a = [].concat(q.a ?? []).filter(Number.isInteger); else if (is(q, "text")) q.a = [].concat(q.a ?? []).filter(x => typeof x === "string"); else if (Array.isArray(q.a)) q.a = is(q, "mc", "dd") && Number.isInteger(q.a[0]) ? q.a[0] : null;
  if (is(q, "line")) q.a ??= 1;
  if (is(q, "scale")) { q.min ??= 1; q.max = Math.min(10, Math.max(2, q.max || 5)); q.low ??= ""; q.high ??= ""; }
  if (is(q, "rating")) q.max = Math.min(10, Math.max(3, q.max || 5));
  if (is(q, "cloud")) q.max = Math.min(5, Math.max(1, q.max || 3));
  if (is(q, "grid", "cbgrid")) { q.rows = q.rows?.length ? q.rows : ["", ""]; q.cols = q.cols?.length ? q.cols : ["", ""]; }
  return q;
}
function check(set) {
  if (!set.title?.trim()) return "Give it a title.";
  if (!Array.isArray(set.qs) || !set.qs.length) return "Add at least one question.";
  for (const [i, q] of set.qs.entries()) {
    const at = `Question ${i + 1}: `;
    if (!TYPES[q.type]) return at + "unknown type.";
    if (!String(q.prompt || "").trim()) return at + "write the question.";
    if (is(q, "mc", "cb", "dd")) {
      if (!Array.isArray(q.options) || q.options.filter(s => String(s).trim()).length < 2 || q.options.length > 26) return at + "give 2 to 26 choices.";
      if ([].concat(q.a ?? []).some(x => !Number.isInteger(x) || x < 0 || x >= q.options.length)) return at + "the correct choice doesn’t exist.";
    }
    if (is(q, "line") && !(String(q.code || "").trim() && Number.isInteger(q.a) && q.a >= 0 && q.a <= lines(q).length)) return at + "add code, and a line number that exists (0 means no error).";
    if (is(q, "text") && q.a != null && !Array.isArray(q.a)) return at + "accepted answers must be a list.";
    if (is(q, "grid", "cbgrid") && !(q.rows?.length && q.cols?.length >= 2 && [...q.rows, ...q.cols].every(s => String(s).trim()))) return at + "give at least one row and two columns.";
  }
  return "";
}
function teacher(el, db, hooks = {}) {
  const T = hooks.state || { view: "home" }; let offs = [], S, priv, players = {}, answers = {}, claims = {}, closing = false;
  const clear = () => { offs.forEach(f => f()); offs = []; };
  const go = v => { Object.assign(T, v); clear(); document.body.classList.toggle("bare", !DEMO && T.view === "live"); scrollTo(0, 0); ({ home, edit, live, results, list, grades })[T.view](); };
  const dayName = t => new Date(t).toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  function home() {
    let sets, idx, drew = false;
    const draw = () => {
      if (sets === undefined || idx === undefined) return; drew = true;
      const days = {}; Object.entries(idx || {}).sort((a, b) => b[1].created - a[1].created).forEach(([c, s]) => (days[dayName(s.created)] ??= []).push([c, s]));
      el.innerHTML = `<div class="stackv" style="gap:32px"><div class="sky band"><div><h1>Your activities</h1><p>${new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p></div><div class="row"><button data-act="list">Class list</button><button data-act="grades">Gradebook</button>${DEMO ? "" : '<button class="quiet" data-act="out">Sign out</button>'}</div></div>
      <div>${Object.entries(sets || {}).map(([id, s]) => `<div class="set"><div><h2>${esc(s.title)}</h2><span class="soft">${s.kind === "ticket" ? "Exit ticket" : "Live quiz"} · ${(s.qs || []).length} questions</span></div><div class="row"><button class="go" data-act="start" data-id="${esc(id)}">Start in class</button><button data-act="edit" data-id="${esc(id)}">Edit</button><button data-act="clone" data-id="${esc(id)}">Copy</button></div></div>`).join("") || "<p>Nothing here yet.</p>"}
      <div class="row" style="margin-top:16px"><button data-act="new">New quiz</button><button data-act="newticket">New exit ticket</button>${!sets && window.STARTER_QUIZZES ? '<button data-act="starter">Add the starter activities</button>' : ""}</div></div>
      ${Object.keys(days).length ? `<div><h1 style="font-size:38px">Responses by class</h1>${Object.entries(days).map(([d, L]) => `<section style="margin-top:20px"><h2>${esc(d)}</h2>${L.map(([c, s]) => `<div class="set"><div><b>${esc(s.title)}</b><br><span class="soft">${s.kind === "ticket" ? "Exit ticket" : "Live quiz"}, ${new Date(s.created).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span></div><div class="row"><button data-act="results" data-id="${esc(c)}">View responses</button><button class="quiet" data-act="resume" data-id="${esc(c)}">Reopen screen</button></div></div>`).join("")}</section>`).join("")}</div>` : ""}</div>`;
      T.sets = sets; T.idx = idx;
    };
    if (!drew) el.innerHTML = "<p>Loading…</p>";
    offs.push(db.on("library", v => { sets = v; draw(); }), db.on("index", v => { idx = v; draw(); }));
  }
  const pub = ({ a, tol, why, secs, skip, ...q }) => q;
  async function start(id) {
    const set = T.sets[id], bad = check(set), kind = set.kind === "ticket" ? "ticket" : "quiz"; if (bad) return toast(bad);
    let code; do code = String(10000 + Math.floor(Math.random() * 90000)); while (await db.get("sessions/" + code));
    const created = db.now(), prev = Object.entries(T.idx || {}).filter(([c, s]) => dayName(s.created) === dayName(created)).sort((a, b) => b[1].created - a[1].created)[0];
    await db.set("private/" + code, { title: set.title, kind, qs: set.qs });
    await db.set("index/" + code, { title: set.title, kind, created });
    await db.set("sessions/" + code, { title: set.title, total: set.qs.length, endsAt: 0, ...(kind === "ticket" ? { phase: "form", n: set.qs.length, form: Object.fromEntries(set.qs.map((q, i) => ["q" + (i + 1), pub(q)])) } : { phase: "lobby", n: 0 }) });
    /* phones still on today's previous activity move to this one by themselves */
    if (prev) { const o = await db.get("sessions/" + prev[0]); if (o) await db.set("sessions/" + prev[0], { ...o, phase: "ended", endsAt: 0, next: code }); }
    go({ view: "live", code }); hooks.started && hooks.started(code, !!prev);
  }
  /* --- editor --- */
  function readDraft() {
    const val = (i, n) => { const x = $(`#q${i}-${n}`, el); return x ? x.type === "checkbox" ? x.checked : x.value : undefined; }, list = s => s.split("\n").map(x => x.trim()).filter(Boolean), num = s => s.trim() === "" ? null : Number(s);
    T.draft.title = $("#e-title", el).value; T.draft.kind = $("#e-kind", el).value;
    T.draft.qs = T.draft.qs.map((old, i) => {
      const q = { ...old, type: val(i, "type"), prompt: val(i, "prompt").trim(), why: (val(i, "why") ?? old.why ?? "").trim() }, set = (n, f = x => x) => { const v = val(i, n); if (v !== undefined) q[n] = f(v); };
      set("code", s => s.replace(/\s+$/, "")); set("secs", s => Math.max(0, Math.round(Number(s) || 0))); set("other"); set("low"); set("high"); set("rows", list); set("cols", list); set("min", Number); set("max", Number); set("tol", s => Number(s) || 0);
      const o = val(i, "options"); if (o !== undefined) { const ls = list(o), st = ls.map((s, j) => s.startsWith("*") ? j : -1).filter(j => j >= 0); q.options = ls.map(s => s.replace(/^\*\s*/, "")); q.a = is(old, "cb") ? st : st[0] ?? null; }
      const x = val(i, "a"); if (x !== undefined) q.a = is(old, "text") ? list(x) : num(x);
      if (q.type !== old.type && !(is(q, "mc", "cb", "dd") && is(old, "mc", "cb", "dd"))) q.a = null;
      return fill(q);
    });
  }
  function edit() {
    const d = T.draft, tk = d.kind === "ticket"; d.qs.forEach(fill);
    const fld = (i, n, label, v, hint = "", area = 0) => `<label for="q${i}-${n}">${label}${area ? `<textarea id="q${i}-${n}" rows="${area}" ${n === "code" ? 'class="mono" spellcheck="false"' : ""}>${esc(v)}</textarea>` : `<input id="q${i}-${n}" value="${esc(v)}" inputmode="${/^(low|high)$/.test(n) ? "text" : "decimal"}">`}${hint ? `<small>${hint}</small>` : ""}</label>`;
    const extra = (q, i) => is(q, "mc", "cb", "dd") ? fld(i, "options", "Choices", q.options.map((o, j) => ([].concat(q.a ?? []).includes(j) ? "* " : "") + o).join("\n"), `One per line. Put * before ${is(q, "cb") ? "each correct one" : "the correct one"}. With no *, it is an unscored poll.`, 4) + (is(q, "dd") ? "" : `<label style="display:flex;gap:10px;align-items:center"><input type="checkbox" id="q${i}-other" ${q.other ? "checked" : ""} style="width:22px;min-height:22px;flex:none">Let students write in “Other”</label>`)
      : is(q, "text") ? fld(i, "a", "Accepted answers (optional)", (q.a || []).join("\n"), "One per line. Capital letters and final punctuation don’t matter. Leave empty for no scoring.", 2)
      : is(q, "num") ? `<div class="two">${fld(i, "a", "Correct number (optional)", q.a)}${fld(i, "tol", "Accept within ±", q.tol || 0)}</div>`
      : is(q, "line") ? fld(i, "a", "Line with the error", q.a, "0 means the code has no error")
      : is(q, "scale") ? `<div class="two"><label for="q${i}-min">Starts at<select id="q${i}-min">${[0, 1].map(n => `<option ${q.min === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>${fld(i, "max", "Ends at (2 to 10)", q.max)}${fld(i, "low", "Low label", q.low)}${fld(i, "high", "High label", q.high)}</div>`
      : is(q, "rating") ? fld(i, "max", "Number of stars (3 to 10)", q.max) : is(q, "cloud") ? fld(i, "max", "Words per student (1 to 5)", q.max)
      : is(q, "grid", "cbgrid") ? `<div class="two">${fld(i, "rows", "Rows", q.rows.join("\n"), "One per line", 4)}${fld(i, "cols", "Columns", q.cols.join("\n"), "One per line", 4)}</div>` : "";
    el.innerHTML = `<div class="stackv" style="gap:26px"><div class="row" style="justify-content:space-between"><h1>${tk ? "Edit exit ticket" : "Edit quiz"}</h1><div class="row"><button class="go" data-act="save">Save</button><button data-act="home">Cancel</button></div></div>
      <div class="two"><label for="e-title">Title<input id="e-title" value="${esc(d.title)}"></label><label for="e-kind">How it runs<select id="e-kind" data-type><option value="quiz" ${tk ? "" : "selected"}>Live quiz: you open each question</option><option value="ticket" ${tk ? "selected" : ""}>Exit ticket: all questions at once</option></select></label></div>
      ${d.qs.map((q, i) => `<section class="qed"><div class="row" style="justify-content:space-between"><h2>Question ${i + 1}</h2><div class="row"><button data-act="up" data-i="${i}" ${i ? "" : "disabled"}>Move up</button><button class="quiet" data-act="del" data-i="${i}">Remove</button></div></div>
        <div class="two"><label for="q${i}-type">Type<select id="q${i}-type" data-type>${Object.entries(TYPES).map(([v, t]) => `<option value="${v}" ${v === q.type ? "selected" : ""}>${t}</option>`).join("")}</select></label>${tk ? "" : fld(i, "secs", "Seconds", q.secs ?? 60, "0 means no timer")}</div>
        ${fld(i, "prompt", "Question", q.prompt, "", 2)}${extra(q, i)}
        ${is(q, "mc", "cb", "dd", "text", "para", "num", "line") ? fld(i, "code", is(q, "line") ? "Code" : "Code (optional)", q.code, "", is(q, "line") ? 5 : 2) : ""}
        ${tk ? "" : fld(i, "why", "Explanation shown with the answer (optional)", q.why, "", 2)}</section>`).join("")}
      <div class="row"><button data-act="add">Add question</button></div>
      <details><summary><b>Copy or paste as JSON</b></summary><div class="stackv" style="margin-top:12px"><label for="e-json">JSON<textarea id="e-json" class="mono" rows="10" spellcheck="false">${esc(JSON.stringify({ title: d.title, kind: d.kind, qs: d.qs }, null, 1))}</textarea><small>Use this to back up an activity or to load one written with an AI assistant. Check every answer before class.</small></label><div class="row"><button data-act="json">Load this JSON</button></div></div></details>
      ${d.id ? '<div><button class="quiet" data-act="dropset">Delete this activity</button></div>' : ""}</div>`;
    el.querySelectorAll("[data-type]").forEach(s => s.onchange = () => { const y = scrollY, id = s.id; readDraft(); edit(); scrollTo(0, y); $("#" + id, el).focus({ preventScroll: true }); });
  }
  /* --- class list: names stay in this browser, only IDs go to the database --- */
  const names = { get: () => DEMO ? db.tree.names || [] : JSON.parse(store.get("names") || "[]"), set(v) { if (DEMO) db.tree.names = v; else { store.set("names", JSON.stringify(v)); if (store.get("names") !== JSON.stringify(v)) throw new Error("this browser blocks storage, so names can’t be kept here."); } } };
  const nameOf = () => Object.fromEntries(names.get().map(s => [s.id, s.name]));
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });
  let roster, drawList, redraw;
  function list() {
    el.innerHTML = "<p>Loading…</p>"; roster = undefined;
    drawList = () => {
      const all = names.get().filter(s => roster[s.id]).sort(byName), known = new Set(all.map(s => s.id)), lost = Object.keys(roster).filter(id => !known.has(id));
      el.innerHTML = `<div class="stackv" style="gap:24px"><div class="row noprint" style="justify-content:space-between"><h1>Class list</h1><button data-act="home">Back to activities</button></div>
      <p class="noprint">${Object.keys(roster).length ? "Only these IDs can join. Each ID works on one device per session." : "Until you add students, anyone can join with any ID. Add students to record grades."} Names stay in this browser; only the IDs go to the database. <b>Download the class list and keep it safe:</b> it is the only record of who has which ID.</p>
      ${lost.length ? `<p class="noprint" role="alert"><b>${lost.length} ${lost.length === 1 ? "ID has" : "IDs have"} no name in this browser.</b> Load the class list file you downloaded to restore the names.</p>` : ""}
      ${all.length ? `<div class="row noprint">${DEMO ? "" : '<button class="go" data-act="listcsv">Download class list</button><button data-act="print">Print ID slips</button>'}</div>
      <div class="scroll noprint"><table><thead><tr><th>Name</th><th>Class ID</th><th></th></tr></thead><tbody>${all.map(s => `<tr><td>${esc(s.name)}</td><td class="mono"><b>${esc(fmt(s.id))}</b></td><td><button class="quiet" data-act="unlist" data-id="${esc(s.id)}">Remove</button></td></tr>`).join("")}</tbody></table></div>
      <div class="slips">${all.map(s => `<div><b>${esc(s.name)}</b><br>Page: ${esc(location.host + location.pathname.replace(/index\.html$/, ""))}<br>Your class ID: <b class="mono">${esc(fmt(s.id))}</b><br>Keep it private. It is how your grade is recorded.</div>`).join("")}</div>` : ""}
      <section class="qed noprint"><h2>Add students</h2><label for="l-text">One name per line, or the contents of a file<textarea id="l-text" rows="6" spellcheck="false"></textarea><small>You can use a Canvas gradebook export or a class list downloaded from this page. Students already listed keep their ID.</small></label>
      <label for="l-file">Or choose a CSV file<input id="l-file" type="file" accept=".csv,text/csv,text/plain"></label><div><button class="go" data-act="enlist">Add students and create IDs</button></div></section></div>`;
      $("#l-file", el).onchange = async e => { const f = e.target.files[0]; if (f) $("#l-text", el).value = await f.text(); };
    };
    offs.push(db.on("roster", v => { roster = v || {}; drawList(); }));
  }
  /* --- gradebook: every session that opened a question --- */
  async function grades() {
    el.innerHTML = "<p>Adding up the grades…</p>"; const here = T.view;
    const [idx, ros] = await Promise.all([db.get("index"), db.get("roster")]), out = [];
    for (const [c, s] of Object.entries(idx || {}).sort((a, b) => a[1].created - b[1].created)) {
      const [priv, S, pl, an] = await Promise.all(["private/", "sessions/", "players/", "answers/"].map(p => db.get(p + c)));
      if (priv && S && S.n) out.push({ c, title: s.title, created: s.created, off: !!s.off, g: grade(priv, S, pl, an) });
    }
    if (T.view !== here) return;
    const nm = nameOf(), ids = new Set([...Object.keys(ros || {}), ...out.flatMap(s => Object.keys(s.g.by))]);
    T.book = { out, people: [...ids].map(id => ({ id, name: nm[id] || "ID " + fmt(id) })).sort(byName) }; drawGrades();
  }
  const part = () => { const n = Number(store.get("part") ?? T.part ?? 50); return Math.min(100, Math.max(0, Number.isFinite(n) ? n : 50)); };
  const day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  function book() {
    const { out, people } = T.book, on = out.filter(s => !s.off), w = part() / 100;
    return { on, rows: people.map(p => { const v = on.map(s => ({ joined: !!s.g.by[p.id], pts: points(s.g, s.g.by[p.id], w) })); return { ...p, v, avg: v.length ? Math.round(10 * v.reduce((a, x) => a + x.pts, 0) / v.length) / 10 : 0 }; }) };
  }
  function drawGrades() {
    const { out } = T.book, { on, rows } = book(), canvas = names.get().some(s => s.canvas);
    el.innerHTML = `<div class="stackv" style="gap:22px"><div class="row" style="justify-content:space-between"><h1>Gradebook</h1><button data-act="home">Back to activities</button></div><p><b>This page shows names and grades. Turn the projector off first.</b></p>
    ${out.length ? `<label for="g-part" style="max-width:420px">Percent of each score for answering<input id="g-part" type="number" min="0" max="100" value="${part()}"><small>The rest is for correct answers. A missed activity scores 0. Unscored questions count for answering only.</small></label>
    <fieldset style="border:0;padding:0;margin:0"><legend><b>Activities that count</b></legend>${out.map(s => `<label style="display:flex;gap:10px;align-items:center;font-weight:400;min-height:44px"><input type="checkbox" data-count="${esc(s.c)}" ${s.off ? "" : "checked"} style="width:22px;min-height:22px;flex:none"><span>${esc(s.title)}, ${day(s.created)}</span></label>`).join("")}</fieldset>
    <div class="row">${DEMO ? "" : `<button class="go" data-act="bookcsv">Download grades</button>${canvas ? '<button data-act="canvascsv">Download for Canvas</button>' : ""}`}<button data-act="bookcopy">Copy as CSV</button></div>
    <div class="scroll"><table><thead><tr><th>Name</th><th>Average</th>${on.map(s => `<th>${esc(s.title)}<br><small class="soft">${day(s.created)}</small></th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.name)}</td><td><b>${r.avg}%</b></td>${r.v.map(x => `<td>${x.joined ? x.pts + "%" : "absent"}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "<p>Nothing has been run yet. Grades appear here after your first session.</p>"}</div>`;
    const g = $("#g-part", el); if (g) g.onchange = () => { g.onchange = null; T.part = g.value; store.set("part", g.value); drawGrades(); };
    el.querySelectorAll("[data-count]").forEach(b => b.onchange = async () => { const s = out.find(x => x.c === b.dataset.count); try { await db.set(`index/${s.c}/off`, b.checked ? null : true); s.off = !b.checked; } catch (e) { oops(e); } drawGrades(); });
  }
  const bookCsv = () => { const { on, rows } = book(); return toCsv([["Name", "Class ID", "Average %", ...on.flatMap(s => { const t = `${s.title} ${day(s.created)}`; return [`${t}: score %`, `${t}: answered of ${s.g.asked}`, `${t}: correct of ${s.g.scored}`]; })], ...rows.map(r => [r.name, fmt(r.id), r.avg, ...on.flatMap((s, i) => { const x = s.g.by[r.id]; return [r.v[i].pts, x ? x.answered : "absent", x ? x.good : "absent"]; })])]); };
  const canvasCsv = () => { const { on, rows } = book(), who = Object.fromEntries(names.get().map(s => [s.id, s.canvas])); return toCsv([[...CANVAS, ...on.map(s => `${s.title} ${day(s.created)}`)], ["    Points Possible", "", "", "", "", ...on.map(() => 100)], ...rows.filter(r => who[r.id]).map(r => [...who[r.id], ...r.v.map(x => x.pts)])]); };
  /* --- live --- */
  const pushQ = (phase, more) => { S = { ...S, ...more, phase }; return db.set("sessions/" + T.code, S); };
  const cur = () => priv.qs[S.n - 1], qAns = () => answers[S.qid] || {};
  function openQ(n) {
    const { secs } = priv.qs[n - 1];
    return pushQ("open", { n, qid: "q" + n, q: pub(priv.qs[n - 1]), counts: null, key: null, endsAt: secs ? db.now() + secs * 1000 : 0 });
  }
  const count = () => tally(cur(), qAns(), priv.hide?.[S.qid]);
  const steps = {
    form: () => ["Close exit ticket", () => pushQ("ended", {})],
    lobby: () => ["Open question 1", () => openQ(1)],
    open: () => ["Close question", () => pushQ("closed", { endsAt: 0 })],
    closed: () => [is(S.q, "text", "para", "cloud", "date", "time", "num") ? "Show responses" : "Show votes", () => pushQ("shown", { counts: count() })],
    shown: () => !scorable(cur()) && !cur().why ? steps.revealed() : ["Reveal answer", () => pushQ("revealed", { counts: count(), key: { a: cur().a ?? null, tol: cur().tol || 0, why: cur().why || "" } })],
    revealed: () => S.n < S.total ? [`Open question ${S.n + 1}`, () => openQ(S.n + 1)] : ["Finish quiz", () => pushQ("ended", { endsAt: 0 })],
    ended: () => ["View responses", async () => go({ view: "results" })]
  };
  function watch(draw) {
    S = priv = undefined; players = {}; answers = {}; claims = {}; const c = T.code;
    offs.push(db.on("private/" + c, v => { priv = v; draw(); }), db.on("sessions/" + c, v => { S = v; closing = false; draw(); }), db.on("players/" + c, v => { players = v || {}; draw(true); }), db.on("answers/" + c, v => { answers = v || {}; draw(true); }), db.on("claims/" + c, v => { claims = v || {}; }));
  }
  function live() {
    let shape = "";
    el.innerHTML = "<p>Loading…</p>";
    watch(() => {
      if (!S || !priv) { if (S === null || priv === null) el.innerHTML = `<p>This session no longer exists.</p><p><button data-act="home">Back to activities</button></p>`; return; }
      const p = S.phase, joined = new Set(Object.values(players).map(x => canon(x.id))).size, who = p === "form" || S.form ? Object.values(answers).flatMap(x => Object.keys(x || {})) : S.qid ? Object.keys(qAns()) : [], n = new Set(who.map(u => canon(players[u]?.id))).size, k = p + S.qid + S.endsAt + (p === "shown" || p === "revealed" ? JSON.stringify(S.counts) : "");
      if (k !== shape) {
        shape = k; const url = location.origin + location.pathname + "#join-" + T.code, [label] = steps[p]();
        let qr = ""; if (!DEMO && window.qrcode) { const g = qrcode(0, "M"); g.addData(url); g.make(); qr = `<div class="qr">${g.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}</div>`; }
        const url0 = esc((location.host + location.pathname).replace(/index\.html$/, "")), full = p === "lobby" || p === "form" || p === "ended";
        const btns = `<button class="go" data-act="next">${label}</button>${p === "open" && S.endsAt ? '<button data-act="more">Add 30 seconds</button>' : ""}${p === "closed" || p === "shown" ? '<button data-act="again">Vote again</button>' : ""}${p === "revealed" && S.n < S.total ? '<button data-act="end">Finish early</button>' : ""}${p === "ended" && S.form && !S.next ? '<button data-act="reform">Reopen exit ticket</button>' : ""}<button class="quiet" data-act="home">Activities</button>`;
        const swap = p === "ended" ? "" : '<div data-swap><button class="quiet" data-act="swap" style="padding:0;min-height:32px;font-size:15px">Student changed phones?</button></div>';
        const sub = p === "ended" ? "Thanks, everyone." : DEMO ? (p === "form" ? "Phones already in class move here by themselves. Others use the code." : "Students scan a QR code or type the session code to join.") : p === "form" ? `Your phone should show this now. If not, go to ${url0} and enter the code.` : `Go to ${url0} and enter the code.`;
        el.innerHTML = full ? `<div class="stage"><div class="sky full">${brandRow(32)}<div><h1>${p === "ended" ? (S.form ? "Exit ticket closed" : "Quiz finished") : esc(S.title)}</h1><p class="sub">${sub}</p></div>
          <div class="foot">${p === "ended" ? "" : `<div>Session code<div class="code5">${esc(T.code)}</div></div>`}<div><span data-n></span>${swap}</div><div class="end"><div class="row">${btns}</div>${p === "ended" ? "" : qr}</div></div></div></div>`
          : `<div class="stage split"><div class="sheet2"><div class="sky side"><div><span>Question ${S.n} of ${S.total}</span><h1 class="${fit(S.q.prompt)}">${md(S.q.prompt)}</h1></div><div class="foot">${p === "open" && S.endsAt ? `<div class="clock" data-ends="${S.endsAt}"></div>` : ""}<span data-n></span><span>Code ${esc(T.code)}</span>${swap}</div></div>
          <div class="pane"><div class="stackv" style="gap:28px">${show(S.q, { bare: true, teacher: true, counts: p === "shown" || p === "revealed" ? S.counts : null, key: S.key })}${p === "shown" || p === "revealed" ? written(S.q, qAns()) : ""}</div>
          <div class="stackv">${is(S.q, "text", "para", "cloud") && p === "closed" ? '<p class="soft">The next step puts the written answers on this screen, without names.</p>' : ""}<div class="row">${btns}</div></div></div></div></div>`;
      }
      const c = $("[data-n]", el); if (c) c.textContent = p === "lobby" ? `${joined} joined` : p === "ended" && !S.form ? `${joined} took part` : `${n} of ${joined} ${S.form ? "submitted" : "answered"}`;
    });
    const iv = setInterval(() => { if (S && S.phase === "open" && S.endsAt && !closing && db.now() > S.endsAt + 600) { closing = true; pushQ("closed", { endsAt: 0 }).catch(e => { closing = false; oops(e); }); } }, 300);
    offs.push(() => clearInterval(iv));
  }
  /* --- results --- */
  function table() {
    const g = grade(priv, S, players, answers), nm = nameOf(), ids = new Set([...Object.keys(g.by), ...Object.keys(roster || {})]);
    return { g, qs: priv.qs, rows: [...ids].map(id => ({ id, name: nm[id] || "ID " + fmt(id), r: g.by[id] })).sort(byName) };
  }
  function csv() {
    const { g, qs, rows } = table();
    return toCsv([["Name", "Class ID", "Joined", `Answered of ${g.asked}`, `Correct of ${g.scored}`, ...qs.flatMap((q, i) => [`Q${i + 1} answer`, `Q${i + 1} correct${q.skip ? " (not counted)" : ""}`])],
      ...rows.map(({ id, name, r }) => [name, fmt(id), r ? "yes" : "no", r ? r.answered : 0, r ? r.good : 0, ...qs.flatMap((q, i) => { const v = r ? r.vs[i] : null; return [is(q, "num") ? v : sayValue(q, v), !scorable(q) ? "" : right(q, v) ? 1 : 0]; })])]);
  }
  function results() {
    el.innerHTML = "<p>Loading…</p>"; roster = undefined;
    const draw = redraw = () => {
      if (priv === null) { el.innerHTML = `<p>This session was deleted.</p><p><button data-act="home">Back to activities</button></p>`; return; }
      if (!priv || S === undefined || roster === undefined) return; const { g, qs, rows } = table();
      const tab = T.tab || "sum", made = T.idx?.[T.code]?.created;
      el.innerHTML = `<div class="stackv"><div><h1>${esc(priv.title)}</h1><p class="soft">${made ? esc(dayName(made)) + ". " : ""}${Object.keys(g.by).length} students joined.${g.scored ? ` ${g.scored} scored questions count.` : ""}</p></div>
      <div class="row" role="group" aria-label="View"><button data-act="tab" data-t="sum" aria-pressed="${tab === "sum"}" class="${tab === "sum" ? "on" : ""}">Class summary</button><button data-act="tab" data-t="who" aria-pressed="${tab === "who"}" class="${tab === "who" ? "on" : ""}">By student</button></div>
      <div class="row">${DEMO ? "" : '<button class="go" data-act="csv">Download CSV</button>'}<button data-act="copy">Copy as CSV</button><button data-act="grades">Gradebook</button><button data-act="home">Back to activities</button></div>
      ${tab === "sum" ? qs.slice(0, S ? S.n : qs.length).map((q, i) => { const an = answers["q" + (i + 1)]; return `<section class="qed"><span class="soft">Question ${i + 1} · ${TYPES[q.type]} · ${Object.keys(an || {}).length} answers</span>${show(q, { teacher: true, counts: tally(q, an, priv.hide?.["q" + (i + 1)]), key: { a: q.a, tol: q.tol, why: q.why } }).replaceAll('data-act="hideword"', `data-act="hideword" data-q="q${i + 1}"`)}${written(q, an)}</section>`; }).join("") || "<p>No question was opened.</p>" : `<p><b>This view shows names. Turn the projector off first.</b></p>
      <p class="soft">Bad question? Tap its number to stop counting it. Tap again to count it.</p>
      <div class="scroll"><table class="ans"><thead><tr><th>Name</th><th>${g.scored ? "Correct" : "Answered"}</th>${qs.map((q, i) => `<th><button data-act="skip" data-i="${i}" aria-pressed="${!!q.skip}" style="padding:2px 10px;${q.skip ? "text-decoration:line-through" : ""}">Q${i + 1}</button></th>`).join("")}</tr></thead><tbody>${rows.map(({ name, r }) => `<tr><td>${esc(name)}</td><td><b>${r ? g.scored ? `${r.good} of ${g.scored}` : `${r.answered} of ${g.asked}` : "absent"}</b></td>${qs.map((q, i) => { const v = r ? r.vs[i] : null, ok = right(q, v); return `<td>${v == null ? "–" : (ok == null ? "" : ok ? "✓ " : "✗ ") + esc(sayValue(q, v))}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`}
      <div class="row"><button class="quiet" data-act="wipe">Delete this session and its answers</button></div></div>`;
    };
    watch(draw); offs.push(db.on("roster", v => { roster = v || {}; draw(); }));
  }
  const acts = {
    home: () => go({ view: "home" }), start: b => start(b.dataset.id), out: async () => { await db.logout(); location.reload(); },
    new: () => go({ view: "edit", draft: { title: "", kind: "quiz", qs: [blank()] } }),
    newticket: () => go({ view: "edit", draft: plain(window.STARTER_QUIZZES?.find(s => s.kind === "ticket") || { title: "Exit ticket", kind: "ticket", qs: [blank()] }) }),
    clone: b => { const s = plain(T.sets[b.dataset.id]); go({ view: "edit", draft: { ...s, title: s.title + " (copy)" } }); },
    tab: b => { T.tab = b.dataset.t; redraw(); }, reform: () => pushQ("form", {}),
    hideword: async b => { const id = b.dataset.q || S.qid, h = [...(priv.hide?.[id] || []), b.dataset.w]; await db.set(`private/${T.code}/hide/${id}`, h); if (!b.dataset.q) await pushQ(S.phase, { counts: tally(cur(), qAns(), h) }); },
    edit: b => go({ view: "edit", draft: { ...plain(T.sets[b.dataset.id]), id: b.dataset.id } }),
    starter: async () => { const t = db.now(); for (const [i, s] of window.STARTER_QUIZZES.entries()) await db.set("library/s" + (t + i), s); },
    resume: b => go({ view: "live", code: b.dataset.id }), results: b => go({ view: "results", code: b.dataset.id }),
    add: () => { readDraft(); T.draft.qs.push(blank()); edit(); $(`#q${T.draft.qs.length - 1}-prompt`, el).focus(); },
    del: b => { readDraft(); T.draft.qs.splice(+b.dataset.i, 1); edit(); },
    up: b => { readDraft(); const q = T.draft.qs, i = +b.dataset.i; [q[i - 1], q[i]] = [q[i], q[i - 1]]; edit(); },
    json: () => { let j; try { j = JSON.parse($("#e-json", el).value); } catch { return toast("That is not valid JSON."); } const bad = check(j); if (bad) return toast(bad); T.draft = { ...T.draft, title: j.title, kind: j.kind === "ticket" ? "ticket" : "quiz", qs: j.qs.map(fill) }; edit(); toast("Loaded. Check the answers, then save."); },
    save: async () => { readDraft(); const bad = check(T.draft); if (bad) return toast(bad); const { id, ...d } = T.draft; await db.set("library/" + (id || "s" + db.now()), d); toast("Saved."); go({ view: "home" }); },
    dropset: async b => { if (!sure(b)) return; await db.set("library/" + T.draft.id, null); go({ view: "home" }); },
    next: () => steps[S.phase]()[1](), more: () => pushQ("open", { endsAt: Math.max(S.endsAt, db.now()) + 30000 }),
    again: () => pushQ("open", { counts: null, endsAt: cur().secs ? db.now() + cur().secs * 1000 : 0 }), end: () => pushQ("ended", { endsAt: 0 }),
    csv: () => save(`quiz-${T.code}.csv`, csv()),
    list: () => go({ view: "list" }), grades: () => go({ view: "grades" }),
    enlist: async () => {
      const add = readList($("#l-text", el).value); if (!add.length) return toast("Add at least one name.");
      const all = names.get(), used = new Set([...Object.keys(roster), ...all.map(s => s.id)]), hit = new Set(); let made = 0;
      for (const s of add) {
        let m = all.find(x => !hit.has(x) && (s.id ? x.id === s.id : s.canvas && x.canvas ? x.canvas[1] === s.canvas[1] : x.name.toLowerCase() === s.name.toLowerCase()));
        if (m) { m.name = s.name; if (s.canvas) m.canvas = s.canvas; } else { m = { name: s.name, id: s.id || newId(used), ...(s.canvas ? { canvas: s.canvas } : {}) }; all.push(m); made++; }
        hit.add(m);
      }
      names.set(all); await db.set("roster", { ...roster, ...Object.fromEntries([...hit].map(s => [s.id, true])) }); drawList();
      toast(`${made} added, ${add.length - made} already listed.${DEMO ? "" : " Now download the class list."}`);
    },
    unlist: async b => { if (!sure(b)) return; names.set(names.get().filter(s => s.id !== b.dataset.id)); await db.set("roster/" + b.dataset.id, null); },
    listcsv: () => save("class-list-private.csv", toCsv([["Name", "Class ID", ...CANVAS.map(k => "Canvas " + k)], ...names.get().filter(s => roster[s.id]).sort(byName).map(s => [s.name, fmt(s.id), ...(s.canvas || CANVAS.map(() => ""))])])),
    print: () => print(),
    bookcsv: () => save("grades.csv", bookCsv()), canvascsv: () => save("grades-for-canvas.csv", canvasCsv()),
    bookcopy: async () => { await navigator.clipboard.writeText(bookCsv()); toast("Copied. Paste it into a spreadsheet."); },
    skip: b => db.set(`private/${T.code}/qs/${b.dataset.i}/skip`, priv.qs[b.dataset.i].skip ? null : true),
    swap: () => { const nm = nameOf(), ids = Object.keys(claims).map(id => ({ id, name: nm[id] || "ID " + fmt(id) })).sort(byName); $("[data-swap]", el).innerHTML = ids.length ? `<label for="v-swap">Free this student’s ID<select id="v-swap">${ids.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("")}</select></label><button data-act="free" style="margin-top:8px">Free the ID</button>` : "Nobody has joined yet."; },
    free: async () => { await db.set(`claims/${T.code}/${$("#v-swap", el).value}`, null); $("[data-swap]", el).textContent = "Freed. They can join again on the new phone, and earlier answers still count."; },
    copy: async () => { await navigator.clipboard.writeText(csv()); toast("Copied. Paste it into a spreadsheet."); },
    wipe: async b => { if (!sure(b)) return; const c = T.code; clear(); for (const p of ["answers", "players", "claims", "sessions", "private", "index"]) await db.set(p + "/" + c, null); go({ view: "home" }); toast("Session deleted."); }
  };
  const sure = b => { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = "Tap again to delete for good"; return false; };
  let busy = false;
  el.addEventListener("click", async e => { const b = e.target.closest("[data-act]"); if (!b || busy) return; busy = true; try { await acts[b.dataset.act](b); } catch (x) { oops(x); } busy = false; });
  go({});
}

/* ---------- demo: instructor and one phone side by side, plus simulated classmates ---------- */
function demo(saved) {
  $("#where").textContent = "Demo: 18 simulated students, nothing is saved";
  const db = localDb(saved.tree || {}), state = saved.state || { view: "home" }, N = 18; let phone, code = saved.code;
  if (!saved.tree) window.STARTER_QUIZZES.forEach((s, i) => db.tree.library = { ...db.tree.library, ["s" + i]: plain(s) });
  app.innerHTML = `<div class="tabs"><button data-tab="teach" aria-pressed="true">Your screen</button><button data-tab="play" aria-pressed="false">A student’s phone</button></div><div class="demo" data-show="teach"><div id="teach"></div><div class="phone"><div id="play" class="student" style="height:100%"></div></div></div>`;
  app.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { $(".demo").dataset.show = b.dataset.tab; app.querySelectorAll("[data-tab]").forEach(x => x.setAttribute("aria-pressed", x === b)); });
  const idle = () => $("#play").innerHTML = `<div class="ph sky">${brandRow(24)}<div class="mid"><h1>A student’s phone</h1><p>Press “Start in class” on your screen, and this phone will join.</p></div><p class="last"></p></div>`;
  if (!saved.tree) { const used = new Set(); db.tree.names = Array.from({ length: N + 1 }, (_, i) => ({ id: newId(used), name: i < N ? "Student " + String(i + 1).padStart(2, "0") : "You (the demo phone)" })); db.tree.roster = Object.fromEntries(db.tree.names.map(s => [s.id, true])); }
  const ID = i => db.tree.names[i]?.id || "SIM" + i, joinAs = (c, i, u) => { db.set(`claims/${c}/${ID(i)}`, u); return db.set(`players/${c}/${u}`, { id: ID(i), at: Date.now() }); };
  phone = student($("#play"), db, { uid: "you" }); idle();
  let off;
  const crowd = c => {
    let last = ""; const qs = db.tree.private[c].qs;
    for (let i = 1; i <= N; i++) setTimeout(() => db.tree.sessions?.[c] && joinAs(c, i - 1, "sim" + i), 300 + i * 90);
    const some = L => L[Math.floor(Math.random() * L.length)], words = ["rainfall", "loops", "rivers", "python", "sampling", "missing data", "slicing", "lists", "sensors", "indexing"];
    const lines2 = ["Check the sensor log for that week.", "See if the raw file has a reading for it.", "I can now read a loop line by line.", "Slicing still confuses me.", "A zero is not always a real zero.", "Look at the quality flag column."];
    const sim = q => { const ok = Math.random() < .62, I = q.options?.length;
      return enc(q, is(q, "mc", "dd") ? (ok && scorable(q) ? q.a : Math.floor(Math.random() * I)) : is(q, "cb") ? (ok && q.a?.length ? [...q.a] : q.options.map((_, i) => i).filter(() => Math.random() < .4)) : is(q, "line") ? (ok ? q.a : Math.floor(Math.random() * (lines(q).length + 1)))
        : is(q, "num") ? (ok ? q.a ?? 5 : some([30, 20, 0])) : is(q, "text") ? (ok && q.a?.length ? q.a[0] : some(["not sure", "count"])) : is(q, "para") ? some(lines2) : is(q, "cloud") ? [some(words), some(words.slice(0, 4))].slice(0, q.max) : is(q, "scale", "rating") ? some(steps01(q).slice(1)) : is(q, "grid") ? q.rows.map(() => Math.floor(Math.random() * q.cols.length)) : is(q, "cbgrid") ? q.rows.map(() => q.cols.map((_, j) => j).filter(() => Math.random() < .5)) : is(q, "date") ? some(["2018-08-01", "2018-08-13", "2021-07-10"]) : some(["09:00", "09:30", "14:00"])); };
    off && off(); off = db.on("sessions/" + c, s => {
      if (!s) return; const k = s.phase + s.qid; if (k === last) return; last = k; if (s.phase !== "open" && s.phase !== "form") return;
      for (let i = 1; i <= N; i++) { if (Math.random() < .06) continue; setTimeout(() => {
        const n = db.tree.sessions?.[c]; if (!n || n.phase !== s.phase || n.qid !== s.qid) return;
        for (const id of s.phase === "form" ? Object.keys(s.form) : [s.qid]) { const v = sim(qs[id.slice(1) - 1]); if (v !== undefined) db.set(`answers/${c}/${id}/sim${i}`, { v, at: Date.now() }); }
      }, (s.phase === "form" ? 2500 : 900) + Math.random() * 9000); }
    });
  };
  const attach = (c, moves) => { code = c; if (moves && phone.at?.()) return crowd(c); phone.reset(); phone.join(c, ID(N)).catch(oops); crowd(c); };
  teacher($("#teach"), db, { state, started: attach });
  if (code && db.tree.sessions?.[code] && db.tree.sessions[code].phase !== "ended") attach(code);
  clocks(db);
  window.claude?.hot?.snapshot?.(() => ({ tree: plain(db.tree), state: plain(state), code }));
}

/* ---------- real use ---------- */
async function real() {
  app.innerHTML = "<p>Connecting…</p>"; let db;
  try { db = await fireDb(); } catch (e) { app.innerHTML = `<h1>Could not connect</h1><p>${esc(e.message)}</p><p>Check your connection and reload the page.</p>`; return; }
  clocks(db); addEventListener("hashchange", () => location.reload());
  if (location.hash !== "#teach") {
    document.body.classList.add("bare"); app.innerHTML = '<div class="student"></div>'; return student(app.firstChild, db);
  }
  const isT = async () => !db.anon && await db.get("teachers/" + db.uid).catch(() => null) === true;
  if (await isT()) return teacher(app, db);
  app.classList.add("signin");
  app.innerHTML = `<form class="stackv"><h1>Instructor sign-in</h1><label for="t-e">Email<input id="t-e" type="email" autocomplete="username" required></label><label for="t-p">Password<input id="t-p" type="password" autocomplete="current-password" required></label><p role="alert"></p><button class="go">Sign in</button></form>`;
  $("form").onsubmit = async e => {
    e.preventDefault(); const say = $("[role=alert]", app); say.textContent = "";
    try { await db.login($("#t-e").value.trim(), $("#t-p").value); } catch { say.textContent = "That email or password didn’t work."; return; }
    if (await isT()) location.reload(); else say.textContent = `Signed in, but this account isn’t on the instructor list. Add ${db.uid} under “teachers” in the database (SETUP.md, step 6).`;
  };
}
if (!DEMO) real(); else if (window.claude?.hot?.ready) window.claude.hot.ready(d => demo(d || {})); else demo(window.claude?.hot?.data ?? {});
