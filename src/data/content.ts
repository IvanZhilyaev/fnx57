import catalog from "./albums.json"
import offers from "./services.json"

export const maps="https://yandex.ru/maps/org/feniks/223033209474/";
export const vk="https://vk.ru/fnx57";
export const phone="tel:+79066606665";
export const route="https://yandex.ru/maps/?rtext=~52.971976,36.041343&rtt=auto";
export const carClasses=["Легковые","Кроссоверы","Внедорожники","Крупные авто"] as const
export const classDetails=["Гольф-класс и легковые автомобили","Кроссоверы и бизнес-класс","Внедорожники и S-класс","Крупные внедорожники, микроавтобусы и автомобили люкс-класса"]
export const consultation="После консультации"
const rubles=new Intl.NumberFormat("ru-RU",{useGrouping:true})
export const money=(n:number)=>rubles.format(n)+" ₽"

const active = offers.filter(item => item.enabled)
export const services = active.map(item => {
 const amounts = item.rates.filter((n): n is number => n !== null)
 const price = amounts.length === 0 ? consultation :
  amounts.length === carClasses.length && new Set(amounts).size === 1 ? money(amounts[0]) : "от " + money(Math.min(...amounts))
 const variants = item.related.filter(id => active.some(other => other.id === id))
 return {...item, price, variants}
})
export type Service=typeof services[number]
export function estimate(service:Service,category:number){
 const amount=service.rates[category]
 return amount==null?consultation:money(amount)
}
export const serviceIndex=(id:string)=>services.findIndex(s=>s.id===id)
type Photo={image:string;thumb:string;desc:string;service?:string}
type Album={id:string;title:string;service?:string;photos:Photo[]}
export const albums:Album[]=catalog
const coverVersions:Record<string,number>={equipment:3,glass:3,lights:3}
export const cover=(id:string)=>"./covers/"+id+".webp"+(coverVersions[id]?"?v="+coverVersions[id]:"")
export const reviews=[
 ["Алексей П.","3 декабря 2026","…ребята грамотно проконсультировали, работу выполнили на высшем уровне…","Оклейка кузова"],
 ["Вита Ивенкова","10 ноября 2026","Обратилась в данное место по рекомендации, затонировали заднюю полусферу, всё очень понравилось.","Тонировка"],
 ["Нелли Жарких","24 октября 2026","Обращалась по поводу тонировки. Отличная работа! Результатом довольны!!","Тонировка"],
 ["Роман Р.","15 октября 2026","Справились с работой быстро. Машина приобрела новый образ","Полировка и плёнка"],
 ["Алексей Т","4 сентября 2026","Оклеили машину бронепленкой! Всем спасибо всё здорово! Настоящие профессионалы!","Защитная плёнка"],
 ["аля иванов","25 августа 2026","Видно, что ребята знают свое дело и работают с фанатизмом к деталям.","Комплексная мойка"],
 ["Роман","15 августа 2026","Постоянно обращаюсь к ним с разными задачами и всегда остаюсь доволен качеством работ и персоналом.","Обслуживание"],
 ["Солнышко","10 августа 2026","Отдельная признательность за оперативный подбор удобного времени для визита.","Мойка и полировка фар"],
 ["The_ _.","20 июля 2026","Сделали полную химчистку, трехфазную мойку с кварцем, машина невероятно чистая, блестит.","Химчистка и мойка"]
];
