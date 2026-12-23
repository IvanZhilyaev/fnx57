import {useState,useRef,useEffect} from "react"
import {ChevronLeft,ChevronRight,ArrowUpRight,Images,Gift,Star} from "lucide-react"
import {gsap} from "gsap"
import {useGSAP} from "@gsap/react"
import {cover,albums,serviceIndex,services,estimate,carClasses,classDetails,type Service} from "../data/content"

const countPhotos=(n:number)=>n+" фото"

export function Projects({choose}:{choose:(i:number)=>void}){
 const strip=useRef<HTMLDivElement>(null)
 function slide(direction:number){
  const el=strip.current!
  const step=(el.children[1] as HTMLElement).offsetLeft-(el.children[0] as HTMLElement).offsetLeft
  const max=el.scrollWidth-el.clientWidth
  const x=el.scrollLeft
  el.scrollTo({left:direction>0&&x>=max-2?0:direction<0&&x<=2?max:x+direction*step})
 }
 return <section className="section wrap" id="work">
  <div className="row"><h2>Наши работы</h2>
   <div className="arrows">{[-1,1].map(d=><button key={d} className="circle" aria-label={d<0?"Предыдущая категория":"Следующая категория"} onClick={()=>slide(d)}>{d<0?<ChevronLeft/>:<ChevronRight/>}</button>)}</div>
  </div>
  <div className="gallery" ref={strip}>{albums.map(({id,photos,title},i)=><button key={title} aria-haspopup="dialog" onClick={()=>choose(i)}>
   <span className="frame"><img src={cover("album-"+id)} draggable={false} loading="lazy" width={720} height={660} alt=""/><Images size={23} aria-hidden="true"/></span>
   <strong>{title}</strong>{photos.length?countPhotos(photos.length):"Фото скоро появятся"}
  </button>)}</div>
 </section>
}

export function AlbumView({album,book}:{album:number;book:(i:number)=>void}){
 const {photos,title,id,service}=albums[album]
 if(!photos.length)return <div>
  <img className="detailPhoto" src={cover("album-"+id)} alt=""/>
  <div className="pad"><h2 id="modalName">{title}</h2><p>Фото работ скоро появятся.</p>
   {service&&serviceIndex(service)>=0&&<button className="btn" onClick={()=>book(serviceIndex(service))}>Записаться</button>}
  </div>
 </div>
 return <PhotoViewer album={album} book={book}/>
}

function PhotoViewer({album,book}:{album:number;book:(i:number)=>void}){
 const {photos,title,service}=albums[album]
 const [photo,select]=useState(0)
 const current=photos[photo]
 const start=useRef<[number,number]|null>(null)
 const panel=useRef<HTMLDivElement>(null)
 const strip=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const el=strip.current
  if(!el)return
  const center=()=>{
   const thumb=el.children[photo] as HTMLElement
   el.scrollTo({left:thumb.offsetLeft+(thumb.clientWidth-el.clientWidth)/2})
  }
  center()
  const resize=new ResizeObserver(center)
  resize.observe(el)
  return ()=>resize.disconnect()
 },[photo])
 useEffect(()=>{
  const next=new Image()
  next.src="./"+photos[(photo+1)%photos.length].image
 },[photo,photos])
 const shift=(d:number)=>select(n=>(n+d+photos.length)%photos.length)
 useEffect(()=>{
  function keys(e:KeyboardEvent){
   if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
    e.preventDefault()
    shift(e.key==="ArrowRight"?1:-1)
   }
  }
  window.addEventListener("keydown",keys)
  return ()=>window.removeEventListener("keydown",keys)
 },[photos])
 useGSAP(()=>{
  const media=gsap.matchMedia()
  media.add("(prefers-reduced-motion: no-preference)",()=>{
   gsap.from(".zoom",{opacity:.3,scale:.975,y:8,duration:.36,ease:"power3.out",clearProps:"transform,opacity"})
  },panel)
  return ()=>media.revert()
 },{scope:panel,dependencies:[photo],revertOnUpdate:true})
 return <div ref={panel} className="albumView">
  <h2 id="modalName">{title}</h2>
  <div className="photoStage" onTouchStart={e=>{
    start.current=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null
   }} onTouchCancel={()=>{start.current=null}} onTouchEnd={e=>{
    if(!start.current)return
    const [x,y]=start.current; start.current=null
    const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)shift(dx<0?1:-1)
   }}>
   <img key={photo} className="zoom" width={1260} height={920} draggable={false} src={"./"+current.image} alt={current.desc}/>
  </div>
  <div className="photoNav">
   <button className="circle" onClick={()=>shift(-1)} aria-label="Предыдущее фото"><ChevronLeft/></button>
   <span className="photoCount" aria-live="polite" aria-atomic="true"><b>{photo+1}</b> / {photos.length}</span>
   <button className="circle" onClick={()=>shift(1)} aria-label="Следующее фото"><ChevronRight/></button>
  </div>
  <div className="albumBottom">
   <div className="thumbs" ref={strip}>{photos.map(({image,desc,thumb},i)=><button aria-pressed={i===photo} key={image} aria-label={"Фото "+(i+1)+". "+desc} onClick={()=>select(i)}><img draggable={false} alt="" loading="lazy" src={"./"+thumb}/></button>)}</div>
   <button className="btn" onClick={()=>book(serviceIndex(current.service??service??""))}>{process.env.FNX_REG?"Записаться":"Оставить заявку"}<ArrowUpRight size={18}/></button>
  </div>
 </div>
}

