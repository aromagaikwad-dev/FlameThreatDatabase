/* =========================================================
   FLAME THREAT DATABASE: app logic
   Firebase Auth + Firestore (real-time) + UI
   ========================================================= */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider,
  signOut, updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore, collection, doc, addDoc, setDoc, getDoc, updateDoc,
  onSnapshot, query, orderBy, limit, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

/* ---------------------------------------------------------
   1. FIREBASE CONFIG: paste yours here
   Firebase console > Project settings > Your apps > Web app
   --------------------------------------------------------- */
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* ---------------------------------------------------------
   2. Helpers and constants
   --------------------------------------------------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const HEAT = ["Unrated", "Ember", "Spark", "Blaze", "Inferno", "Nova"];
const SOURCES = { eyewitness: "Eyewitness account", sensor: "Energy sensor reading", past: "Past encounter", report: "Old report" };
const STATUSES = { active: "Active", missing: "Whereabouts unknown", captured: "Captured", deceased: "Presumed deceased" };
const RELATIONS = { caused: "caused", present: "was present at", allied: "is allied with", rival: "is a rival of", suspected: "is suspected of" };
const POWERS = { energy: "Energy", physical: "Physical", tech: "Technology", mystic: "Mystic", mind: "Mind", cosmic: "Cosmic" };

const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const escRegExp = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Escape text and wrap query matches in <mark>. */
function highlight(text, q) {
  if (!q) return esc(text);
  const re = new RegExp(`(${escRegExp(q)})`, "gi");
  return String(text).split(re).map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part))).join("");
}

function timeAgo(ts) {
  const d = ts?.toDate ? ts.toDate() : new Date();
  const s = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return d.toLocaleDateString();
}

function toast(message, isError = false) {
  const el = document.createElement("div");
  el.className = "toast" + (isError ? " toast--error" : "");
  el.textContent = message;
  $("#toasts").appendChild(el);
  setTimeout(() => {
    el.classList.add("is-leaving");
    setTimeout(() => el.remove(), 320);
  }, 3800);
}

function setError(formId, message = "") {
  const el = $(`[data-error-for="${formId}"]`);
  if (el) el.textContent = message;
}

function friendlyAuthError(err) {
  const map = {
    "auth/invalid-credential": "Email or password is incorrect.",
    "auth/wrong-password": "Email or password is incorrect.",
    "auth/user-not-found": "No account found with that email.",
    "auth/email-already-in-use": "An account with that email already exists. Try signing in.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/invalid-email": "That email address doesn't look right.",
    "auth/popup-closed-by-user": "Google sign-in was closed before it finished.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
    "auth/network-request-failed": "Network problem. Check your connection."
  };
  return map[err.code] || err.message || "Something went wrong. Try again.";
}

/* ---------------------------------------------------------
   3. State
   --------------------------------------------------------- */
const state = {
  user: null,
  profile: null,
  villains: [],
  incidents: [],
  links: [],
  activity: [],
  selectedVillainId: null,
  unsubs: [],
  currentView: "record"
};

const villainById = id => state.villains.find(v => v.id === id);
const incidentById = id => state.incidents.find(i => i.id === id);
const linksFor = id => state.links.filter(l => l.fromId === id || l.toId === id);
const canClassify = () => ["analyst", "leader"].includes(state.profile?.role);

/** An incident's heat is the hottest villain linked to it. */
function incidentLevel(incident) {
  return linksFor(incident.id).reduce((max, l) => {
    const otherId = l.fromId === incident.id ? l.toId : l.fromId;
    return Math.max(max, villainById(otherId)?.level || 0);
  }, 0);
}

/* ---------------------------------------------------------
   4. Auth UI
   --------------------------------------------------------- */
let authMode = "login";
let signingUp = false;

function setAuthMode(mode) {
  authMode = mode;
  $$(".tabs__btn").forEach(b => {
    const on = b.dataset.mode === mode;
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-selected", on);
  });
  $$(".field--signup-only").forEach(f => (f.hidden = mode !== "signup"));
  $("#auth-submit").textContent = mode === "signup" ? "Create account" : "Sign in";
  $("#auth-password").autocomplete = mode === "signup" ? "new-password" : "current-password";
  $("#auth-error").textContent = "";
}

