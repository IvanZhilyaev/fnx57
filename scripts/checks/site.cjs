const fs=require('node:fs'),assert=require('node:assert/strict')
const built=require("esbuild").buildSync({stdin:{contents:'export * from "./src/data/content";export {draftURL} from "./src/booking/MailPreview"',resolveDir:process.cwd()},bundle:true,format:'cjs',platform:'node',jsx:'automatic',write:false}).outputFiles[0].text
const dummy={exports:{}}
new Function('module','exports','require',built)(dummy,dummy.exports,require)
const {services,carClasses,estimate,consultation,albums,serviceIndex,money,draftURL}=dummy.exports
const offers=require('../../src/data/services.json')
const ids=new Set(offers.map(s=>s.id))
assert.equal(ids.size,offers.length,"Повторяется id услуги")
assert.equal(carClasses.length,4)
assert.ok(services.some(s=>s.card),"Включите хотя бы одну карточку")
assert.equal(new Set(services.map(s=>s.name)).size,services.length,"Повторяются названия услуг")
for(const s of offers){
 assert.match(s.id,/^[a-z0-9-]+$/)
 assert.equal(typeof s.enabled,'boolean',s.id)
 assert.equal(typeof s.card,'boolean',s.id)
 assert.ok(s.name.trim() && s.desc.trim(),s.id)
 assert.match(s.image,/^[a-z0-9-]+$/)
 assert.ok(fs.existsSync('docs/covers/'+s.image+'.webp'),'Нет обложки '+s.image)
 assert.ok(Array.isArray(s.rates) && s.rates.length===4,'Нужно 4 цены для '+s.id)
 assert.ok(Array.isArray(s.related) && new Set(s.related).size===s.related.length,s.id)
 for(const id of s.related) assert.ok(ids.has(id) && id!==s.id,'Неверная связь '+s.id+' → '+id)
 const i=serviceIndex(s.id)
 assert.equal(i>=0,s.enabled,s.id)
 for(const [category,rate] of s.rates.entries()){
  assert.ok(rate===null || (Number.isSafeInteger(rate) && rate>0),'Проверьте цену '+s.id)
  if(s.enabled) assert.equal(estimate(services[i],category),rate===null?consultation:money(rate))
 }
 if(s.enabled)assert.deepEqual(services[i].variants,s.related.filter(id=>serviceIndex(id)>=0))
}
for(const a of albums){
 assert.ok(fs.existsSync('docs/covers/album-'+a.id+'.webp'))
 assert.ok(Array.isArray(a.photos) && a.title.trim())
 if(a.service)assert.ok(ids.has(a.service))
 assert.equal(new Set(a.photos.map(p=>p.image)).size,a.photos.length)
}
for(const a of albums)for(const p of a.photos){
 assert.ok(p.image.startsWith("photos/"+a.id+"/"),p.image)
 assert.ok(p.thumb.startsWith("thumbs/"+a.id+"/"),p.thumb)
 assert.ok(fs.existsSync("docs/"+p.image),p.image)
 assert.ok(fs.existsSync("docs/"+p.thumb),p.thumb)
 assert.ok(p.desc.trim())
 for(const id of [p.service,a.service])if(id)assert.ok(ids.has(id),"Проверьте услугу в albums.json: "+id)
}
const recipient=JSON.parse(fs.readFileSync('docs/mail-config.json','utf8').replace(/^\uFEFF/, '')).recipient
const body='Тест: RAM · Плёнка & Керамика +7 000\r\n100 ₽'
assert.equal(recipient,"","Keep private recipients out of docs")
assert.equal(draftURL(recipient,body),"")
assert.equal(draftURL("bad@example.com?cc=another@example.com",body),"")
assert.equal(new URL(draftURL("test@example.com",body)).searchParams.get("body"),body)
console.log("Passed",services.length*carClasses.length,"combinations,",albums.length,"albums,",albums.reduce((n,a)=>n+a.photos.length,0),"photos, mail draft encoding; recipient enabled:",!!recipient)

const publicApp=fs.readFileSync("docs/app.js","utf8")
assert.ok(publicApp.includes("mail-config.json") && !publicApp.includes("api/submit.php"),"Проверьте режим GitHub Pages")
assert.ok(fs.readFileSync("docs/index.html","utf8").includes("Третья фаза в подарок"))
