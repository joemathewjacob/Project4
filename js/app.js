/* Faculty Curriculum Management System - application logic (vanilla JS).
   All content comes from js/config.js and materials/*.json - no edits needed here. */
const C = window.SITE_CONFIG, F = C.faculty;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const page = document.body.dataset.page;
const cache = {};

/* ---------- helpers ---------- */
async function getJSON(url) {
  if (cache[url]) return cache[url];
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + " (" + r.status + ")");
  return (cache[url] = await r.json());
}
// Reject paths that could leave the materials folder
function safeRel(p) {
  if (typeof p !== "string" || !p || p.startsWith("/") || p.includes("\\") || /^[a-z]+:/i.test(p)) return null;
  const parts = p.split("/").filter(Boolean);
  return parts.includes("..") ? null : parts.map(encodeURIComponent).join("/");
}
const safeDir = p => { const s = safeRel(p); return s && p.startsWith("materials/") ? s + (s.endsWith("/") ? "" : "/") : null; };
const state = (m, err) => `<div class="state${err ? " err" : ""}">${esc(m)}</div>`;
const extOf = f => (f.split(".").pop() || "").toLowerCase();
const nat = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });
const uniq = a => [...new Set(a)];
const startYear = y => parseInt(y, 10) || 0;

/* ---------- layout ---------- */
function renderChrome() {
  document.title = (document.title === "Home" ? C.siteTitle : document.title + " | " + F.name);
  const links = [["index.html", "Home", "home"], ["subjects.html", "Subjects", "subjects"], ["archive.html", "Academic Archive", "archive"], ["profile.html", "Faculty Profile", "profile"], ["profile.html#contact", "Contact", "contact"]];
  $("#nav").innerHTML = `<header class="nav"><div class="wrap">
    <a class="brand" href="index.html"><img src="${esc(C.college.logo)}" alt="${esc(C.college.shortName)} logo"><span>${esc(C.college.shortName)} · ${esc(F.name)}</span></a>
    <ul id="menu">${links.map(l => `<li><a href="${l[0]}" ${l[2] === page ? 'class="active"' : ""}>${l[1]}</a></li>`).join("")}</ul>
    <button class="icon-btn" id="themeBtn" aria-label="Toggle dark mode">◐</button>
    <button class="icon-btn" id="menuBtn" aria-label="Menu" aria-expanded="false">☰</button></div></header>`;
  $("#footer").innerHTML = `<footer><div class="wrap">
    <p><strong>${esc(F.name)}</strong> · ${esc(F.department)} · <a href="${esc(C.college.website)}" target="_blank" rel="noopener">${esc(C.college.name)}</a></p>
    <p>Individual faculty resource portal. Not the official college website. Demo content only.</p></div></footer>`;
  $("#menuBtn").onclick = e => { const o = $("#menu").classList.toggle("open"); e.target.setAttribute("aria-expanded", o); };
  const t = localStorage.getItem("theme"); if (t) document.documentElement.dataset.theme = t;
  $("#themeBtn").onclick = () => { const d = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = d; localStorage.setItem("theme", d); };
  document.documentElement.style.setProperty("--navy", C.theme.primary);
  document.documentElement.style.setProperty("--teal", C.theme.accent);
  $("#dlgClose").onclick = () => $("#dlg").close();
}

/* ---------- subject cards (shared by Subjects, Archive, Home) ---------- */
async function stats(s) {
  const base = safeDir(s.path); if (!base) return { mods: 0, res: 0 };
  try {
    const [m, r] = await Promise.all([getJSON(base + "subject.json"), getJSON(base + "materials.json")]);
    return { mods: m.modules.length, res: r.materials.length };
  } catch { return { mods: "?", res: "?" }; }
}
async function cardHTML(s) {
  const st = await stats(s);
  return `<article class="card"><h3>${esc(s.subjectName)}</h3><div class="meta">${esc(s.subjectCode)}</div>
    <div class="meta">${esc(s.academicYear)} · ${esc(s.branch)} · ${esc(s.semester)}</div>
    <div class="meta">${st.mods} modules · ${st.res} resources</div>
    <a class="btn sm" href="subject.html?id=${encodeURIComponent(s.id)}">View Subject</a></article>`;
}