$$(".tabs__btn").forEach(b => b.addEventListener("click", () => setAuthMode(b.dataset.mode)));

$("#auth-form").addEventListener("submit", async e => {
  e.preventDefault();
  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  const errorEl = $("#auth-error");
  const btn = $("#auth-submit");
  errorEl.textContent = "";

  if (!email || !password) { errorEl.textContent = "Enter your email and password."; return; }
  if (authMode === "signup" && !$("#auth-name").value.trim()) { errorEl.textContent = "Tell us your name."; return; }

  btn.disabled = true;
  try {
    if (authMode === "signup") {
      signingUp = true;
      const name = $("#auth-name").value.trim();
      const role = $("#auth-role").value;
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: name });
      const profile = { name, role, email };
      await setDoc(doc(db, "users", cred.user.uid), { ...profile, createdAt: serverTimestamp() });
      signingUp = false;
      enterApp(cred.user, profile);
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  } catch (err) {
    signingUp = false;
    errorEl.textContent = friendlyAuthError(err);
  } finally {
    btn.disabled = false;
  }
});

$("#google-btn").addEventListener("click", async () => {
  $("#auth-error").textContent = "";
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (err) {
    $("#auth-error").textContent = friendlyAuthError(err);
  }
});

$("#logout-btn").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async user => {
  if (signingUp) return; // signup flow enters the app itself once the profile is saved
  if (!user) return exitApp();

  try {
    const ref = doc(db, "users", user.uid);
    let snap = await getDoc(ref);
    if (!snap.exists()) {
      // First Google sign-in: create a default profile
      const profile = { name: user.displayName || "Agent", role: "investigator", email: user.email || "" };
      await setDoc(ref, { ...profile, createdAt: serverTimestamp() });
      snap = await getDoc(ref);
    }
    enterApp(user, snap.data());
  } catch (err) {
    toast("Couldn't load your profile: " + err.message, true);
  }
});

function enterApp(user, profile) {
  state.user = user;
  state.profile = profile;
  $("#user-name").textContent = profile.name;
  $("#user-role").textContent = profile.role;
  $("#auth-view").hidden = true;
  $("#app-view").hidden = false;
  $("#i-date").value = localDateTimeNow();
  startListeners();
  switchView("record");
  setLive(true);
}

function exitApp() {
  state.unsubs.forEach(u => u());
  Object.assign(state, { user: null, profile: null, villains: [], incidents: [], links: [], activity: [], unsubs: [], selectedVillainId: null });
  $("#app-view").hidden = true;
  $("#auth-view").hidden = false;
  $("#auth-form").reset();
  setAuthMode("login");
}

function localDateTimeNow() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/* ---------------------------------------------------------
   5. Real-time listeners (Firestore onSnapshot)
   --------------------------------------------------------- */
function startListeners() {
  const watch = (name, key, extra = []) => {
    const q = query(collection(db, name), orderBy("createdAt", "desc"), ...extra);
    return onSnapshot(q, snap => {
      state[key] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setLive(!snap.metadata.fromCache || navigator.onLine);
      renderAll();
    }, err => {
      setLive(false);
      toast(`Live updates failed (${name}): ${err.code || err.message}`, true);
    });
  };

  state.unsubs = [
    watch("villains", "villains"),
    watch("incidents", "incidents"),
    watch("links", "links")
  ];

  // Activity feed also triggers a toast when a teammate adds something
  let firstLoad = true;
  const actQ = query(collection(db, "activity"), orderBy("createdAt", "desc"), limit(30));
  state.unsubs.push(onSnapshot(actQ, snap => {
    state.activity = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const newIds = new Set();
    if (!firstLoad) {
      snap.docChanges().forEach(c => {
        if (c.type !== "added" || c.doc.metadata.hasPendingWrites) return;
        newIds.add(c.doc.id);
        const data = c.doc.data();
        if (data.uid !== state.user?.uid) toast(`${data.name}: ${data.text}`);
      });
    }
    firstLoad = false;
    renderFeed(newIds);
  }, () => {}));
}

function setLive(online) {
  $("#live-status").textContent = online ? "Live: synced with the team" : "Offline: changes will sync later";
  $(".pulse").classList.toggle("is-offline", !online);
}
window.addEventListener("online", () => setLive(true));
window.addEventListener("offline", () => setLive(false));

