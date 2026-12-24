// Builds dist/recovery-vault.html: one file with everything inside and no outside requests.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { templates } from "./src/guide.js";

const read = (p) => readFileSync(p, "utf8");
const b64 = (p) => readFileSync(p).toString("base64");
const cspHash = (t) => `'sha256-${createHash("sha256").update(t).digest("base64")}'`;

// Not minified, so the result can be read and compared.
const js = await build({ entryPoints: ["src/app.js"], bundle: true, format: "esm", target: "es2022", charset: "utf8", loader: { ".txt": "text" }, legalComments: "inline", write: false });
const script = "\n" + js.outputFiles[0].text;
const style = "\n" + read("src/style.css").replace(/url\(\.\/(fonts\/[\w-]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${b64("src/" + f)})`);
if (/<\/(script|style)/i.test(script + style)) throw new Error("closing tag inside inline code");

const csp = [
  "default-src 'none'",               // nothing may load or connect unless listed below
  `script-src ${cspHash(script)}`,    // only this exact script
  `style-src ${cspHash(style)}`,      // only this exact stylesheet
  "img-src data:", "font-src data:",  // only what is embedded in the file
  "manifest-src 'self'",               // the install information, only from the same site
  "connect-src 'none'", "form-action 'none'", "base-uri 'none'",
  "require-trusted-types-for 'script'", "trusted-types 'none'", // text can never become markup
].join("; ");

const notices = readdirSync("licenses").sort().map((f) => `== ${f} ==\n\n${read("licenses/" + f).trim()}`).join("\n\n").replace(/--+/g, (d) => "- ".repeat(d.length).trim());
const parts = { CSP: csp, STYLE: style, SCRIPT: script, TEMPLATES: templates, LOGO: `data:image/svg+xml;base64,${b64("src/ninjami-head.svg")}` };
const html = read("src/index.html").replace(/%(CSP|STYLE|SCRIPT|TEMPLATES|LOGO)%/g, (_, k) => parts[k])
  + `<!--\nThird-party notices\n\n${notices}\n-->\n`;

mkdirSync("dist", { recursive: true });
writeFileSync("dist/recovery-vault.html", html);
mkdirSync("site", { recursive: true });
writeFileSync("site/manifest.webmanifest", JSON.stringify({
  id: "/", name: "Recovery vault", short_name: "Vault", start_url: "/", scope: "/", display: "standalone",
  description: "Keep your recovery codes apart from your passwords, in one encrypted age file.",
  background_color: "#f6f4ef", theme_color: "#f6f4ef",
  icons: [192, 512].map((n) => ({ src: `data:image/png;base64,${b64(`src/icon-${n}.png`)}`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" })),
  file_handlers: [{ action: "/", accept: { "application/age": [".age"] } }],
  launch_handler: { client_mode: "navigate-new" }, // each file gets its own window
}, null, 2) + "\n");
writeFileSync("site/index.html", html); // the same bytes, under the name a web host expects
const sum = createHash("sha256").update(html).digest("hex");
writeFileSync("dist/SHA256SUMS", `${sum}  recovery-vault.html\n`);
console.log(`dist/recovery-vault.html  ${(html.length / 1024).toFixed(0)} KB  ${sum}`);