/* ---------- catalog with cascading filters ---------- */
async function initCatalog(archive) {
  const box = $("#catalog");
  let all;
  try { all = (await getJSON("materials/academic-index.json")).subjects; } catch (e) { box.innerHTML = state("Could not load materials/academic-index.json. Serve the site over HTTP (see README).", true); return; }
  const cur = startYear(C.currentAcademicYear);
  all = all.filter(s => archive ? startYear(s.academicYear) < cur : true);
  if (!all.length) { box.innerHTML = state(archive ? "No archived subjects yet." : "No subjects yet."); return; }
  box.innerHTML = `<div class="filters"><select id="fy" aria-label="Academic year"></select><select id="fb" aria-label="Branch"></select><select id="fs" aria-label="Semester"></select><input id="fq" type="search" placeholder="Search by name or code" aria-label="Search subjects"></div><div id="list" class="grid"></div>`;
  const fy = $("#fy"), fb = $("#fb"), fs = $("#fs"), fq = $("#fq");
  const fill = (el, vals, label) => { const v = el.value; el.innerHTML = `<option value="">${label}</option>` + vals.map(x => `<option>${esc(x)}</option>`).join(""); if (vals.includes(v)) el.value = v; };
  const subset = (y, b) => all.filter(s => (!y || s.academicYear === y) && (!b || s.branch === b));
  const params = new URLSearchParams(location.search);
  function refreshOptions() {
    fill(fy, uniq(all.map(s => s.academicYear)).sort(nat).reverse(), "All academic years");
    fill(fb, uniq(subset(fy.value).map(s => s.branch)).sort(nat), "All branches");
    fill(fs, uniq(subset(fy.value, fb.value).map(s => s.semester)).sort(nat), "All semesters");
  }
  async function draw() {
    const q = fq.value.trim().toLowerCase();
    const rows = subset(fy.value, fb.value).filter(s => (!fs.value || s.semester === fs.value) && (!q || (s.subjectName + " " + s.subjectCode).toLowerCase().includes(q)));
    $("#list").innerHTML = rows.length ? (await Promise.all(rows.map(cardHTML))).join("") : `<div style="grid-column:1/-1">${state("No subjects match these filters.")}</div>`;
  }
  fy.onchange = () => { refreshOptions(); draw(); }; fb.onchange = () => { refreshOptions(); draw(); };
  fs.onchange = draw; fq.oninput = draw;
  refreshOptions();
  if (!archive) { fy.value = C.currentAcademicYear; refreshOptions(); }
  draw();
}

/* ---------- home ---------- */
async function initHome() {
  const tags = a => a.map(x => `<span class="tag">${esc(x)}</span>`).join("");
  $("#home").innerHTML = `<section class="hero"><div class="wrap"><div>
    <p>${esc(C.college.name)}</p><h1>${esc(F.name)}</h1><p><strong>${esc(F.designation)}</strong> · ${esc(F.department)}</p>
    <p>${esc(C.welcomeMessage)}</p><p>${esc(F.bio)}</p>
    <p><a class="btn" href="subjects.html">Browse materials</a> <a class="btn ghost" href="archive.html">Academic archive</a> <a class="btn ghost" href="profile.html">Faculty profile</a></p>
    <p>Current academic year: <strong>${esc(C.currentAcademicYear)}</strong> · <a style="color:#7fe3d6" href="${esc(C.college.website)}" target="_blank" rel="noopener">College website</a></p></div>
    <img class="photo" src="${esc(F.photo)}" alt="Photo of ${esc(F.name)}"></div></section>
    <div class="wrap"><section class="block"><h2>Subjects this year</h2><div class="grid" id="cur"><div class="state"><div class="spin"></div></div></div></section>
    ${F.expertise.length ? `<section class="block"><h2>Areas of expertise</h2>${tags(F.expertise)}</section>` : ""}</div>`;
  try {
    const s = (await getJSON("materials/academic-index.json")).subjects.filter(x => x.academicYear === C.currentAcademicYear);
    $("#cur").innerHTML = s.length ? (await Promise.all(s.map(cardHTML))).join("") : state("No subjects registered for this year.");
  } catch { $("#cur").innerHTML = state("Could not load subjects. Serve the site over HTTP (see README).", true); }
}

/* ---------- subject details ---------- */
const CAT = { syllabus: "Syllabus", modules: "Modules", presentations: "Presentations", assignments: "Assignments", "lab-materials": "Lab Manuals", "sample-programs": "Sample Programs", "question-papers": "Question Papers", references: "Reference Materials", "additional-resources": "Additional Resources" };
const catName = c => CAT[c] || c.replace(/-/g, " ").replace(/\b\w/g, m => m.toUpperCase());
const PREVIEW = { text: ["txt", "md", "csv", "py", "c", "cpp", "java", "js", "sql"], img: ["jpg", "jpeg", "png", "webp"], pdf: ["pdf"] };

