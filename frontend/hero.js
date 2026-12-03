// holdfast / hero
// Real-time WebGL glass, raymarched in a single fragment shader.
// Intro: liquidity droplets stream in from the edges and merge into the Holdfast mark, two glass
// bars around a gold core. Three thin glass rings (Bronze, Silver, Gold) then settle around it and
// keep turning like a gimbal. Hovering the object sends a jelly ripple through it, and the mark
// turns a little toward the cursor.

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
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float hash(float n){return fract(sin(n*12.9898)*43758.5453);}
float sdRB(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float sdTorus(vec3 p,vec2 t){vec2 q=vec2(length(p.xz)-t.x,p.y);return length(q)-t.y;}
float ease(float x){x=clamp(x,0.,1.);return x<.5?4.*x*x*x:1.-pow(-2.*x+2.,3.)/2.;}

vec3 bodySpace(vec3 p){
  vec3 q=p;
  q.xz*=rot(sin(uTime*.35)*.32+uTilt.x);
  q.yz*=rot(uTilt.y);
  return q;
}
float barsSD(vec3 q){
  float b1=sdRB(q-vec3(-.44,0.,0.),vec3(.17,.66,.17),.17);
  float b2=sdRB(q-vec3(.44,0.,0.),vec3(.17,.66,.17),.17);
  return min(b1,b2);
}
float coreSD(vec3 q){return length(q)-.21;}
float body(vec3 p){vec3 q=bodySpace(p);return min(barsSD(q),coreSD(q));}

float ringsSD(vec3 p,float s){
  vec3 a=p;a.yz*=rot(1.25+uTime*.33);a.xy*=rot(.35);
  float r1=sdTorus(a,vec2(1.56*s,.042));
  vec3 b=p;b.xz*=rot(uTime*.26);b.yz*=rot(1.5708);b.xy*=rot(-.5+uTime*.21);
  float r2=sdTorus(b,vec2(1.37*s,.038));
  vec3 c=p;c.xy*=rot(.95+uTime*.29);c.yz*=rot(.62);
  float r3=sdTorus(c,vec2(1.19*s,.034));
  return min(r1,min(r2,r3));
}

float jelly(vec3 p){
  if(uHover<.002)return 0.;
  float r=length(p.xy-uMouse*4.)*1.;
  return uHover*(.028*sin(r*12.-uTime*9.)*exp(-r*1.6)+.01*sin(uTime*11.+p.y*6.));
}

float map(vec3 p){
  float m=smoothstep(.8,1.,uProg);
  float rp=ease(smoothstep(.55,1.,uProg));
  float rings=rp>.01?ringsSD(p,mix(2.6,1.,rp)):1e5;
  if(m>.999)return min(body(p)+jelly(p),rings);

  float T=uTime*.35;
  vec3 w=p+(1.-m)*.18*vec3(sin(p.y*1.3+T*2.),sin(p.z*1.1+p.x*.7+T*2.4),sin(p.x*1.2-T*1.8));
  float A=max(uRes.x/uRes.y,1.);
  float kk=mix(.04,.55,smoothstep(.3,.75,uProg));
  float d=1e5;
  for(int i=0;i<12;i++){
    float fi=float(i);
    float h1=hash(fi+1.),h2=hash(fi+7.3),h3=hash(fi+13.1);
    float ang=fi*2.39996+h1*.5;
    vec3 S=vec3(cos(ang)*2.7*A,sin(ang)*2.2,(h2-.5)*1.2);
    float delay=h2*.42;
    float kx=clamp((uProg-delay)/.48,0.,1.);float k=1.-(1.-kx)*(1.-kx);
    vec3 c=mix(S,S*.05,k);
    float r=mix(.3+.2*h3,.3,k);
    vec3 pc=w-c;
    if(length(pc)-r*4.6>d+kk)continue;
    vec3 dir=normalize(-S);
    vec3 side=normalize(vec3(-dir.y,dir.x,.25));
    float tl=1.-k;
    pc.z*=1.5;
    vec3 wq=pc+.22*r/.4*vec3(sin(pc.y*4.5+uTime*2.6+fi),sin(pc.z*4.+pc.x*2.+uTime*2.1+fi*1.7),sin(pc.x*3.8-uTime*2.3+fi*.7));
    float s0=length(wq)-r;
    vec3 p1=wq+dir*r*1.45*tl+side*sin(uTime*2.2+fi)*r*.45*tl;
    float s1=length(p1)-r*.64;
    vec3 p2=wq+dir*r*2.6*tl+side*sin(uTime*1.8+fi*2.)*r*.7*tl;
    float s2=length(p2)-r*.38;
    float bl=smin(smin(s0,s1,.3*r/.4),s2,.24*r/.4);
    bl+=.04*sin(pc.x*7.+uTime*3.+fi)*sin(pc.y*6.-uTime*2.5+fi);
    d=smin(d,bl*.7,kk);
  }
  d+=(1.-m)*.07*sin(p.x*1.7+T*2.4)*sin(p.y*1.9-T*1.9)*sin(p.z*1.5+T*1.6);
  float b=body(p);
  d=mix(d,smin(d,b,.4),smoothstep(.5,.85,uProg));
  d=mix(d,b+jelly(p),m);
  return min(d,rings);
}

vec3 env(vec3 d){
  float y=d.y*.5+.5;
  vec3 c=mix(vec3(.05,.055,.07),vec3(.2,.21,.25),y);
  c+=vec3(.92,.9,.86)*smoothstep(.93,1.,sin(d.x*2.3+d.y*.6+1.2))*1.1;
  c+=vec3(.5,.55,.7)*smoothstep(.7,1.,d.y)*.35;
  c+=vec3(1.)*pow(max(dot(d,normalize(vec3(.35,.85,.4))),0.),30.)*1.7;
  c+=vec3(.75,.6,.38)*pow(max(dot(d,normalize(vec3(-.7,.15,.5))),0.),10.)*.55;
  c-=vec3(.04)*smoothstep(.9,1.,sin(d.y*4.2-d.x*1.3+.4));
  return max(c,0.);
}
float tenv(vec3 d){
  float v=.9;
  v-=.42*smoothstep(.86,1.,sin(d.x*4.+d.y*2.5+.6));
  v-=.28*smoothstep(.9,1.,sin(d.x*9.-d.y*7.+1.));
  v+=.18*smoothstep(.5,1.,sin(d.y*6.-d.x*2.));
  v-=.18*smoothstep(.93,1.,sin(d.y*11.+d.z*5.+2.));
  return v;
}
vec3 nrm(vec3 p){vec2 e=vec2(.001,-.001);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}

vec3 shade(vec3 p,vec3 rd,vec3 bg){
  vec3 n=nrm(p);
  vec3 rf=reflect(rd,n);
  float ct=max(dot(-rd,n),0.);
  // Gold core
  if(uProg>.85&&coreSD(bodySpace(p))<.012){
    vec3 gold=vec3(1.,.76,.38);
    float rim=pow(1.-ct,2.);
    vec3 col=gold*(.32+.25*n.y)+env(rf)*gold*1.6+vec3(1.,.9,.7)*rim*.35;
    col+=vec3(1.,.92,.75)*pow(max(dot(rf,normalize(vec3(.4,.7,.6))),0.),60.)*1.2;
    return col;
  }
  float edge=pow(1.-ct,2.);
  float fr=.04+.96*pow(1.-ct,5.);
  vec3 refl=env(rf);
  vec3 tr=vec3(tenv(refract(rd,n,1./1.4)),tenv(refract(rd,n,1./1.5)),tenv(refract(rd,n,1./1.62)));
  tr=tr*(bg*1.9+.03);
  vec3 col=mix(tr,refl,clamp(fr*.8,0.,1.));
  vec3 irid=.5+.5*cos(6.2831*(edge*1.9+vec3(0.,.33,.67)+dot(n,vec3(.4,.7,.3))));
  col=mix(col,col*.4+irid*.8,smoothstep(.25,.95,edge)*.95);
  col+=irid*.06*(1.-edge);
  col+=vec3(1.)*pow(max(dot(rf,normalize(vec3(.4,.7,.6))),0.),110.)*1.1;
  col+=vec3(.8,.85,1.)*edge*.06;
  return col;
}

void main(){
  float mn=uRes.x<uRes.y?uRes.x*1.1:uRes.y;
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/mn;
  vec2 cuv=uv-vec2(0.,.085);
  vec3 bg=mix(vec3(.06,.065,.08),vec3(.15,.16,.2),smoothstep(-.7,.7,uv.y+.15));
  float glow=exp(-dot(cuv,cuv)*4.);
  bg+=vec3(.07,.07,.08)*glow;
  bg+=vec3(.05,.04,.03)*exp(-dot(cuv-vec2(-.35,.25),cuv-vec2(-.35,.25))*6.);
  bg+=(hash(dot(gl_FragCoord.xy,vec2(1.,113.))+fract(uTime))-.5)*.016;

  vec3 ro=vec3(0.,0.,5.4);
  vec3 rd=normalize(vec3(cuv,-1.18));
  float px=1./(mn*1.18);
  float t=0.;bool hit=false;vec3 p;float md=1e5,mt=0.;
  for(int i=0;i<110;i++){p=ro+rd*t;float d=map(p);if(t>.1&&d/t<md){md=d/t;mt=t;}if(d<.0007){hit=true;break;}t+=d*.62;if(t>10.)break;}
  vec3 col=bg;
  if(hit)col=shade(p,rd,bg);
  else if(md<px*1.6)col=mix(shade(ro+rd*mt,rd,bg),bg,smoothstep(0.,px*1.6,md));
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

    const DUR = 3800;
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
