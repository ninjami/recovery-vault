import { Encrypter, Decrypter, armor } from "age-encryption";
import wordlist from "./wordlist.txt";

const WORDS = wordlist.trim().split("\n");

const FILE_NAME = "recovery.age";
const DEFAULT_HEADER = "# Recovery codes. Service names and codes only, no passwords.";
const ARMOR_START = "-----BEGIN AGE ENCRYPTED FILE-----";
const $ = (id) => document.getElementById(id);

// Everything decrypted lives only in this object, in memory.
const state = fresh();
function fresh() {
  return { header: DEFAULT_HEADER, entries: [], passphrase: null, dirty: false,
           openId: null, editingId: null, query: "", pendingBytes: null, pendingName: "", lastArmored: "",
           shownId: null, pendingHandle: null, handle: null, onDisk: null }; // handle: the opened file, where the browser can save back to it
}
let nextId = 1;

// ── Text format: "## Name" starts an entry, the lines under it are its codes ──
function parseVault(text) {
  const header = [], loose = [], entries = [];
  let current = null;
  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const m = /^##\s+(.*\S)\s*$/.exec(line);
    if (m) { current = { id: nextId++, name: m[1], body: [] }; entries.push(current); }
    else if (current) current.body.push(line);
    else if (/^#(\s|$)/.test(line)) header.push(line);
    else loose.push(line);
  }
  const out = entries.map((e) => ({ id: e.id, name: e.name, body: e.body.join("\n").trim() }));
  const looseText = loose.join("\n").trim();
  if (looseText) out.unshift({ id: nextId++, name: "Unsorted", body: looseText });
  return { header: header.join("\n").trim() || DEFAULT_HEADER, entries: out, foreign: !!looseText };
}
function serializeVault() {
  const parts = [state.header.trim(), ""];
  for (const e of state.entries) {
    const body = e.body.trim().split("\n").map((l) => (/^##\s/.test(l) ? " " + l : l)).join("\n");
    parts.push("## " + e.name.trim(), body, "");
  }
  return parts.join("\n");
}

// ── Passphrase: six words picked with the browser's secure random source, joined with dashes ──
const WORD_COUNT = 6;
let suggested = "";
function randomWords() {
  const words = [], buf = new Uint16Array(1);
  const limit = 65536 - (65536 % WORDS.length); // drop values that would favour some words
  while (words.length < WORD_COUNT) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) words.push(WORDS[buf[0] % WORDS.length]);
  }
  return words;
}
// "Maple  orbit-cactus" and "maple-orbit-cactus" are the same phrase.
const splitWords = (text) => text.trim().toLowerCase().split(/[\s-]+/).filter(Boolean);
function fitPhrase() { const t = $("setpass-phrase"); t.style.height = "auto"; t.style.height = t.scrollHeight + 5 + "px"; }
function newSuggestion() {
  suggested = randomWords().join("-");
  $("setpass-phrase").value = suggested; phraseChanged();
}
// A changed phrase has not been stored yet, so the tick is cleared.
function phraseChanged() {
  $("setpass-stored").checked = false; $("setpass-msg").textContent = "";
  $("setpass-note").hidden = $("setpass-phrase").value === suggested;
  fitPhrase();
}

