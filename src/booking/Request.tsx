import {useState,useRef,useEffect,type FormEvent} from "react"
import {ChevronDown,ChevronRight,ChevronLeft,CarFront,Pencil} from "lucide-react"
import {carClasses,services,estimate,classDetails} from "../data/content"
import {MailPreview} from "./MailPreview"
import {cars} from "../data/cars"
import {CarSearch} from "./CarSearch"
import type {ShowDoc} from "../components/Documents"
const other="__other"
const brands=Object.keys(cars)
const currentYear=new Date().getFullYear()
function Choice({label,value,onChange,options,placeholder,disabled=false,extra}:{
 label:string;value:string;onChange:(s:string)=>void;options:string[];placeholder:string;disabled?:boolean;extra?:string
}){
 return <label>{label}<span className="select"><select aria-label={label} required disabled={disabled} value={value} onChange={e=>onChange(e.target.value)}>
  <option value="" disabled>{placeholder}</option>
  {options.map(s=><option value={s} key={s}>{s}</option>)}
  {extra&&<option value={other}>{extra}</option>}
 </select><ChevronDown size={17}/></span></label>
}
export function Request({selected,category,close,show}:{selected:number;category?:number;close:()=>void;show:ShowDoc}){
 const [step,setStep]=useState(1),[error,setError]=useState("")
 const [service,setService]=useState(services[selected]?.name??"Нужна консультация")
 const item=services.find(s=>s.name===service)
 const [carClass,setClass]=useState(category)
 const quote=carClass!==undefined&&item ? (carClass+1)+" класс · "+carClasses[carClass]+" · "+estimate(item,carClass) : (item?.price??"")
 const [brand,setBrand]=useState(""),[model,setModel]=useState(""),[version,setVersion]=useState("")
 const [manualBrand,setManualBrand]=useState(""),[manualModel,setManualModel]=useState(""),[year,setYear]=useState("")
 const [name,setName]=useState("Тест"),[tel,setTel]=useState("+7 000 000-00-00")
 const heading=useRef<HTMLHeadingElement>(null)
 const models=cars[brand]??{}, generations=models[model]??[]
 const manual=brand===other||model===other
 const car=[brand===other?manualBrand:brand,manual?manualModel:model].join(" ")+" · "+(manual||version===other?year+" г.":version)
 useEffect(()=>{
  const title=heading.current
  if(title){title.focus({preventScroll:true});title.closest("dialog")?.scrollTo(0,0)}
 },[step])
 function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=e.currentTarget
  setError("")
  if(step===1){
   if(!brand||(!manual&&!model)){setError("Выберите вариант из списка или укажите свой автомобиль.");return}
   if((brand===other&&!manualBrand.trim())||(manual&&!manualModel.trim())){setError("Введите марку и модель автомобиля.");return}
   setStep(2);return
  }
  if((name.match(/[А-Яа-яЁёA-Za-z]/g)??[]).length<2){setError("Укажите имя, минимум две буквы.");form.querySelector<HTMLInputElement>("[name=client]")?.focus();return}
  if(!/^(?:7|8)?[0-9]{10}$/.test(tel.replace(/[\s()+-]/g,""))){setError("Проверьте номер. Пример +7 900 000-00-00.");form.querySelector<HTMLInputElement>("[name=phone]")?.focus();return}
  setStep(3)
 }
 function back(){setError("");setStep(1)}
 if(step===3)return <MailPreview close={close} edit={()=>setStep(2)} body={[
  "ТЕСТ · Без записи",service,car,quote,"Имя — "+name.trim(),"Телефон — "+tel.trim()
 ].filter(Boolean).join("\r\n")}/>
 return <div className="pad booking">
  <div className="stepLine"><span>Шаг {step} из 2</span><i/><i className={step===2?"active":""}/></div>
  <h2 id="modalName" tabIndex={-1} ref={heading}>{step===1?"Услуга и автомобиль":"Ваши контакты"}</h2>
  <p className="testNote">Тестовая форма. {step===1?"Выберите услугу и автомобиль.":"Используйте только вымышленные данные. На следующем шаге вы увидите черновик письма."}</p>
  <form key={step} onSubmit={submit} method="dialog" autoComplete="off">
  {step===1?<><Choice label="Услуга" value={service} onChange={setService} placeholder="Выберите услугу" options={["Нужна консультация",...services.map(s=>s.name)]}/>
   {item&&<label>Класс авто<span className="select"><select aria-label="Класс авто" value={carClass??""} onChange={e=>setClass(e.target.value===""?undefined:Number(e.target.value))}>
    <option value="">Уточню у мастера</option>
    {classDetails.map((name,i)=><option value={i} key={name}>{i+1} · {name}</option>)}
   </select><ChevronDown size={17}/></span></label>}
   {quote&&<output className="bookingQuote">{quote}</output>}
   <div className="carPair">
    <CarSearch label="Марка" value={brand} onChange={(s,typed)=>{setError("");setBrand(s);setModel("");setVersion("");setManualBrand(s===other?typed:"");setManualModel("");setYear("")}} options={brands} extra="Другая марка"/>
    {brand===other?<label>Ваша марка<input required maxLength={50} value={manualBrand} onChange={e=>setManualBrand(e.target.value)} placeholder="Название марки"/></label>:
     <CarSearch key={brand} label="Модель" value={model} onChange={(s,typed)=>{setError("");setModel(s);setVersion("");setManualModel(s===other?typed:"");setYear("")}} disabled={!brand} options={Object.keys(models)} extra="Другая модель"/>}
   </div>
   {manual?<label>Ваша модель<input required value={manualModel} maxLength={55} onChange={e=>setManualModel(e.target.value)} placeholder="Название модели"/></label>:
    <div className="versionField">
     <Choice label="Поколение" value={version} onChange={s=>{setVersion(s);setYear("")}} options={generations} disabled={!model} placeholder="Выберите поколение" extra="Указать только год выпуска"/>
     {model&&version!==other&&<small>Годы выпуска могут отличаться в зависимости от рынка.</small>}
    </div>}
   {(manual||version===other)&&<Choice label="Год выпуска" value={year} onChange={setYear} options={Array.from({length:currentYear-1899},(_,i)=>String(currentYear-i))} placeholder="Выберите год"/>}
  </>:<>
   <button className="carSummary" onClick={back} type="button" aria-label={["Изменить автомобиль и услугу",car,service,quote].filter(Boolean).join(". ")}><CarFront/><span><b>{car}</b>{service}{quote&&<span className="bookingQuote">{quote}</span>}</span><Pencil size={17}/></button>
   <div className="carPair">
    <label>Ваше имя<input name="client" maxLength={70} value={name} onChange={e=>setName(e.target.value)} placeholder="Алексей" required/></label>
    <label>Телефон<input type="tel" inputMode="tel" name="phone" maxLength={22} value={tel} onChange={e=>setTel(e.target.value)} placeholder="+7 900 000-00-00" required/></label>
   </div>
   <div className="consent"><input type="checkbox" required id="agree"/><div><label htmlFor="agree">Даю согласие на обработку персональных данных для проверки формы и подготовки тестового письма.</label>
   <button className="ink" type="button" onClick={()=>show("consent")}>Текст согласия</button><button type="button" className="ink" onClick={()=>show("privacy")}>Политика конфиденциальности</button></div></div>
  </>}
  <span role="alert">{error}</span>
  <div className="formNav">{step===2&&<button type="button" className="prevStep" onClick={back}><ChevronLeft size={17}/>Назад</button>}<button className="btn" type="submit">{step===1?<>Далее<ChevronRight size={19}/></>:"Подготовить письмо"}</button></div>
  </form>
 </div>
}
