{
const $=i=>document.getElementById(i), still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const mixv=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t)), hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const load=async n=>{const b=await(await fetch(n)).blob(),i=new Image;i.src=URL.createObjectURL(b);await i.decode();return i};

/* ---------- small WebGL kit ---------- */
function kit(cv){
  const gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'high-performance'});
  if(!gl)return null;
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
  const prog=(v,f)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,'precision highp float;'+v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,'precision highp float;'+f));gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);
    const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=[gl.getUniformLocation(p,a.name),a.type]}
    return{use(o){gl.useProgram(p);let t=0;for(const k in u){const[l,y]=u[k],v=o[k];if(v===undefined){if(y===gl.SAMPLER_2D)t++;continue}
      if(y===gl.SAMPLER_2D){gl.activeTexture(gl.TEXTURE0+t);gl.bindTexture(gl.TEXTURE_2D,v);gl.uniform1i(l,t++)}
      else if(y===gl.FLOAT)gl.uniform1f(l,v);else if(y===gl.FLOAT_VEC2)gl.uniform2fv(l,v);else if(y===gl.FLOAT_VEC3)gl.uniform3fv(l,v);else if(y===gl.FLOAT_VEC4)gl.uniform4fv(l,v)}}}};
  const tex=img=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    for(const p of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);return t};
  // power-of-two copy with mipmaps, for textures seen small
  const mip=(img,w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);const t=tex(c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);return t};
  const buf=(d,n,idx)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);let e;if(idx){e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW)}
    return{bind(){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,n,gl.FLOAT,false,0,0);if(e)gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e)},draw(m=gl.TRIANGLES){this.bind();e?gl.drawElements(m,idx.length,gl.UNSIGNED_SHORT,0):gl.drawArrays(m,0,d.length/n)}}};
  const size=()=>{const r=cv.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,innerWidth<700?1.8:1.6),w=Math.round(r.width*d),h=Math.round(r.height*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}gl.viewport(0,0,w,h);return[r.width,r.height,d]};
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  return{gl,prog,tex,mip,buf,size,quad:buf([0,0,1,0,0,1,1,1],2)};
}
const NOISE=`float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.55+ns(p*2.1+3.)*.28+ns(p*4.3+7.)*.17;}`;

/* ---------- the day ---------- */
// one landscape photograph, relit: sky top, sky horizon, sun colour, sun x/y (screen), sand tint, how much photo colour stays, light on the bottle
const TIMES=[
 {top:'#2b4fae',hor:'#f0a68e',sun:'#ffd9b0',at:[.70,.31],glow:.95,sand:[1.12,1.04,1.02],keep:1,haze:.10,lit:[1,.94,.92],star:.15},
 {top:'#5c93e0',hor:'#ffe2dc',sun:'#fff6e6',at:[.80,.13],glow:.75,sand:[1.72,1.42,1.40],keep:.8,haze:.16,lit:[1.0,.98,.98],star:0},
 {top:'#5b2a66',hor:'#ff9340',sun:'#ffd48a',at:[.40,.37],glow:1.25,sand:[1.62,.98,.62],keep:.9,haze:.22,lit:[1.08,.93,.78],star:0},
 {top:'#050a22',hor:'#24407f',sun:'#dfe9ff',at:[.84,.15],glow:.42,sand:[.52,.72,1.25],keep:.18,haze:.12,lit:[.80,.88,1.08],star:1}
].map(t=>({...t,top:hex(t.top),hor:hex(t.hor),sun:hex(t.sun)}));
const at=T=>{const i=clamp(Math.floor(T),0,2),f=clamp(T-i),a=TIMES[i],b=TIMES[i+1],o={};for(const k in a)o[k]=Array.isArray(a[k])?mixv(a[k],b[k],f):mix(a[k],b[k],f);
  // between hours the sun sinks behind the dune, then the next light climbs
  o.dip=Math.sin(Math.PI*f)**2;return o};
const R0=[0.42, 0.396, 0.403, 0.423, 0.42, 0.412, 0.403, 0.392, 0.386, 0.372, 0.355, 0.328, 0.297, 0.272, 0.292, 0.326, 0.357, 0.386, 0.412, 0.437, 0.457];
const ridge=x=>{x=clamp(x)*20;const i=Math.min(19,x|0);return mix(R0[i],R0[i+1],x-i)};
const BOT=[{f:'maahir',asp:.36,z:.0711,kind:0,hd:.76,hm:.47},{f:'yara',asp:.434,z:.1604,kind:1,hd:.68,hm:.41},{f:'khamrah',asp:.621,z:.1872,kind:2,hd:.56,hm:.34},{f:'asad',asp:.442,z:.1582,kind:3,hd:.68,hm:.41}];
const WORDS=['Rise','Yara','Khamrah','Asad'];

