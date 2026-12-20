import {useState} from "react"
import {ArrowDownRight,Calculator,CalendarDays,ChevronDown} from "lucide-react"
import {carClasses,services} from "./content"

const rubles=new Intl.NumberFormat("ru-RU",{useGrouping:true})
export function estimate(service:typeof services[number],category:number){
 return rubles.format(service.demoPrices[category])+" ₽"
}

// Side profiles share the same baseline and axles.
const shapes={
 "Компакт":"M4 23V17L7 7Q8 5 12 5H26Q31 5 39 14L47 16Q51 17 51 23H47M13 8H25Q29 8 34 14H11Z M22 8V14",
 "Седан / универсал":"M2 23V15L10 13Q18 6 24 6H29Q33 6 42 14L51 16Q55 17 55 23H47M15 14L22 9H29L37 14Z M26 9V14",
 "Кроссовер":"M2 23V14L6 5Q15 3 28 4Q32 4 41 12L51 14Q55 15 55 23H47M10 7H28L36 12H8Z M23 7V12",
 "Внедорожник":"M2 23V8L4 3H31L39 12L53 14L55 23H47M6 6H29L34 12H6Z M14 6V12M23 6V12",
 "Минивэн":"M2 23V8Q2 3 6 3H31Q35 3 46 14L52 16Q55 17 55 23H47M6 6H30Q33 6 40 14H6Z M17 6V14M27 6V14"
}
function Profile({category}:{category:number}){
 return <svg className="profile" viewBox="0 0 57 30" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
  <path d={shapes[carClasses[category]]}/><path d="M4 23H7M15 23H39"/>
  <circle cx="11" cy="23" r="4"/><circle cx="43" cy="23" r="4"/>
 </svg>
}

export function Estimate({book}:{book:(service:number,category:number)=>void}){
 const [category,setCategory]=useState(1)
 const [service,setService]=useState(0)
 const amount=estimate(services[service],category)
 return <section className="wrap estimate" aria-labelledby="calcHeading">
  <div className="estimateHead">
   <Calculator size={21} aria-hidden="true"/><h2 id="calcHeading">Расчёт стоимости</h2>
   <a href="#services">Услуги и цены<ArrowDownRight size={17} aria-hidden="true"/></a>
  </div>
  <div className="estimateBody">
   <label className="estimateField withCar">
    <Profile category={category}/><span>Класс авто</span>
    <select id="calcClass" value={category} onChange={e=>setCategory(Number(e.target.value))}>
     {carClasses.map((name,i)=><option key={name} value={i}>{name}</option>)}
    </select><ChevronDown size={18} aria-hidden="true"/>
   </label>
   <label className="estimateField">
    <span>Услуга</span>
    <select id="calcService" value={service} onChange={e=>setService(Number(e.target.value))}>
     {services.map(({name},i)=><option key={name} value={i}>{name}</option>)}
    </select><ChevronDown size={18} aria-hidden="true"/>
   </label>
   <output htmlFor="calcClass calcService" aria-live="polite" aria-atomic="true">
    Демо-расчёт<strong key={amount}>≈ {amount}</strong>
   </output>
   <button className="btn" onClick={()=>book(service,category)}><CalendarDays size={20} aria-hidden="true"/>Оставить заявку</button>
  </div>
 </section>
}
