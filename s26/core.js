"use strict";
/* Shared pieces: storage, class IDs, grading and question types. app.js uses them. */
const CFG = window.QUIZ_CONFIG || {}, FB = CFG.firebase || {}, DEMO = !FB.databaseURL;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const md = s => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
const plain = o => JSON.parse(JSON.stringify(o));
const LET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", app = $("#app");
const brand = CFG.appName || "Meridian";
const LOGO = n => `<svg width="${n}" height="${n}" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="17" cy="17" r="15.5"/><ellipse cx="17" cy="17" rx="9.5" ry="15.5"/><ellipse cx="17" cy="17" rx="3.4" ry="15.5"/></svg>`;
const TICK = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Correct"><path d="M4 10.5l4 4 8-9"/></svg>';
const brandRow = n => `<div class="brand">${LOGO(n)}<span>${esc(brand)}</span></div>`;
/* Long questions get smaller type */
const fit = s => String(s).length > 105 ? "s" : String(s).length > 52 ? "m" : "";
$("#brand").innerHTML = `${LOGO(28)}<span>${esc(brand)}</span>`; document.title = brand;
let toastT; const toast = m => { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 4500); };
const oops = e => { console.error(e); toast(/permission/i.test(String(e && (e.code || e.message))) ? "Not saved: the database refused it. The question may have closed." : "Not saved: " + (e && e.message || e)); };
const store = { get(k) { try { return localStorage.getItem("tc-" + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem("tc-" + k, v); } catch {} } };

/* ---------- storage: same few calls for the demo and for Firebase ---------- */
function localDb(tree = {}) {
  const subs = new Set(), parts = p => p.split("/");
  const read = p => parts(p).reduce((o, k) => o == null ? null : o[k] ?? null, tree);
  const db = {
    tree, now: () => Date.now(), stamp: () => Date.now(), uid: "teacher",
    get: async p => read(p),
    on(p, cb) { const s = { p, cb }; subs.add(s); setTimeout(() => subs.has(s) && cb(read(p)), 0); return () => subs.delete(s); },
    async set(p, v) {
      const ks = parts(p), last = ks.pop(); let o = tree;
      for (const k of ks) o = o[k] ??= {};
      if (v == null) delete o[last]; else o[last] = plain(v);
      for (const s of [...subs]) if ((s.p + "/").startsWith(p + "/") || (p + "/").startsWith(s.p + "/")) s.cb(read(s.p));
    }
  };
  return db;
}
function script(src) { return new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error("Could not load " + src)); document.head.append(s); }); }
async function fireDb() {
  const base = "https://cdn.jsdelivr.net/npm/firebase@13.4.0/firebase-";
  for (const n of ["app", "auth", "database"]) await script(base + n + "-compat.js");
  firebase.initializeApp(FB);
  const d = firebase.database(), auth = firebase.auth(); let off = 0;
  if (window.QUIZ_TEST_HOOK) window.QUIZ_TEST_HOOK(d, auth);
  await new Promise(r => { const u = auth.onAuthStateChanged(() => { u(); r(); }); });
  d.ref(".info/serverTimeOffset").on("value", s => off = s.val() || 0);
  let seen = false; d.ref(".info/connected").on("value", s => { if (s.val()) seen = true; $("#net").hidden = !!s.val() || !seen; });
  return {
    now: () => Date.now() + off, stamp: () => ({ ".sv": "timestamp" }),
    get uid() { return auth.currentUser?.uid; }, get anon() { return !auth.currentUser || auth.currentUser.isAnonymous; },
    get: async p => (await d.ref(p).once("value")).val(),
    on(p, cb) { const r = d.ref(p), f = r.on("value", s => cb(s.val()), oops); return () => r.off("value", f); },
    set: (p, v) => d.ref(p).set(v == null ? null : plain(v)),
    guest: () => auth.currentUser ? null : auth.signInAnonymously(),
    login: (e, p) => auth.signInWithEmailAndPassword(e, p), logout: () => auth.signOut()
  };
}

