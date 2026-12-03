// holdfast / hero
// Real-time WebGL glass, raymarched in a single fragment shader.
// A small machine built from the Holdfast mark: two brass pillars joined by a gunmetal strut, an
// iridescent glass lens in the middle for the held position, glowing nodes and an arc of light.
// Two thick glass rings turn around it like a gimbal. The object settles in on load and turns a little
// toward the cursor. Colours are the site palette: ink, linen, khaki and cream.

const canvas = document.getElementById("gl");
const hero = document.querySelector(".xhero");
const gl = canvas && canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });

if (!gl) {
  if (hero) hero.classList.add("no-gl");
} else {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FS = `precision highp float;
uniform vec2 uRes;uniform float uTime;uniform float uProg;uniform vec2 uMouse;uniform float uHover;uniform vec2 uTilt;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
const vec3 INK=vec3(.157,.176,.227);const vec3 LINEN=vec3(.914,.910,.882);const vec3 LINEN2=vec3(.863,.855,.820);const vec3 KHAKI=vec3(.545,.459,.325);const vec3 CREAM=vec3(.953,.937,.902);
float hash(float n){return fract(sin(n*12.9898)*43758.5453);}
float sdRB(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float sdTorus(vec3 p,vec2 t){vec2 q=vec2(length(p.xz)-t.x,p.y);return length(q)-t.y;}
float sdArc(vec3 p,float R,float r,float a0,float a1){float a=clamp(atan(p.y,p.x),a0,a1);vec2 c=vec2(cos(a),sin(a))*R;return length(vec3(p.xy-c,p.z))-r;}
float ease(float x){x=clamp(x,0.,1.);return 1.-pow(1.-x,3.);}

float E;
vec3 objSpace(vec3 p){
  vec3 q=p/mix(.55,1.,E);
  q.xz*=rot(uTime*.28+uTilt.x+(1.-E)*1.6);
  q.yz*=rot(-.18+uTilt.y);
  q.xy*=rot(.08);
  return q;
}
float jelly(vec3 p){
  if(uHover<.002)return 0.;
  float r=length(p.xy-uMouse*4.);
  return uHover*(.022*sin(r*12.-uTime*9.)*exp(-r*1.5));
}
// 1 glass rings, 2 brass bars, 3 gunmetal strut, 4 lens, 5 nodes, 6 arc
vec2 opU(vec2 a,vec2 b){return a.x<b.x?a:b;}
float nodesSD(vec3 q){
  vec3 a=q;a.x=abs(a.x)-.44;a.y=abs(a.y)-.6;a.z-=.15;
  return length(a)-.055;
}
float arcSD(vec3 q){return sdArc(q-vec3(0.,0.,.05),.98,.022,-2.5,-.55);}
vec2 map(vec3 p){
  float sc=mix(.55,1.,E);
  vec3 q=objSpace(p);
  vec3 b=q;b.x=abs(b.x)-.44;
  vec2 r=vec2(sdRB(b,vec3(.14,.66,.14),.07)*sc,2.);
  r=opU(r,vec2(sdRB(q-vec3(0.,0.,-.02),vec3(.44,.075,.075),.035)*sc,3.));
  r=opU(r,vec2((length(q)-.25)*sc,4.));
  r=opU(r,vec2(nodesSD(q)*sc,5.));
  r=opU(r,vec2(arcSD(q)*sc,6.));
  float spin=(1.-E)*3.;
  vec3 a=p;a.yz*=rot(1.15+uTime*.3+spin);a.xy*=rot(.4);
  vec3 c=p;c.xz*=rot(uTime*.22-spin);c.yz*=rot(1.5708);c.xy*=rot(-.55+uTime*.18);
  float rs=mix(1.6,1.,E);
  float rg=min(sdTorus(a,vec2(1.5*rs,.12)),sdTorus(c,vec2(1.27*rs,.095)));
  r=opU(r,vec2(rg,1.));
  return r;
}
vec3 env(vec3 d){
  float y=d.y*.5+.5;
  vec3 c=mix(INK*.35,INK*1.25,y);
  c+=CREAM*smoothstep(.93,1.,sin(d.x*2.3+d.y*.6+1.2))*1.15;
  c+=CREAM*pow(max(dot(d,normalize(vec3(.35,.85,.4))),0.),24.)*1.9;
  c+=KHAKI*pow(max(dot(d,normalize(vec3(-.75,.1,.45))),0.),8.)*1.1;
  c+=LINEN2*pow(max(dot(d,normalize(vec3(.8,-.2,.4))),0.),6.)*.25;
  return c;
}
float tenv(vec3 d){
  float v=.85;
  v-=.4*smoothstep(.86,1.,sin(d.x*4.+d.y*2.5+.6));
  v+=.25*smoothstep(.5,1.,sin(d.y*6.-d.x*2.));
  v-=.2*smoothstep(.93,1.,sin(d.y*11.+d.z*5.+2.));
  return v;
}
vec3 nrm(vec3 p){vec2 e=vec2(.001,-.001);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
vec3 glass(vec3 n,vec3 rd,vec3 bg,vec3 tint,float iridAmt){
  vec3 rf=reflect(rd,n);
  float ct=max(dot(-rd,n),0.);
  float edge=pow(1.-ct,1.6);
  float fr=.05+.95*pow(1.-ct,5.);
  vec3 tr=vec3(tenv(refract(rd,n,1./1.5)));
  tr=tr*(bg*2.2+.04)*tint;
  vec3 col=mix(tr,env(rf),clamp(fr*.85,0.,1.));
  vec3 irid=mix(KHAKI,CREAM,.5+.5*cos(6.2831*(edge*2.2+dot(n,vec3(.5,.8,.2))*.8)));
  col=mix(col,col*.4+irid*.85,smoothstep(.2,.92,edge)*iridAmt);
  col+=irid*.05*iridAmt;
  col+=CREAM*pow(max(dot(rf,normalize(vec3(.4,.7,.6))),0.),90.)*1.3;
  return col;
}
vec3 metal(vec3 n,vec3 rd,vec3 base,float rough){
  vec3 rf=reflect(rd,n);
  float ct=max(dot(-rd,n),0.);
  vec3 col=base*(.12+.9*env(rf))+base*.08*n.y;
  col+=CREAM*pow(max(dot(rf,normalize(vec3(.4,.7,.6))),0.),rough)*1.1;
  col+=base*pow(1.-ct,3.)*.35;
  return col;
}
vec3 shade(vec3 p,vec3 rd,vec3 bg,float id){
  vec3 n=nrm(p);
  if(id<1.5)return glass(n,rd,bg,LINEN,1.);
  if(id<2.5)return metal(n,rd,KHAKI*1.45,70.);
  if(id<3.5)return metal(n,rd,INK*1.6,40.);
  if(id<4.5)return glass(n,rd,bg,CREAM,.9);
  if(id<5.5)return CREAM*1.7;
  return KHAKI*2.3;
}
void main(){
  E=ease(uProg);
  float mn=uRes.x<uRes.y?uRes.x*1.1:uRes.y;
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/mn;
  vec2 cuv=uv-vec2(0.,.085);
  vec3 bg=mix(INK*.45,INK*1.05,smoothstep(-.7,.8,uv.y+.2));
  bg+=INK*.45*exp(-dot(cuv,cuv)*3.5);
  bg+=KHAKI*.1*exp(-dot(cuv-vec2(-.4,.2),cuv-vec2(-.4,.2))*5.);
  bg+=(hash(dot(gl_FragCoord.xy,vec2(1.,113.))+fract(uTime))-.5)*.016;

  vec3 ro=vec3(0.,0.,5.4);
  vec3 rd=normalize(vec3(cuv,-1.18));
  float t=0.;bool hit=false;vec3 p;vec2 h;float glow=0.,aglow=0.;
  for(int i=0;i<120;i++){
    p=ro+rd*t;h=map(p);
    vec3 q=objSpace(p);
    float dn=nodesSD(q),da=arcSD(q);
    glow+=.0035/(.002+dn*dn*40.);
    aglow+=.002/(.002+da*da*60.);
    if(h.x<.0007){hit=true;break;}
    t+=h.x*.7;if(t>10.)break;
  }
  vec3 col=bg;
  if(hit)col=shade(p,rd,bg,h.y);
  col+=CREAM*min(glow,2.)*.045*E;
  col+=KHAKI*min(aglow,2.)*.07*E;
  col=pow(clamp(col,0.,1.),vec3(.95));
  gl_FragColor=vec4(col,1.);
}`;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };

  try {
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U = (n) => gl.getUniformLocation(prog, n);
    const uRes = U("uRes"), uTime = U("uTime"), uProg = U("uProg"), uMouse = U("uMouse"), uHover = U("uHover"), uTilt = U("uTilt");

    const DUR = 1800;
    let start = null, hidAt = null, visible = true, settled = false;
    let mouse = [0, 0], target = [0, 0], hover = 0, hoverT = 0, tilt = [0, 0], tiltT = [0, 0];

    function size() {
      const max = settled ? 1.25 : 0.85;
      const d = Math.min(window.devicePixelRatio || 1, max) * (window.innerWidth < 700 ? 0.85 : 1);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * d));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * d));
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    window.addEventListener("resize", size);
    size();

    document.addEventListener("visibilitychange", () => {
      const now = performance.now();
      if (document.visibilityState === "hidden") hidAt = now;
      else if (hidAt !== null) { if (start !== null) start += now - hidAt; hidAt = null; }
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; }).observe(canvas);
    }

    hero.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      const mn = r.width < r.height ? r.width * 1.1 : r.height;
      const x = (e.clientX - r.left - r.width / 2) / mn;
      const y = (r.height / 2 - (e.clientY - r.top)) / mn - 0.085;
      target = [x, y];
      hoverT = Math.hypot(x, y) < 0.26 ? 1 : 0;
      tiltT = [Math.max(-1, Math.min(1, x * 2)) * 0.35, Math.max(-1, Math.min(1, -y * 2)) * 0.25];
    }, { passive: true });
    hero.addEventListener("pointerleave", () => { hoverT = 0; tiltT = [0, 0]; });

    const progress = (now) => (reduce ? 1 : start === null ? 0 : Math.min(Math.max((now - start) / DUR, 0), 1));

    function frame(now) {
      const live = visible && document.visibilityState === "visible";
      if (live) {
        if (start === null) start = now;
        const p = progress(now);
        mouse[0] += (target[0] - mouse[0]) * 0.2;
        mouse[1] += (target[1] - mouse[1]) * 0.2;
        hover += ((p >= 1 ? hoverT : 0) - hover) * 0.06;
        tilt[0] += (tiltT[0] - tilt[0]) * 0.05;
        tilt[1] += (tiltT[1] - tilt[1]) * 0.05;
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uTime, reduce ? 4 : now / 1000);
        gl.uniform1f(uProg, p);
        gl.uniform2f(uMouse, mouse[0], mouse[1]);
        gl.uniform1f(uHover, reduce ? 0 : hover);
        gl.uniform2f(uTilt, tilt[0], tilt[1]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const s = p >= 1;
        if (s !== settled) { settled = s; size(); }
        if (reduce) return;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  } catch (err) {
    console.error("[holdfast] hero shader failed:", err.message);
    hero.classList.add("no-gl");
  }
}
