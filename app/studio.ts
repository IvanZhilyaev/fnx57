// A stationary photograph lit by a moving studio strip. Coordinates are in the
// native 1860 × 845 artwork. Never move or resample the geometry of the car.
const vert = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=vec2(p.x,1.-p.y);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`

const frag = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform float time;
in vec2 uv;
out vec4 outColor;
const vec3 ice=vec3(.54,.82,1.);
const vec3 blue=vec3(.12,.53,1.);
float bell(float x){return exp(-x*x);}
float range(float a,float b,float feather,float v){
  return smoothstep(a-feather,a,v)*(1.-smoothstep(b,b+feather,v));
}
float ellipse(vec2 p,vec2 c,vec2 scale){
  vec2 q=(p-c)/scale;
  return exp(-dot(q,q));
}
float hash(vec2 p){
  vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float lamp(vec2 p,vec2 c,float width){
  vec2 d=p-c;
  d.y+=d.x*.036;
  return .34*ellipse(d,vec2(0.),vec2(width,.25*width))
        +.36*ellipse(d,vec2(0.),vec2(width*1.95,2.1))
        +.25*ellipse(d,vec2(0.),vec2(width*.78,7.));
}
void main(){
  vec2 p=uv*vec2(1860.,845.);
  vec3 rgb=texture(photo,uv).rgb;
  float v=dot(rgb,vec3(.21,.72,.07));
  float t=6.28318530718*time;
  float x=p.x,y=p.y;
  vec3 light=vec3(0.);
  if(y<360.){
    vec2 shift=vec2(cos(t),sin(t));
    vec2 cloud=p/118.+shift*.56;
    float mist=noise(cloud)*.66+noise(cloud*2.7+shift*.9)*.34;
    light+=blue*(mist*mist)*.43*ellipse(p,vec2(1045.,157.),vec2(235.,134.))
        *(1.-smoothstep(269.,308.,y))*(1.-smoothstep(1040.,1230.,x))
        *smoothstep(.025,.16,rgb.b);
    // Each reflection runs along the existing overhead lighting, then fades.
    float beam=max(bell((y-192.+(x-1126.)*.365)/7.)*smoothstep(1110.,1140.,x),
       max(bell((y-144.+(x-1520.)*.327)/7.)*smoothstep(1485.,1515.,x),
           bell((y-201.+(x-1668.)*.288)/6.)*smoothstep(1694.,1715.,x)));
    float pulse=bell((x-870.-time*1850.)/153.)+.42*bell((x-290.-time*1780.)/230.);
    light+=ice*pulse*beam*.88;
  }
  if(x>663.&&y>136.&&y<735.){
    // Glossy paint picks up the softbox. The curved highlights in glass and on
    // the bevels are tighter; dark grille slats pick up almost no light.
    float travel=smoothstep(.04,.77,time);
    float source=260.+2100.*travel;
    float bonnet=range(738.,1450.,68.,x)*range(286.,364.,21.,y);
    float ridge=24.*sin((x-790.)*.020)+28.*sin((x-860.)*.008);
    float u=x+(y-328.)*.92+ridge*bonnet;
    float body=smoothstep(.095,.58,v);
    float panel=bell((u-source)/142.)*.37+bell((u-source)/37.)*.17;
    float hoodEdge=bell((y-273.-.00021*(x-1220.)*(x-1220.))/12.);
    light+=vec3(.83,.93,1.)*panel*bonnet*body*(1.+hoodEdge);
    float side=range(1378.,1820.,44.,x)*range(331.,568.,35.,y);
    light+=ice*.49*bell((x-.19*(y-360.)-source)/89.)*body*side;
    float glass=range(1090.,1514.,26.,x)*range(184.,280.,20.,y);
    light+=ice*.14*bell((x+.86*y-231.-source)/34.)*glass*(.25+v);
    light+=ice*bell((x-source)/87.)*.68*smoothstep(.24,.8,v)*range(145.,695.,14.,y)*(1.-bonnet);
    float glow=.24+.23*sin(2.*t-.8)+.5*bell((time-.41)/.085);
    light+=ice*glow*(lamp(p,vec2(1247.,390.),96.)+lamp(p,vec2(759.,392.),32.));
    light+=ice*bell((time-.343)/.022)*ellipse(p,vec2(948.,422.),vec2(101.,10.))*.38;
  }
  if(y>630.){
    float floorLight=bell((x-540.-sin(t)*128.)/110.)+bell((x-1250.-sin(t+.6)*340.)/240.);
    float shine=.25+.22*sin(t*2.+y*.038+x*.011);
    light+=ice*(rgb.b*.57+v*.43)*floorLight*shine*smoothstep(630.,810.,y);
  }
  outColor=vec4(light,1.);
}`

export function mountStudio(canvas:HTMLCanvasElement, img:HTMLImageElement) {
 const context=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,powerPreference:"low-power"})
 if(!context)return
 const gl=context
 const program=gl.createProgram()
 if(!program)return
 for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]] as const){
   const shader=gl.createShader(type)
   if(!shader){gl.deleteProgram(program);return}
   gl.shaderSource(shader,src);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
     console.warn(gl.getShaderInfoLog(shader));gl.deleteShader(shader);gl.deleteProgram(program);return
   }
   gl.attachShader(program,shader);gl.deleteShader(shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return}
 gl.useProgram(program)
 const tex=gl.createTexture()
 gl.bindTexture(gl.TEXTURE_2D,tex)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
 const t=gl.getUniformLocation(program,"time")
 function draw(phase:number){
   gl.uniform1f(t,phase)
   gl.drawArrays(gl.TRIANGLES,0,3)
 }
 function fit(){
   // Only the light pass uses a smaller buffer; the image stays at full resolution.
   canvas.width=Math.max(1,Math.min(1440,Math.round(canvas.clientWidth*1.1)))
   canvas.height=Math.round(canvas.width*845/1860)
   gl.viewport(0,0,canvas.width,canvas.height)
 }
 fit()
 return {draw,fit,dispose(){gl.deleteTexture(tex);gl.deleteProgram(program)}}
}