async function logActivity(text) {
  try {
    await addDoc(collection(db, "activity"), {
      text, uid: state.user.uid, name: state.profile.name, createdAt: serverTimestamp()
    });
  } catch { /* the feed is non-critical */ }
}

const author = () => ({ createdBy: state.user.uid, createdByName: state.profile.name, createdAt: serverTimestamp() });

/* ---------------------------------------------------------
   6. Navigation
   --------------------------------------------------------- */
function switchView(name) {
  state.currentView = name;
  $$(".flow__btn").forEach(b => {
    const on = b.dataset.view === name;
    b.classList.toggle("is-active", on);
    if (on) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
  });
  $$(".view").forEach(v => {
    const on = v.id === `view-${name}`;
    v.hidden = !on;
    v.classList.toggle("is-active", on);
  });
  renderAll();
}
$$(".flow__btn").forEach(b => b.addEventListener("click", () => switchView(b.dataset.view)));

/* ---------------------------------------------------------
   7. Step 1: Record
   --------------------------------------------------------- */
$("#i-energy").addEventListener("input", e => ($("#i-energy-out").textContent = e.target.value));

$("#villain-form").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target;
  const name = f.name.value.trim();
  setError("villain-form");
  if (!name) return setError("villain-form", "A villain needs a name.");
  if (state.villains.some(v => v.name.toLowerCase() === name.toLowerCase())) {
    return setError("villain-form", "That villain is already on file. Search for them instead.");
  }

  const btn = $("button[type=submit]", f);
  btn.disabled = true;
  try {
    await addDoc(collection(db, "villains"), {
      name,
      aliases: f.aliases.value.split(",").map(s => s.trim()).filter(Boolean),
      origin: f.origin.value.trim(),
      abilities: f.abilities.value.trim(),
      weaknesses: f.weaknesses.value.trim(),
      status: f.status.value,
      level: 0, powers: [], reason: "",
      ...author()
    });
    f.reset();
    toast(`${name} added to the database.`);
    logActivity(`recorded villain ${name}`);
  } catch (err) {
    setError("villain-form", err.code === "permission-denied" ? "You don't have permission to do that." : err.message);
  } finally {
    btn.disabled = false;
  }
});

$("#incident-form").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target;
  setError("incident-form");
  const title = f.title.value.trim();
  const description = f.description.value.trim();
  if (!title || !f.occurredAt.value || !description) {
    return setError("incident-form", "Add a title, a date and what happened.");
  }

  const btn = $("button[type=submit]", f);
  btn.disabled = true;
  try {
    await addDoc(collection(db, "incidents"), {
      title,
      occurredAt: f.occurredAt.value,
      borough: f.borough.value,
      location: f.location.value.trim(),
      source: f.source.value,
      energy: Number(f.energy.value),
      description,
      ...author()
    });
    f.reset();
    $("#i-energy-out").textContent = "0";
    $("#i-date").value = localDateTimeNow();
    toast("Incident report saved.");
    logActivity(`reported incident "${title}" in ${f.borough.value}`);
  } catch (err) {
    setError("incident-form", err.code === "permission-denied" ? "You don't have permission to do that." : err.message);
  } finally {
    btn.disabled = false;
  }
});

/* ---------------------------------------------------------
   8. Step 2: Classify
   --------------------------------------------------------- */
const gauge = $(".gauge");
const levelInput = $("#c-level");

function paintGauge(level) {
  gauge.style.setProperty("--level", level);
  gauge.dataset.level = level;
  $("#c-level-out").textContent = HEAT[level];
}
levelInput.addEventListener("input", () => paintGauge(Number(levelInput.value)));

function renderClassifyList() {
  const list = $("#classify-list");
  $("#classify-empty").hidden = state.villains.length > 0;
  list.innerHTML = state.villains.map(v => `
    <li><button type="button" data-id="${esc(v.id)}" class="${v.id === state.selectedVillainId ? "is-selected" : ""}">
      <span>${esc(v.name)}</span>
      <span class="heat" data-level="${v.level || 0}">${HEAT[v.level || 0]}</span>
    </button></li>`).join("");

  const form = $("#classify-form");
  const submit = $("button[type=submit]", form);
  const v = villainById(state.selectedVillainId);
  submit.disabled = !v || !canClassify();
  if (v && !canClassify()) setError("classify-form", "Only analysts and team leaders can classify threats.");
  else setError("classify-form");
}

