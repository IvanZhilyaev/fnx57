// A single first-party preference. Never store contact details or vehicle identifiers.
export function readPreference():number|"off"|null {
 try{
  const value=document.cookie.split(";").map(s=>s.trim()).find(s=>s.startsWith("fnx57_pref="))?.split("=")[1]
  if(value==="off")return "off"
  if(value&&/^class-[0-3]$/.test(value))return Number(value.slice(-1))
 }catch{}
 return null
}

export function savePreference(value:number|"off"){
 const path=location.pathname.slice(0,location.pathname.lastIndexOf("/")+1)
 const attributes="; Path="+path+"; SameSite=Lax"+(location.protocol==="https:"?"; Secure":"")
 try{
  if(document.cookie.includes("fnx57_notice="))document.cookie="fnx57_notice=; Max-Age=0"+attributes
  document.cookie="fnx57_pref="+(value==="off"?value:"class-"+value)+"; Max-Age=15552000"+attributes
 }catch{}
 return readPreference()===value
}
