"use strict";
// Fundo animado: a luz laranja do troféu contra o azul da chuva. As luzes seguem o ponteiro.
(() => {
  const canvas = document.getElementById("fundo");
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return document.documentElement.classList.add("sem-webgl");

  const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  // cores: base, luz da esquerda, brilho dela, luz da direita, chuva perto de cada uma
  const L = window.EVENTO?.luz || ["vec3(.016,.052,.075)", "vec3(1.,.36,.09)", "vec3(1.,.72,.36)", "vec3(.05,.5,.58)", "vec3(.35,.8,.88)", "vec3(1.,.55,.25)"];
  const FRAG = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
  precision highp float;
  #else
  precision mediump float;
  #endif
  uniform vec2 r; uniform float t; uniform vec2 m; uniform float s;
  float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
  float chuva(vec2 u,float e,float v){
    u=mat2(.97,.24,-.24,.97)*u; u*=vec2(e*3.,e*.55); u.y+=t*v;
    vec2 i=floor(u),f=fract(u); float k=h(i);
    return step(.93,k)*smoothstep(.12,0.,abs(f.x-.5))*smoothstep(0.,.5,f.y)*smoothstep(1.,.6,f.y);}
  void main(){
    vec2 u=(gl_FragCoord.xy-.5*r)/r.y; float L=.5*r.x/r.y;
    vec2 q=vec2(fbm(u*1.6+t*.04),fbm(u*1.6+vec2(5.2,1.3)-t*.05));
    float f=fbm(u*2.1+1.8*q+t*.03);
    vec2 a=vec2(-L*.62,-.05)+m*vec2(.28,.2), b=vec2(L*.6,.22)+m*vec2(-.18,-.12);
    float A=exp(-2.6*length((u-a)*vec2(.85,1.1)+.22*(q-.5)));
    float B=exp(-2.0*length((u-b)*vec2(.8,1.)+.3*(q-.5)));
    vec3 c=${L[0]};
    c+=${L[1]}*A*(.35+1.1*f);
    c+=${L[2]}*pow(A,3.)*f*.9;
    c+=${L[3]}*B*(.3+1.05*f);
    float g=chuva(u,7.,1.6)*.5+chuva(u+3.1,12.,2.2)*.3;
    c+=g*(${L[4]}*(.1+B)+${L[5]}*A);
    c*=mix(1.,.34,s);
    c*=1.-.35*dot(u,u);
    c+=(h(gl_FragCoord.xy+fract(t))-.5)*.022;
    gl_FragColor=vec4(c,1.);
  }`;

  const shader = (tipo, src) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return document.documentElement.classList.add("sem-webgl");
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, "p");
  gl.vertexAttribPointer(gl.getAttribLocation(prog, "p"), 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(["r", "t", "m", "s"].map((k) => [k, gl.getUniformLocation(prog, k)]));

  const parado = matchMedia("(prefers-reduced-motion: reduce)");
  const alvo = { x: 0, y: 0 };
  const luz = { x: 0, y: 0 };
  let apagado = 0;

  function medir() {
    // metade da resolução: é só luz borrada, ninguém nota e poupa a placa de vídeo
    canvas.width = Math.max(1, Math.round(innerWidth / 2));
    canvas.height = Math.max(1, Math.round(innerHeight / 2));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  function desenhar(ms) {
    luz.x += (alvo.x - luz.x) * 0.06;
    luz.y += (alvo.y - luz.y) * 0.06;
    const meta = document.body.dataset.rota === "inicio" ? Math.min(1, scrollY / (innerHeight * 0.8)) : 0.85;
    apagado += (meta - apagado) * 0.12;
    if (parado.matches) apagado = meta;
    gl.uniform2f(U.r, canvas.width, canvas.height);
    gl.uniform1f(U.t, (ms / 1000) % 600);
    gl.uniform2f(U.m, luz.x, luz.y);
    gl.uniform1f(U.s, apagado);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const e = document.documentElement.style;
    e.setProperty("--lx", luz.x.toFixed(3));
    e.setProperty("--ly", luz.y.toFixed(3));
  }
  let ultimo = 0;
  function laco(ms) {
    if (!parado.matches) requestAnimationFrame(laco);
    if (document.hidden || ms - ultimo < 30) return;
    ultimo = ms;
    desenhar(ms);
  }
  addEventListener("resize", () => (medir(), desenhar(ultimo || 8000)));
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    alvo.x = (e.clientX / innerWidth) * 2 - 1;
    alvo.y = 1 - (e.clientY / innerHeight) * 2;
  }, { passive: true });
  const parar = () => parado.matches && desenhar(8000);
  addEventListener("scroll", parar, { passive: true });
  addEventListener("rota", parar);
  parado.addEventListener("change", () => (parado.matches ? parar() : requestAnimationFrame(laco)));
  medir();
  parado.matches ? desenhar(8000) : requestAnimationFrame(laco);
})();