$("#classify-list").addEventListener("click", e => {
  const btn = e.target.closest("button[data-id]");
  if (!btn) return;
  selectVillain(btn.dataset.id);
});

function selectVillain(id) {
  state.selectedVillainId = id;
  const v = villainById(id);
  if (!v) return;
  $("#classify-target").textContent = v.name;
  const level = v.level || 1;
  levelInput.value = level;
  paintGauge(level);
  $$("#c-powers input").forEach(cb => (cb.checked = (v.powers || []).includes(cb.value)));
  $("#c-reason").value = v.reason || "";
  renderClassifyList();
}

$("#classify-form").addEventListener("submit", async e => {
  e.preventDefault();
  const v = villainById(state.selectedVillainId);
  if (!v) return;
  if (!canClassify()) return setError("classify-form", "Only analysts and team leaders can classify threats.");

  const level = Number(levelInput.value);
  const powers = $$("#c-powers input:checked").map(cb => cb.value);
  try {
    await updateDoc(doc(db, "villains", v.id), {
      level, powers, reason: $("#c-reason").value.trim(),
      classifiedBy: state.profile.name, classifiedAt: serverTimestamp()
    });
    toast(`${v.name} rated ${HEAT[level]}.`);
    logActivity(`rated ${v.name} as ${HEAT[level]}`);
  } catch (err) {
    setError("classify-form", err.code === "permission-denied" ? "You don't have permission to do that." : err.message);
  }
});

/* ---------------------------------------------------------
   9. Step 3: Link
   --------------------------------------------------------- */
function renderLinkSelects() {
  const opts = `
    <optgroup label="Villains">${state.villains.map(v => `<option value="villain:${esc(v.id)}">${esc(v.name)}</option>`).join("")}</optgroup>
    <optgroup label="Incidents">${state.incidents.map(i => `<option value="incident:${esc(i.id)}">${esc(i.title)}</option>`).join("")}</optgroup>`;
  ["#l-from", "#l-to"].forEach(sel => {
    const el = $(sel);
    const prev = el.value;
    el.innerHTML = opts;
    if (prev && [...el.options].some(o => o.value === prev)) el.value = prev;
  });
  if ($("#l-from").value === $("#l-to").value && $("#l-to").options.length > 1) $("#l-to").selectedIndex = 1;
}

$("#link-form").addEventListener("submit", async e => {
  e.preventDefault();
  setError("link-form");
  const [fromType, fromId] = $("#l-from").value.split(":");
  const [toType, toId] = $("#l-to").value.split(":");
  const type = $("#l-type").value;

  if (!fromId || !toId) return setError("link-form", "Record a villain and an incident first.");
  if (fromId === toId) return setError("link-form", "Pick two different records.");
  if (fromType === "incident" && toType === "incident") return setError("link-form", "Link incidents through the villain behind them.");
  const bothVillains = fromType === "villain" && toType === "villain";
  if (bothVillains && !["allied", "rival", "suspected"].includes(type)) {
    return setError("link-form", "Two villains can be allied, rivals or suspected of working together.");
  }
  if (!bothVillains && ["allied", "rival"].includes(type)) {
    return setError("link-form", "Allied and rival links are only for two villains.");
  }
  if (state.links.some(l => l.fromId === fromId && l.toId === toId && l.type === type)) {
    return setError("link-form", "That connection already exists.");
  }

  const nameOf = (t, id) => (t === "villain" ? villainById(id)?.name : incidentById(id)?.title) || "Unknown";
  const fromName = nameOf(fromType, fromId);
  const toName = nameOf(toType, toId);

  try {
    await addDoc(collection(db, "links"), {
      fromId, fromType, fromName, toId, toType, toName, type,
      note: $("#l-note").value.trim(), ...author()
    });
    $("#l-note").value = "";
    toast("Connection saved.");
    logActivity(`linked: ${fromName} ${RELATIONS[type]} ${toName}`);
  } catch (err) {
    setError("link-form", err.code === "permission-denied" ? "You don't have permission to do that." : err.message);
  }
});

