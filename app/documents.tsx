import {useEffect,useRef,useState} from "react"
import {X,ShieldCheck} from "lucide-react"
import {phone,vk} from "./content"

const documents={
 privacy:{name:"Политика конфиденциальности",sections:[
 ["Кому адресована политика","Это правила для посетителей демонстрационного сайта детейлинг-центра «Феникс» в Орле. Здесь можно изучить услуги, посмотреть работы и проверить форму без записи в центр. Для проверки используйте вымышленные контакты."],
 ["Что происходит с данными","Браузер обрабатывает введённые имя, телефон, услугу, сведения об автомобиле и отметку о согласии только для проверки полей и показа результата. Основание проверки — ваш выбор и отдельное согласие. Форма не передаёт эти сведения в центр, на сервер или в сервисы аналитики. Мы не используем их для рекламы."],
 ["Срок и удаление","Сведения доступны в форме до её закрытия, успешной проверки или перезагрузки страницы. Приложение сбрасывает их и не записывает в cookie или постоянное хранилище. Автозаполнение и историю на вашем устройстве можно очистить в браузере."],
 ["Работа сайта","Хостинг получает сетевые запросы для показа страниц. GitHub Pages регистрирует IP-адреса посетителей в целях безопасности. Сроки и условия обработки этих технических данных определяет провайдер. Когда вы переходите в Яндекс Карты или ВКонтакте, действуют правила этих сервисов."],
 ["Ваши права","Вы можете исправить поля, отозвать согласие, закрыв форму, или обратиться в центр за разъяснениями, для уточнения либо удаления сведений. Если вы считаете, что ваши права нарушены, можно обратиться в Роскомнадзор или в суд. Обращения по телефону и в ВК происходят вне этой формы."]
 ]},
 cookies:{name:"Политика использования cookie",sections:[
 ["Что такое cookie","Это небольшая запись в браузере. При посещении сайта браузер может отправлять её вместе с запросами к этому сайту."],
 ["Какой файл использует «Феникс»","Если вы выберете «Запомнить», сайт сохранит один файл fnx57_notice со значением 1 на 180 дней. Он скрывает повторное уведомление на этом устройстве. В нём нет телефона, сведений об автомобиле или уникального номера посетителя."],
 ["Как отказаться","Кнопка «Без cookie» скроет уведомление до перезагрузки и удалит ранее сохранённую настройку. Вы можете изменить выбор здесь или удалить данные сайта в браузере. Все функции доступны в обоих случаях."],
 ["Сторонние сервисы","Мы не подключаем рекламные пиксели и счётчики аналитики. Фотографии и шрифты загружаются с этого сайта. Сторонние сайты, на которые ведут ссылки, применяют свои правила."]
 ]},
 consent:{name:"Согласие на обработку персональных данных",sections:[
 ["Цель согласия","Я добровольно разрешаю локальную проверку сведений, которые ввожу в тестовую форму центра «Феникс» на этом устройстве. Цель — проверить, заполнены ли поля и соответствует ли телефон формату."],
 ["Состав и действия","Проверка охватывает имя, телефон, выбранную услугу, марку, модель и поколение или год выпуска автомобиля, а также отметку о согласии. Браузер принимает, показывает, временно хранит, проверяет и удаляет введённые сведения. Передачи заявки в центр и третьим лицам нет."],
 ["Срок и отзыв","Я подтверждаю согласие отдельной отметкой перед проверкой. Оно действует до окончания проверки или закрытия формы. Чтобы отказаться, я могу снять отметку и закрыть форму. Это согласие не распространяется на рекламу, обратный звонок и реальную запись."]
 ]},
 terms:{name:"Пользовательское соглашение",sections:[
 ["Назначение сайта","Сайт знакомит с работами, услугами и контактами центра «Феникс». Пользоваться справочной информацией можно бесплатно, без регистрации и заполнения формы."],
 ["Стоимость и запись","Цены приведены для ориентира. Итоговую стоимость, состав работ, сроки и время визита согласуйте с мастером после оценки автомобиля. Проверка тестовой формы не создаёт заказ, не бронирует время и не влечёт оплату."],
 ["Правила использования","Не вводите чужие контакты и конфиденциальные сведения. Используйте сайт без вмешательства в его работу. Права на фотографии, обозначения и тексты принадлежат их правообладателям."],
 ["Источники","Отзывы приведены в сокращении со ссылкой на Яндекс Карты. Материалы внешних сайтов могут меняться. Если вы обнаружили неточность или хотите уточнить условия обслуживания, свяжитесь с центром."]
 ]}
}
export type DocKey=keyof typeof documents
export type ShowDoc=(key:DocKey)=>void
export function DocumentLinks({show}:{show:ShowDoc}){
 return <div className="wrap legalLinks">{(Object.keys(documents) as DocKey[]).map(k=><button key={k} onClick={()=>show(k)}>{documents[k].name}</button>)}</div>
}
function hasCookie(){
 try{return document.cookie.split(";").some(s=>s.trim()==="fnx57_notice=1")}catch{return false}
}
export function Notices({doc,show,close}:{doc:DocKey|null;show:ShowDoc;close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 const [visible,setVisible]=useState(false)
 const [saved,setSaved]=useState(false)
 useEffect(()=>{const found=hasCookie();setVisible(!found);setSaved(found)},[])
 useEffect(()=>{
   if(!doc||!ref.current)return
   const el=ref.current,prev=document.body.style.overflow
   el.showModal();document.body.style.overflow="hidden"
   return ()=>{el.close();document.body.style.overflow=prev}
 },[doc])
 function choose(remember:boolean){
   const path=location.pathname.slice(0,location.pathname.lastIndexOf("/")+1)
   try{document.cookie="fnx57_notice=1; Path="+path+"; Max-Age="+(remember?15552000:0)+"; SameSite=Lax"+(location.protocol==="https:"?"; Secure":"")}catch{}
   setVisible(false);setSaved(hasCookie())
 }
 const choices=<div className="cookieChoices"><button onClick={()=>choose(false)}>Без cookie</button><button onClick={()=>choose(true)}>Запомнить</button></div>
 return <>
  {visible&&!doc&&<aside className="cookieBar" aria-label="Настройка cookie"><ShieldCheck size={23}/><p>Запомнить, что вы видели это сообщение? Используем один <button className="ink" onClick={()=>show("cookies")}>файл cookie</button>. Без рекламы и аналитики.</p>{choices}</aside>}
  {doc&&<dialog className="legalDialog" ref={ref} aria-labelledby="docTitle" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
   <div className="docTop"><span>Феникс · Орёл</span><button aria-label="Закрыть документ" className="circle" onClick={close}><X size={20}/></button></div>
   <div className="docBody"><h2 id="docTitle">{documents[doc].name}</h2><p className="edition">Тестовая версия · 20 декабря 2026 г.</p>
   {documents[doc].sections.map(([title,text])=><section key={title}><h3>{title}</h3><p>{text}</p></section>)}
   {doc==="privacy"&&<a className="ink" href="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection" target="_blank" rel="noopener noreferrer">Какие данные собирает GitHub Pages</a>}
   {doc==="cookies"&&<section><p role="status">{saved?"Уведомление скрыто на этом устройстве.":"Файл уведомления не сохранён."}</p>{choices}</section>}
   <section><h3>Контакты центра</h3><p>«Феникс», г. Орёл, ул. Весёлая, 2Б<br/><a href={phone}>+7 (906) 660-66-65</a> · <a className="ink" href={vk} target="_blank" rel="noopener noreferrer">Написать в ВК</a></p></section>
   <button className="btn" onClick={close}>Вернуться</button></div>
  </dialog>}
 </>
}
