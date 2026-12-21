import mark from "../../docs/favicon.svg"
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
 const svg=new SVGLoader().parse(mark)
 const metal=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity:1.2})
 svg.paths.forEach((path,i)=>{
   const geometry=new T.ExtrudeGeometry(path.toShapes(),{depth:i?12:55,bevelSegments:5,bevelThickness:4,bevelSize:i?3:6,curveSegments:32})
   geometry.translate(-952,-972,i?28:-35)
   const face=i?metal(0xf6f6f6,.38,.31):metal(0x040404,.65,.38)
   const edge=metal(0x777777,.91,.26)
   const panel=new T.Mesh(geometry,[face,edge])
   panel.scale.set(.34,-.34,.34)
   group.add(panel)
 })
 const key=new T.DirectionalLight(0xffffff,1.8)
 key.position.set(1,1,2)
 const rim=new T.DirectionalLight(0xf3f6ff,3.8)
 rim.position.set(-2,-1,.3)
 scene.add(key,rim,group)
 const strip=new T.PointLight(0xffffff,1.35e5)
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
  group.children.forEach(m=>{m.geometry.dispose();m.material.forEach(material=>material.dispose())})
  reflection.dispose();renderer.dispose();canvas.remove()
  el.querySelector("img").style.opacity="1"
 }
}