async function initSubject() {
  const box = $("#subject"), id = new URLSearchParams(location.search).get("id");
  try {
    const entry = (await getJSON("materials/academic-index.json")).subjects.find(s => s.id === id);
    if (!entry) throw new Error("Unknown subject id.");
    const base = safeDir(entry.path); if (!base) throw new Error("Invalid subject path.");
    const [meta, reg] = await Promise.all([getJSON(base + "subject.json"), getJSON(base + "materials.json")]);
    document.title = meta.subjectName + " | " + F.name;
    const mats = reg.materials.filter(m => safeRel(m.file));
    box.innerHTML = `<nav class="crumbs" aria-label="Breadcrumb"><span><a href="subjects.html">${esc(meta.academicYear)}</a></span><span>${esc(meta.branch)}</span><span>${esc(meta.semester)}</span><span>${esc(meta.subjectName)}</span></nav>
      <h1>${esc(meta.subjectName)} <small>(${esc(meta.subjectCode)})</small></h1><p>${esc(meta.description)}</p>
      <p class="meta">Scheme: ${esc(meta.scheme)} · ${esc(meta.academicYear)} · ${esc(meta.branch)} · ${esc(meta.semester)}</p>
      <input class="search" id="q" type="search" placeholder="Search materials in this subject" aria-label="Search materials"><div id="res"></div>`;
    const row = m => {
      const e = extOf(m.file), p = e && Object.values(PREVIEW).some(a => a.includes(e)), href = base + safeRel(m.file);
      return `<div class="res"><div class="ext">${esc(e.toUpperCase())}</div><div class="info"><strong>${esc(m.title)}</strong><small>${esc(m.type || "")} · ${esc(catName(m.category))}${m.description ? " · " + esc(m.description) : ""}</small></div>
        <div class="acts">${p ? `<button class="btn sm ghost" data-prev="${esc(href)}" data-t="${esc(m.title)}" data-e="${esc(e)}">Preview</button>` : ""}<a class="btn sm" href="${href}" download>Download</a></div></div>`;
    };
    function draw() {
      const q = $("#q").value.trim().toLowerCase();
      const hit = m => !q || (m.title + " " + (m.description || "") + " " + (m.type || "")).toLowerCase().includes(q);
      let h = "";
      const mine = mats.filter(m => m.category === "syllabus" && hit(m));
      if (mine.length) h += `<details class="mod" open><summary>Syllabus</summary><div class="body">${mine.map(row).join("")}</div></details>`;
      meta.modules.forEach((mod, i) => {
        const l = mats.filter(m => m.category === "modules" && m.module === mod.id && hit(m));
        if (l.length || !q) h += `<details class="mod" ${q || i === 0 ? "open" : ""}><summary>Module ${i + 1}: ${esc(mod.name)}</summary><div class="body">${l.length ? l.map(row).join("") : state("No materials added yet.")}</div></details>`;
      });
      uniq(mats.filter(m => m.category !== "syllabus" && m.category !== "modules").map(m => m.category)).forEach(c => {
        const l = mats.filter(m => m.category === c && hit(m));
        if (l.length) h += `<details class="mod" open><summary>${esc(catName(c))}</summary><div class="body">${l.map(row).join("")}</div></details>`;
      });
      $("#res").innerHTML = h || state("No materials match your search.");
    }
    $("#q").oninput = draw; draw();
    $("#res").onclick = e => { const b = e.target.closest("[data-prev]"); if (b) preview(b.dataset.prev, b.dataset.t, b.dataset.e); };
  } catch (e) { box.innerHTML = state("Could not load this subject: " + e.message, true); }
}
async function preview(href, title, ext) {
  $("#dlgTitle").textContent = title; const b = $("#dlgBody");
  b.innerHTML = '<div class="spin"></div>'; $("#dlg").showModal();
  try {
    if (PREVIEW.pdf.includes(ext)) b.innerHTML = `<iframe src="${esc(href)}" title="${esc(title)}"></iframe>`;
    else if (PREVIEW.img.includes(ext)) b.innerHTML = `<img src="${esc(href)}" alt="${esc(title)}">`;
    else { const r = await fetch(href); if (!r.ok) throw 0; const pre = document.createElement("pre"); pre.textContent = await r.text(); b.replaceChildren(pre); } // textContent: never executed
  } catch { b.innerHTML = state("Preview failed. Use Download instead.", true); }
}

/* ---------- profile ---------- */
function initProfile() {
  const tags = a => a.map(x => `<span class="tag">${esc(x)}</span>`).join("");
  const list = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const sec = (t, h) => h ? `<h3>${t}</h3>${h}` : "";
  const L = F.links || {};
  $("#profile").innerHTML = `<div class="profile"><div><img src="${esc(F.photo)}" alt="Photo of ${esc(F.name)}"></div><div>
    <h1>${esc(F.name)}</h1><p><strong>${esc(F.designation)}</strong>, ${esc(F.department)}<br>${esc(C.college.name)}</p>
    ${sec("About", F.bio && `<p>${esc(F.bio)}</p>`)}${sec("Qualifications", F.qualifications && `<p>${esc(F.qualifications)}</p>`)}
    ${sec("Teaching experience", F.experience && `<p>${esc(F.experience)}</p>`)}${sec("Areas of expertise", F.expertise.length && tags(F.expertise))}
    ${sec("Research interests", F.research.length && tags(F.research))}${sec("Publications", F.publications.length && list(F.publications))}
    ${sec("Achievements", F.achievements.length && list(F.achievements))}
    <h3 id="contact">Contact</h3><p>${F.email ? `Email: <a href="mailto:${esc(F.email)}">${esc(F.email)}</a><br>` : ""}${F.phone ? `Phone: ${esc(F.phone)}<br>` : ""}
    ${/^https?:\/\//.test(L.linkedin) ? `<a href="${esc(L.linkedin)}" target="_blank" rel="noopener">LinkedIn</a> ` : ""}${/^https?:\/\//.test(L.scholar) ? `<a href="${esc(L.scholar)}" target="_blank" rel="noopener">Google Scholar</a>` : ""}</p></div></div>`;
}

renderChrome();
({ home: initHome, subjects: () => initCatalog(false), archive: () => initCatalog(true), subject: initSubject, profile: initProfile })[page]?.();
