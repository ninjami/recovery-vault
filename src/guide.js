// Build-time only: turns the guide text and drawings into static markup.
// ── Pictures for the guide: marker lines on a 360 x 220 sheet, built from a few shapes ──
const at = (x, y, g, more = "") => `<g transform="translate(${x} ${y}) ${more}">${g}</g>`;
const solid = (d) => `<path class="k" transform="translate(4 4)" d="${d}"/><path class="o" d="${d}"/>`;
const line = (d) => `<path class="l" d="${d}"/>`;
const label = (x, y, t, c = "") => `<text class="${c}" x="${x}" y="${y}">${t}</text>`;
const padlock = `<path class="l" d="M5 11V7a7 7 0 0 1 14 0v4"/><path class="k" d="M1 11h22v16H1z"/>`;
const sheet = "M5 1h36l21 21v53q0 4-4 4H5q-4 0-4-4V5q0-4 4-4z";
const vaultFile = solid(sheet) + line("M41 1v17q0 4 4 4h17") + at(20, 35, padlock);
const cloud = solid("M22 56C2 56 0 34 18 31 17 11 43 3 55 17 72 9 88 22 83 36 101 38 98 56 83 56Z");
const laptop = solid("M14 1h70q4 0 4 4v44H10V5q0-4 4-4z") + solid("M2 49h94l-6 10H8z");
const arrow = line("M0 0h44M33-10l11 10-11 10");
const bigLock = (open) => line(open ? "M22 58V36a28 28 0 0 1 54-10" : "M22 58V36a28 28 0 0 1 56 0v22") + solid("M8 58h84q6 0 6 6v50q0 6-6 6H8q-6 0-6-6V64q0-6 6-6z") + `<circle class="k" cx="50" cy="84" r="6"/>` + line("M50 88v14");
const win = (w, h) => solid(`M6 1h${w - 12}q5 0 5 5v${h - 12}q0 5-5 5H6q-5 0-5-5V6q0-5 5-5z`) + line(`M1 22h${w - 2}`) + `<circle class="k" cx="13" cy="11.500" r="1.500"/><circle class="k" cx="23" cy="11.500" r="1.500"/>`;
const chip = (w, h) => `M7 1h${w - 14}q6 0 6 6v${h - 14}q0 6-6 6H7q-6 0-6-6V7q0-6 6-6z`;
const die = (n) => solid(chip(46, 46)) + ({ 1: [[23, 23]], 2: [[14, 14], [32, 32]], 3: [[13, 13], [23, 23], [33, 33]], 4: [[14, 14], [32, 14], [14, 32], [32, 32]], 5: [[13, 13], [33, 13], [23, 23], [13, 33], [33, 33]] })[n].map(([x, y]) => `<circle class="k" cx="${x}" cy="${y}" r="2.500"/>`).join("");
const grid6 = (cell) => [0, 1, 2, 3, 4, 5].map((i) => at(28 + (i % 3) * 104, 48 + Math.floor(i / 3) * 70, cell(i))).join("");
const PICS = {
  words: grid6((i) => solid(chip(92, 46)) + label(18, 29, i + 1, "m") + line(`M34 24h${[40, 30, 44, 34, 42, 28][i]}`)),
  onefile: `<path class="p" d="M148 72C100 84 66 92 62 116M180 98v18M212 72c48 12 82 20 86 44"/>` + at(149, 6, vaultFile) + at(16, 126, cloud) + at(133, 126, cloud) + at(249, 124, laptop) + label(64, 208, "iCloud Drive") + label(181, 208, "Google Drive") + label(298, 208, "Your computer"),
  open: at(26, 70, vaultFile) + at(108, 112, arrow) + at(176, 34, win(158, 150)) + `<path class="p" d="M196 74h118v92H196z"/>` + line("M255 98v42M241 126l14 14 14-14"),
  unlock: at(42, 46, bigLock(true)) + at(176, 92, solid(chip(156, 48))) + [0, 1, 2, 3, 4, 5].map((i) => line(`M${192 + i * 21} 116h12`)).join(""),
  copy: at(46, 28, solid(chip(268, 164))) + [0, 1, 2].map((i) => line(`M70 ${62 + i * 50}h${[112, 90, 104][i]}`)).join("") + line("M62 86h236M62 136h236")
    + [0, 2].map((i) => line(`M272 ${53 + i * 50}h16v18h-16zM266 ${64 + i * 50}V${47 + i * 50}h15`)).join("") + at(260, 94, `<path class="k" d="${chip(34, 34)}"/><path class="w" d="M9 17l6 6 11-12"/>`),
  replace: at(50, 58, vaultFile) + label(82, 168, "New") + at(152, 98, arrow) + at(240, 58, `<path class="p" d="${sheet}"/>` + line("M20 32l22 22M42 32L20 54")) + label(272, 168, "Old"),
  lock: at(130, 42, bigLock(false)) + line("M32 92h62M32 118h44M32 144h56") + line("M268 92h62M268 118h44M268 144h56"),
  many: grid6(() => solid(chip(92, 46)) + label(46, 29, "7,776", "m")) + [0, 1].map((r) => [0, 1].map((c) => label(128 + c * 104, 76 + r * 70, "×")).join("")).join(""),
  slow: at(110, 30, line("M58 14V2M44 2h28M106 28l10-10") + `<circle class="k" cx="62" cy="84" r="66"/><circle class="o" cx="58" cy="80" r="66"/>` + line("M58 80V40M58 80l24 14M58 22v6M58 132v6M0 80h6M110 80h6")),
  terminal: at(40, 34, win(280, 150)) + `<text class="m s" x="62" y="92">$ age -d recovery.age</text><text class="m s" x="62" y="118">Enter passphrase:</text>` + `<path class="k" d="M210 107h8v13h-8z"/>`,
  sealed: at(92, 42, vaultFile, "scale(1.6)") + at(196, 88, `<path class="k" d="M34 2l28 10v24c0 20-14 32-28 38C20 68 6 56 6 36V12z"/><path class="w" d="M21 37l10 10 18-20"/>`),
  three: `<path class="p" d="M104 60l44 28M104 160l44-28M214 110h38"/>` + at(149, 70, vaultFile) + at(24, 36, solid(chip(80, 44))) + label(64, 63, "Go", "m") + at(24, 140, solid(chip(80, 44))) + label(64, 167, "Rust", "m") + at(254, 88, solid(chip(92, 44))) + label(300, 115, "TypeScript", ""),
  repo: line("M50 70h260M100 70c30 0 20 80 60 80h70c36 0 26-80 56-80") + [50, 180, 310].map((x) => `<circle class="o" cx="${x}" cy="70" r="13"/>`).join("") + at(172, 124, solid(chip(52, 52)) + at(14, 11, padlock)),
  dice: [1, 4, 2, 5, 3].map((n, i) => at(26 + i * 64, i % 2 ? 78 : 64, die(n), `rotate(${[-5, 4, -3, 6, -4][i]})`)).join("") + label(180, 162, "= one word"),
  device: at(28, 44, laptop, "scale(1.75)") + at(94, 58, padlock, "scale(1.7)") + at(238, 68, cloud) + line("M244 134l84-76"),
  gone: at(36, 38, `<path class="p" d="M6 1h138q5 0 5 5v128q0 5-5 5H6q-5 0-5-5V6q0-5 5-5zM1 22h148"/>` + line("M58 62l34 34M92 62l-34 34")) + at(226, 42, vaultFile, "scale(1.6)"),
  install: at(40, 34, win(280, 150)) + `<text class="m s" x="62" y="104">$ brew install age</text><path class="k" d="M214 93h8v13h-8z"/>`,
  plain: at(84, 20, solid("M6 1h146l38 38v134q0 5-5 5H6q-5 0-5-5V6q0-5 5-5z") + line("M152 1v33q0 5 5 5h33")) + [["## GitHub", 62], ["3f9a1-c07d2", 84], ["8b44e-19fa0", 104], ["## Google", 142], ["4821 0937", 164]].map(([t, y]) => `<text class="m s" x="106" y="${y}">${t}</text>`).join(""),
  beside: at(50, 34, solid("M6 1h70l18 20h154q6 0 6 6v116q0 6-6 6H6q-5 0-5-6V7q0-6 5-6z")) + at(92, 78, vaultFile) + at(192, 92, solid(chip(76, 52))) + label(230, 123, "age", "m"),
  apart: at(24, 48, win(130, 104)) + at(44, 90, solid(chip(90, 40))) + [0, 1, 2, 3].map((i) => `<circle class="k" cx="${66 + i * 15}" cy="110" r="3"/>`).join("") + `<path class="p" d="M184 26v158"/>` + at(238, 62, vaultFile) + label(89, 184, "Passwords") + label(272, 184, "Recovery codes"),
  noreset: at(130, 42, bigLock(false)) + label(56, 118, "?", "q") + label(306, 118, "?", "q"),
};

