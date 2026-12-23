import {useEffect,useState} from "react"
import {readPreference,savePreference} from "./preferences"
import {ArrowDownRight,Calculator,CalendarDays,ChevronDown} from "lucide-react"
import {carClasses,services,estimate,consultation,classDetails} from "../data/content"

// Side profiles share the same baseline and axles.
const shapes={
 "Легковые":"M2 23V15L10 13Q18 6 24 6H29Q33 6 42 14L51 16Q55 17 55 23H47M15 14L22 9H29L37 14Z M26 9V14",
 "Кроссоверы":"M2 23V14L6 5Q15 3 28 4Q32 4 41 12L51 14Q55 15 55 23H47M10 7H28L36 12H8Z M23 7V12",
 "Внедорожники":"M2 23V8L4 3H31L39 12L53 14L55 23H47M6 6H29L34 12H6Z M14 6V12M23 6V12",
 "Крупные авто":"M2 23V8Q2 3 6 3H31Q35 3 46 14L52 16Q55 17 55 23H47M6 6H30Q33 6 40 14H6Z M17 6V14M27 6V14"
}
function Profile({category}:{category:number}){
 return <svg className="profile" viewBox="0 0 57 30" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
  <path d={shapes[carClasses[category]]}/><path d="M4 23H7M15 23H39"/>
  <circle cx="11" cy="23" r="4"/><circle cx="43" cy="23" r="4"/>
 </svg>
}

export function Estimate({book}:{book:(service:number,category:number)=>void}){
 const [category,setCategory]=useState(0)
 useEffect(()=>{
  const saved=readPreference()
  if(typeof saved==="number")setCategory(saved)
 },[])
 const [service,setService]=useState(0)
 const amount=estimate(services[service],category)
 return <section className="wrap estimate" aria-labelledby="calcHeading">
  <div className="estimateHead">
   <Calculator size={21} aria-hidden="true"/><h2 id="calcHeading">Расчёт стоимости</h2>
   <a href="#services">Услуги и цены<ArrowDownRight size={17} aria-hidden="true"/></a>
  </div>
  <div className="estimateBody">
   <label className="estimateField withCar">
    <Profile category={category}/><span>Класс авто</span><b aria-hidden="true">{category+1} · {carClasses[category]}</b>
    <select aria-label="Класс авто" id="calcClass" value={category} onChange={e=>{
     const next=Number(e.target.value)
     setCategory(next)
     if(typeof readPreference()==="number")savePreference(next)
    }}>
     {carClasses.map((name,i)=><option key={name} value={i}>{i+1} · {classDetails[i]}</option>)}
    </select><ChevronDown size={18} aria-hidden="true"/>
   </label>
   <label className="estimateField">
    <span>Услуга</span><b aria-hidden="true">{services[service].name}</b>
    <select aria-label="Услуга" id="calcService" value={service} onChange={e=>setService(Number(e.target.value))}>
     {services.map(({name},i)=><option key={name} value={i}>{name}</option>)}
    </select><ChevronDown size={18} aria-hidden="true"/>
   </label>
   <output htmlFor="calcClass calcService" aria-live="polite" aria-atomic="true">
    {amount===consultation?"Стоимость":"По прайсу"}<strong className={amount===consultation?"consult":""} key={amount}>{amount}</strong>
   </output>
   <button className="btn" onClick={()=>book(service,category)}><CalendarDays size={20} aria-hidden="true"/>{process.env.FNX_REG?"Записаться":"Оставить заявку"}</button>
  </div>
 </section>
}
