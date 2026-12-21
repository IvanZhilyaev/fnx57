import {useId,useLayoutEffect,useRef,useState,type KeyboardEvent} from "react"
import {ChevronDown,Check,Search,X} from "lucide-react"

// Common Russian names in addition to the spelling in the catalogue.
const aliases:Record<string,string>={
 Audi:"ауди",BMW:"бмв",Changan:"чанган",Chery:"чери",Chevrolet:"шевроле",Citroën:"ситроен",
 Daewoo:"дэу деу",Datsun:"датсун",EXEED:"эксид",Ford:"форд",GAC:"гак",Geely:"джили",
 Genesis:"генезис дженезис",Haval:"хавал хавейл",Honda:"хонда",Hyundai:"хендай хундай хендэ хенде",
 Infiniti:"инфинити",JAC:"джак",Jaguar:"ягуар",Jaecoo:"джейку",Jetour:"джетур",Kia:"киа кия",
 LADA:"лада ваз автоваз","Land Rover":"лендровер лэндровер",Lexus:"лексус","Li Auto":"лисян лиавто",
 Mazda:"мазда","Mercedes-Benz":"мерседес мерс мерседесбенц бенц",Mitsubishi:"митсубиси мицубиси митсубиши",
 Nissan:"ниссан",OMODA:"омода",Opel:"опель",Peugeot:"пежо",Porsche:"порше порш",RAM:"рам рэм додж рам","1500 TRX":"трх трэкс тиарикс",Renault:"рено",
 Škoda:"шкода",Solaris:"солярис",Subaru:"субару",Suzuki:"сузуки",Tank:"танк",Tesla:"тесла",
 Toyota:"тойота тоёта",Volkswagen:"фольксваген фольцваген фолькс vw",Volvo:"вольво",Zeekr:"зикр",
 ГАЗ:"gaz",Москвич:"moskvich",УАЗ:"uaz",
 Vesta:"веста","Vesta SW Cross":"вестасвкросс свкросс",Granta:"гранта",Kalina:"калина",Priora:"приора",
 Largus:"ларгус","Niva Legend":"нива нивалегенд","Niva Travel":"нива ниватревел",Iskra:"искра",
 Camry:"камри",Corolla:"королла корола",RAV4:"рав4","Land Cruiser":"лендкрузер крузак","Land Cruiser Prado":"прадо лендкрузерпрадо",
 Rio:"рио",Sportage:"спортейдж спортаж",Ceed:"сид",Cerato:"церато серато",Sorento:"соренто",
 Creta:"крета грета",Tucson:"туссан туксон",Sonata:"соната",Elantra:"элантра",Accent:"акцент",
 Polo:"поло",Passat:"пассат",Tiguan:"тигуан",Touareg:"туарег",Golf:"гольф",Octavia:"октавия",
 Rapid:"рапид",Kodiaq:"кодиак",Logan:"логан",Duster:"дастер",Sandero:"сандеро",Focus:"фокус",
 Qashqai:"кашкай","X-Trail":"икстрейл",Juke:"жук",Lancer:"лансер",Outlander:"аутлендер",
 Jolion:"джолион",Coolray:"кулрей",Atlas:"атлас",Monjaro:"монжаро",Cayenne:"кайен",Macan:"макан"
}
function key(text:string){
 return text.toLowerCase().replace(/ё/g,"е").normalize("NFD").replace(/[^a-zа-я0-9]/g,"")
   .replace(/^икс(?=\d)/,"x").replace(/[ахекмостуврн]/g,c=>"axekmoctybph"["ахекмостуврн".indexOf(c)])
}
function rank(name:string,q:string){
 if(!q)return 0
 const names=[name,...(aliases[name]?.split(" ")??[])].map(key)
 return names.includes(q)?0:names.some(s=>s.startsWith(q))?1:names.some(s=>s.includes(q))?2:3
}
export function CarSearch({label,value,options,extra,disabled=false,onChange}:{
 label:string;value:string;options:string[];extra:string;disabled?:boolean;onChange:(value:string,typed:string)=>void
}){
 const id=useId(),field=useRef<HTMLInputElement>(null),list=useRef<HTMLDivElement>(null)
 const [open,setOpen]=useState(false),[query,setQuery]=useState<string|null>(null),[index,setIndex]=useState(0)
 const display=value==="__other"?extra:value
 const q=key(query??"")
 const matches=options.map(name=>({name,score:rank(name,q)})).filter(item=>item.score<3)
   .sort((a,b)=>a.score-b.score).map(item=>item.name)
 const items=[...matches,"__other"]
 function start(){
  if(open||disabled)return
  setIndex(Math.max(0,items.indexOf(value)))
  setOpen(true)
  field.current?.select()
 }
 function choose(next:string){
  if(next!==value)onChange(next,query?.trim()??"")
  setQuery(null);setOpen(false)
 }
 function leave(){
  if(query!==null&&q&&matches.length&&rank(matches[0],q)===0)choose(matches[0])
  else setOpen(false)
 }
 function edit(text:string){
  if(value)onChange("","")
  setQuery(text);setIndex(0);setOpen(true)
 }
 function handleKey(e:KeyboardEvent<HTMLInputElement>){
  if(e.nativeEvent.isComposing)return
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){
   e.preventDefault()
   if(!open)start()
   else setIndex(i=>(i+(e.key==="ArrowDown"?1:-1)+items.length)%items.length)
  }else if(open&&e.key==="Enter"){
   e.preventDefault();choose(items[index])
  }else if(open&&e.key==="Escape"){
   e.preventDefault();e.stopPropagation();setQuery(null);setOpen(false)
  }
 }
 useLayoutEffect(()=>{
  if(!open)return
  const el=field.current!,panel=list.current!,dialog=el.closest("dialog")!
  const viewport=window.visualViewport
  function place(){
   const rect=el.getBoundingClientRect(),box=dialog.getBoundingClientRect()
   const top=viewport?.offsetTop??0,bottom=top+(viewport?.height??window.innerHeight)
   const above=rect.top-Math.max(top,box.top),below=Math.min(bottom,box.bottom)-rect.bottom
   const up=below<200&&above>below
   panel.classList.toggle("above",up)
   panel.style.maxHeight=Math.max(100,Math.min(230,(up?above:below)-12))+"px"
  }
  place()
  dialog.addEventListener("scroll",place)
  viewport?.addEventListener("resize",place)
  viewport?.addEventListener("scroll",place)
  return ()=>{
   dialog.removeEventListener("scroll",place)
   viewport?.removeEventListener("resize",place)
   viewport?.removeEventListener("scroll",place)
  }
 },[open])
 useLayoutEffect(()=>{
  if(!open)return
  const panel=list.current!,active=panel.querySelectorAll<HTMLElement>('[role="option"]')[index]
  if(index===0)panel.scrollTop=0
  else if(active){
   if(active.offsetTop<panel.scrollTop)panel.scrollTop=active.offsetTop
   else if(active.offsetTop+active.offsetHeight>panel.scrollTop+panel.clientHeight)
    panel.scrollTop=active.offsetTop+active.offsetHeight-panel.clientHeight
  }
 },[open,index,query])
 return <div className="carSearch">
  <label htmlFor={id}>{label}</label>
  <div className="searchField">
   <Search size={16} aria-hidden="true"/>
   <input ref={field} id={id} role="combobox" required disabled={disabled} autoComplete="off" autoCorrect="off" spellCheck={false}
    aria-expanded={open} aria-autocomplete="list" aria-controls={open?id+"-list":undefined}
    aria-activedescendant={open?id+"-"+index:undefined}
    placeholder={disabled?"Сначала марка":label==="Марка"?"Поиск марки":"Поиск модели"}
    value={query??display} onFocus={start} onClick={start} onKeyDown={handleKey}
    onChange={e=>edit(e.target.value)} onBlur={leave}/>
   {(query??display)?<button type="button" className="clearCar" aria-label={label==="Марка"?"Очистить марку":"Очистить модель"}
    onMouseDown={e=>e.preventDefault()} onClick={()=>{field.current?.focus();edit("")}}><X size={16}/></button>:<ChevronDown size={17} aria-hidden="true"/>}
   {open&&<div className="carMenu" role="listbox" aria-label={label} id={id+"-list"} ref={list} onMouseDown={e=>e.preventDefault()}>
    {!matches.length&&<div className="noCar" role="presentation">Ничего не найдено</div>}
    {items.map((name,i)=><div key={name} id={id+"-"+i} role="option" aria-selected={value===name}
     className={(i===index?"current ":"")+(name==="__other"?"customCar":"")}
     onClick={()=>choose(name)}>
      {name==="__other"?extra:name}{value===name&&<Check size={16}/>}
    </div>)}
   </div>}
  </div>
 </div>
}