// ── Views ──
function show(view) {
  for (const v of ["unlock", "vault"]) $("view-" + v).hidden = v !== view;
  $("vault-actions").hidden = view !== "vault";
  document.querySelector(".wrap").classList.toggle("is-vault", view === "vault");
  syncStart();
}
// The first screen: an empty vault with nothing opened, saved or added yet.
const isStart = () => !state.passphrase && !state.dirty && !state.entries.some((e) => !e.isNew);
function syncStart() {
  const start = isStart() && !$("view-vault").hidden;
  document.querySelector(".wrap").classList.toggle("is-start", start);
  $("intro").hidden = !start; $("intro-age").hidden = !start; $("facts").hidden = !start; $("import").hidden = !start;
}
function clearSecrets() {
  for (const id of ["unlock-pass", "setpass-phrase"]) $(id).value = "";
  $("setpass-stored").checked = false;
  suggested = "";
  $("unlock-pass").type = "password"; $("btn-show").textContent = "Show"; $("btn-show").setAttribute("aria-pressed", "false");
}
// Forget everything and return to an empty new vault.
function resetToStart() {
  Object.assign(state, fresh());
  clearSecrets();
  for (const id of ["paste-input", "search", "file-input"]) $(id).value = "";
  for (const id of ["save-msg", "start-msg", "unlock-msg", "unlock-file"]) $(id).textContent = "";
  $("copy-enc-row").hidden = true;
  $("lock-confirm").hidden = true;
  $("setpass-form").hidden = true;
  $("paste-box").hidden = true; $("btn-paste-toggle").setAttribute("aria-expanded", "false");
  $("vault-name").textContent = "New vault";
  const first = addEntry(); state.editingId = state.openId = first.id;
  openVault();
}

// ── Opening a file ──
function looksArmored(bytes) {
  return new TextDecoder().decode(bytes.slice(0, 200)).trimStart().startsWith(ARMOR_START);
}
// Until a vault has its own passphrase, opening a file merges the new entries into it.
function newEntries() {
  const out = state.entries.filter((e) => !e.isNew).map((e) => ({ name: e.name, body: e.body }));
  const form = document.querySelector(".entry-form");
  if (form) { // an entry that is typed but not finished counts too
    const editing = state.entries.find((e) => e.id === state.editingId);
    const name = form.querySelector("input").value.trim(), body = form.querySelector("textarea").value.trim();
    if (editing && !editing.isNew) out.splice(out.findIndex((e) => e.name === editing.name && e.body === editing.body), 1);
    if (name || body) out.push({ name: name || "Unsorted", body });
  }
  return out;
}
function mergeInto(entries, added) {
  for (const a of added) {
    const same = entries.find((e) => e.name.toLowerCase() === a.name.toLowerCase());
    if (!same) { entries.push({ id: nextId++, name: a.name, body: a.body }); continue; }
    const have = new Set(same.body.split("\n").map((l) => l.trim()));
    const extra = a.body.split("\n").filter((l) => l.trim() && !have.has(l.trim()));
    same.body = [same.body, ...extra].filter(Boolean).join("\n");
  }
}
const countText = (n) => n + (n === 1 ? " new entry" : " new entries");
function openError(text) { $($("import").hidden ? "save-msg" : "start-msg").textContent = text; }
function offerUnlock(bytes, name, handle = null) {
  $("setpass-form").hidden = true;
  const n = newEntries().length;
  $("unlock-merge").hidden = !n;
  $("unlock-merge").textContent = n ? countText(n) + " will be added to this vault." : "";
  state.pendingBytes = bytes; state.pendingName = name; state.pendingHandle = handle;
  $("unlock-file").textContent = name;
  $("unlock-msg").textContent = ""; $("start-msg").textContent = "";
  show("unlock");
  $("unlock-pass").focus();
}
async function takeFile(file, handle = null) {
  if (!file) return;
  if (file.size > 5e6) { openError("That file is too large to be a vault."); return; }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!bytes.length) { openError("That file is empty."); return; }
  offerUnlock(bytes, file.name, handle);
}
// Chrome and Edge can save back to the file you opened. Safari and Firefox cannot, and download instead.
const canSaveBack = () => "showOpenFilePicker" in window && "showSaveFilePicker" in window;
async function chooseFile() {
  if (!canSaveBack()) { $("file-input").click(); return; }
  let handle;
  try { [handle] = await window.showOpenFilePicker(); }
  catch (err) { if (err?.name !== "AbortError") $("file-input").click(); return; }
  try { takeFile(await handle.getFile(), handle); } catch { openError("That file could not be read."); }
}
$("file-input").addEventListener("change", (e) => takeFile(e.target.files[0]));
// On the first screen a vault file can be dropped anywhere. Elsewhere a drop is ignored, so it cannot navigate away.
addEventListener("dragover", (e) => { e.preventDefault(); $("import").classList.add("over"); });
addEventListener("dragleave", (e) => { if (!e.relatedTarget) $("import").classList.remove("over"); });
addEventListener("drop", (e) => {
  e.preventDefault(); $("import").classList.remove("over");
  if (state.passphrase || $("view-vault").hidden) return;
  const file = e.dataTransfer.files[0], item = e.dataTransfer.items[0];
  // Must be asked for during the drop itself. Browsers without it give a plain file.
  const asked = canSaveBack() && item?.getAsFileSystemHandle ? item.getAsFileSystemHandle().catch(() => null) : null;
  Promise.resolve(asked).then((h) => takeFile(file, h?.kind === "file" ? h : null));
});
for (const id of ["btn-open", "btn-merge-side", "btn-merge-save"]) $(id).addEventListener("click", chooseFile);
$("btn-paste-toggle").addEventListener("click", () => {
  const open = $("paste-box").hidden;
  $("paste-box").hidden = !open; $("btn-paste-toggle").setAttribute("aria-expanded", String(open));
  if (open) $("paste-input").focus();
});
$("btn-paste-open").addEventListener("click", () => {
  const text = $("paste-input").value.trim();
  if (!text.startsWith(ARMOR_START)) { $("start-msg").textContent = "That is not an encrypted vault. It should start with " + ARMOR_START; return; }
  offerUnlock(new TextEncoder().encode(text), "Pasted text");
});

