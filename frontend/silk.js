// holdfast / silk
// A slow, soft silk surface drawn in a fragment shader, in the site palette (linen, cream, khaki).
// Used behind the hero (faded out on the left so the copy stays clean) and behind the rewards card.
// No ripples or blobs: the folds drift on their own and shift a little with the cursor.

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FS = `precision highp float;
uniform vec2 uRes;uniform float uTime;uniform vec2 uMouse;uniform float uMask;
const vec3 LINEN=vec3(.914,.910,.882);const vec3 LINEN2=vec3(.863,.855,.820);
const vec3 KHAKI=vec3(.545,.459,.325);const vec3 CREAM=vec3(.953,.937,.902);const vec3 INK=vec3(.157,.176,.227);
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float field(vec2 p){
  float t=uTime*.055;
  p+=uMouse*.12;
  p.x+=.5*sin(p.y*1.05+t*2.)+.24*sin(p.y*2.2-t*1.4);
  p.y+=.22*sin(p.x*.85-t*1.7);
  return .58*sin(p.x*2.0+p.y*.85+t*3.)+.24*sin(p.x*3.6-p.y*1.5-t*2.2)+.1*sin(p.x*6.2+p.y*2.3+t*1.6);
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y*1.7;
  p=rot(-.55)*p;
  float e=.002;
  float h=field(p),hx=field(p+vec2(e,0.)),hy=field(p+vec2(0.,e));
  vec3 n=normalize(vec3(-(hx-h)/e*.34,-(hy-h)/e*.34,1.));
  vec3 L=normalize(vec3(-.45,.6,.7));
  float dif=clamp(dot(n,L),0.,1.);
  float spec=pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),70.);
  float rim=pow(1.-n.z,1.4);
  vec3 col=mix(LINEN2*.78,CREAM,smoothstep(.2,1.,dif));
  col=mix(col,mix(KHAKI,LINEN2,.35),smoothstep(.45,.05,dif)*.42);
  col+=vec3(1.)*spec*.7;
  col+=mix(KHAKI,CREAM,.55)*rim*.22;
  col=mix(col,INK,smoothstep(.2,0.,dif)*.08);
  if(uMask>.5){
    float m=smoothstep(.2,.66,uv.x-(uv.y-.5)*.18);
    m*=smoothstep(.0,.22,uv.y);
    col=mix(LINEN,col,m);
  }
  col+=(hash(gl_FragCoord.xy+fract(uTime))-.5)*.012;
  gl_FragColor=vec4(col,1.);
}`;

function silk(canvas, mask) {
  if (!canvas) return;
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
  if (!gl) return;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
  } catch (e) { console.error("[holdfast] silk shader failed:", e.message); return; }
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(prog, "uRes"), uTime = gl.getUniformLocation(prog, "uTime"),
    uMouse = gl.getUniformLocation(prog, "uMouse"), uMask = gl.getUniformLocation(prog, "uMask");

  const size = () => {
    const d = Math.min(window.devicePixelRatio || 1, 1.5) * 0.75;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * d));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * d));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  window.addEventListener("resize", size);
  size();

  let visible = true, m = [0, 0], tm = [0, 0];
  if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; }).observe(canvas);
  canvas.parentElement.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    tm = [(e.clientX - r.left) / r.width - 0.5, 0.5 - (e.clientY - r.top) / r.height];
  }, { passive: true });

  const draw = (t) => {
    m[0] += (tm[0] - m[0]) * 0.03; m[1] += (tm[1] - m[1]) * 0.03;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, t);
    gl.uniform2f(uMouse, m[0], m[1]);
    gl.uniform1f(uMask, mask ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  if (reduce) { draw(20); window.addEventListener("resize", () => draw(20)); return; }
  (function frame(now) {
    if (visible && document.visibilityState === "visible") draw(now / 1000 + 20);
    requestAnimationFrame(frame);
  })(0);
}

silk(document.getElementById("silk"), true);
silk(document.getElementById("silk2"), false);
