// Rebuild with esbuild scripts/phoenix.mjs --bundle --minify --outfile=docs/phoenix.js (three 0.187.0)
import * as T from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

window.mountPhoenix=(el)=>{
 const canvas=document.createElement("canvas")
 const context=canvas.getContext("webgl2",{alpha:true,antialias:true})
 if(!context)return
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
 renderer.setPixelRatio(Math.min(2,window.devicePixelRatio))
 const scene=new T.Scene(),group=new T.Group()
 const camera=new T.PerspectiveCamera(36,1,1,2000)
 camera.position.z=720
 const room=new RoomEnvironment(),filter=new T.PMREMGenerator(renderer)
 const reflection=filter.fromScene(room,0.04)
 scene.environment=reflection.texture
 filter.dispose();room.dispose()
 const colors=[0x1767ad,0x92d6ff,0x2280d6,0xc3eeff,0x0c5d9c,0xaedfff,0x65b5e8,0x3089d2,0xceefff]
 const paths=["M237 25 C224 123 143 106 107 203 C83 269 139 335 215 284 C163 296 151 233 184 197 C221 156 274 132 237 25Z","M237 25 C267 149 160 131 146 231 C140 271 170 304 215 284 C166 296 149 237 184 197 C222 157 274 132 237 25Z","M180 258 Q184 238 197 226 C203 161 261 186 296 129 Q300 168 278 192 Q304 200 320 220 Q294 207 273 214 C373 222 372 334 309 385 C365 273 260 186 180 258Z","M180 258 C260 186 365 273 309 385 C353 298 252 192 180 258Z","M236 259 Q298 277 316 348 Q311 379 283 401 C288 314 266 291 236 259Z","M236 259 C291 303 283 365 283 370 Q260 445 154 395 C255 423 271 314 236 259Z","M234 278 Q261 344 213 386 Q188 396 157 388 Q222 359 234 278Z","M97 261 C100 352 217 362 234 278 C228 345 177 396 130 372 Q66 335 97 261Z","M119 288 Q165 318 215 284 Q191 331 143 321 Q125 310 119 288Z"]
 const svg=new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg">'+paths.map(d=>'<path d="'+d+'"/>').join("")+'</svg>')
 svg.paths.forEach((path,i)=>{
   const geometry=new T.ExtrudeGeometry(path.toShapes(),{depth:25,bevelSegments:5,bevelThickness:3,bevelSize:1.55,curveSegments:26})
   geometry.translate(-220,-220,[-22,-15,-24,-17,-15,-10,-15,-11,-7][i])
   const panel=new T.Mesh(geometry,new T.MeshStandardMaterial({color:colors[i],metalness:.85,roughness:.19,envMapIntensity:1.65}))
   panel.scale.y=-1
   group.add(panel)
 })
 const key=new T.DirectionalLight(0xd8faff,2.4)
 key.position.set(1,1,2)
 const rim=new T.DirectionalLight(0x349bff,3.8)
 rim.position.set(-2,-1,.3)
 scene.add(key,rim,group)
 const strip=new T.PointLight(0xc8eeff,2.1e5)
 scene.add(strip)
 let raf=0,rx=-.06,ry=-.3,hover=false,visible=false,last=0,phase=0
 const playing=()=>visible&&!document.hidden&&el.dataset.paused!=="true"
 group.rotation.y=ry
 group.rotation.x=rx
 function draw(now){
   if(!playing())return
   raf=requestAnimationFrame(draw)
   if(now-last<32)return
   const dt=last?Math.min((now-last)/1000,.06):0
   last=now
   phase=(phase+dt*Math.PI*2/12)% (Math.PI*2)
   const ease=1-Math.exp(-dt*7)
   // The emblem turns like a hanging metal badge, with a light moving separately.
   const y=hover?ry:.54*Math.sin(phase-.61)
   const x=hover?rx:-.06+.1*Math.sin(2*phase)
   group.rotation.x+=(x-group.rotation.x)*ease
   group.rotation.y+=(y-group.rotation.y)*ease
   strip.position.set(380*Math.cos(phase),220*Math.sin(phase*2),205)
   key.position.set(Math.sin(phase)*2,1.3,2)
   rim.intensity=3.5+1.25*Math.cos(phase)
   renderer.render(scene,camera)
 }
 function update(){
   cancelAnimationFrame(raf)
   last=0
   if(playing())raf=requestAnimationFrame(draw)
 }
 function fit(){
  camera.aspect=el.clientWidth/Math.max(el.clientHeight,1)
  camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight,false)
  renderer.render(scene,camera)
 }
 function move(e){if(playing()&&e.pointerType!=="touch"){
  const r=el.getBoundingClientRect()
  hover=true;ry=((e.clientX-r.left)/r.width-.5)*1.8
  rx=((e.clientY-r.top)/r.height-.5)*1.15
 }}
 function reset(){hover=false}
 const size=new ResizeObserver(fit)
 const watching=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()})
 const motion=new MutationObserver(update)
 motion.observe(el,{attributes:true,attributeFilter:["data-paused"]})
 watching.observe(el)
 document.addEventListener("visibilitychange",update)
 strip.position.set(380,0,205)
 fit();size.observe(el)
 el.appendChild(canvas)
 el.querySelector("img").style.opacity="0"
 el.addEventListener("pointermove",move);el.addEventListener("pointerleave",reset)
 return ()=>{
  cancelAnimationFrame(raf);size.disconnect();watching.disconnect();motion.disconnect()
  document.removeEventListener("visibilitychange",update)
  el.removeEventListener("pointermove",move);el.removeEventListener("pointerleave",reset)
  group.children.forEach(m=>{m.geometry.dispose();m.material.dispose()})
  reflection.dispose();renderer.dispose();canvas.remove()
  el.querySelector("img").style.opacity="1"
 }
}
