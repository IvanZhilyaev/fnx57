"use client";
import {useEffect,useRef,useState, type ReactNode} from "react";
import {Request} from "./request"
import {Notices,DocumentLinks,type DocKey} from "./documents"
import {useScrollLight} from "./motion"
import {mountStudio} from "./studio";
import {gsap} from "gsap";
import {useGSAP} from "@gsap/react";
import {CalendarDays, MapPin, Phone, Menu, X, Star, ChevronLeft, ChevronRight, ChevronDown, List, Clock3, Navigation, Maximize2} from "lucide-react";
import {services,works,reviews,maps,vk,phone,route} from "./content";

const nav=[["services","Услуги"],["work","Наши работы"],["about","О центре"],["reviews","Отзывы"],["contacts","Контакты"]];
const blank={target:"_blank",rel:"noopener noreferrer"};
if(typeof window!=="undefined")gsap.registerPlugin(useGSAP)

const workImage=(image:number|string)=>typeof image==="number"?`./${image}.webp`:`./${image}`

function WorkPhoto({photo}:{photo:number}){
 const panel=useRef<HTMLDivElement>(null)
 const item=works[photo]
 useGSAP(()=>{
   const mm=gsap.matchMedia()
   mm.add("(prefers-reduced-motion: no-preference)",()=>{
     gsap.from(".zoom",{autoAlpha:.4,scale:.99,duration:.28,ease:"power2.out",clearProps:"transform,opacity,visibility"})
   },panel)
   return ()=>mm.revert()
 },{scope:panel,dependencies:[photo],revertOnUpdate:true})
 return <div ref={panel}><img className="zoom" width={1260} height={920} src={workImage(item.image)} alt={item.desc}/></div>
}
function Logo(){
 return <a className="logo" href="#home" aria-label="Феникс, главная"><img src="./favicon.svg" alt="" width="43" height="62"/><span>Феникс<small>Детейлинг-центр</small></span></a>
}
function Stars(){
 return <span aria-label="5 звёзд" role="img" className="stars">{[1,2,3,4,5].map(i=><Star key={i} size={17} fill="currentColor" strokeWidth={1} aria-hidden/>)}</span>
}
function Rating(){
 return <a className="rating" href={maps+"reviews/"} {...blank}><b>Я</b><strong>5,0</strong><Stars/><span>Яндекс Карты</span></a>
}
function Modal({children,close,wide=false}:{children:ReactNode;close:()=>void;wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
   const el=ref.current!;el.showModal();document.body.style.overflow="hidden"
   return ()=>{el.close();document.body.style.overflow=""}
 },[])
 return <dialog ref={ref} className={wide?"wide":""} onCancel={close} aria-labelledby="modalName" onClick={e=>{if(e.target===ref.current)close()}}>
   <div className="dialogBody"><button className="circle close" aria-label="Закрыть" onClick={close}><X/></button>{children}</div>
 </dialog>
}
function Studio({paused}:{paused:boolean}){
 const root=useRef<HTMLDivElement>(null)
 const loop=useRef<gsap.core.Timeline|null>(null)
 const pausedRef=useRef(paused)
 const inView=useRef(false)
 function sync(){
   loop.current?.paused(pausedRef.current||!inView.current||document.hidden)
 }
 useEffect(()=>{pausedRef.current=paused;sync()},[paused])
 useGSAP(()=>{
   const el=root.current!,canvas=el.querySelector("canvas")!,img=el.querySelector("img")!
   const state={phase:0}
   let pass:ReturnType<typeof mountStudio>,lastFrame=-100
   const resize=new ResizeObserver(()=>{pass?.fit();pass?.draw(state.phase)})
   const observer=new IntersectionObserver(([entry])=>{inView.current=entry.isIntersecting;sync()})
   observer.observe(el)
   function init(){
    if(!img.naturalWidth)return
    pass=mountStudio(canvas,img)
    if(pass){pass.draw(state.phase);resize.observe(el)}
    else el.classList.add("fallback")
   }
   if(img.complete)init()
   else img.addEventListener("load",init,{once:true})
   const tl=gsap.timeline({repeat:-1,paused:true})
   loop.current=tl
   tl.to(state,{duration:10.8,phase:1,ease:"none",onUpdate:()=>{
     const now=performance.now()
     if(now-lastFrame<31)return
     lastFrame=now
     pass?.draw(state.phase)
   }},0)
    .fromTo(".lightBloom",{opacity:.18,scale:.92},{opacity:.78,scale:1.13,duration:2.7,yoyo:true,repeat:3,ease:"sine.inOut"},0)
    .fromTo(".softbox",{xPercent:-115},{xPercent:370,duration:7.3,ease:"power1.inOut"},.55)
   document.addEventListener("visibilitychange",sync)
   sync()
   return ()=>{
    observer.disconnect();resize.disconnect();pass?.dispose()
    loop.current=null;img.removeEventListener("load",init)
    document.removeEventListener("visibilitychange",sync)
   }
 },{scope:root})
 return <div className="scene" ref={root}>
   <div className="stage">
    <img fetchPriority="high" src="./x6m-studio.webp" alt="Серебристый BMW X6 M с табличкой «Феникс» в студийном свете" width={1860} height={845}/>
    <canvas aria-hidden="true"/>
    <div className="lightBloom" aria-hidden="true"/>
    <div className="reflection" aria-hidden="true"><div className="softbox"/></div>
   </div>
 </div>
}

