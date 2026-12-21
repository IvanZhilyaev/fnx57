import {useEffect,useRef,useState} from "react"
import {Mail,Copy} from "lucide-react"

export function draftURL(recipient:string,body:string){
 if(!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(recipient))return ""
 return "mailto:"+recipient+"?subject="+encodeURIComponent("Феникс · Тестовая заявка")+"&body="+encodeURIComponent(body)
}

export function MailPreview({body,edit,close}:{body:string;edit:()=>void;close:()=>void}){
 const [recipient,setRecipient]=useState("")
 const [loaded,setLoaded]=useState(false)
 const [copy,setCopy]=useState("Скопировать текст")
 const heading=useRef<HTMLHeadingElement>(null)
 useEffect(()=>{
  heading.current?.focus({preventScroll:true})
  heading.current?.closest("dialog")?.scrollTo(0,0)
  if(!["localhost","127.0.0.1","[::1]"].includes(location.hostname)){setLoaded(true);return}
  const controller=new AbortController()
  fetch("./mail-config.json",{cache:"no-store",signal:controller.signal})
   .then(r=>r.ok?r.json():null)
   .then(config=>{if(typeof config?.recipient==="string")setRecipient(config.recipient.trim())})
   .catch(()=>{})
   .finally(()=>{if(!controller.signal.aborted)setLoaded(true)})
  return ()=>controller.abort()
 },[])
 const url=draftURL(recipient,body)
 async function save(){
  try{await navigator.clipboard.writeText(body);setCopy("Текст скопирован")}
  catch{setCopy("Выделите и скопируйте текст выше")}
 }
 return <div className="pad preview">
  <h2 id="modalName" tabIndex={-1} ref={heading}>Черновик письма</h2>
  <p className="testNote">Тестовый режим. Письмо не отправлено, запись не создана. Не указывайте реальные данные.</p>
  <pre className="mailPreview">{body}</pre>
  {url?<><p>Получатель <span className="mailTo">{recipient}</span></p>
  <p className="testNote">Отправку нужно подтвердить в почтовом приложении. Получатель увидит адрес отправителя. Если приложение не открылось, скопируйте текст письма.</p>
  <a className="btn" href={url}><Mail size={18}/>Открыть почту</a></>:<p role="status">{loaded?"Доступен только предпросмотр. Адрес получателя не подключён.":"Проверяем настройки почты…"}</p>}
  <button className="plain" onClick={save}><Copy size={17} aria-hidden="true"/>{copy}</button>
  <button className="plain" onClick={edit}>Изменить данные</button>
  <button className="plain" onClick={close}>Закрыть форму</button>
 </div>
}
