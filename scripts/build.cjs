const fs = require("node:fs");
const path = require("node:path");
const {buildSync} = require("esbuild");
const root = path.resolve(__dirname, "..");
const out = path.join(root, "docs");
const build = (platform, contents) => buildSync({
  stdin: { contents, loader:"tsx", resolveDir:root },
  absWorkingDir:root, bundle:true, write:false, jsx:"automatic",
  tsconfigRaw:{compilerOptions:{jsx:"react-jsx"}},
  define:{"process.env.NODE_ENV":'"production"'},
  platform, format:platform==="browser"?"iife":"cjs", minify:true,
  loader:{".css":"empty"}, target:"es2020"
}).outputFiles[0].text;
const server = build("node", `
  import Home from "./src/App";
  import {metadata} from "./src/metadata";
  import {renderToString} from "react-dom/server";
  module.exports = {markup:renderToString(<Home/>),metadata};
`);
const renderer = {exports:{}};
new Function("module","exports","require",server)(renderer,renderer.exports,require);
const {markup,metadata} = renderer.exports;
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
<meta property="og:image" content="${metadata.openGraph.images[0]}">
<meta property="og:locale" content="ru_RU">
<link rel="icon" href="./favicon.svg?v=mono1">
<link rel="preload" href="./fonts/golos-text-cyrillic.woff2" as="font" type="font/woff2" crossorigin="anonymous">
<link rel="preload" href="./fonts/manrope-cyrillic.woff2" as="font" type="font/woff2" crossorigin="anonymous">
<link rel="stylesheet" href="./style.css?v=${styleVersion}">
<script defer src="./app.js?v=${version}"></script>
</head><body><div id="root">${markup}</div></body></html>`;
if(!html.includes("Оставить заявку")) throw Error("Unexpected output");
fs.mkdirSync(out,{recursive:true});
buildSync({entryPoints:[path.join(root,"src/animation/phoenix.mjs")], bundle:true, loader:{".svg":"text"}, minify:true, outfile:path.join(out,"phoenix.js")});
fs.copyFileSync(path.join(root,"src/styles/globals.css"),path.join(out,"style.css"));
fs.writeFileSync(path.join(out,"app.js"),client);
fs.writeFileSync(path.join(out,"index.html"),html);
for (const [,file] of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) fs.accessSync(path.join(out,file.split("?")[0]));
for (const [,file] of fs.readFileSync(path.join(out,"style.css"),"utf8").matchAll(/url\(\.\/([^)]+)\)/g)) fs.accessSync(path.join(out,file));
if (/(?:src|href)="\//.test(html)) throw Error("Use relative URLs for GitHub Pages");
console.log("Ready:",fs.readdirSync(out, {recursive:true, withFileTypes:true}).filter(entry => entry.isFile()).length,"files");