/* ---------- class IDs, class list files, grading ---------- */
const canon = s => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 40);
const fmt = id => id, TERM = canon(CFG.term || "S27"), ABC = "ABCDEFGHJKMNPQRTUVWXYZ2346789"; /* leaves out look-alikes: 0 O, 1 I L, 5 S */
function newId(used) {
  for (let i = 0; i < 1e5; i++) { const t = [...crypto.getRandomValues(new Uint32Array(3))].map(n => ABC[n % ABC.length]).join(""), id = TERM + t; if (/\d/.test(t) && /[A-Z]/.test(t) && !used.has(id)) { used.add(id); return id; } }
  throw new Error("no free class IDs are left.");
}
function parseCsv(t) {
  const rows = []; let r = [], c = "", q = false; t = t.replace(/^\ufeff/, "");
  for (let i = 0; i < t.length; i++) { const x = t[i];
    if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
    else if (x === '"') q = true; else if (x === ",") { r.push(c); c = ""; } else if (x === "\n") { r.push(c.replace(/\r$/, "")); rows.push(r); r = []; c = ""; } else c += x; }
  r.push(c.replace(/\r$/, "")); rows.push(r); return rows.filter(x => x.some(y => y.trim()));
}
const cell = v => { let s = String(v ?? ""); if (typeof v === "string" && /^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
const toCsv = rows => rows.map(r => r.map(cell).join(",")).join("\r\n");
const CANVAS = ["Student", "ID", "SIS User ID", "SIS Login ID", "Section"];
/* Reads a Canvas gradebook export, a Meridian class list, or one name per line. Returns [{name, id?, canvas?}] */
function readList(text) {
  const rows = parseCsv(text), h = (rows[0] || []).map(s => s.trim());
  if (h.includes("Class ID") && h.includes("Name")) {
    const cv = CANVAS.map(k => h.indexOf("Canvas " + k));
    return rows.slice(1).map(r => ({ name: r[h.indexOf("Name")]?.trim(), id: canon(r[h.indexOf("Class ID")]), canvas: cv[1] >= 0 && r[cv[1]] ? cv.map(i => i < 0 ? "" : r[i] || "") : undefined })).filter(x => x.name);
  }
  if (h[0] === "Student" && h.includes("ID")) {
    const cv = CANVAS.map(k => h.indexOf(k));
    return rows.slice(1).filter(r => /^\d+$/.test((r[cv[1]] || "").trim()) && !/^student, test$/i.test(r[0].trim())).map(r => ({ name: r[0].trim(), canvas: cv.map(i => i < 0 ? "" : r[i] || "") }));
  }
  return text.split("\n").map(s => s.trim()).filter(Boolean).map(name => ({ name }));
}
/* One row of answers per class ID. If an ID used two phones, the latest answer to each question counts. */
function grade(priv, S, players, answers) {
  const qs = priv.qs, asked = S ? S.n : qs.length, by = {};
  for (const [u, p] of Object.entries(players || {})) {
    const id = canon(p.id), row = by[id] ??= qs.map(() => null);
    qs.forEach((q, i) => { const x = answers?.["q" + (i + 1)]?.[u]; if (x && (!row[i] || x.at > row[i].at)) row[i] = x; });
  }
  const live = qs.map((q, i) => i).filter(i => i < asked && !qs[i].skip), scored = live.filter(i => scorable(qs[i])), out = {};
  for (const id in by) { const vs = by[id].map(x => x ? x.v : null); out[id] = { vs, answered: live.filter(i => vs[i] != null).length, good: scored.filter(i => right(qs[i], vs[i])).length }; }
  return { asked: live.length, scored: scored.length, by: out };
}
const points = (g, r, part) => { if (!r || !g.asked) return 0; const p = r.answered / g.asked, c = g.scored ? r.good / g.scored : p; return Math.round(1000 * (part * p + (1 - part) * c)) / 10; };
const save = (name, text) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

/* ---------- question types ---------- */
const TYPES = { mc: "Multiple choice", cb: "Checkboxes", dd: "Dropdown", text: "Short answer", para: "Paragraph", cloud: "Word cloud", line: "Find the error line", num: "Number", scale: "Linear scale", rating: "Star rating", grid: "Multiple choice grid", cbgrid: "Checkbox grid", date: "Date", time: "Time" };
const is = (q, ...t) => t.includes(q.type), lines = q => String(q.code || "").split("\n");
const scorable = q => is(q, "mc", "dd") ? Number.isInteger(q.a) && q.a >= 0 : is(q, "cb", "text") ? !!(q.a && q.a.length) : is(q, "num") ? Number.isFinite(q.a) : is(q, "line");
const steps01 = q => is(q, "rating") ? Array.from({ length: q.max || 5 }, (_, i) => i + 1) : Array.from({ length: (q.max ?? 5) - (q.min ?? 1) + 1 }, (_, i) => i + (q.min ?? 1));
/* Answers are stored as a number or a string. Lists are stored as JSON text. */
const dec = (q, v) => { if (v == null || !is(q, "cb", "cloud", "grid", "cbgrid")) return v; try { const x = JSON.parse(v); return Array.isArray(x) ? x : []; } catch { return []; } };
function enc(q, v) {
  if (v == null) return;
  if (is(q, "cb")) { const x = [...v.filter(i => typeof i === "number").sort((a, b) => a - b), ...v.filter(i => typeof i === "string" && i.trim()).map(s => s.trim().slice(0, 200))]; return x.length ? JSON.stringify(x) : undefined; }
  if (is(q, "cloud")) { const x = v.map(s => String(s || "").trim().slice(0, 40)).filter(Boolean); return x.length ? JSON.stringify(x) : undefined; }
  if (is(q, "grid")) return q.rows.some((r, i) => v[i] != null) ? JSON.stringify(q.rows.map((r, i) => v[i] ?? null)) : undefined;
  if (is(q, "cbgrid")) return q.rows.some((r, i) => v[i]?.length) ? JSON.stringify(q.rows.map((r, i) => [...(v[i] || [])].sort((a, b) => a - b))) : undefined;
  if (is(q, "num")) { const n = Number(String(v).replace(/,/g, "")); return String(v).trim() !== "" && Number.isFinite(n) ? n : undefined; }
  if (typeof v === "string") return v.trim().slice(0, is(q, "para") ? 1900 : 300) || undefined;
  return v;
}
const norm = s => String(s).toLowerCase().trim().replace(/\s+/g, " ").replace(/[.!?,;:]+$/, "");
function right(q, v) {
  if (v == null || !scorable(q)) return null;
  if (is(q, "num")) return Math.abs(Number(v) - q.a) <= (Number(q.tol) || 0) + 1e-9;
  if (is(q, "text")) return q.a.some(x => norm(x) === norm(v));
  if (is(q, "cb")) return JSON.stringify(dec(q, v)) === JSON.stringify([...q.a].sort((a, b) => a - b));
  return typeof v === "number" && v === q.a;
}
const answerText = q => is(q, "mc", "dd") ? `${LET[q.a]}. ${q.options[q.a]}` : is(q, "cb") ? q.a.map(i => `${LET[i]}. ${q.options[i]}`).join("; ") : is(q, "line") ? (q.a ? "Line " + q.a : "No error") : is(q, "text") ? q.a.join(" or ") : q.a + (Number(q.tol) ? " ± " + q.tol : "");
function sayValue(q, raw) {
  if (raw == null) return ""; const v = dec(q, raw), one = x => typeof x === "number" ? LET[x] : "Other: " + x;
  if (is(q, "mc", "dd")) return one(v);
  if (is(q, "cb")) return v.map(one).join(", ");
  if (is(q, "cloud")) return v.join(", ");
  if (is(q, "line")) return v ? "line " + v : "no error";
  if (is(q, "grid")) return q.rows.map((r, i) => v[i] == null ? "" : `${r}: ${q.cols[v[i]]}`).filter(Boolean).join("; ");
  if (is(q, "cbgrid")) return q.rows.map((r, i) => v[i]?.length ? `${r}: ${v[i].map(c => q.cols[c]).join(" + ")}` : "").filter(Boolean).join("; ");
  return String(v);
}
function tally(q, ans, hide = []) {
  const vs = Object.values(ans || {}).map(x => dec(q, x.v)), c = { n: vs.length };
  const pick = (v, i) => Array.isArray(v) ? v.includes(i) : v === i;
  if (is(q, "mc", "dd", "cb")) { c.b = q.options.map((o, i) => ({ v: i, n: vs.filter(v => pick(v, i)).length })); if (q.other) c.o = vs.filter(v => typeof v === "string" || Array.isArray(v) && v.some(x => typeof x === "string")).length; }
  else if (is(q, "scale", "rating")) { c.b = steps01(q).map(i => ({ v: i, n: vs.filter(v => v === i).length })); c.mean = vs.length ? Math.round(10 * vs.reduce((s, v) => s + v, 0) / vs.length) / 10 : 0; }
  else if (is(q, "grid", "cbgrid")) c.m = q.rows.map((r, i) => q.cols.map((k, j) => vs.filter(v => pick(v[i], j)).length));
  else if (is(q, "cloud")) {
    const m = new Map(), bad = new Set(hide); vs.forEach(v => new Set(v.map(norm)).forEach(w => { if (w && !bad.has(w)) m.set(w, (m.get(w) || 0) + 1); }));
    c.w = [...m].map(([t, n]) => ({ t, n })).sort((a, b) => b.n - a.n || a.t.localeCompare(b.t)).slice(0, 60);
  } else if (is(q, "num", "line", "date", "time")) { const m = new Map(); vs.forEach(v => m.set(v, (m.get(v) || 0) + 1)); c.b = [...m].map(([v, n]) => ({ v, n })).sort((a, b) => b.n - a.n).slice(0, 8); }
  else if (scorable(q)) c.ok = vs.filter(v => right(q, v)).length;
  return c;
}
/* ---------- drawing a question ---------- */
const source = (q, o = {}) => !q.code ? "" : `<pre class="src">${lines(q).map((t, i) => {
  const n = i + 1, on = is(q, "line") && o.mine === n, cl = [on ? "pick" : "", o.key && is(q, "line") && o.key.a === n ? "right" : ""].join(" ").trim(), s = `<i>${n}</i>${esc(t) || " "}`;
  return o.tap && is(q, "line") ? `<button type="button" data-pick="${n}" class="${cl}" aria-pressed="${on}" aria-label="Line ${n}: ${esc(t)}">${s}</button>` : `<span class="${cl}">${s}</span>`;
}).join("")}</pre>`;
const title = q => `<p class="big">${md(q.prompt)}</p>`;
/* The part a student answers. v is the current (unsaved or saved) value. */
function field(q, v, live) {
  const b = (val, on, letter, text) => `<button type="button" class="opt${on ? " pick" : ""}" data-pick="${val}" aria-pressed="${on}"><b class="l">${letter}</b><span>${esc(text)}</span><span></span></button>`;
  const inp = (k, val, label, attr = "") => `<label>${label}<input data-txt="${k}" autocomplete="off" value="${esc(val)}" ${attr}></label>`;
  let h = "", save = live, oth;
  if (is(q, "mc", "cb")) {
    const cb = is(q, "cb"), L = cb ? v || [] : v, on = i => cb ? L.includes(i) : L === i; oth = cb ? L.find(x => typeof x === "string") : typeof L === "string" ? L : undefined;
    h = `${cb ? '<p class="soft">Choose all that apply.</p>' : ""}<div class="opts">${q.options.map((t, i) => b(i, on(i), cb ? (on(i) ? "☑" : "☐") : LET[i], t)).join("")}${q.other ? b("o", oth !== undefined, cb ? (oth !== undefined ? "☑" : "☐") : "…", "Other") : ""}</div>${oth !== undefined ? inp("o", oth, "Your own answer", 'maxlength="200"') : ""}`;
    if (!cb && oth === undefined) save = false;
  } else if (is(q, "dd")) { save = false; h = `<label>Your answer<select data-sel><option value="">Choose…</option>${q.options.map((t, i) => `<option value="${i}" ${v === i ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`; }
  else if (is(q, "line")) { save = false; h = `${source(q, { tap: true, mine: v })}<div class="opts">${b(0, v === 0, "–", "No error")}</div>`; }
  else if (is(q, "scale", "rating")) { save = false; const st = is(q, "rating"); h = `<div class="steps">${steps01(q).map(i => `<button type="button" data-pick="${i}" class="${(st ? i <= v : i === v) ? "pick" : ""}" aria-pressed="${i === v}" aria-label="${i}${st ? " stars" : ""}">${st ? "★" : i}</button>`).join("")}</div>${st ? "" : `<div class="row soft" style="justify-content:space-between"><span>${esc(q.low)}</span><span>${esc(q.high)}</span></div>`}`; }
  else if (is(q, "grid", "cbgrid")) h = `<div class="stackv" style="gap:14px">${q.rows.map((r, i) => `<div role="group" aria-label="${esc(r)}"><b>${esc(r)}</b><div class="chips">${q.cols.map((c, j) => { const on = is(q, "grid") ? v?.[i] === j : !!v?.[i]?.includes(j); return `<button type="button" data-pick="${i},${j}" class="${on ? "pick" : ""}" aria-pressed="${on}">${esc(c)}</button>`; }).join("")}</div></div>`).join("")}</div>`;
  else if (is(q, "cloud")) h = Array.from({ length: q.max || 3 }, (_, i) => inp("w" + i, v?.[i] ?? "", i ? `Word ${i + 1} (optional)` : "Word or short phrase", 'maxlength="40"')).join("");
  else if (is(q, "para")) h = `<label>Your answer<textarea data-txt="t" rows="4" maxlength="1900">${esc(v)}</textarea></label>`;
  else h = inp("t", v, is(q, "num") ? "Your number" : "Your answer", is(q, "date", "time") ? `type="${q.type}"` : is(q, "num") ? 'inputmode="text"' : 'maxlength="300"');
  return (is(q, "line") ? "" : source(q)) + h + (save ? '<button type="button" class="go" data-send>Save answer</button>' : "");
}
/* Read-only view. o: {counts, key, mine, teacher} */
function show(q, o = {}) {
  const c = o.counts, k = o.key, mine = o.mine, pct = n => c && c.n ? Math.round(100 * n / c.n) : 0;
  const bar = (letter, text, n, ok) => `<div class="bar${ok ? " right" : ""}"><span class="l">${esc(letter)}</span><span class="t">${esc(text)}${ok ? TICK : ""}</span><span class="n">${n != null ? `${n}<small>${pct(n)}%</small>` : ""}</span>${n != null ? `<span class="tr"><i style="width:${pct(n)}%"></i></span>` : ""}</div>`;
  const box = c ? "bars" : "bars plain";
  const has = i => Array.isArray(mine) ? mine.includes(i) : mine === i, good = i => !!k && (Array.isArray(k.a) ? k.a.includes(i) : k.a === i), N = i => c && c.b ? (c.b.find(x => x.v === i) || { n: 0 }).n : null;
  let h = (o.bare ? "" : title(q)) + source(q, { mine, key: k });
  if (is(q, "mc", "cb", "dd")) h += `<div class="${box}">${q.options.map((t, i) => bar(LET[i], t, N(i), good(i), has(i))).join("")}${q.other ? bar("…", "Other", c ? c.o || 0 : null) : ""}</div>`;
  else if (is(q, "line") && !c) h += `<div class="${box}">${bar("–", "No error", null, good(0), mine === 0)}</div>`;
  else if (is(q, "scale", "rating")) h += c ? `<p class="verdict">Average ${c.mean ?? 0}${is(q, "rating") ? " ★" : ""}</p><div class="${box}">${steps01(q).map(i => bar(i, is(q, "rating") ? "★".repeat(i) : i === steps01(q)[0] ? q.low || "" : i === steps01(q).at(-1) ? q.high || "" : "", N(i), false, mine === i)).join("")}</div>` : `<div class="steps">${steps01(q).map(i => `<span>${is(q, "rating") ? "★" : i}</span>`).join("")}</div>${is(q, "rating") ? "" : `<div class="row soft" style="justify-content:space-between"><span>${esc(q.low)}</span><span>${esc(q.high)}</span></div>`}`;
  else if (is(q, "grid", "cbgrid")) h += `<div class="scroll"><table><thead><tr><th></th>${q.cols.map(x => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${q.rows.map((r, i) => `<tr><td><b>${esc(r)}</b></td>${q.cols.map((x, j) => { const n = c && c.m ? c.m[i]?.[j] || 0 : null; return `<td${n != null ? ` style="background:color-mix(in srgb,var(--haze) ${pct(n)}%,transparent)"` : ""}>${n != null ? `${n} · ${pct(n)}%` : ""}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
  else if (is(q, "cloud") && c) { const top = Math.max(1, ...(c.w || []).map(w => w.n)); h += `<div class="cloud">${[...(c.w || [])].sort((x, y) => (x.t.length * 7 + x.t.charCodeAt(0)) % 11 - (y.t.length * 7 + y.t.charCodeAt(0)) % 11).map(w => `<${o.teacher ? `button type="button" data-act="hideword" data-w="${esc(w.t)}" title="Hide this word"` : "span"} style="font-size:${Math.round(18 + 42 * (top > 1 ? (w.n - 1) / (top - 1) : .3))}px;color:var(--${["deep", "amber", "ink"][(w.t.length + w.n) % 3]})">${esc(w.t)}</${o.teacher ? "button" : "span"}>`).join("") || "<p>No words yet.</p>"}</div>${o.teacher && c.w?.length ? '<p class="soft">Tap a word to hide it.</p>' : ""}`; }
  else if (c && c.b) h += `<div class="${box}">${c.b.map(x => bar(is(q, "line") ? x.v || "–" : "#", is(q, "line") ? (x.v ? "Line " + x.v : "No error") : x.v, x.n, right({ ...q, ...k }, x.v) && !!k, mine === x.v)).join("") || "<p>No answers yet.</p>"}</div>`;
  else if (c && c.ok != null) h += `<p class="verdict">${c.ok} of ${c.n} matched the answer</p>`;
  else if (!c && o.teacher) h += '<p class="soft">Type your answer on your phone or computer.</p>';
  if (k && (k.why || scorable({ ...q, a: k.a }))) h += `<div class="note stackv" style="gap:4px">${scorable({ ...q, a: k.a }) ? `<p><b>Answer: ${esc(answerText({ ...q, a: k.a, tol: k.tol }))}</b></p>` : ""}${k.why ? `<p>${md(k.why)}</p>` : ""}</div>`;
  return h;
}
/* Written answers, for the instructor only */
const written = (q, ans) => { const t = Object.values(ans || {}).flatMap(x => { const v = dec(q, x.v); return is(q, "text", "para") ? [v] : is(q, "mc", "cb") ? [].concat(v).filter(y => typeof y === "string") : []; }); return t.length ? `${is(q, "mc", "cb") ? "<p><b>Other answers</b></p>" : ""}<ul class="txt">${t.map(s => `<li>${esc(s)}</li>`).join("")}</ul>` : ""; };
const clocks = db => setInterval(() => document.querySelectorAll("[data-ends]").forEach(e => {
  const end = +e.dataset.ends; if (!end) return; const s = Math.max(0, Math.ceil((end - db.now()) / 1000));
  e.textContent = s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "Time’s up";
}), 250);