// ── Guide: rows of slides to click through. Text between `backticks` is set as code. ──
const GUIDE = {
  use: [
    ["Why not in the password manager?", "Two locks, two places", "A recovery code gets you past 2FA. If it sits next to your password, one break-in gives away both. So keep the passwords there and this file somewhere else. The passphrase for this file can live there too, as long as the file does not.", "apart"],
    ["Step 1", "Start a vault", "Type a service and its codes, press Done, then save. The page gives you a passphrase. Copy it into your password manager before you go on.", "words"],
    ["Step 2", "Keep one file", "Your vault is a single file, `recovery.age`. Keep it in iCloud Drive or Google Drive, with a copy on your computer. It is encrypted, so those copies are safe to sync.", "onefile"],
    ["Step 3", "Open it here", "Press Open vault and choose the file, or drop it on this page. Nothing is uploaded. Entries you had already typed are added to it.", "open"],
    ["Step 4", "Unlock", "Paste or type your passphrase. Spaces or dashes both work, and capitals do not matter.", "unlock"],
    ["Step 5", "Copy or change", "Use the copy icon next to a code. Add, edit or delete entries when a service gives you new codes.", "copy"],
    ["Step 6", "Save, then replace", "If you changed anything, press Save file. In Chrome and Edge on a computer, it saves into the file you opened. In other browsers you get a new file, so put it where the old one was.", "replace"],
    ["Step 7", "Lock", "Press the lock when you are done. If you only looked, there is nothing to save. The page also locks itself after ten idle minutes.", "lock"],
  ],
  safe: [
    ["The passphrase", "221 sextillion", "Six random words from a list of 7,776 make that many possible phrases. At a billion guesses a second, finding yours would take about 3.5 million years on average.", "many"],
    ["Slow on purpose", "256 MB per guess", "Every guess has to run scrypt, which takes about a second and 256 MB of memory. One try is nothing. Billions of tries need a data centre.", "slow"],
    ["The format", "`age`, since 2019", "Designed by Filippo Valsorda, a long-time maintainer of Go's cryptography libraries, and Ben Cartwright-Cox, to replace gpg for encrypting files. The format is open and its specification is short.", "terminal"],
    ["The cipher", "ChaCha20-Poly1305", "Your codes are sealed with the cipher WireGuard VPNs use, one of the ciphers behind HTTPS. It also detects tampering, so a changed file refuses to open.", "sealed"],
    ["Used for real secrets", "SOPS prefers it", "SOPS, a common tool for keeping secrets in code repositories, tells its users to choose `age` over PGP when they can.", "repo"],
    ["The word list", "Five dice per word", "The words come from the EFF's list, built so that each word matches five dice rolls. 6 x 6 x 6 x 6 x 6 is 7,776.", "dice"],
    ["Where it runs", "On this device", "The file is decrypted in your browser's memory. There is no server and no account, and the page carries everything it needs, so it also works offline.", "device"],
    ["What it cannot do", "No reset", "Lose the passphrase and the codes are gone. Nobody can recover them, which is also why nobody can take them. A device with malware on it is not safe either.", "noreset"],
  ],
  without: [
    ["If this page disappears", "Your file still opens", "Nothing in the file is unique to this page. It is an ordinary `age` file, an open format with a public specification. This page is only a friendlier way to edit it.", "gone"],
    ["Other programs", "Go, Rust, TypeScript", "The `age`, `rage` and `typage` programs are written separately and open each other's files. This page uses `typage`. Any of them can open your vault.", "three"],
    ["Step 1", "Install `age`", "It is free. On a Mac with Homebrew: `brew install age`. On Windows: `winget install --id FiloSottile.age`. On Debian or Ubuntu: `apt install age`.", "install"],
    ["Step 2", "Run one command", "In the folder with your vault, run `age -d recovery.age`. Enter the passphrase exactly as you stored it, with the dashes.", "terminal"],
    ["Step 3", "Read your codes", "They appear as plain text, each service with its codes below it. To make a vault this way, put the text in a file and run `age -a -p -o recovery.age codes.txt`.", "plain"],
    ["Extra insurance", "Keep `age` beside it", "Save a copy of the `age` program in the same folder as your vault. Then you do not depend on any website, this one included.", "beside"],
  ],
};

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const withCode = (t) => t.split("`").map((x, i) => (i % 2 ? `<code>${esc(x)}</code>` : esc(x))).join("");
export const templates = Object.entries(GUIDE).map(([set, slides]) => `<template id="guide-${set}">` + slides.map(([kicker, big, text, pic]) =>
  `<div class="fact-slide"><svg class="pic" viewBox="0 0 360 220" aria-hidden="true">${PICS[pic]}</svg><div class="fact-text"><p class="small">${esc(kicker)}</p><p class="big">${withCode(big)}</p><p>${withCode(text)}</p></div></div>`).join("\n") + `</template>`).join("\n");