/** Two-column map: villains left, incidents right. Villain-to-villain links curve around the left side. */
function renderGraph() {
  const svg = $("#link-graph");
  const ids = new Set(state.links.flatMap(l => [l.fromId, l.toId]));
  const villains = state.villains.filter(v => ids.has(v.id));
  const incidents = state.incidents.filter(i => ids.has(i.id));
  $("#graph-empty").hidden = state.links.length > 0;
  svg.hidden = state.links.length === 0;
  if (!state.links.length) return;

  const W = 600, H = 420, vx = 170, ix = 440;
  const pos = {};
  const place = (arr, x) => arr.forEach((n, i) => (pos[n.id] = { x, y: ((i + 1) * H) / (arr.length + 1) }));
  place(villains, vx);
  place(incidents, ix);

  const edges = state.links.map(l => {
    const a = pos[l.fromId], b = pos[l.toId];
    if (!a || !b) return "";
    const cls = `edge edge--${l.type}`;
    if (a.x === b.x) { // same column: bow outward
      const bow = a.x - 90;
      return `<path class="${cls}" fill="none" d="M${a.x} ${a.y} Q${bow} ${(a.y + b.y) / 2} ${b.x} ${b.y}"><title>${esc(l.fromName)} ${esc(RELATIONS[l.type])} ${esc(l.toName)}</title></path>`;
    }
    return `<line class="${cls}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"><title>${esc(l.fromName)} ${esc(RELATIONS[l.type])} ${esc(l.toName)}</title></line>`;
  }).join("");

  const short = s => (s.length > 18 ? s.slice(0, 17) + "…" : s);
  const vNodes = villains.map(v => `
    <g class="node node--villain" data-type="villain" data-id="${esc(v.id)}" tabindex="0" style="cursor:pointer">
      <circle cx="${pos[v.id].x}" cy="${pos[v.id].y}" r="13"/>
      <text x="${pos[v.id].x}" y="${pos[v.id].y + 31}">${esc(short(v.name))}</text></g>`).join("");
  const iNodes = incidents.map(i => `
    <g class="node node--incident" data-type="incident" data-id="${esc(i.id)}" tabindex="0" style="cursor:pointer">
      <rect x="${pos[i.id].x - 11}" y="${pos[i.id].y - 11}" width="22" height="22" rx="5"/>
      <text x="${pos[i.id].x}" y="${pos[i.id].y + 31}">${esc(short(i.title))}</text></g>`).join("");

  svg.innerHTML = edges + vNodes + iNodes;
}

$("#link-graph").addEventListener("click", e => {
  const node = e.target.closest(".node");
  if (node) openDetail(node.dataset.type, node.dataset.id);
});
$("#link-graph").addEventListener("keydown", e => {
  const node = e.target.closest?.(".node");
  if (node && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openDetail(node.dataset.type, node.dataset.id); }
});

/* ---------------------------------------------------------
   10. Step 4: Search
   --------------------------------------------------------- */
