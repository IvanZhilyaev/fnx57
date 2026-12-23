import {useState,useRef,useEffect,type FormEvent} from "react"
import {ChevronDown,ChevronRight,ChevronLeft,CarFront,Pencil,CircleCheck} from "lucide-react"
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
 const [name,setName]=useState(process.env.FNX_BOOKING||process.env.FNX_TELEGRAM_PREVIEW?"":"Тест"),[tel,setTel]=useState(process.env.FNX_BOOKING||process.env.FNX_TELEGRAM_PREVIEW?"":"+7 000 000-00-00")
 const [pending,setPending]=useState(false),[ticket,setTicket]=useState("")
 const [localMail,setLocalMail]=useState(false)
 const sending=useRef(false)
 const heading=useRef<HTMLHeadingElement>(null)
 const models=cars[brand]??{}, generations=models[model]??[]
 const manual=brand===other||model===other
 const car=[brand===other?manualBrand:brand,manual?manualModel:model].join(" ")+" · "+(manual||version===other?year+" г.":version)
 useEffect(()=>{
  if(!process.env.FNX_BOOKING&&!process.env.FNX_TELEGRAM_PREVIEW)setLocalMail(["localhost","127.0.0.1","[::1]"].includes(location.hostname))
 },[])
 useEffect(()=>{
  const title=heading.current
  if(title){title.focus({preventScroll:true});title.closest("dialog")?.scrollTo(0,0)}
 },[step])
 useEffect(()=>{
  if(!process.env.FNX_TELEGRAM_PREVIEW)return
  const clear=()=>close()
  const timer=window.setTimeout(clear,1800000)
  window.addEventListener("pagehide",clear)
  return ()=>{window.clearTimeout(timer);window.removeEventListener("pagehide",clear)}
 },[])
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=e.currentTarget
  setError("")
  if(step===1){
   if(!brand||(!manual&&!model)){setError("Выберите вариант из списка или укажите свой автомобиль.");return}
   if((brand===other&&!manualBrand.trim())||(manual&&!manualModel.trim())){setError("Введите марку и модель автомобиля.");return}
   setStep(2);return
  }
  if(!/^[А-Яа-яЁёA-Za-z][А-Яа-яЁёA-Za-z ’'-]{0,68}[А-Яа-яЁёA-Za-z]$/.test(name.trim())){setError("Введите имя из двух или более букв без цифр.");form.querySelector<HTMLInputElement>("[name=client]")?.focus();return}
  if(!/^(?:\+?7|8)?[0-9]{10}$/.test(tel.replace(/[ ()-]/g,""))){setError("Проверьте номер. Пример +7 900 000-00-00.");form.querySelector<HTMLInputElement>("[name=phone]")?.focus();return}
  if(process.env.FNX_TELEGRAM_PREVIEW){
   if(!/^(?:\+?7|8)?[1-9]\d{9}$/.test(tel.replace(/[ ()-]/g,""))){setError("Проверьте код и номер телефона.");return}
   if(sending.current)return
   sending.current=true
   setPending(true)
   try{
    const response=await fetch("./api/telegram-test",{
     method:"POST",headers:{"Content-Type":"application/json"},redirect:"error",signal:AbortSignal.timeout(12000),
     body:JSON.stringify({scenario:"booking"})
    })
    const result=await response.json()
    if(!response.ok||!/^[A-F0-9]{8}$/.test(result.id))throw Error()
    setTicket(result.id)
   }catch{setError("Доставка теста не подтверждена. Проверьте чат перед повторной отправкой.");return}
   finally{sending.current=false;setPending(false)}
  }
  if(process.env.FNX_BOOKING){
   if(sending.current)return
   sending.current=true
   setPending(true)
   const fields=new FormData(form)
   const timeout=new AbortController()
   const timer=setTimeout(()=>timeout.abort(),12000)
   try{
    const response=await fetch("./api/submit.php",{
     method:"POST",headers:{"Content-Type":"application/json"},credentials:"omit",redirect:"error",signal:timeout.signal,
     body:JSON.stringify({client:name.trim(),phone:tel.trim(),car,service:item?.id??"consult",
      category:item?carClass??null:null,agree:fields.get("agree")==="on",website:fields.get("website"),version:process.env.FNX_REV})
    })
    if(response.status===503){setError("Онлайн-запись временно недоступна. Позвоните в центр по номеру выше.");return}
    if(response.status===429){setError("Слишком много попыток. Попробуйте позже или позвоните нам.");return}
    if(response.status===409){setError("Условия обновились. Обновите страницу перед отправкой.");return}
    if(response.status===422){setError("Проверьте имя, телефон, автомобиль и согласие.");return}
    if(!response.ok)throw Error()
    const result=await response.json()
    if(result.ok!==true||!/^[A-F0-9]{12}$/.test(result.id))throw Error()
    setTicket(result.id)
    window.dispatchEvent(new Event("fnx:booking-success"))
   }catch{setError("Приём заявки не подтверждён. Позвоните в центр или повторите попытку. Одинаковые заявки в течение пяти минут объединяются.");return}
   finally{clearTimeout(timer);sending.current=false;setPending(false)}
  }
  setStep(3)
 }
 function back(){setError("");setStep(1)}
 if(step===3&&process.env.FNX_TELEGRAM_PREVIEW)return <div className="pad success receipt" role="status">
  <div className="receiptKey"><CircleCheck size={23}/> № {ticket}</div>
  <h2 id="modalName" ref={heading} tabIndex={-1}>Уведомление отправлено</h2>
  <dl>{[["Клиент",name.trim()],["Телефон",tel.trim()],["Автомобиль",car],["Услуга",service],["Ориентир",quote]].map(([label,value])=>value&&<div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  <p>В чате Telegram виден только номер заявки. Запись в центре не создана.</p>
  <button className="btn" onClick={close}>Очистить и закрыть</button>
 </div>
 if(step===3&&process.env.FNX_BOOKING)return <div className="pad success" role="status">
  <h2 id="modalName" ref={heading} tabIndex={-1}>Заявка принята</h2>
  <p>Номер обращения — {ticket}. Мы свяжемся с вами для уточнения деталей. Время визита ещё не забронировано.</p>
  <button className="btn" onClick={close}>Готово</button>
 </div>
 if(!process.env.FNX_BOOKING&&step===3&&!localMail)return <div className="pad success" role="status">
  <h2 id="modalName" ref={heading} tabIndex={-1}>Тестовая заявка готова</h2>
  <p>Поля прошли проверку. В демоверсии заявка не отправляется и уведомление в Telegram не создаётся.</p>
  <p><strong>{service}</strong><br/>{car}{quote&&<><br/>{quote}</>}</p>
  <button className="btn" onClick={close}>Готово</button>
  <button className="plain" onClick={()=>setStep(2)}>Изменить данные</button>
 </div>
 if(!process.env.FNX_BOOKING&&step===3&&localMail)return <MailPreview close={close} edit={()=>setStep(2)} body={[
  "ТЕСТ · Без записи",service,car,quote,"Имя — "+name.trim(),"Телефон — "+tel.trim()
 ].filter(Boolean).join("\r\n")}/>
 return <div className="pad booking bookingPanel">
  <div className="stepLine"><span>Шаг {step} из 2</span><i/><i className={step===2?"active":""}/></div>
  <h2 id="modalName" tabIndex={-1} ref={heading}>{step===1?"Услуга и автомобиль":"Ваши контакты"}</h2>
  {process.env.FNX_BOOKING?<p className="testNote">{step===1?"Выберите услугу и автомобиль.":"Мастер перезвонит, чтобы уточнить детали и согласовать время."} <a className="ink" href="tel:+79066606665">+7 (906) 660-66-65</a></p>:<p className="testNote">Демоверсия. {process.env.FNX_TELEGRAM_PREVIEW?"В Telegram уйдёт только номер заявки. Введённые данные исчезнут при закрытии формы или через 30 минут после открытия.":step===1?"Выберите услугу и автомобиль.":localMail?"Используйте вымышленные контакты для предпросмотра письма.":"Используйте вымышленные контакты. Проверка выполняется в браузере."}</p>}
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
   <button className="carSummary" disabled={pending} onClick={back} type="button" aria-label={["Изменить автомобиль и услугу",car,service,quote].filter(Boolean).join(". ")}><CarFront/><span><b>{car}</b>{service}{quote&&<span className="bookingQuote">{quote}</span>}</span><Pencil size={17}/></button>
   <div className="carPair">
    <label>Ваше имя<input name="client" maxLength={70} value={name} onChange={e=>setName(e.target.value)} placeholder="Алексей" required readOnly={pending}/></label>
    <label>Телефон<input type="tel" inputMode="tel" name="phone" maxLength={22} value={tel} onChange={e=>setTel(e.target.value)} placeholder="+7 900 000-00-00" required readOnly={pending}/></label>
   </div>
   {process.env.FNX_BOOKING&&<input type="text" name="website" tabIndex={-1} autoComplete="off" hidden style={{display:"none"}}/>}
   <div className="consent"><input type="checkbox" name="agree" disabled={pending} required id="agree"/><div><label htmlFor="agree">{process.env.FNX_BOOKING?"Соглашаюсь на обработку персональных данных и передачу заявки в закрытую беседу сотрудников ВКонтакте для обратного звонка.":"Даю согласие на проверку введённых данных в браузере."}</label>
   <button className="ink" type="button" onClick={()=>show("consent")}>Текст согласия</button><button type="button" className="ink" onClick={()=>show("privacy")}>Политика конфиденциальности</button></div></div>
  </>}
  <span role="alert">{error}</span>
  <div className="formNav">{step===2&&<button type="button" className="prevStep" disabled={pending} onClick={back}><ChevronLeft size={17}/>Назад</button>}<button className="btn" type="submit" disabled={pending}>{step===1?<>Далее<ChevronRight size={19}/></>:pending?"Отправляем…":process.env.FNX_BOOKING?"Отправить заявку":process.env.FNX_TELEGRAM_PREVIEW?"Отправить уведомление":localMail?"Подготовить письмо":"Отправить тестовую заявку"}</button></div>
  </form>
 </div>
}