type PhoenixMount=(el:HTMLElement)=>undefined|(()=>void)
type PhoenixWindow=Window & {mountPhoenix?:PhoenixMount,phoenixLoader?:Promise<PhoenixMount>}
function loadPhoenix(){
 const host=window as PhoenixWindow
 if(host.mountPhoenix)return Promise.resolve(host.mountPhoenix)
 if(!host.phoenixLoader)host.phoenixLoader=new Promise<PhoenixMount>((resolve,reject)=>{
  const script=document.createElement("script");script.src="./phoenix.js"
  script.onload=()=>host.mountPhoenix?resolve(host.mountPhoenix):reject()
  script.onerror=()=>{host.phoenixLoader=undefined;reject()}
  document.head.appendChild(script)
 })
 return host.phoenixLoader
}
function Phoenix({paused}:{paused:boolean}){
 const wrap=useRef<HTMLDivElement>(null)
 useEffect(()=>{
   const el=wrap.current!
   let cleanup:(()=>void)|undefined,active=true
   const observer=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return
    observer.disconnect()
    loadPhoenix().then(mount=>{if(active)cleanup=mount(el)}).catch(()=>{/* Keep the SVG in place. */})
   },{rootMargin:"200px"})
   observer.observe(el)
   return ()=>{active=false;observer.disconnect();cleanup?.()}
 },[])
 return <div ref={wrap} className="phoenix" data-paused={paused} aria-hidden><img src="./favicon.svg" width="215" height="310" alt=""/></div>
}
function Testimonials(){
 const track=useRef<HTMLDivElement>(null)
 const [index,setIndex]=useState(0)
 const [visible,setVisible]=useState(3)
 useEffect(()=>{
  const el=track.current!
  const update=()=>{
   const step=el.children[1].getBoundingClientRect().left-el.children[0].getBoundingClientRect().left
   if(step<=0)return
   const count=Math.max(1,Math.round(el.clientWidth/step))
   setVisible(count);setIndex(Math.max(0,Math.min(reviews.length-count,Math.round(el.scrollLeft/step))))
  }
  const obs=new ResizeObserver(update);obs.observe(el);el.addEventListener("scroll",update);update()
  return ()=>{obs.disconnect();el.removeEventListener("scroll",update)}
 },[])
 function move(dir:number){
  const el=track.current!,last=reviews.length-visible
  const to=dir>0?(index>=last?0:Math.min(last,index+visible)):(index===0?last:Math.max(0,index-visible))
  el.scrollTo({left:(el.children[to] as HTMLElement).offsetLeft-(el.children[0] as HTMLElement).offsetLeft})
 }
 return <section id="reviews" className="section wrap">
  <div className="row"><h2>Отзывы клиентов</h2><Rating/></div>
  <div className="reviewRail" aria-label="Выдержки из отзывов на Яндекс Картах" tabIndex={0} ref={track}>
   {reviews.map(([name,date,text,service])=><blockquote key={name+date}>
    <div className="reviewMeta"><Stars/><span>{date}</span></div>
    <p>«{text}»</p><div className="reviewAuthor"><cite>{name}</cite><span>{service}</span></div>
   </blockquote>)}
  </div>
  <div className="reviewBottom"><a className="textLink" href={maps+"reviews/"} {...blank} aria-label="Все отзывы на Яндекс Картах">Все отзывы<span> на Яндекс Картах</span></a>
  <div className="arrows"><span className="reviewCount" aria-live="polite">{index+1}{visible>1?"–"+(index+visible):""} / {reviews.length}</span>
   <button className="circle" aria-label="Предыдущие отзывы" onClick={()=>move(-1)}><ChevronLeft/></button>
   <button className="circle" aria-label="Следующие отзывы" onClick={()=>move(1)}><ChevronRight/></button></div></div>
 </section>
}
export default function Home(){
 const root=useRef<HTMLDivElement>(null)
 useScrollLight(root)
 const [doc,setDoc]=useState<DocKey|null>(null)
 const [menu,setMenu]=useState(false),[mode,setMode]=useState(""),[index,setIndex]=useState(-1),[photo,setPhoto]=useState(0)
 const [reducedMotion,setReducedMotion]=useState(true)
 useEffect(()=>{
   const reduced=window.matchMedia("(prefers-reduced-motion: reduce)")
   const sync=()=>setReducedMotion(reduced.matches)
   sync()
   reduced.addEventListener("change",sync)
   return ()=>reduced.removeEventListener("change",sync)
 },[])
 const gallery=useRef<HTMLDivElement>(null)
 const hero=useRef<HTMLElement>(null)
 useGSAP(()=>{
   const mm=gsap.matchMedia()
   mm.add("(prefers-reduced-motion: no-preference)",()=>{
     const entrance=gsap.timeline({defaults:{duration:.72,ease:"power3.out",clearProps:"transform,opacity,visibility"}})
     entrance.from(".stage",{autoAlpha:.4,duration:1.15},0)
       .from(".lead h1 span span",{yPercent:103,stagger:.09,duration:.85},0)
       .from(".location,.lead p, .lead .actions, .lead .rating",{y:10,autoAlpha:.15,stagger:.06},.16)
   },hero)
   return ()=>mm.revert()
 },{scope:hero})
 const close=()=>setMode("")
 const open=(m:string,i=-1)=>{setMenu(false);setIndex(i);setMode(m)}
 const shift=(d:number)=>setPhoto(p=>(p+d+works.length)%works.length)
 const slide=(n:number)=>{
  const el=gallery.current!,max=el.scrollWidth-el.clientWidth
  const x=el.scrollLeft
  el.scrollTo({left:n>0&&x>=max-2?0:n<0&&x<=2?max:x+n*((el.children[1] as HTMLElement).offsetLeft-(el.children[0] as HTMLElement).offsetLeft)})
 }
 useEffect(()=>{
   const keys=(e:KeyboardEvent)=>{
    if(e.key==="Escape")setMenu(false)
    if(mode==="gallery"&&["ArrowRight","ArrowLeft"].includes(e.key))shift(e.key==="ArrowRight"?1:-1)
   }
   window.addEventListener("keydown",keys)
   return ()=>window.removeEventListener("keydown",keys)
 },[mode])
 const s=services[index],w=works[photo]
 return <div id="home" ref={root} data-still={reducedMotion}>
 <a href="#main" className="skip">Перейти к содержанию</a>
 <header><div className="wrap top">
 <Logo/>
 <nav className={menu?"expanded":""} id="links">{nav.map(([id,text])=><a href={"#"+id} key={id} onClick={()=>setMenu(false)}>{text}</a>)}</nav>
 <div className="call"><a className="tel" href={phone} aria-label="Позвонить +7 906 660-66-65"><Phone size={19}/><span>+7 (906) 660-66-65</span></a>
 <button className="book" onClick={()=>open("request")}>Записаться</button>
 <button className="hamburger" aria-expanded={menu} aria-controls="links" aria-label={menu?"Закрыть меню":"Открыть меню"} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button></div>
 </div></header>
 <main id="main">
 <section className="hero" ref={hero}>
  <Studio paused={reducedMotion||!!mode||!!doc}/>
  <div className="wrap lead">
   <a className="location" href="#contacts"><MapPin size={19}/>Орёл, ул. Весёлая, 2Б</a>
   <h1><span><span>Детейлинг</span></span> <span><span>в Орле</span></span></h1>
   <p>Полировка, керамика и защитная плёнка. <br/>Бережный уход за кузовом и салоном.</p>
   <div className="actions"><button className="btn" onClick={()=>open("request")}><CalendarDays size={20}/>Оставить заявку</button><a className="btn outline" href="#services">Услуги и цены</a></div>
   <Rating/>
  </div>
 </section>
 <section className="section wrap" id="services">
 <div className="row"><h2>Наши услуги</h2><button className="priceLink" onClick={()=>open("prices")}><List size={20}/>Весь прайс</button></div>
 <div className="services">{services.slice(0,6).map((item,i)=><button className="service" key={item.name}
 onPointerMove={event=>{
  if(event.pointerType!=="mouse"||reducedMotion)return
  const el=event.currentTarget,rect=el.getBoundingClientRect()
  el.style.setProperty("--sx",((event.clientX-rect.left)/rect.width*100)+"%")
  el.style.setProperty("--sy",((event.clientY-rect.top)/rect.height*100)+"%")
 }}
 onClick={()=>open("detail",i)}>
 <img loading="lazy" src={"./"+item.image+".webp"} alt="" width={700} height={480}/>
 <i className="beam" aria-hidden="true"/><span className="label"><strong>{item.name}</strong><span>{item.price}</span></span><span className="circle"><ChevronRight size={19} aria-hidden/></span>
 </button>)}</div>
 <p className="note">Цены ориентировочные. Точную стоимость уточняйте при записи.</p>
 </section>
 <section className="section wrap" id="work">
 <div className="row"><h2>Наши работы</h2><div className="arrows"><button className="circle" aria-label="Предыдущая работа" onClick={()=>slide(-1)}><ChevronLeft/></button><button className="circle" aria-label="Следующая работа" onClick={()=>slide(1)}><ChevronRight/></button></div></div>
 <div className="gallery" ref={gallery}>{works.map((item,i)=><button key={item.image} onClick={()=>{setPhoto(i);open("gallery")}}><span className="frame"><img src={workImage(item.image)} loading="lazy" width={1200} height={1100} alt=""/><Maximize2 size={21} aria-hidden/></span><strong>{item.title}</strong>{item.desc}</button>)}</div></section>
 <section className="about" id="about"><i className="beam" aria-hidden="true"/><div className="wrap aboutInner"><div><h2>Детейлинг в «Фениксе»</h2><p>Кому-то важно сохранить заводской лак на новом автомобиле. Кто-то хочет убрать следы прошлых моек или вернуть мягкость кожаным сиденьям.</p><p>Приезжайте на Весёлую, 2Б. Покажите мастеру, что вас беспокоит, и вместе подберите уход. В зоне ожидания есть кофе и Wi-Fi.</p><button className="btn" onClick={()=>open("request")}>Оставить заявку</button></div><div className="emblem"><Phoenix paused={reducedMotion||!!mode||!!doc}/></div></div></section>
 <Testimonials/>
 <section className="section wrap contact" id="contacts"><div><h2>Контакты</h2>
 <a href={maps} {...blank}><MapPin/>Орёл, ул. Весёлая, 2Б</a><span><Clock3/>Ежедневно с 10:00 до 20:00</span><a href={phone}><Phone/>+7 (906) 660-66-65</a>
 <div className="actions"><a className="btn" href={route} {...blank}><Navigation size={19}/>Построить маршрут</a><a className="btn outline" href={vk} {...blank}>ВКонтакте</a></div>
 </div><a className="building" href={maps} {...blank}><img src="./30.webp" width={1200} height={600} loading="lazy" alt="Въезд в боксы «Феникса», открыть на Яндекс Картах"/><i className="beam" aria-hidden="true"/></a></section>
 </main>
 <footer><div className="wrap"><Logo/><a href={maps} {...blank}>Фото и цены из Яндекс Карт</a><a href="#home">Наверх</a></div><DocumentLinks show={setDoc}/></footer>
 {mode&&<Modal close={close} key={mode} wide={mode==="gallery"}>
 {mode==="request"&&<Request show={setDoc} selected={index} close={close}/>}
 {mode==="prices"&&<div className="pad"><h2 id="modalName">Прайс-лист</h2><p>Цены ориентировочные и зависят от класса автомобиля и состояния поверхностей.</p>{services.map((item,i)=><button className="line" key={item.name} onClick={()=>open("detail",i)}>{item.name}<span>{item.price}</span><ChevronRight size={17}/></button>)}</div>}
 {mode==="detail"&&<><img className="detailPhoto" src={"./"+s.image+".webp"} alt={s.name} width={680} height={310}/><div className="pad"><h2 id="modalName">{s.name}</h2><strong className="cost">{s.price}</strong><p>{s.desc}</p><button className="btn" onClick={()=>open("request",index)}>Оставить заявку</button><button className="plain" onClick={()=>open("prices")}>Весь прайс</button></div></>}
 {mode==="gallery"&&<><WorkPhoto photo={photo}/><div className="caption"><button className="circle" onClick={()=>shift(-1)} aria-label="Предыдущее фото"><ChevronLeft/></button><div id="modalName" aria-live="polite"><strong>{w.title}</strong>{w.desc}</div><button className="circle" onClick={()=>shift(1)} aria-label="Следующее фото"><ChevronRight/></button></div>
 <div className="workAction"><button className="btn" onClick={()=>open("request",w.s)}><CalendarDays size={18} aria-hidden/>Оставить заявку</button></div></>}
 </Modal>}
 <Notices doc={doc} show={setDoc} close={()=>setDoc(null)}/>
 </div>
}
