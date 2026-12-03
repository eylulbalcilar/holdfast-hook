// holdfast / mist
// Monochrome misty mountains drawn in a fragment shader: layered ridges fading into fog, with
// slow drifting mist. Used behind the hero and the footer. No interaction beyond a slight
// parallax with the cursor.

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FS = `precision highp float;
uniform vec2 uRes;uniform float uTime;uniform float uFoot;uniform vec2 uMouse;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
float ridge(float x,float seed,float freq){
  float n=fbm(vec2(x*freq+seed,seed*.37));
  float r=1.-abs(2.*fbm(vec2(x*freq*1.7+seed*2.,seed))-1.);
  return n*.65+r*.35;
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  float asp=uRes.x/uRes.y;
  float x=uv.x*asp;
  float t=uTime;
  // Sky: dark at the top, a bright band of mist near the horizon
  float hz=mix(.42,.3,uFoot);
  vec3 col=mix(vec3(.2),vec3(.06),smoothstep(hz,1.,uv.y));
  col+=vec3(.5)*exp(-pow((uv.y-hz-.05)*5.,2.))*.9;
  // Clouds drifting across the sky
  float cl=fbm(vec2(x*1.4+t*.012,uv.y*3.2-t*.004));
  col=mix(col,vec3(.62),smoothstep(.45,.9,cl)*smoothstep(hz-.05,hz+.35,uv.y)*.45);
  // Mountain layers, far to near
  for(int i=0;i<4;i++){
    float fi=float(i);
    float base=mix(hz+.06,.02,fi/3.)-(uFoot*.08);
    float amp=mix(.12,.3,fi/3.);
    float par=uMouse.x*(.004+fi*.008);
    float h=base+amp*ridge(x+par,fi*3.1+1.3,mix(1.1,2.2,fi/3.));
    float shade=mix(.46,.05,fi/3.);
    float tex=fbm(vec2(x*8.+fi,uv.y*14.))*.08*(fi/3.);
    float m=smoothstep(.0015,-.0015,uv.y-h);
    col=mix(col,vec3(shade+tex),m);
    // mist sitting in the valleys in front of this layer
    float fog=fbm(vec2(x*2.2-t*(.01+fi*.006),uv.y*5.+fi*4.));
    float band=exp(-pow((uv.y-(base+amp*.25))*9.,2.));
    col=mix(col,vec3(.72),band*smoothstep(.35,.85,fog)*mix(.55,.25,fi/3.));
  }
  // Vignette and grain
  vec2 c=uv-.5;
  col*=1.-dot(c*vec2(.9,1.1),c*vec2(.9,1.1))*.9;
  col*=mix(1.,.7,uFoot);
  col+=(hash(gl_FragCoord.xy+fract(t))-.5)*.03;
  gl_FragColor=vec4(col,1.);
}`;

function mist(canvas, foot) {
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
  if (!gl) return;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  try {
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(prog, n);
    const uRes = U("uRes"), uTime = U("uTime"), uFoot = U("uFoot"), uMouse = U("uMouse");

    const size = () => {
      const d = Math.min(window.devicePixelRatio || 1, 1.5) * 0.8;
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * d));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * d));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    window.addEventListener("resize", size);
    size();

    let visible = true, m = 0, tm = 0;
    if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; }).observe(canvas);
    canvas.parentElement.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      tm = (e.clientX - r.left) / r.width - 0.5;
    }, { passive: true });

    const draw = (t) => {
      m += (tm - m) * 0.04;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uFoot, foot ? 1 : 0);
      gl.uniform2f(uMouse, m, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    if (reduce) { draw(10); window.addEventListener("resize", () => draw(10)); return; }
    let last = 0;
    (function frame(now) {
      if (visible && document.visibilityState === "visible" && now - last > 33) { draw(now / 1000); last = now; }
      requestAnimationFrame(frame);
    })(0);
  } catch (e) {
    console.error("[holdfast] mist shader failed:", e.message);
  }
}

mist(document.getElementById("mist"), false);
mist(document.getElementById("mist2"), true);
