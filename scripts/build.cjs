const fs = require("node:fs");
const path = require("node:path");
const {buildSync} = require("esbuild");
const root = path.resolve(__dirname, "..");
const reg = process.argv[2] === "--reg";
const booking = reg && process.argv[6] === "booking";
const consentVersion = require("node:crypto").createHash("sha256");
for (const file of ["src/components/Documents.tsx","src/data/business.ts","src/booking/Request.tsx"])
  consentVersion.update(fs.readFileSync(path.join(root,file)));
const rev = consentVersion.digest("hex").slice(0,16);
const assets = path.join(root, "docs");
const out = reg ? path.resolve(process.argv[3]) : assets;
if (reg && path.dirname(out) !== path.join(root, "release")) throw Error("Invalid staging path");
const build = (platform, contents) => buildSync({
  stdin: { contents, loader:"tsx", resolveDir:root },
  absWorkingDir:root, bundle:true, write:false, jsx:"automatic",
  tsconfigRaw:{compilerOptions:{jsx:"react-jsx"}},
  define:{"process.env.NODE_ENV":'"production"', "process.env.FNX_REG":String(reg), "process.env.FNX_BOOKING":String(booking),"process.env.FNX_REV":JSON.stringify(rev), "process.env.FNX_TELEGRAM_PREVIEW":String(!reg && process.env.FNX_TELEGRAM_PREVIEW === "1")},
  platform, format:platform==="browser"?"iife":"cjs", minify:true, charset:reg?"utf8":"ascii",
  loader:{".css":"empty"}, target:"es2020"
}).outputFiles[0].text;
const server = build("node", `
  import Home from "./src/App";
  import {metadata} from "./src/metadata";
  import {renderToString} from "react-dom/server";
  import {phone,vk,maps,services,albums} from "./src/data/content";
  module.exports = {markup:renderToString(<Home/>),metadata,phone,vk,maps,services,albums};
`);
const renderer = {exports:{}};
new Function("module","exports","require",server)(renderer,renderer.exports,require);
const {markup,metadata,phone,vk,maps,services,albums} = renderer.exports;
const extra = reg ? require("./reg-seo.cjs")({out,metadata,phone,vk,maps,services}) : "";
if (reg) {
  if (booking) {
    const api = path.join(out,"api");
    fs.mkdirSync(api,{recursive:true});
    for (const file of ["bootstrap.php","vault.php","submit.php","team.php","worker.php","team.css"]) {
      fs.copyFileSync(path.join(root,"server",file),path.join(api,file));
    }
    const items = Object.fromEntries(services.map(({id,name,rates})=>[id,{name,rates}]));
    items.consult = {name:"Нужна консультация", rates:[null,null,null,null]};
    fs.writeFileSync(path.join(api,"catalog.json"),JSON.stringify({version:rev,services:items}));
  }
  const files = new Set(["ram-studio.webp","centre-sunset.webp","favicon.svg"]);
  for (const dir of ["fonts","licenses"]) {
    const suffix = dir==="fonts" ? ".woff2" : "-license.txt";
    for (const file of fs.readdirSync(path.join(assets,dir))) {
      if (file.endsWith(suffix)) files.add(dir+"/"+file);
    }
  }
  for (const s of services) files.add("covers/"+s.image+".webp");
  for (const album of albums) {
    files.add("covers/album-"+album.id+".webp");
    for (const photo of album.photos) {
      files.add(photo.image);
      files.add(photo.thumb);
    }
  }
  for (const file of files) {
    if (!/^[\w-]+(?:\/[\w-]+)*\.(webp|svg|txt|woff2)$/.test(file)) throw Error(file);
    const target = path.join(out,file);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.copyFileSync(path.join(assets,file),target);
  }
}
const client = build("browser", `
  import Home from "./src/App";
  import {hydrateRoot} from "react-dom/client";
  hydrateRoot(document.getElementById("root"),<Home/>);
`);
const version = require("node:crypto").createHash("sha256").update(client).digest("hex").slice(0,12);
const styleVersion = require("node:crypto").createHash("sha256").update(fs.readFileSync(path.join(root,"src/styles/globals.css"))).digest("hex").slice(0,12);
const html = `<!doctype html><html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${metadata.title}</title>
<meta name="description" content="${metadata.description}">
<meta name="theme-color" content="#07090c">
<meta property="og:title" content="${metadata.openGraph.title}">
<meta property="og:description" content="${metadata.openGraph.description}">
<meta property="og:image" content="${metadata.openGraph.images[0]}">${extra}
<meta property="og:locale" content="ru_RU">
<link rel="icon" href="./favicon.svg?v=mono1">
<link rel="preload" href="./fonts/golos-text-cyrillic.woff2" as="font" type="font/woff2" crossorigin="anonymous">
<link rel="preload" href="./fonts/manrope-cyrillic.woff2" as="font" type="font/woff2" crossorigin="anonymous">
<link rel="stylesheet" href="./style.css?v=${styleVersion}">
<script defer src="./app.js?v=${version}"></script>
</head><body><div id="root">${markup}</div></body></html>`;
if(!html.includes(reg?"Записаться":"Оставить заявку")) throw Error("Unexpected output");
fs.mkdirSync(out,{recursive:true});
buildSync({entryPoints:[path.join(root,"src/animation/phoenix.mjs")], bundle:true, loader:{".svg":"text"}, minify:true, outfile:path.join(out,"phoenix.js")});
fs.copyFileSync(path.join(root,"src/styles/globals.css"),path.join(out,"style.css"));
fs.writeFileSync(path.join(out,"app.js"),client);
fs.writeFileSync(path.join(out,"index.html"),html);
for (const [,file] of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) fs.accessSync(path.join(out,file.split("?")[0]));
for (const [,file] of fs.readFileSync(path.join(out,"style.css"),"utf8").matchAll(/url\(\.\/([^)]+)\)/g)) fs.accessSync(path.join(out,file));
if (/(?:src|href)="\//.test(html)) throw Error("Use relative URLs for GitHub Pages");
console.log("Ready:",fs.readdirSync(out, {recursive:true, withFileTypes:true}).filter(entry => entry.isFile()).length,"files");
