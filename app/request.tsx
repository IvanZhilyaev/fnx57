import {useState,useRef,useEffect,type FormEvent} from "react"
import {ChevronDown,ChevronRight,ChevronLeft,CheckCircle2,CarFront,Pencil} from "lucide-react"
import {carClasses,services,vk,phone} from "./content"
import {estimate} from "./estimate"
import {cars} from "./cars"
import {CarSearch} from "./carSearch"
import type {ShowDoc} from "./documents"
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
 const quote=category!==undefined&&item ? carClasses[category]+" · Демо-расчёт ≈ "+estimate(item,category) : ""
 const [brand,setBrand]=useState(""),[model,setModel]=useState(""),[version,setVersion]=useState("")
 const [manualBrand,setManualBrand]=useState(""),[manualModel,setManualModel]=useState(""),[year,setYear]=useState("")
 const [name,setName]=useState(""),[tel,setTel]=useState("")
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
  setName("");setTel("");setManualBrand("");setManualModel("");setYear("");setBrand("");setModel("");setVersion("");setService("");setStep(3)
 }
 function back(){setError("");setStep(1)}
 if(step===3)return <div className="pad success" role="status"><CheckCircle2 size={54}/><h2 id="modalName" tabIndex={-1} ref={heading}>Форма проверена</h2><p>Данные удалены из формы. Заявка не отправлена. Чтобы договориться о визите, позвоните в центр или <a className="ink" href={vk} target="_blank" rel="noopener noreferrer">напишите в ВК</a>.</p><a className="btn" href={phone}>Позвонить в центр</a><button className="plain" onClick={close}>Закрыть</button></div>
 return <div className="pad booking">
  <div className="stepLine"><span>Шаг {step} из 2</span><i/><i className={step===2?"active":""}/></div>
  <h2 id="modalName" tabIndex={-1} ref={heading}>{step===1?"Услуга и автомобиль":"Ваши контакты"}</h2>
  <p className="testNote">Тестовая форма. {step===1?"Все поля обязательны.":"Используйте вымышленные данные. Запись не создаётся."}</p>
  <form key={step} onSubmit={submit} method="dialog" autoComplete="off">
  {step===1?<><Choice label="Услуга" value={service} onChange={setService} placeholder="Выберите услугу" options={["Нужна консультация",...services.map(s=>s.name)]}/>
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
   <div className="consent"><input type="checkbox" required id="agree"/><div><label htmlFor="agree">Даю согласие на обработку персональных данных для проверки формы.</label>
   <button className="ink" type="button" onClick={()=>show("consent")}>Текст согласия</button><button type="button" className="ink" onClick={()=>show("privacy")}>Политика конфиденциальности</button></div></div>
  </>}
  <span role="alert">{error}</span>
  <div className="formNav">{step===2&&<button type="button" className="prevStep" onClick={back}><ChevronLeft size={17}/>Назад</button>}<button className="btn" type="submit">{step===1?<>Далее<ChevronRight size={19}/></>:"Проверить заявку"}</button></div>
  </form>
 </div>
}