function renderSearch() {
  const q = $("#s-query").value.trim();
  const type = $("#s-type").value;
  const minLevel = Number($("#s-level").value);
  const needle = q.toLowerCase();

  const linkedNames = id => linksFor(id).map(l => (l.fromId === id ? l.toName : l.fromName)).join(" ");

  let items = [];
  if (type !== "incident") {
    items.push(...state.villains.map(v => ({
      kind: "villain", id: v.id, level: v.level || 0, created: v.createdAt?.seconds || 0,
      title: v.name,
      sub: [v.origin, STATUSES[v.status]].filter(Boolean).join(" · "),
      body: v.abilities || "No abilities recorded.",
      hay: [v.name, ...(v.aliases || []), v.origin, v.abilities, v.weaknesses, v.status, ...(v.powers || []), linkedNames(v.id)].join(" ")
    })));
  }
  if (type !== "villain") {
    items.push(...state.incidents.map(i => ({
      kind: "incident", id: i.id, level: incidentLevel(i), created: i.createdAt?.seconds || 0,
      title: i.title,
      sub: [i.borough, i.location].filter(Boolean).join(" · "),
      body: i.description,
      hay: [i.title, i.location, i.borough, i.description, SOURCES[i.source], linkedNames(i.id)].join(" ")
    })));
  }

  items = items
    .filter(it => (!needle || it.hay.toLowerCase().includes(needle)) && it.level >= minLevel)
    .sort((a, b) => b.level - a.level || b.created - a.created);

  $("#search-count").textContent = items.length
    ? `${items.length} ${items.length === 1 ? "record" : "records"}`
    : "";
  $("#search-empty").hidden = items.length > 0 || (!state.villains.length && !state.incidents.length && !q);

  $("#search-results").innerHTML = items.map(it => `
    <button type="button" class="result ${it.kind === "incident" ? "result--incident" : ""}"
      data-type="${it.kind}" data-id="${esc(it.id)}" data-level="${it.level}">
      <div class="result__meta">
        <span>${it.kind === "villain" ? "Villain" : "Incident"}</span>
        <span class="heat" data-level="${it.level}">${HEAT[it.level]}</span>
      </div>
      <h4>${highlight(it.title, q)}</h4>
      <p>${highlight(it.body, q)}</p>
      <div class="result__meta">
        <span>${highlight(it.sub, q)}</span>
        <span>${linksFor(it.id).length} link${linksFor(it.id).length === 1 ? "" : "s"}</span>
      </div>
    </button>`).join("");
}

["#s-query", "#s-type", "#s-level"].forEach(sel => $(sel).addEventListener("input", renderSearch));
$("#search-form").addEventListener("submit", e => e.preventDefault());
$("#search-results").addEventListener("click", e => {
  const card = e.target.closest(".result");
  if (card) openDetail(card.dataset.type, card.dataset.id);
});

/* ---------------------------------------------------------
   11. Detail dialog
   --------------------------------------------------------- */
const dialog = $("#detail-dialog");

function openDetail(type, id) {
  const connections = linksFor(id).map(l => {
    const note = l.note ? ` <span style="color:var(--smoke-dim)">(${esc(l.note)})</span>` : "";
    return `<li>${esc(l.fromName)} ${esc(RELATIONS[l.type])} <strong>${esc(l.toName)}</strong>${note}</li>`;
  }).join("") || `<li style="color:var(--smoke-dim)">No connections recorded yet.</li>`;

  let title = "", html = "";
  if (type === "villain") {
    const v = villainById(id);
    if (!v) return;
    title = v.name;
    html = `
      <span class="heat" data-level="${v.level || 0}">${HEAT[v.level || 0]}</span>
      <dl>
        ${v.aliases?.length ? `<dt>Aliases</dt><dd>${esc(v.aliases.join(", "))}</dd>` : ""}
        <dt>Status</dt><dd>${esc(STATUSES[v.status] || v.status)}</dd>
        ${v.origin ? `<dt>Origin</dt><dd>${esc(v.origin)}</dd>` : ""}
        ${v.abilities ? `<dt>Abilities</dt><dd>${esc(v.abilities)}</dd>` : ""}
        ${v.weaknesses ? `<dt>Weaknesses</dt><dd>${esc(v.weaknesses)}</dd>` : ""}
        ${v.powers?.length ? `<dt>Power type</dt><dd>${esc(v.powers.map(p => POWERS[p] || p).join(", "))}</dd>` : ""}
        ${v.reason ? `<dt>Why this rating${v.classifiedBy ? ` (${esc(v.classifiedBy)})` : ""}</dt><dd>${esc(v.reason)}</dd>` : ""}
        <dt>Recorded by</dt><dd>${esc(v.createdByName || "Unknown")}</dd>
      </dl>
      <div><strong>Connections</strong><ul>${connections}</ul></div>`;
  } else {
    const i = incidentById(id);
    if (!i) return;
    title = i.title;
    const when = i.occurredAt ? new Date(i.occurredAt).toLocaleString() : "Unknown";
    html = `
      <span class="heat" data-level="${incidentLevel(i)}">${HEAT[incidentLevel(i)]}</span>
      <dl>
        <dt>When</dt><dd>${esc(when)}</dd>
        <dt>Where</dt><dd>${esc([i.location, i.borough].filter(Boolean).join(", "))}</dd>
        <dt>Source</dt><dd>${esc(SOURCES[i.source] || i.source)}</dd>
        <dt>Energy signature</dt><dd>${esc(i.energy)} / 100</dd>
        <dt>What happened</dt><dd>${esc(i.description)}</dd>
        <dt>Reported by</dt><dd>${esc(i.createdByName || "Unknown")}</dd>
      </dl>
      <div><strong>Connections</strong><ul>${connections}</ul></div>`;
  }

  $("#dialog-title").textContent = title;
  $("#dialog-body").innerHTML = html;
  dialog.showModal();
}