async function day(){
  const cv=$('gl'),K=kit(cv);if(!K)return;const{gl}=K;
  const SKY=NOISE+`uniform vec3 top,hor,sun;uniform vec2 sat;uniform float glow,star,time,asp;
  vec3 sky(vec2 s){float g=smoothstep(-.05,.46,s.y);vec3 c=mix(top,hor,pow(g,1.7));vec2 d=(s-sat)*vec2(asp,1.);float r=length(d);
   c=mix(c,sun,clamp(glow*exp(-r*3.6)*.75,0.,1.));return c;}`;
  const V=`attribute vec2 a;varying vec2 s;void main(){s=a;gl_Position=vec4(a.x*2.-1.,1.-a.y*2.,0.,1.);}`;
  const pSky=K.prog(V,SKY+`varying vec2 s;void main(){vec3 c=sky(s);vec2 d=(s-sat)*vec2(asp,1.);float r=length(d);
   float cl=fb(vec2(s.x*asp*2.2+time*.008,s.y*9.+time*.004));cl=smoothstep(.5,.85,cl)*smoothstep(.02,.3,s.y)*(1.-star);c=mix(c,mix(hor,sun,.6),cl*.38);
   c+=sun*smoothstep(.030,.026,r*(asp<.9?1.5:1.))*(.6+glow*.4);c+=sun*exp(-r*22.)*.35*glow;
   if(star>.02){vec2 q=vec2(s.x*asp,s.y)*95.;vec2 i=floor(q),f=fract(q)-.5;float h=h2(i);vec2 o=vec2(h2(i+3.),h2(i+9.))-.5;float st=smoothstep(.13*fract(h*91.)+.03,.0,length(f-o*.7))*step(.86,h);c+=st*star*(.55+.45*sin(time*1.5+h*90.))*smoothstep(.45,.1,s.y);}
   c+=(h2(s*913.)-.5)*.012;gl_FragColor=vec4(c,1.);}`);
  const pWord=K.prog(`attribute vec2 a;uniform vec4 box;varying vec2 t,s;void main(){t=a;s=box.xy+a*box.zw;gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.);}`,
   SKY+`varying vec2 t,s;uniform sampler2D tx;uniform float al;void main(){float m=texture2D(tx,t).a*al;vec3 c=mix(vec3(1.),mix(sun,hor,.35),smoothstep(.45,1.05,t.y)*.75);c=mix(c,sky(s),smoothstep(.62,1.,t.y)*.35);gl_FragColor=vec4(c,1.)*m*.97;}`);
  const SAND=SKY+`varying vec2 s;uniform vec2 c0,sc,off;uniform sampler2D tx,ms;uniform float t0,haze,keep,lay;uniform vec3 sand;uniform vec4 bt;uniform vec2 mound;
   void main(){vec2 u=c0+(s-.5)*sc+off;vec4 m=texture2D(ms,u);float a=lay<.5?m.r:lay<1.5?m.g:m.b;
   if(lay>2.5){float w=(s.x-bt.x)*asp/mound.x;float y=bt.y-mound.y*exp(-w*w*1.1)*(.92+.16*ns(vec2(s.x*asp*22.,2.)))+.0012*ns(vec2(s.x*asp*120.,8.));a=smoothstep(-.0035,.0035,s.y-y)*smoothstep(1.9,asp<.9?.8:1.5,abs(w));if(asp<.9)a*=1.-smoothstep(.02,.08,s.y-bt.y)*smoothstep(.9,1.,bt.z);}
   if(lay>2.5&&asp<.9)u.y+=(.705-bt.y)*sc.y*(1.-smoothstep(.0,.25,s.y-bt.y));if(a<.004)discard;vec3 p=texture2D(tx,vec2(u.x,(u.y-t0)/(1.-t0))).rgb;float l=dot(p,vec3(.35,.5,.15));
   vec3 c=mix(vec3(l)*1.05,p,keep)*sand;c=c/(1.+max(c-.72,0.)*.55);
   float d=length((s-sat)*vec2(asp,1.));c+=c*sun*exp(-d*2.4)*glow*.55;
   float hz=lay<.5?1.:lay<1.5?.45:.12;c=mix(c,mix(hor,sun,.3),haze*hz*smoothstep(.78,.25,s.y));
   vec2 e=vec2((s.x-bt.x)*asp,s.y-bt.y+mound.y*.82);
   if(lay>1.5){float k=sign(bt.x-sat.x);vec2 q=e;q.x-=k*max(q.y,0.)*.9;float sh=exp(-pow(q.x/(mound.x*.62),2.))*smoothstep(-.012,.01,q.y)*exp(-max(q.y,0.)*13.);float ct=exp(-dot(e/vec2(mound.x*.72,.016),e/vec2(mound.x*.72,.016)));c*=1.-bt.z*clamp(sh*.62+ct*.42,0.,.8);}
   gl_FragColor=vec4(c,1.)*a;}`;
  const pSand=K.prog(V,SAND);
  // bottle: a relief solid made from the shop's own photo and its depth map
  const pBot=K.prog(`attribute vec3 a;uniform sampler2D nz;uniform float zm,basp,dist;uniform vec2 rot;uniform vec4 pos;uniform float asp;varying vec2 t;varying vec3 P;varying float side;
   void main(){t=a.xy;side=a.z;float z=texture2D(nz,a.xy).b*zm*a.z;vec3 p=vec3((a.x-.5)*basp,1.-a.y,z);
   float c=cos(rot.x),n=sin(rot.x);p.xz=vec2(p.x*c+p.z*n,-p.x*n+p.z*c);float c2=cos(rot.y),n2=sin(rot.y);p.yz=vec2(p.y*c2-p.z*n2,p.y*n2+p.z*c2);P=p;
   float w=1.-p.z/dist;vec2 q=vec2(pos.x+p.x*pos.z/asp,pos.y-((p.y-.45)/w+.45)*pos.z);q.x=pos.x+(q.x-pos.x)/w;gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,-p.z,1.);}`,
   SKY+`varying vec2 t;varying vec3 P;varying float side;uniform sampler2D tx,nz;uniform vec2 rot;uniform vec3 lit;uniform vec4 pos;uniform float kind,al,sw;
   vec3 env(vec3 r){vec2 q=vec2(.5+r.x*.55,.42-r.y*.5);vec3 k=sky(clamp(q,vec2(-.2),vec2(1.2)));vec3 gd=hor*vec3(.42,.24,.22);vec3 c=mix(gd,k,smoothstep(-.10,.06,r.y));
    float az=atan(r.x,r.z);c+=mix(sun,vec3(1.),.5)*1.5*smoothstep(.16,.10,abs(az-1.25-sw))*smoothstep(-.35,.0,r.y)*smoothstep(.95,.6,r.y);
    c+=mix(sun,vec3(1.),.3)*.9*smoothstep(.10,.05,abs(az+1.05-sw))*smoothstep(-.35,.0,r.y);return c;}
   void main(){vec4 p=texture2D(tx,t);if(p.a<.35)discard;vec3 m=texture2D(nz,t).rgb;vec3 n=vec3((m.r-.5)*2.,(m.g-.5)*2.,0.);n.z=sqrt(max(.03,1.-dot(n.xy,n.xy)))*side;n=normalize(n);
   float c=cos(rot.x),s=sin(rot.x);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);n=normalize(n);
   vec3 v=vec3(0,0,1),r=reflect(-v,n);float nv=max(n.z,0.),F=pow(1.-nv,4.);vec3 e=env(r);
   vec3 L=normalize(vec3((sat.x-pos.x)*2.2,.75,.55));float df=clamp(dot(n,L)*.5+.62,0.,1.2);vec3 o;float a=1.;
   float lum=dot(p.rgb,vec3(.3,.6,.1)),mx=max(p.r,max(p.g,p.b)),mn=min(p.r,min(p.g,p.b)),sat2=(mx-mn)/(mx+.02);
   if(kind<.5){o=p.rgb*1.05*lit+e*(.05+.75*F)*(1.-smoothstep(.45,.7,lum))+e*.17*smoothstep(.10,.35,lum)*(1.-smoothstep(.5,.75,lum));}
   else if(kind<1.5){float met=smoothstep(.10,.0,p.r-p.g)*smoothstep(.97,.85,mn);o=p.rgb*lit*mix(.80,1.07,df)+e*mix(.03+.35*F,.24,met);}
   else if(kind<2.5){float g=smoothstep(.30,.06,sat2)*smoothstep(.42,.80,lum);vec2 q=vec2(gl_FragCoord.x,0.);vec3 bg=sky(vec2(pos.x+n.x*.4,.30-n.y*.25));vec3 gl=p.rgb*mix(vec3(1.),bg*1.25,.62)*(.72+.35*lum)+e*.12;
     vec3 am=p.rgb*lit*1.05+vec3(1.,.42,.05)*sat2*glow*.16*smoothstep(1.,.2,abs(t.x-.5)*2.);o=mix(am,gl,g)+e*F*.5;a=mix(1.,.60,g*(1.-smoothstep(.9,1.,lum)));}
   else{float met=smoothstep(.22,.45,mx);o=p.rgb*lit*mix(.85,1.12,df)+e*mix(.02+.5*F,.20,met)*mix(vec3(1.),vec3(1.,.75,.62),met);}
   float ao=smoothstep(.0,.10,1.-t.y);o*=mix(.55,1.,ao);if(side<0.)o*=.8;
   float A=smoothstep(.35,.75,p.a)*a*al;gl_FragColor=vec4(o,1.)*A;}`);
  const pDust=K.prog(`attribute vec3 a;uniform float time,asp,burst,px;uniform vec4 bt;varying float k;void main(){float t=fract(a.z+time*(.02+a.x*.02));vec2 p=vec2(fract(a.x+time*.012+sin(time*.3+a.y*20.)*.01),.35+a.y*.65-t*.12);k=sin(t*3.1416)*.55;
   if(a.y<.5){float b=fract(a.z*7.+time*.55);p=vec2(bt.x+(a.x-.5)*(.10+b*.34)/asp,bt.y-.01-b*(.05+.16*a.z)*(1.-abs(a.x-.5)));k=burst*(1.-b)*.9;}
   gl_PointSize=px*(1.+a.z*2.2);gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}`,`varying float k;uniform vec3 sun,hor;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(hor,sun,.6),0.)*smoothstep(.5,.0,d)*k;}`);
  const NX=48,NY=110,gv=[],gi=[];for(const sd of[-1,1]){const b=gv.length/3;for(let y=0;y<=NY;y++)for(let x=0;x<=NX;x++)gv.push(x/NX,y/NY,sd);for(let y=0;y<NY;y++)for(let x=0;x<NX;x++){const i=b+y*(NX+1)+x;gi.push(i,i+1,i+NX+1,i+1,i+NX+2,i+NX+1)}}
  const mesh=K.buf(gv,3,gi),dust=K.buf(Array.from({length:660},Math.random),3);
  const[d0,d1,d2,dm,...bt]=await Promise.all(['d0.jpg','d1.jpg','d2.jpg','dm.webp',...BOT.flatMap(b=>[b.f+'.webp',b.f+'n.webp'])].map(load));
  const lay=[[K.tex(d0),0],[K.tex(d1),0.42836],[K.tex(d2),0.62850]],ms=K.tex(dm);BOT.forEach((b,i)=>{b.t=K.tex(bt[i*2]);b.n=K.tex(bt[i*2+1])});
  try{await Promise.race([document.fonts.load('400 200px Marcellus','RiseYaKhmhd'),new Promise(r=>setTimeout(r,2500))])}catch{}
  const wd=WORDS.map(w=>{const c=document.createElement('canvas'),x=c.getContext('2d'),F='400 400px Marcellus,Cardo,serif';x.font=F;const m=x.measureText(w);c.width=Math.ceil(m.width+30);c.height=330;x.font=F;x.fillStyle='#fff';x.fillText(w,12,310);return{t:K.tex(c),r:c.width/c.height}});

  const sec=$('day'),chs=[...document.querySelectorAll('.ch')],hb=[0,1,2,3].map(i=>$('h'+i));
  let mx=0,my=0,sx=0,sy=0,yaw=0,vy=0,drag=null,born=performance.now(),cur=0,vis=true;
  const prog=()=>clamp(-sec.getBoundingClientRect().top/(sec.offsetHeight-innerHeight));
  // each hour holds, then turns into the next
  const toT=p=>{const x=p*3.999,i=Math.floor(x),f=x-i;return i>=3?3:i+ss(.42,1,f)};
  hb.forEach((b,i)=>b.onclick=()=>scrollTo({top:sec.offsetTop+(sec.offsetHeight-innerHeight)*((i+.12)/3.999),behavior:still?'auto':'smooth'}));
  addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5}if(drag!==null){const d=(e.clientX-drag)*.006;yaw=clamp(yaw+d,-.75,.75);drag=e.clientX}});
  cv.addEventListener('pointerdown',e=>{drag=e.clientX;cv.style.cursor='grabbing'});for(const n of['pointerup','pointercancel'])addEventListener(n,()=>{drag=null;cv.style.cursor=''});
  new IntersectionObserver(e=>{vis=e[0].isIntersecting;if(vis)requestAnimationFrame(frame)}).observe($('stage'));
  let busy=false;
  function frame(now){
    if(!vis||busy)return;busy=true;requestAnimationFrame(n=>{busy=false;frame(n)});
    const[w,h]=K.size(),A=w/h,time=still?0:now/1000,p=prog(),T=window.__T??toT(p),L=at(T),nar=A<.9;
    const intro=still||window.__T!==undefined?1:ss(0,1,(now-born-150)/2100);
    cur+=(p-cur)*.1;if(drag===null)yaw*=.96;sx+=(mx-sx)*.05;sy+=(my-sy)*.05;
    const IA=1.6248,z=1.09,sc=[Math.min(1,A/IA)/z,Math.min(1,IA/A)/z],c0=[clamp(nar?.665:.5,sc[0]/2+.02,1-sc[0]/2-.02),IA<A?.55:.5];
    const pan=(nar?.05:.012)*(T-1.5)/1.5, bx=nar?.5:.665, base=nar?Math.min(.705,(h-246)/h):.885, H=i=>nar?BOT[i].hm*clamp((base-.215)/.49,.4,1):Math.min(BOT[i].hd,.62*A);
    const near=Math.round(T),f=T-near; // -.5..+.5 around an hour
    const up=near===0&&T<.5?intro:1, rise=ss(.46,.06,Math.abs(f))*up, burst=(1-rise)*ss(0,.06,rise+.03)*(still?0:1);
    const satY=L.at[1]+L.dip*.34+(1-intro)*.2*(T<.5?1:0), sat=nar?[mix(.62,mix(.12,.88,clamp(T-2)),ss(0,1,T)),(T<1?mix(.30,.285,T):T<2?mix(.285,.30,T-1):mix(.30,.318,T-2))+L.dip*.2+(1-intro)*.2*(T<.5?1:0)]:[L.at[0],satY];
    const G={top:L.top,hor:L.hor,sun:L.sun,sat,glow:L.glow*(1-L.dip*.45),star:L.star,time,asp:A};
    gl.disable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    pSky.use(G);K.quad.draw(gl.TRIANGLE_STRIP);
    // the word climbs from behind the ridge like the sun
    {const wo=wd[near],mw=nar?.9:near===2?.5:.545,mh=nar?.2:.31;let ww=mw,hh=ww*A/wo.r;if(hh>mh){hh=mh;ww=hh*wo.r/A}let x=nar?(1-ww)/2:.036,cx=x+ww/2,ux=c0[0]+(cx-.5)*sc[0];const ry=.5+((mix(ridge(ux),ridge(c0[0]+(x+ww-.5)*sc[0]),!nar&&near===2?.5:0))-c0[1])/sc[1];
     // keep the word clear of the store name on short screens
     {const k=Math.min(1,(ry-58/h)/(hh*(nar?.98:.90)));if(k<1){hh*=k;ww*=k;if(nar)x=(1-ww)/2}}
     const y=ry-hh*(nar?.98:.90)+(1-rise)*hh*1.35;pWord.use({...G,box:[x-sx*.012,y,ww,hh],tx:wo.t,al:1});K.quad.draw(gl.TRIANGLE_STRIP)}
    const H0=H(near),wb=H0*BOT[near].asp,sand={...G,c0,sc,ms,haze:L.haze,keep:L.keep,sand:L.sand,bt:[bx,base,rise,0],mound:[wb*.80,nar?.008:.012]};
    const off=k=>[pan*k+sx*.022*k,(cur-.5)*-.012*k+sy*.01*k];
    lay.forEach((l,i)=>{pSand.use({...sand,tx:l[0],t0:l[1],lay:i,off:off([.35,.62,1][i])});K.quad.draw(gl.TRIANGLE_STRIP)});
    if(rise>.002){gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);const b=BOT[near],ry=clamp(yaw+f*1.5+sx*.5+(still?0:Math.sin(time*.45)*.16),-.85,.85);
     pBot.use({...G,tx:b.t,nz:b.n,zm:b.z,basp:b.asp,dist:4.2,rot:[ry,.035+sy*.05],pos:[bx,base+.012+(1-rise)*H0*1.12,H0,0],lit:L.lit,kind:b.kind,al:1,sw:-ry*.9+f*2});mesh.draw();gl.disable(gl.DEPTH_TEST);
     const l=lay[2];pSand.use({...sand,tx:l[0],t0:l[1],lay:3,off:off(1)});K.quad.draw(gl.TRIANGLE_STRIP)}
    if(!still){pDust.use({time,asp:A,burst,px:cv.width/w*(nar?1.6:2.1),bt:[bx,base,0,0],sun:L.sun,hor:L.hor});dust.draw(gl.POINTS)}
    cv.classList.add('on');
    chs.forEach((c,i)=>{const o=clamp(1-Math.abs(T-i)*3.4);c.style.opacity=o;c.style.visibility=o>.02?'visible':'hidden'});
    hb.forEach((b,i)=>{b.setAttribute('aria-current',near===i);b.firstChild.style.transform=`scaleX(${clamp(p*3.999-i)})`});
  }
  requestAnimationFrame(frame);
}

