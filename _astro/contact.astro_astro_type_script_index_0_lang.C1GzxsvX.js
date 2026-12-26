const l=Math.PI/180,I={light:{midday:["#f6f6f6","#c3c4c7","#fafafa"],lowSun:["#f8f0e6","#b6b1b0","#fdf6ec"],moon:["#eceff4","#c4c9d4","#fbfcff"]},dark:{midday:["#212121","#0d0d0d","#dcdbd8"],lowSun:["#26201a","#0f0c0a","#e9d3b2"],moon:["#1b1c1e","#0b0b0d","#babcc4"]}},x=e=>[1,3,5].map(t=>{const o=parseInt(e.slice(t,t+2),16)/255;return o<=.04045?o/12.92:((o+.055)/1.055)**2.4}),B=e=>`rgb(${e.map(t=>Math.round(255*(t<=.0031308?t*12.92:1.055*t**(1/2.4)-.055))).join(" ")})`,A=(e,t,o)=>e.map((n,a)=>n+(t[a]-n)*o),R=(e,t,o)=>{const n=Math.min(1,Math.max(0,(o-e)/(t-e)));return n*n*(3-2*n)};function O(e){const[t,o]=[0,6].map(_=>-new Date(new Date(e).getFullYear(),_,1).getTimezoneOffset()),n=Math.min(t,o)/4,a=(t===o?25:42)*l,s=t>o?-1:1,r=e/864e5+24405875e-1-2451545,i=(357.529+.98560028*r)*l,f=(280.459+.98564736*r+1.915*Math.sin(i)+.02*Math.sin(2*i))*l,m=23.439*l,u=Math.atan2(Math.cos(m)*Math.sin(f),Math.cos(f)),c=s*Math.asin(Math.sin(m)*Math.sin(f)),g=((18.697374558+24.06570982441908*r)*15+n)*l-u;return{height:Math.asin(Math.sin(a)*Math.sin(c)+Math.cos(a)*Math.cos(c)*Math.cos(g))/l,bearing:Math.atan2(-Math.sin(g),Math.tan(c)*Math.cos(a)-Math.sin(a)*Math.cos(g))}}const L=e=>Math.tan(Math.min(50,Math.max(18,e))*l);function k(e,t){const{height:o,bearing:n}=O(e),a=1-R(-4.5,1.5,o),s=1-R(1,24,o),r=I[t],[i,f,m]=[0,1,2].map(c=>A(A(x(r.midday[c]),x(r.lowSun[c]),s),x(r.moon[c]),a)),u=t==="light";return{page:B(i),moon:a,toSun:[-Math.sin(n),Math.cos(n)],toMoon:[Math.sin(n),-Math.cos(n)],sunRise:L(o),moonRise:L(-o),shadow:f,glow:i.map((c,g)=>c-f[g]),face:m,rim:m.map(c=>c*(u?.3:.47)),rimShade:u?1:.45,slope:u?0:.1}}const z=`attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`,H=`precision highp float;
uniform vec2 size, at, toSun, toMoon;
uniform float unit, sunRise, moonRise, moon, rimShade, slope;
uniform vec3 shadow, glow, face, rim;
const float HALF = 2.9, TALL = 11.;

float line(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, d = b - a;
  return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.));
}

// The distance to the edge of the @, negative inside it.
float edge(vec2 p) {
  vec2 c = p - 50., h = p - vec2(80., 57.);
  float r = length(c), d = abs(r - 17.);
  d = min(d, line(p, vec2(67., 33.), vec2(67., 57.)));
  d = min(d, h.y > 0. ? abs(length(h) - 13.) : min(length(h - vec2(13., 0.)), length(h + vec2(13., 0.))));
  d = min(d, line(p, vec2(93., 57.), vec2(93., 50.)));
  bool gap = c.y > 0. && c.x * .8479 - c.y * .5302 > 0.;
  d = min(d, gap ? min(length(c - vec2(43., 0.)), length(c - vec2(22.8, 36.46))) : abs(r - 43.));
  return d - HALF;
}

// How much light arrives from one direction. The shadow softens with distance.
float reach(vec2 p, float d, vec2 toLight, float rise) {
  float end = TALL / rise, t = max(d, .05), dark = 0.;
  for (int i = 0; i < 110; i++) {
    if (t > end * 1.08) break;
    float s = edge(p + toLight * t), soft = .1 + t * .026;
    dark = max(dark, smoothstep(soft, -soft, s) * smoothstep(soft, -soft, (t - end) * rise * 1.4));
    if (dark > .995) break;
    t += max(abs(s) * .92, .3 + t * .008);
  }
  return 1. - dark;
}

void main() {
  vec2 p = (vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) - at) / unit + 50.;
  float d = edge(p), outside = max(d, 0.), blur = .75 / unit;
  float onTop = smoothstep(blur, -blur, d);
  vec2 e = vec2(.05, 0.);
  vec2 normal = normalize(vec2(edge(p + e) - edge(p - e), edge(p + e.yx) - edge(p - e.yx)) + 1e-5);

  float lit = 0., facing = 0., side = 0.;
  if (moon < 1.) {
    lit += (1. - moon) * reach(p, outside, toSun, sunRise);
    facing += (1. - moon) * dot(normal, toSun);
    side += (1. - moon) * dot((p - 50.) / 46., toSun);
  }
  if (moon > 0.) {
    lit += moon * reach(p, outside, toMoon, moonRise);
    facing += moon * dot(normal, toMoon);
    side += moon * dot((p - 50.) / 46., toMoon);
  }

  float nook = 1. - .17 * exp(-outside / 2.4) - .06 * exp(-outside / 9.);
  float bevel = smoothstep(-.62, -.08, d) * onTop;
  vec3 page = shadow * nook + glow * lit;
  vec3 wall = face * (1. + slope * clamp(side, -1., 1.)) + bevel * rim * (max(facing, 0.) + min(facing, 0.) * rimShade);
  vec3 color = mix(page, wall, onTop);
  color = mix(color * 12.92, 1.055 * pow(max(color, 0.), vec3(1. / 2.4)) - .055, step(.0031308, color));

  // A little grain hides the bands in the soft shadows.
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  gl_FragColor = vec4(color + grain * .011, 1.);
}`;function E(e){const t=e.getContext("webgl",{alpha:!1,antialias:!1});if(!t)return;const o=t.createProgram();for(const[s,r]of[[t.VERTEX_SHADER,z],[t.FRAGMENT_SHADER,H]]){const i=t.createShader(s);t.shaderSource(i,r),t.compileShader(i),t.attachShader(o,i)}if(t.linkProgram(o),!t.getProgramParameter(o,t.LINK_STATUS))return;t.useProgram(o),t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW);const n=t.getAttribLocation(o,"corner");t.enableVertexAttribArray(n),t.vertexAttribPointer(n,2,t.FLOAT,!1,0,0);const a=s=>t.getUniformLocation(o,s);return(s,r)=>{t.viewport(0,0,e.width,e.height),t.uniform2f(a("size"),e.width,e.height),t.uniform2f(a("at"),r.x,r.y),t.uniform1f(a("unit"),r.width/91.8);for(const i of["toSun","toMoon"])t.uniform2fv(a(i),s[i]);for(const i of["shadow","glow","face","rim"])t.uniform3fv(a(i),s[i]);for(const i of["moon","sunRise","moonRise","rimShade","slope"])t.uniform1f(a(i),s[i]);t.drawArrays(t.TRIANGLES,0,3)}}const w=document.documentElement,h=document.querySelector("[data-contact]"),d=h.querySelector("canvas"),N=h.querySelector("[data-sign]"),U=matchMedia("(prefers-reduced-motion: reduce)").matches;let M=E(d),y=Date.now(),p=!1,q=0;const D=()=>w.classList.contains("dark")?"dark":"light";function v(){if(!M)return;const e=p&&q>2,t=Math.min(devicePixelRatio,e?1:2),o=d.getBoundingClientRect(),n=N.getBoundingClientRect(),a=Math.round(o.width*t),s=Math.round(o.height*t);(d.width!==a||d.height!==s)&&(d.width=a,d.height=s),M(k(y,D()),{x:(n.left-o.left+n.width/2)*t,y:(n.top-o.top+n.height/2)*t,width:n.width*t})}function S(){const{page:e}=k(Date.now(),D());w.style.setProperty("--aw-color-bg-page",e),w.style.setProperty("--aw-color-bg-page-dark",e),document.querySelector("[data-aw-theme-color]")?.setAttribute("content",e)}function P(){p||(y=Date.now(),v(),S())}function j(){const e=Date.now();let t,o=1/0;const n=a=>{t??=a,a-o>25&&q++,o=a;const s=Math.max(0,1-(a-t)/1800);y=e-s**3*2*36e5,p=s>0,v(),p&&requestAnimationFrame(n)};y=e-2*36e5,p=!0,requestAnimationFrame(n),d.animate({opacity:[0,1]},400)}S();M?U||j():h.querySelector("[data-sign-fallback]").style.display="block";setInterval(P,6e4);new ResizeObserver(v).observe(h);new MutationObserver(()=>{v(),S()}).observe(w,{attributeFilter:["class"]});d.addEventListener("webglcontextlost",e=>e.preventDefault());d.addEventListener("webglcontextrestored",()=>{M=E(d),v()});document.addEventListener("visibilitychange",()=>{document.hidden||P()});const T=h.querySelector("[data-address]"),b=h.querySelector("[data-copy]"),F=h.querySelector("[data-copy-status]"),G=b.textContent;let C;b.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(T.pathname)}catch{getSelection()?.selectAllChildren(T);return}b.textContent=F.textContent="Copied",clearTimeout(C),C=setTimeout(()=>{b.textContent=G,F.textContent=""},2e3)});