$("unlock-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pass = $("unlock-pass").value;
  if (!pass) return;
  const msg = $("unlock-msg");
  msg.textContent = "Unlocking…";
  $("btn-unlock").disabled = true;
  await new Promise((r) => setTimeout(r, 40)); // let "Unlocking…" paint before the slow key step
  try {
    let bytes = state.pendingBytes;
    if (looksArmored(bytes)) bytes = armor.decode(new TextDecoder().decode(bytes));
    // Try the phrase as typed, then with its words joined by dashes and by spaces.
    const words = splitWords(pass), tries = [pass];
    if (words.length > 1) for (const t of [pass.trim(), words.join("-"), words.join(" ")]) if (!tries.includes(t)) tries.push(t);
    let plain = null, used = null, lastErr = null;
    for (const t of tries) {
      try { const d = new Decrypter(); d.addPassphrase(t); plain = await d.decrypt(bytes); used = t; break; }
      catch (err) { lastErr = err; if (!/no identity matched/.test(String(err && err.message))) break; }
    }
    if (plain === null) throw lastErr;
    let text;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(plain); }
    catch { msg.textContent = "The passphrase is right, but this file holds something other than text, so it cannot be opened here."; return; }
    const added = newEntries(), vault = parseVault(text);
    mergeInto(vault.entries, added);
    const { foreign, ...contents } = vault;
    // Text that does not follow the vault format would be rearranged by saving, so the original is never written to.
    const own = foreign ? { handle: null, onDisk: null } : { handle: state.pendingHandle, onDisk: state.pendingBytes };
    Object.assign(state, fresh(), contents, { passphrase: used, dirty: added.length > 0 }, own);
    $("vault-name").textContent = $("unlock-file").textContent;
    $("unlock-pass").value = "";
    openVault();
    if (added.length) $("save-msg").textContent = countText(added.length) + " added. Save the file to keep " + (added.length === 1 ? "it." : "them.");
    else if (foreign) $("save-msg").textContent = "This file was not made as a vault. If you change it, saving makes a new file and leaves this one alone.";
  } catch (err) {
    msg.textContent = /no identity matched/.test(String(err && err.message))
      ? "Wrong passphrase. Try again."
      : "This file could not be opened. It may not be a vault file.";
  } finally { $("btn-unlock").disabled = false; }
});
$("btn-unlock-back").addEventListener("click", () => {
  state.pendingBytes = state.pendingHandle = null; clearSecrets(); $("file-input").value = "";
  show("vault");
});
$("btn-show").addEventListener("click", () => {
  const show = $("unlock-pass").type === "password";
  $("unlock-pass").type = show ? "text" : "password";
  $("btn-show").textContent = show ? "Hide" : "Show"; $("btn-show").setAttribute("aria-pressed", String(show));
});