export function Rates({item,detail}:{item:Service;detail:(i:number)=>void}){
 if(item.cardName&&item.variants.length){
  const rows=[item,...item.variants.map(id=>services[serviceIndex(id)])]
  return <div className="washRates">
   <table><caption>Стоимость по классам авто, ₽</caption>
    <thead><tr><th>Мойка</th>{carClasses.map((name,i)=><th key={name} title={classDetails[i]}>{i+1} кл.</th>)}</tr></thead>
    <tbody>{rows.map(s=><tr key={s.id}><th scope="row">{s.id==="engine"?"Двигатель":"Подвеска"}</th>{carClasses.map((name,i)=><td key={name}>{estimate(s,i).replace(/\s*₽$/,"")}</td>)}</tr>)}</tbody>
   </table>
   {rows.slice(1).map(s=><button key={s.id} className="line" onClick={()=>detail(serviceIndex(s.id))}>{s.name}<span>{s.price}</span><ChevronRight size={17}/></button>)}
  </div>
 }
 return <>{item.rates.some(n=>n!=null)&&<dl className="rates">
  {carClasses.map((name,i)=><div key={name}><dt><b>{i+1} класс</b>{classDetails[i]}</dt><dd>{estimate(item,i)}</dd></div>)}
 </dl>}
 {item.variants.length>0&&<div className="variants"><h3>Другие варианты</h3>{item.variants.map(id=>{
  const i=serviceIndex(id),s=services[i]
  return <button key={id} className="line" onClick={()=>detail(i)}>{s.name}<span>{s.price}</span><ChevronRight size={17}/></button>
 })}</div>}
 </>
}

export function PriceList({initial=0,detail}:{initial?:number;detail:(i:number,category:number)=>void}){
 const [category,setCategory]=useState(initial)
 return <div className="pad priceList">
  <h2 id="modalName">Прайс-лист</h2>
  <label>Класс авто<select value={category} onChange={e=>setCategory(Number(e.target.value))}>
   {carClasses.map((name,i)=><option value={i} key={name}>{i+1} · {name}</option>)}
  </select></label>
  <p>{classDetails[category]}</p>
  {services.map((item,i)=><button className="line" key={item.id} onClick={()=>detail(i,category)}>{item.name}<span>{estimate(item,category)}</span><ChevronRight size={17}/></button>)}
  <p>При сильном загрязнении возможна доплата. Итоговую цену согласуем до начала работ.</p>
 </div>
}

export function Rewards({show}:{show:(n:number)=>void}){
 return <section className="section wrap" id="offers">
  <div className="row"><h2>Реферальная программа</h2></div>
  <div className="offers">
   <button className="reward" onClick={()=>show(0)} aria-haspopup="dialog">
    <Gift aria-hidden="true"/><strong>Сертификат за друга</strong>
    <span>За любую оклейку автомобиля друга получите бессрочный сертификат на 3 000, 4 000 или 5 000 ₽.</span>
    <b>Условия акции<ChevronRight size={17}/></b>
   </button>
   <button className="reward" onClick={()=>show(1)} aria-haspopup="dialog">
    <Star aria-hidden="true"/><strong>Третья фаза в подарок</strong>
    <span>Поделитесь впечатлениями с мастером лично.</span>
    <b>Условия акции<ChevronRight size={17}/></b>
   </button>
  </div>
 </section>
}