$("#dialog-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });

/* ---------------------------------------------------------
   12. Step 5: Review
   --------------------------------------------------------- */
function renderReview() {
  $("#stat-villains").textContent = state.villains.length;
  $("#stat-incidents").textContent = state.incidents.length;
  $("#stat-links").textContent = state.links.length;
  $("#stat-critical").textContent = state.villains.filter(v => (v.level || 0) >= 4).length;

  const top = state.villains.filter(v => (v.level || 0) > 0)
    .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name)).slice(0, 5);
  $("#threats-empty").hidden = top.length > 0;
  $("#top-threats").innerHTML = top.map(v => `
    <li><span class="rank__name">${esc(v.name)}</span>
    <span class="heat" data-level="${v.level}">${HEAT[v.level]}</span></li>`).join("");

  const boroughs = ["Manhattan", "Brooklyn", "Queens", "The Bronx", "Staten Island"];
  const counts = boroughs.map(b => state.incidents.filter(i => i.borough === b).length);
  const max = Math.max(1, ...counts);
  $("#borough-bars").innerHTML = boroughs.map((b, idx) => `
    <div class="bar"><span>${b}</span>
      <div class="bar__track"><div class="bar__fill" style="--pct:${(counts[idx] / max) * 100}%"></div></div>
      <span class="bar__value">${counts[idx]}</span></div>`).join("");
}

function renderFeed(newIds = new Set()) {
  $("#feed-empty").hidden = state.activity.length > 0;
  $("#activity-feed").innerHTML = state.activity.map(a => `
    <li class="${newIds.has(a.id) ? "is-new" : ""}">
      <time>${timeAgo(a.createdAt)}</time>
      <span><strong>${esc(a.name)}</strong> ${esc(a.text)}</span>
    </li>`).join("");
}

/* ---------------------------------------------------------
   13. Render scheduler
   --------------------------------------------------------- */
let renderQueued = false;
function renderAll() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    if (!state.user) return;
    renderClassifyList();
    renderLinkSelects();
    renderGraph();
    renderSearch();
    renderReview();
    renderFeed();
    // keep the classify panel in step if the selected villain changed remotely
    if (!villainById(state.selectedVillainId)) state.selectedVillainId = null;
  });
}

// Refresh relative times in the feed every 30 seconds
setInterval(() => state.user && renderFeed(), 30000);

/* ---------------------------------------------------------
   14. Ember background
   --------------------------------------------------------- */
(function embers() {
  const canvas = $("#ember-canvas");
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w, h, dpr, particles = [];

  const make = (fromBottom = false) => ({
    x: Math.random() * w,
    y: fromBottom ? h + 10 : Math.random() * h,
    r: Math.random() * 2.2 + 0.6,
    vy: Math.random() * 0.6 + 0.25,
    drift: Math.random() * 0.6 - 0.3,
    phase: Math.random() * Math.PI * 2,
    hue: 20 + Math.random() * 30,
    life: Math.random() * 0.5 + 0.5
  });

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(90, Math.max(30, w / 16)));
    particles = Array.from({ length: count }, () => make());
  }

  function frame(t) {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for (const p of particles) {
      p.y -= p.vy;
      p.x += Math.sin(t / 1400 + p.phase) * 0.35 + p.drift * 0.2;
      if (p.y < -10) Object.assign(p, make(true));
      const fade = Math.min(1, p.y / (h * 0.9)) * p.life;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6);
      g.addColorStop(0, `hsla(${p.hue}, 100%, 62%, ${0.85 * fade})`);
      g.addColorStop(1, `hsla(${p.hue}, 100%, 50%, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!reduce && !document.hidden) requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !reduce) requestAnimationFrame(frame); });
  requestAnimationFrame(frame);
})();

setAuthMode("login");