// ── Installed from Chrome or Edge: .age files can be opened from the desktop ──
if (location.protocol === "https:" || location.hostname === "localhost") {
  document.head.append(el("link", { rel: "manifest", href: "manifest.webmanifest" }));
}
window.launchQueue?.setConsumer(async ({ files }) => {
  const handle = files?.[0];
  if (!handle) return;
  if (state.passphrase || state.dirty) { $("save-msg").textContent = "Lock this vault first, then open the other file."; return; }
  try { takeFile(await handle.getFile(), handle); } catch { openError("That file could not be read."); }
});

// ── Vault view ──
function openVault() {
  $("save-msg").textContent = ""; $("copy-enc-row").hidden = true;
  $("setpass-form").hidden = true; $("lock-confirm").hidden = true;
  show("vault"); render();
}
// Header actions: Lock once there is something to lock, Save when something changed.
function syncSave() {
  $("btn-lock").hidden = isStart();
  $("btn-save").hidden = !state.dirty || state.editingId != null;
  $("side-merge").hidden = !!state.passphrase || isStart();
}
function setDirty(v) { state.dirty = v; syncSave(); if (v) { $("save-msg").textContent = ""; $("copy-enc-row").hidden = true; } }
function addEntry() { const e = { id: nextId++, name: "", body: "", isNew: true }; state.entries.push(e); return e; }
function startEdit(entry) { state.editingId = entry.id; state.openId = entry.id; render(); const n = $("entry-name-" + entry.id); if (n) n.focus(); }
function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) { if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else n.setAttribute(k, v); }
  for (const k of kids) if (k) n.append(k);
  return n;
}
// Icons are 2.5px round-capped lines on a 24px grid, drawn at 20px.
const ICONS = {
  show: ["M2.5 12C5 7.500 8.500 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-6 6.500-9.500 6.500S5 16.500 2.500 12z", "M12 9.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z"],
  hide: ["M3 10c2.500 3.500 5.500 5 9 5s6.500-1.500 9-5", "M12 15v3.500M6.500 13.500L5 16.500M17.500 13.500l1.500 3"],
  lock: ["M6.5 11h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z", "M8.5 11V8a3.5 3.5 0 0 1 7 0v3"],
  save: ["M12 4v11", "M7.5 10.5L12 15l4.5-4.5", "M5 20h14"],
  plus: ["M12 5v14", "M5 12h14"],
  copy: ["M10 9h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 18 20h-8a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 10 9z", "M5 15V6a2 2 0 0 1 2-2h8"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  edit: ["M4 20h4L19.5 8.5l-4-4L4 16z"],
  trash: ["M5 7h14", "M9.5 7V4.5h5V7", "M7 7l1 13h8l1-13"],
  back: ["M19 12H5", "M11 6l-6 6 6 6"],
  next: ["M9.5 6l6 6-6 6"],
  forward: ["M5 12h14", "M13 6l6 6-6 6"],
  again: ["M19 12a7 7 0 1 1-2.2-5.100", "M19 4v4.500h-4.500"],
  open: ["M12 15V4", "M7.5 8.5L12 4l4.5 4.5", "M5 20h14"],
};
function icon(name) {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
  for (const [k, v] of Object.entries({ width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2.5, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(k, v);
  for (const d of ICONS[name]) { const p = document.createElementNS(ns, "path"); p.setAttribute("d", d); svg.append(p); }
  return svg;
}
function iconButton(name, label, extra) {
  const b = el("button", { type: "button", class: "btn is-outline is-icon is-small" + (extra || ""), "aria-label": label, title: label });
  b.append(icon(name)); return b;
}
$("btn-open").prepend(icon("open")); $("btn-save").prepend(icon("save")); $("btn-lock").append(icon("lock")); $("btn-add").prepend(icon("plus"));

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  try {
    const t = el("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0";
    document.body.append(t); t.select(); const ok = document.execCommand("copy"); t.remove(); return ok;
  } catch { return false; }
}

// Wide screens show the entry list beside the open entry; narrow screens show one at a time.
const wide = matchMedia("(min-width: 720px)");
wide.addEventListener("change", () => {
  if (state.editingId != null) $("side").hidden = isStart() || !wide.matches; // keep what is typed in the form
  else render();
});

function render() {
  const editing = state.editingId != null;
  if (wide.matches && state.openId == null && state.entries.length) state.openId = state.entries[0].id;
  const current = state.entries.find((e) => e.id === state.openId) || null;
  if (!current) state.openId = null;
  const searchable = state.entries.length >= 6;
  if (!searchable && state.query) { state.query = ""; $("search").value = ""; }
  syncSave();
  $("search-wrap").hidden = !searchable;
  syncStart();
  $("side").hidden = isStart() || (!wide.matches && !!current);
  $("side").classList.toggle("is-busy", editing);
  $("detail").hidden = !current;

  const list = $("entries"); list.textContent = "";
  const q = state.query.trim().toLowerCase();
  const shown = state.entries.filter((e) => !e.isNew && (!q || e.name.toLowerCase().includes(q)));
  if (!shown.length) list.append(el("li", { class: "empty", text: q ? "No entry matches that search." : "No entries yet." }));
  for (const e of shown) {
    const isCurrent = wide.matches && e === current;
    const lines = e.body.split("\n").filter((l) => l.trim()).length;
    const item = el("button", { class: "side-item", type: "button" },
      el("span", { class: "name" + (isCurrent ? " mark" : ""), text: e.name || "Untitled" }),
      el("span", { class: "count small", text: String(lines) }));
    if (isCurrent) item.setAttribute("aria-current", "true");
    if (!wide.matches) item.append(icon("next"));
    item.addEventListener("click", () => { if (state.editingId != null) return; state.openId = e.id; state.shownId = null; render(); });
    list.append(el("li", null, item));
  }

  const detail = $("detail"); detail.textContent = "";
  if (!current) return;
  if (!wide.matches && !editing) {
    const back = el("button", { type: "button", class: "quiet with-icon", id: "btn-back" }, icon("back"), el("span", { text: "All entries" }));
    back.addEventListener("click", () => { state.openId = state.shownId = null; render(); });
    detail.append(back);
  }
  detail.append(editing ? renderForm(current) : renderEntry(current));
}

// Values are listed half hidden: "Label: " stays, then two characters and a fixed number of dots,
// so neither the rest nor the length can be read off the screen. Copying works without showing them.
const LABEL = /^([^:]{1,40}:\s+)(\S.*)$/;
function hidden(line) {
  const m = LABEL.exec(line), value = m ? m[2] : line;
  return (m ? m[1] : "") + (value.length >= 8 ? value.slice(0, 2) : "") + "••••••";
}

function renderEntry(e) {
  const shown = state.shownId === e.id;
  const eye = iconButton(shown ? "hide" : "show", shown ? "Hide codes" : "Show codes");
  eye.id = "btn-eye"; eye.setAttribute("aria-pressed", String(shown));
  eye.addEventListener("click", () => { state.shownId = shown ? null : e.id; render(); $("btn-eye")?.focus(); });
  const lines = e.body.split("\n").map((l) => l.trim()).filter(Boolean);
  const edit = iconButton("edit", "Edit");
  edit.addEventListener("click", () => startEdit(e));
  const del = iconButton("trash", "Delete", " alt");
  del.addEventListener("click", () => {
    if (del.dataset.armed) { state.entries = state.entries.filter((x) => x !== e); state.openId = null; setDirty(true); render(); return; }
    del.dataset.armed = "1"; del.classList.remove("is-icon"); del.textContent = "Delete?";
    setTimeout(() => { if (!del.isConnected) return; delete del.dataset.armed; del.classList.add("is-icon"); del.textContent = ""; del.append(icon("trash")); }, 3000);
  });
  const card = el("div", { class: "card" },
    el("div", { class: "card-head" }, el("h2", { text: e.name || "Untitled" }), el("div", { class: "icon-btns" }, lines.length ? eye : null, edit, del)));
  if (!lines.length) { card.append(el("p", { class: "small", text: "This entry is empty." })); return card; }
  const codes = el("ul", { class: "codes" });
  lines.forEach((line, i) => {
    const btn = iconButton("copy", "Copy", " copy-btn" + (i % 2 ? " alt" : ""));
    btn.addEventListener("click", async () => {
      // "Label: value" lines copy only the value.
      const m = LABEL.exec(line);
      const ok = await copyText(m ? m[2] : line);
      if (!ok) return;
      btn.textContent = ""; btn.append(icon("check")); btn.classList.add("is-done");
      setTimeout(() => { btn.textContent = ""; btn.append(icon("copy")); btn.classList.remove("is-done"); }, 1600);
    });
    codes.append(el("li", null, el("span", { class: "code", text: shown ? line : hidden(line) }), btn));
  });
  card.append(codes);
  return card;
}

function renderForm(e) {
  const name = el("input", { id: "entry-name-" + e.id, type: "text", autocomplete: "off", spellcheck: "false", placeholder: "GitHub" });
  name.value = e.name;
  const body = el("textarea", { id: "entry-body-" + e.id, rows: "6", autocomplete: "off", spellcheck: "false", autocapitalize: "off", placeholder: "One code per line" });
  body.value = e.body;
  const msg = el("p", { class: "msg", role: "status" });
  const cancel = el("button", { type: "button", class: "btn is-outline alt", text: "Cancel" });
  const form = el("form", { class: "card entry-form" },
    el("h2", { class: "heading", text: e.isNew ? "New entry" : "Edit entry" }),
    el("div", { class: "field" }, el("label", { for: name.id, text: "Service" }), name),
    el("div", { class: "field" }, el("label", { for: body.id, text: "Codes and notes" }), body),
    el("div", { class: "btns" }, el("button", { type: "submit", class: "btn", text: "Done" }), isStart() ? null : cancel), msg);
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (!name.value.trim()) { msg.textContent = "Give the entry a service name."; name.focus(); return; }
    e.name = name.value.trim(); e.body = body.value.trim(); delete e.isNew;
    state.editingId = null; setDirty(true); render();
  });
  cancel.addEventListener("click", () => {
    if (e.isNew) { state.entries = state.entries.filter((x) => x !== e); state.openId = null; }
    state.editingId = null; render();
  });
  return form;
}

$("search").addEventListener("input", (e) => { state.query = e.target.value; render(); });
$("btn-add").addEventListener("click", () => { if (state.editingId == null) startEdit(addEntry()); });

// ── Saving ──
// The encrypted file is handed to the browser as a normal download. Nothing is uploaded.
function download(text) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/octet-stream" }));
  const a = el("a", { href: url, download: FILE_NAME }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
// Saving into the file itself. Returns "saved", "changed" (someone else wrote to it) or "refused".
const sameBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const readBytes = async (handle) => new Uint8Array(await (await handle.getFile()).arrayBuffer());
async function saveBack(handle, text) {
  try {
    if (state.onDisk && !sameBytes(await readBytes(handle), state.onDisk)) return "changed";
    const w = await handle.createWritable(); // written to a temporary file, swapped in on close
    const bytes = new TextEncoder().encode(text);
    await w.write(bytes); await w.close();
    if (!sameBytes(await readBytes(handle), bytes)) return "refused";
    state.onDisk = bytes;
    return "saved";
  } catch { return "refused"; }
}
async function saveVault() {
  const msg = $("save-msg");
  if (state.editingId != null) { msg.textContent = "Finish the entry you are editing first."; return; }
  if (!state.passphrase) {
    if ($("setpass-form").hidden) { $("setpass-form").hidden = false; newSuggestion(); }
    $("setpass-form").scrollIntoView({ block: "nearest" });
    return;
  }
  $("btn-save").disabled = true;
  // Ask about the file first, while the browser still counts this as your click.
  let handle = state.handle;
  try {
    if (handle && (await handle.requestPermission({ mode: "readwrite" })) !== "granted") handle = null;
    else if (!handle && canSaveBack()) {
      handle = await window.showSaveFilePicker({ suggestedName: FILE_NAME, types: [{ description: "Rekoveri vault", accept: { "application/octet-stream": [".age"] } }] });
      state.onDisk = null; // a place chosen just now, which the browser has confirmed
    }
  } catch (err) {
    if (err?.name === "AbortError") { msg.textContent = "Not saved yet. Press Save file to try again."; $("btn-save").disabled = false; return; }
    handle = null;
  }
  msg.textContent = "Encrypting…";
  await new Promise((r) => setTimeout(r, 40));
  try {
    const enc = new Encrypter(); enc.setPassphrase(state.passphrase);
    const armored = armor.encode(await enc.encrypt(serializeVault()));
    state.lastArmored = armored;
    const result = handle ? await saveBack(handle, armored) : "none";
    if (result === "saved") {
      state.handle = handle;
      $("vault-name").textContent = handle.name;
      setDirty(false);
      msg.textContent = "Saved to " + handle.name + ".";
      return;
    }
    download(armored);
    if (result === "changed") {
      msg.textContent = "The file has changed since you opened it, so it was left alone. Your version was downloaded instead. Open the newer file and add what is missing.";
    } else {
      setDirty(false);
      msg.textContent = (result === "refused" ? "The file could not be written. " : "") + "Downloaded " + FILE_NAME + ". Replace every old copy with it.";
    }
    $("copy-enc-row").hidden = false;
  } catch (err) {
    msg.textContent = "Encrypting failed: " + (err && err.message ? err.message : "unknown error");
  } finally { $("btn-save").disabled = false; }
}
$("btn-save").addEventListener("click", saveVault);
$("btn-copy-enc").addEventListener("click", async () => {
  const ok = await copyText(state.lastArmored);
  $("save-msg").textContent = ok ? "Encrypted text copied. Paste it into a file named " + FILE_NAME + "." : "Copying failed in this browser.";
  if (ok) { state.dirty = false; syncSave(); }
});

$("btn-suggest").addEventListener("click", newSuggestion);
$("btn-suggest").prepend(icon("again")); $("btn-setpass-back").prepend(icon("back")); $("btn-setpass-save").prepend(icon("save"));
$("setpass-phrase").addEventListener("input", () => {
  const t = $("setpass-phrase");
  if (/[\r\n]/.test(t.value)) t.value = t.value.replace(/[\r\n]+/g, " ").trim(); // one line only
  phraseChanged();
});
$("setpass-phrase").addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
function drawCopyPass(done) {
  $("btn-copy-pass").replaceChildren(icon(done ? "check" : "copy"), el("span", { text: done ? "Copied" : "Copy" }));
  $("btn-copy-pass").classList.toggle("is-done", done);
}
drawCopyPass(false);
$("btn-copy-pass").addEventListener("click", async () => {
  const ok = await copyText($("setpass-phrase").value.trim());
  $("setpass-msg").textContent = ok ? "" : "Copying failed in this browser. Select the phrase and copy it.";
  if (ok) { drawCopyPass(true); setTimeout(() => drawCopyPass(false), 1600); }
});
$("setpass-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const msg = $("setpass-msg"), phrase = $("setpass-phrase").value.trim();
  if (phrase.length < 16) { msg.textContent = "Too short. Use at least 16 characters, or press New words."; return; }
  if (!$("setpass-stored").checked) { msg.textContent = "Store the passphrase first, then tick the box."; return; }
  state.passphrase = phrase; clearSecrets(); msg.textContent = "";
  $("setpass-form").hidden = true;
  saveVault();
});
$("btn-setpass-back").addEventListener("click", () => { $("setpass-form").hidden = true; $("setpass-msg").textContent = ""; clearSecrets(); });

// ── Locking ──
// Ask first if anything would be lost, including text typed into an open entry.
function lock() {
  if (state.dirty || formHasText()) { $("setpass-form").hidden = true; $("lock-confirm").hidden = false; }
  else resetToStart();
}
$("btn-lock").addEventListener("click", lock);
// The logo leads home. With a vault open, home is its list of entries: it never locks, and never drops typed text.
$("btn-home").addEventListener("click", () => {
  if (!$("view-unlock").hidden) $("btn-unlock-back").click();
  else if (!isStart()) {
    $("lock-confirm").hidden = true;
    if (!$("setpass-form").hidden) $("btn-setpass-back").click();
    if (state.editingId == null) { state.openId = state.shownId = null; state.query = $("search").value = ""; render(); }
  }
  scrollTo({ top: 0 });
});
$("btn-lock-yes").addEventListener("click", () => resetToStart());
$("btn-lock-no").addEventListener("click", () => { $("lock-confirm").hidden = true; });
const formHasText = () => state.editingId != null && [...document.querySelectorAll("#detail input, #detail textarea")].some((f) => f.value !== f.defaultValue && f.value.trim());
addEventListener("beforeunload", (e) => { if (state.dirty || formHasText()) e.preventDefault(); });

// Lock by itself after ten idle minutes, unless that would lose changes.
const IDLE_MS = 10 * 60 * 1000;
let lastActive = Date.now();
for (const ev of ["pointerdown", "keydown", "scroll"]) addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true, capture: true });
function lockIfIdle() {
  if (Date.now() - lastActive > IDLE_MS && !isStart() && !state.dirty && state.editingId == null) resetToStart();
}
setInterval(lockIfIdle, 15000);
document.addEventListener("visibilitychange", lockIfIdle);
// If the browser restores this page from its back/forward cache, start clean.
addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });

// ── Guide: rows of slides to click through. The slides are written into the page at build time. ──
{
  const track = $("facts-track");
  const prev = iconButton("back", "Previous"), next = iconButton("forward", "Next", " alt");
  $("facts-nav").append(prev, next);
  let slides = [];
  const current = () => { let best = 0; slides.forEach((sl, i) => { if (Math.abs(sl.offsetLeft - track.scrollLeft) < Math.abs(slides[best].offsetLeft - track.scrollLeft)) best = i; }); return best; };
  const sync = () => { const i = current(); $("facts-count").textContent = (i + 1) + " / " + slides.length; prev.disabled = i === 0; next.disabled = i === slides.length - 1; };
  const go = (i) => {
    const to = slides[Math.max(0, Math.min(slides.length - 1, i))];
    track.scrollTo({ left: to.offsetLeft, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const load = (set) => {
    track.textContent = "";
    track.append($("guide-" + set).content.cloneNode(true));
    slides = [...track.children];
    track.scrollTo({ left: 0, behavior: "auto" });
    for (const k of ["use", "safe", "without"]) $("tab-" + k).setAttribute("aria-selected", String(set === k));
    sync();
  };
  $("tab-use").addEventListener("click", () => load("use"));
  $("tab-safe").addEventListener("click", () => load("safe"));
  $("tab-without").addEventListener("click", () => load("without"));
  $("btn-terminal").addEventListener("click", () => {
    load("without");
    $("facts").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    $("tab-without").focus({ preventScroll: true });
  });
  prev.addEventListener("click", () => go(current() - 1));
  next.addEventListener("click", () => go(current() + 1));
  track.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(current() + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(current() - 1); }
  });
  track.addEventListener("scroll", sync, { passive: true });
  load("use");
}

resetToStart();
