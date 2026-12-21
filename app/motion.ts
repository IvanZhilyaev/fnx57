import {gsap} from "gsap"
import {useGSAP} from "@gsap/react"
import {ScrollTrigger} from "gsap/ScrollTrigger"
import type {RefObject} from "react"
if(typeof window!=="undefined")gsap.registerPlugin(ScrollTrigger,useGSAP)

export function useScrollLight(root:RefObject<HTMLDivElement|null>){
 useGSAP(()=>{
  const media=gsap.matchMedia()
  media.add("(prefers-reduced-motion: no-preference)",()=>{
   const select=gsap.utils.selector(root)
   // The inline cookie notice can change the positions of all following sections.
   const resize=new ResizeObserver(()=>ScrollTrigger.refresh())
   if(root.current)resize.observe(root.current)
   gsap.to(select(".stage"),{scale:1.065,yPercent:5,transformOrigin:"70% 55%",ease:"none",
     scrollTrigger:{trigger:select(".hero")[0],start:"top top",end:"bottom top",scrub:.45}})
   for (const item of select(".section h2,.about h2,.service,.gallery .frame,.building")){
     gsap.from(item,{y:22,opacity:.38,duration:.72,delay:item.matches(".frame") ? .055*(select(".frame").indexOf(item)%4):0,
      ease:"power3.out",clearProps:"transform,opacity",
      scrollTrigger:{trigger:item,start:"clamp(top 97%)",once:true}})
   }
   for (const target of select(".service,.about,.building")){
     const beam=target.querySelector(".beam")
     // Clear the pixel offset GSAP reads from the initial CSS translateX on load.
     if(beam)gsap.fromTo(beam,{x:0,xPercent:-115},{x:0,xPercent:target.matches(".about")?115:245,ease:"none",
       scrollTrigger:{trigger:target,start:"top 97%",end:"bottom 24%",scrub:.42}})
   }
   gsap.fromTo(select(".emblem"),{yPercent:6,scale:.91},{yPercent:-4,scale:1.04,ease:"none",
     scrollTrigger:{trigger:select(".about")[0],start:"top bottom",end:"bottom top",scrub:.5}})
   return ()=>resize.disconnect()
  },root)
  return ()=>media.revert()
 },{scope:root})
}