/* ---------- roll-on oils on a turning table ---------- */
async function oils(){
  const cv=$('oc'),K=kit(cv);if(!K)return;const{gl}=K;
  const names=['oud','hareem','shams'],title=['Oud 24 Hours','Hareem Al Sultan','Shams Al Emarat'],url=['10ml-oud-24-hours-roll-on','10ml-hareem-al-sultan-roll-on','10ml-shams-al-emarat-khususi-roll-on'];
  const im=await Promise.all(names.flatMap(n=>['b_'+n+'.jpg','l_'+n+'.jpg']).map(load)),bt=names.map((_,i)=>K.mip(im[i*2],512,1024)),lt=names.map((_,i)=>K.mip(im[i*2+1],512,512));
  const VS=`attribute vec4 a;attribute vec4 b;uniform vec4 put;uniform vec3 cam;uniform float asp,flip,zoom,wx;varying vec3 N,P;varying vec2 t;varying float m;
   void main(){vec3 p=a.xyz,n=vec3(b.xy,a.w);p.x*=wx;t=b.zw;m=floor(t.x/10.);t.x-=m*10.;float c=cos(put.w),s=sin(put.w);p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);p+=put.xyz;p.y*=flip;P=p;N=n;
   vec3 q=p-cam;float k=.16;float ck=cos(k),sk=sin(k);q.yz=vec2(q.y*ck-q.z*sk,q.y*sk+q.z*ck);gl_Position=vec4(q.x*zoom/asp,q.y*zoom,(-q.z-6.)*.2-1.+0.,-q.z);gl_Position.z=(-q.z*1.02-2.);}`;
  const FS=`varying vec3 N,P;varying vec2 t;varying float m;uniform sampler2D tx;uniform vec3 cam,cap,oil;uniform float flip,fade;
   vec3 env(vec3 r){float az=atan(r.x,r.z);vec3 c=mix(vec3(.09,.13,.30),vec3(.55,.66,.95),smoothstep(-.3,.9,r.y));c+=vec3(1.,.95,.9)*1.7*smoothstep(.34,.24,abs(az-.95))*smoothstep(-.7,-.3,r.y);c+=vec3(1.,.78,.62)*1.1*smoothstep(.16,.09,abs(az+1.1))*smoothstep(-.7,-.3,r.y);c+=vec3(.9,.95,1.)*.5*smoothstep(.10,.03,abs(az+.25));return c;}
   void main(){vec3 n=normalize(N),v=normalize(cam-vec3(P.x,P.y*flip,P.z));vec3 r=reflect(-v,n);float nv=max(dot(n,v),0.),F=.04+.96*pow(1.-nv,5.);vec3 e=env(r);float df=clamp(dot(n,normalize(vec3(.55,.5,.75)))*.5+.55,0.,1.);vec3 o;
   if(m<.5){o=texture2D(tx,t).rgb*mix(.62,1.12,df)+e*F*.6;}
   else if(m<1.5){o=texture2D(tx,vec2(fract(t.x),t.y)).rgb*mix(.55,1.15,df)+e*(F*.9+.05);}
   else if(m<2.5){o=cap*(e*.95+.12);}
   else if(m<3.5){o=mix(oil*.75,oil*1.25,pow(nv,1.5))*(.75+.4*df)+e*(F+.10);}
   else{o=mix(vec3(.55,.62,.75),oil*.9+.25,.4)*(.5+.6*nv)+e*(F+.22);}
   if(flip<0.){float k=.30*exp(P.y*.75);gl_FragColor=vec4(o,1.)*k*fade;}else gl_FragColor=vec4(o,1.)*fade;}`;
  const p=K.prog(VS,FS);
  // interleaved two-attribute buffers
  const prg=gl.getAttribLocation,mk=(d)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);return()=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);const l=gl.getAttribLocation(gl.getParameter(gl.CURRENT_PROGRAM),'b');gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,0);gl.vertexAttribPointer(l,4,gl.FLOAT,false,32,16);gl.drawArrays(gl.TRIANGLES,0,d.length/8)}};
  const v8=(p,n,u,v,m)=>[p[0],p[1],p[2],n[2],n[0],n[1],u+m*10,v];
  const lathe=(()=>{const S=56,out=[],pr=[];// radius, height, material, v, break
    const add=(r,y,m,v=0,brk=0)=>pr.push([r,y,m,v,brk]);
    add(0,0,4);add(.40,0,4);add(.47,.03,4);add(.5,.09,4);add(.5,.30,4);add(.505,.30,1,1,1);add(.505,2.42,1,0);add(.5,2.42,3,0,1);add(.5,2.60,3);add(.485,2.68,4,0,1);add(.42,2.75,4);
    add(.455,2.74,2,0,1);add(.462,2.77,2);for(const y of[2.92,3.02,3.12]){add(.462,y-.035,2);add(.444,y-.015,2);add(.444,y+.0,2);add(.462,y+.02,2)}add(.462,4.0,2);add(.45,4.05,2);add(.41,4.08,2);add(0,4.08,2);
    for(let i=0;i<pr.length-1;i++){const a=pr[i],b=pr[i+1];if(b[4])continue;const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nr=dy/l,ny=-dx/l;
      for(let j=0;j<S;j++){const q=[j,j+1].map(k=>k/S*Math.PI*2),P=(o,t)=>[Math.sin(t)*o[0],o[1],Math.cos(t)*o[0]],N=t=>[Math.sin(t)*nr,ny,Math.cos(t)*nr],U=t=>t/(Math.PI*2)*3+.5;
        const A=v8(P(a,q[0]),N(q[0]),U(q[0]),a[3],a[2]),B=v8(P(a,q[1]),N(q[1]),U(q[1]),a[3],a[2]),C=v8(P(b,q[0]),N(q[0]),U(q[0]),b[3],a[2]),D=v8(P(b,q[1]),N(q[1]),U(q[1]),b[3],a[2]);out.push(...A,...B,...C,...B,...D,...C)}}
    return mk(out)})();
  const box=(()=>{const o=[],h=4.3,w=.5,f=(a,b,c,d,n,u)=>{const V=(p,s,t)=>v8(p,n,u?s:.02+s*.03,u?t:.02,0);o.push(...V(a,0,1),...V(b,1,1),...V(c,1,0),...V(a,0,1),...V(c,1,0),...V(d,0,0))};
    f([-w,0,w],[w,0,w],[w,h,w],[-w,h,w],[0,0,1],1);f([w,0,w],[w,0,-w],[w,h,-w],[w,h,w],[1,0,0],1);f([w,0,-w],[-w,0,-w],[-w,h,-w],[w,h,-w],[0,0,-1],1);f([-w,0,-w],[-w,0,w],[-w,h,w],[-w,h,-w],[-1,0,0],1);f([-w,h,w],[w,h,w],[w,h,-w],[-w,h,-w],[0,1,0],0);return mk(o)})();
  const pS=K.prog(`attribute vec2 a;uniform vec4 put;uniform vec3 cam;uniform float asp,zoom;varying vec2 s;void main(){s=a*2.-1.;vec3 q=vec3(put.x+s.x*put.w,0.,put.z+s.y*put.w)-cam;float k=.16,ck=cos(k),sk=sin(k);q.yz=vec2(q.y*ck-q.z*sk,q.y*sk+q.z*ck);gl_Position=vec4(q.x*zoom/asp,q.y*zoom,0.,-q.z);}`,`varying vec2 s;void main(){gl_FragColor=vec4(.02,.05,.18,1.)*.55*exp(-dot(s,s)*4.2);}`);
  const cap=[[1,.74,.30],[.86,.86,.88],[1,.74,.30]],oil=[[.55,.36,.18],[.86,.62,.45],[.88,.74,.42]],bw=im.filter((_,i)=>i%2===0).map(i=>i.width/i.height*4.3);
  let ang=0,to=0,drag=null,moved=0,sel=0,vis=false,busy=false,spin=0;const TA=Math.PI*2/3,ob=[0,1,2].map(i=>$('o'+i));
  const mark=()=>{const s=((Math.round(-to/TA)%3)+3)%3;if(s===sel)return;sel=s;ob.forEach((b,i)=>b.setAttribute('aria-pressed',i===s));$('olink').textContent='View '+title[s];$('olink').href='https://riseperfume.com/products/'+url[s]};
  ob.forEach((b,i)=>b.onclick=()=>{let d=((-i*TA-to)%(TA*3)+TA*4.5)%(TA*3)-TA*1.5;to+=d;to=Math.round(to/TA)*TA;mark()});
  cv.addEventListener('pointerdown',e=>{drag=e.clientX;cv.setPointerCapture?.(e.pointerId);cv.style.cursor='grabbing'});cv.addEventListener('pointermove',e=>{if(drag===null)return;const d=(e.clientX-drag)/cv.clientWidth*3.2;to+=d;spin+=d*1.2;drag=e.clientX});
  const end=()=>{if(drag===null)return;drag=null;cv.style.cursor='';to=Math.round(to/TA)*TA;mark()};cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
  new IntersectionObserver(e=>{vis=e[0].isIntersecting;if(vis)requestAnimationFrame(frame)}).observe(cv);
  function frame(now){if(!vis||busy)return;busy=true;requestAnimationFrame(n=>{busy=false;frame(n)});
    ang+=(to-ang)*(still?1:.09);const[w,h]=K.size(),A=w/h,time=still?0:now/1000,zoom=A<1?3.7:4.5,cam=[0,4.35,A<1?17.2:14.6],R=A<1?2.7:4.3;gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const it=[];for(let i=0;i<3;i++){const a=ang+i*TA,x=Math.sin(a)*R*(A<1?.95:1.15),z=Math.cos(a)*R*.8-R*.8,fr=(Math.cos(a)+1)/2;const g=.22*Math.sin(time*.5+i);it.push({i,x,z,fr,a:g+Math.sin(a)*-.3})}
    it.sort((a,b)=>a.z-b.z);const U={cam,asp:A,zoom};
    const each=(flip)=>it.forEach(o=>{const c={...U,flip,cap:cap[o.i],oil:oil[o.i],fade:1};p.use({...c,tx:bt[o.i],wx:bw[o.i],put:[o.x-.78,0,o.z-.35,.38+o.a]});box();p.use({...c,tx:lt[o.i],wx:1,put:[o.x+.92,0,o.z+.55,spin+Math.sin(time*.45+o.i*1.4)*.6]});lathe()});
    gl.enable(gl.DEPTH_TEST);each(-1);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);
    it.forEach(o=>{pS.use({...U,put:[o.x-.78,0,o.z-.2,1.9]});K.quad.draw(gl.TRIANGLE_STRIP);pS.use({...U,put:[o.x+.92,0,o.z+.6,1.15]});K.quad.draw(gl.TRIANGLE_STRIP)});
    gl.enable(gl.DEPTH_TEST);each(1)}
}

/* ---------- shelf and form ---------- */
const row=$('row'),step=d=>row.scrollBy({left:d*(row.firstElementChild.offsetWidth+20)*Math.max(1,Math.floor(row.clientWidth/360)),behavior:still?'auto':'smooth'});
$('pv').onclick=()=>step(-1);$('nx').onclick=()=>step(1);row.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();step(1)}if(e.key==='ArrowLeft'){e.preventDefault();step(-1)}});
$('f').addEventListener('submit',e=>{e.preventDefault();$('msg').textContent='This is a design preview, so nothing was sent. Sign-up starts working once the page is in the store.'});
day().catch(e=>console.error('day',e));oils().catch(e=>console.error('oils',e));
}
