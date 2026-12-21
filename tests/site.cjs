const fs=require('node:fs'),assert=require('node:assert/strict')
const built=require("esbuild").buildSync({stdin:{contents:'export * from "./src/data/content";export {draftURL} from "./src/booking/MailPreview"',resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',jsx:'automatic',write:false}).outputFiles[0].text
const dummy={exports:{}}
new Function('module','exports','require',built)(dummy,dummy.exports,require)
const {services,carClasses,estimate,consultation,albums,related,serviceIndex,draftURL}=dummy.exports
const tariffs={wash:[1500,1700,1900,2100],signature:[3000,3400,3700,4100],body:[900,1000,1100,1200],lights:[2000,2000,2000,2000],spot:[2000,2000,2000,2000],polish:[14000,16000,18000,18000],interior:[14000,16000,18000,20000],ceramic:[15000,15000,17000,17000],rims:[8000,8000,8000,8000],prep:[12000,12000,12000,12000],filmcare:[24000,24000,28000,28000],leather:[9000,9000,11000,11000],rain:[4000,4000,5000,5000]}
assert.equal(services.length,20);assert.equal(carClasses.length,4)
for(const s of services){
 assert.ok(fs.existsSync('docs/covers/'+s.image+'.webp'))
 for(const i of carClasses.keys()){
  const rate=tariffs[s.id]?.[i]
  if(rate)assert.equal(Number(estimate(s,i).replace(/\D/g,'')),rate)
  else assert.equal(estimate(s,i),consultation)
 }
}
assert.equal(new Set(services.filter(s=>!s.extra).map(s=>s.image)).size,12)
for(const a of albums){
 assert.ok(fs.existsSync('docs/covers/album-'+a.id+'.webp'))
 assert.ok(a.photos.length)
 assert.equal(new Set(a.photos.map(p=>p.image)).size,a.photos.length)
}
for(const a of albums)for(const p of a.photos){
 assert.ok(p.image.startsWith("photos/"+a.id+"/"),p.image)
 assert.ok(p.thumb.startsWith("thumbs/"+a.id+"/"),p.thumb)
 assert.ok(fs.existsSync("docs/"+p.image),p.image)
 assert.ok(fs.existsSync("docs/"+p.thumb),p.thumb)
 assert.ok(p.desc.trim())
 if(p.service||a.service)assert.ok(serviceIndex(p.service||a.service)>=0)
}
for (const [k,v] of Object.entries(related))for(const id of [k,...v])assert.ok(serviceIndex(id)>=0)
const recipient=JSON.parse(fs.readFileSync('docs/mail-config.json','utf8').replace(/^\uFEFF/, '')).recipient
const body='Тест: RAM · Плёнка & Керамика +7 000\r\n100 ₽'
assert.equal(recipient,"","Keep private recipients out of docs")
assert.equal(draftURL(recipient,body),"")
assert.equal(draftURL("bad@example.com?cc=another@example.com",body),"")
assert.equal(new URL(draftURL("test@example.com",body)).searchParams.get("body"),body)
console.log("Passed",services.length*carClasses.length,"combinations,",albums.length,"albums,",albums.reduce((n,a)=>n+a.photos.length,0),"photos, mail draft encoding; recipient enabled:",!!recipient)
