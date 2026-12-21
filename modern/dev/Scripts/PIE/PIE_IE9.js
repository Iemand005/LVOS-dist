((V, N) => {const d=V.PIE||(V.PIE={});d.va=function(b){
  let a;
  let c;
  let e;
  let f;
  const h=arguments;
  a=1;for(c=h.length;a<c;a++){f=h[a];for(e in f)if(f.hasOwnProperty(e))b[e]=f[e]}return b
};d.va(d,{i:"-pie-",Ka:"Pie",fa:"pie_",Sc:{TD:1,TH:1},ac:{TABLE:1,THEAD:1,TBODY:1,TFOOT:1,TR:1,INPUT:1,TEXTAREA:1,SELECT:1,OPTION:1,IMG:1,HR:1},ub:{A:1,INPUT:1,TEXTAREA:1,SELECT:1,BUTTON:1},qd:{submit:1,button:1,reset:1},hc() {}});try{N.execCommand("BackgroundImageCache",false,true)}catch(ca){}(() => {for(var b=4,a=N.createElement("div"),
c=a.getElementsByTagName("i");a.innerHTML=`<!--[if gt IE ${++b}]><i></i><![endif]--\>`,c[0];);d.Ua=b;if(b===6)d.i=d.i.replace(/^-/,"");d.P=N.documentMode||d.Ua;a.innerHTML='<v:shape adj="1"/>';b=a.firstChild;b.style.behavior="url(#default#VML)";d.Db=typeof b.adj==="object"})();(() => {
  let b=0;
  const a={};
  d.na={Sa(c) {return c&&c._pieId||(c._pieId=`_${b++}`);},Zc(c, e, f) {
    let h=a[c];
    let l;
    let k;
    if(h)Object.prototype.toString.call(h)==="[object Array]"?h.push([e,f]):e.call(f,h);else{k=a[c]=[[e,f]];
    l=new Image;l.onload=() => {h=a[c]={g:l.width,e:l.height};for(let g=0, m=k.length;g<m;g++)k[g][0].call(k[g][1],h);l.onload=null};l.src=c}
  }}
})();d.Ga={Uc:{top:0,right:90,bottom:180,left:270},nc(b, a, c, e) {b=e.T;e=e.ta;let f;if(b)b=b.ec();else if(e)if(e[1]){b=e[0]=="top"||e[1]=="top"?a:-a;e=e[0]=="left"||e[1]=="left"?-c:c;b=Math.atan2(e,b)*180/Math.PI}else b=this.Uc[e[0]];else b=180;for(;b<0;)b+=360;b%=360;f=d.Ga.Fc(a/2,c/2,b,b>=180?0:a,b<90||b>270?0:c);e=f[0];f=f[1];a=a-e;c=c-f;return{T:b,
ic:e,jc:f,Pc:a,Qc:c,zc:d.Ga.fc(a,c,e,f)}},Fc(b, a, c, e, f) {if(c===0||c===180)return[b,f];else if(c===90||c===270)return[e,a];else{c=Math.tan((c-90)*Math.PI/180);b=c*b-a;a=-1/c;e=a*e-f;f=a-c;return[(e-b)/f,(c*e-a*b)/f]}},fc(b, a, c, e) {b=c-b;a=e-a;return Math.abs(b===0?a:a===0?b:Math.sqrt(b*b+a*a))}};d.L=function(){this.Za=[];this.yb={}};d.L.prototype={I(b) {
  const a=d.na.Sa(b);
  const c=this.yb;
  const e=this.Za;
  if(!(a in c)){c[a]=e.length;e.push(b)}
},aa(b) {b=d.na.Sa(b);const a=this.yb;if(b&&
b in a){delete this.Za[a[b]];delete a[b]}},Y() {for(let b=this.Za, a=b.length;a--;)b[a]&&b[a]()}};d.ha=new d.L;d.ha.Kc=function(){
  const b=this;
  let a;
  if(!b.Lc){a=N.documentElement.currentStyle.getAttribute(`${d.i}poll-interval`)||250;(function c(){b.Y();setTimeout(c,a)})();b.Lc=1}
};(() => {function b(){d.D.Y();V.detachEvent("onunload",b);V.PIE=null}d.D=new d.L;V.attachEvent("onunload",b);d.D.Oa=function(a,c,e){a.attachEvent(c,e);this.I(() => {a.detachEvent(c,e)})}})();d.ja=new d.L;d.D.Oa(V,
"onresize",() => {d.ja.Y()});(() => {function b(){d.Ja.Y()}d.Ja=new d.L;d.D.Oa(V,"onscroll",b);d.ja.I(b)})();d.Ia=new d.L;d.D.Oa(N,"onmouseup",() => {d.Ia.Y()});d.gd = (() => {
  function b(g){this.q=g}
  const a=N.createElement("length-calc");
  const c=N.body||N.documentElement;
  const e=a.style;
  const f={};
  const h=["mm","cm","in","pt","pc"];
  let l=h.length;
  const k={};
  e.position="absolute";e.top=e.left="-9999px";for(c.appendChild(a);l--;){e.width=`100${h[l]}`;f[h[l]]=a.offsetWidth/100}c.removeChild(a);e.width="1em";b.prototype={bb:/(px|em|ex|mm|cm|in|pt|pc|%)$/,
  qc() {let g=this.Cc;if(g===void 0)g=this.Cc=parseFloat(this.q);return g},Ta() {let g=this.Vc;if(!g)g=this.Vc=(g=this.q.match(this.bb))&&g[0]||"px";return g},c(g, m) {
    const j=this.qc();
    const n=this.Ta();
    switch(n){case "px":return j;case "%":return j*(typeof m==="function"?m():m)/100;case "em":return j*this.Ra(g);case "ex":return j*this.Ra(g)/2;default:return j*f[n]}
  },Ra(g) {
    let m=g.currentStyle.fontSize;
    let j;
    let n;
    if(m.indexOf("px")>0)return parseFloat(m);else if(g.tagName in d.ac){n=
    this;j=g.parentNode;return d.m(m).c(j,() => n.Ra(j));}else{g.appendChild(a);m=a.offsetWidth;a.parentNode===g&&g.removeChild(a);return m}
  }};b.td=g => g/f.pt;d.m=g => k[g]||(k[g]=new b(g));return b
})();d.Fa = (() => {function b(a){this.J=a}d.m("50%");b.prototype={};return b})();d.ea = (() => {function b(a,c){this.g=a;this.e=c}b.prototype={c(a, c, e, f, h) {
  let l=this.g;
  let k=this.e;
  const g=c/e;
  f=f/h;if(l==="contain"){l=f>g?c:e*f;k=f>g?c/f:e}else if(l==="cover"){l=
  f<g?c:e*f;k=f<g?c/f:e}else if(l==="auto"){k=k==="auto"?h:k.c(a,e);l=k*f}else{l=l.c(a,c);k=k==="auto"?l/f:k.c(a,e)}return{g:l,e:k}
}};b.Ib=new b("auto","auto");return b})();d.Gb = (() => {function b(a){this.q=a}b.prototype={bb:/[a-z]+$/i,Ta() {return this.Vb||(this.Vb=this.q.match(this.bb)[0].toLowerCase())},ec() {
  let a=this.Qb;
  let c;
  if(a===undefined){a=this.Ta();c=parseFloat(this.q,10);a=this.Qb=a==="deg"?c:a==="rad"?c/Math.PI*180:a==="grad"?c/400*360:a==="turn"?c*360:0}return a
}};return b})();
d.Hb = (() => {function b(g,m,j){if(j<0)j+=1;else if(j>1)j-=1;return 255*(6*j<1?g+(m-g)*j*6:2*j<1?m:3*j<2?g+(m-g)*(2/3-j)*6:g)}function a(g){this.q=g}const c={};a.Jc=/\s*rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(,\s*(\d+|\d*\.\d+))?\s*\)\s*/;a.uc=/\s*hsla?\(\s*(\d*\.?\d+)\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%\s*(,\s*(\d+|\d*\.\d+))?\s*\)\s*/;a.wa={};for(let e="black|0|navy|3k|darkblue|b|mediumblue|1u|blue|1e|darkgreen|jk1|green|5j4|teal|3k|darkcyan|26j|deepskyblue|ad0|darkturquoise|2xe|mediumspringgreen|8nd|lime|va|springgreen|3j|aqua|3k|cyan|0|midnightblue|xunl|dodgerblue|7ogf|lightseagreen|2zsb|forestgreen|2lbs|seagreen|guut|darkslategray|12pk|limegreen|4wkj|mediumseagreen|dwlb|turquoise|5v8f|royalblue|r2p|steelblue|75qr|darkslateblue|2fh3|mediumturquoise|ta9|indigo|32d2|darkolivegreen|emr1|cadetblue|ebu9|cornflowerblue|6z4d|mediumaquamarine|3459|dimgray|3nwf|slateblue|1bok|olivedrab|1opi|slategray|6y5p|lightslategray|9vk9|mediumslateblue|5g0l|lawngreen|27ma|chartreuse|48ao|aquamarine|5w|maroon|18|purple|3k|olive|p6o|gray|3k|lightslateblue|5j7j|skyblue|4q98|lightskyblue|f|blueviolet|3bhk|darkred|15we|darkmagenta|3v|saddlebrown|djc|darkseagreen|69vg|lightgreen|1og1|mediumpurple|3ivc|darkviolet|sfv|palegreen|6zt1|darkorchid|awk|yellowgreen|292e|sienna|7r3v|brown|6sxp|darkgray|6bgf|lightblue|5vlp|greenyellow|7k9|paleturquoise|2pxb|lightsteelblue|169c|powderblue|5jc|firebrick|1rgc|darkgoldenrod|8z55|mediumorchid|2jm0|rosybrown|34jg|darkkhaki|1mfw|silver|49jp|mediumvioletred|8w5h|indianred|8tef|peru|82r|violetred|3ntd|feldspar|212d|chocolate|16eh|tan|ewe|lightgrey|1kqv|palevioletred|6h8g|metle|fnp|orchid|2dj2|goldenrod|abu|crimson|20ik|gainsboro|13mo|plum|12pt|burlywood|1j8q|lightcyan|3794|lavender|8agr|darksalmon|3rsw|violet|6wz8|palegoldenrod|k3g|lightcoral|28k6|khaki|k5o|aliceblue|3n7|honeydew|1dd|azure|f|sandybrown|5469|wheat|1q37|beige|4kp|whitesmoke|p|mintcream|1z9|ghostwhite|46bp|salmon|25bn|antiquewhite|l7p|linen|zz|lightgoldenrodyellow|1yk|oldlace|46qc|red|1gka|magenta|73|fuchsia|0|deeppink|3v8|orangered|9kd|tomato|5zb|hotpink|19p|coral|49o|darkorange|2i8|lightsalmon|41m|orange|w6|lightpink|3i9|pink|1ze|gold|4dx|peachpuff|qh|navajowhite|s4|moccasin|16w|bisque|f|mistyrose|t|blanchedalmond|1d8|papayawhip|so|lavenderblush|80|seashell|zd|cornsilk|ku|lemonchiffon|dt|floralwhite|z|snow|a|yellow|sm|lightyellow|68|ivory|g|white|f".split("|"), f=0, h=e.length, l=0, k;f<h;f+=2){l+=parseInt(e[f+1],36);k=l.toString(16);a.wa[e[f]]="#000000".slice(0,-k.length)+k}a.prototype={parse() {if(!this.Ma){
  let g=this.q;
  let m;
  if(m=g.match(a.Jc)){g=this.Cb(+m[1],+m[2],+m[3]);m=m[5]?+m[5]:1}else if(m=g.match(a.uc)){
    let j=m[1];
    let n=m[2];
    let p=m[3];
    let y;
    let s;
    g=Math.round;n/=100;p/=100;if(n){n=p<=0.5?p*(n+1):p+n-p*n;y=p*2-n;j=j%360/360;p=b(y,n,j+1/3);s=b(y,n,j);j=b(y,n,j-1/3)}else p=s=j=p*255;g={Ic:g(p),kc:g(s),Xb:g(j)};g=this.Cb(g.Ic,g.kc,g.Xb);m=m[5]?+m[5]:1
  }else{if(a.wa.hasOwnProperty(m=
  g.toLowerCase()))g=a.wa[m];m=g==="transparent"?0:1}this.Ma=g;this.kd=m
}},Cb(g, m, j) {return `#${g<16?"0":""}${g.toString(16)}${m<16?"0":""}${m.toString(16)}${j<16?"0":""}${j.toString(16)}`;},dc(g) {this.parse();return this.Ma==="currentColor"?d.N(g.currentStyle.color).dc(g):this.Ma}};d.N=g => c[g]||(c[g]=new a(g));return a})();d.p = (() => {function b(c){this.sa=c;this.ch=0;this.J=[];this.$=0}const a=b.mb={da:1,hb:2,h:4,Jb:8,jb:16,R:32,o:64,S:128,Ha:256,ka:512,Pb:1024,URL:2048};
b.lb=function(c,e){this.f=c;this.a=e};b.lb.prototype={Wa() {return this.f&a.o||this.f&a.S&&this.a==="0"},H() {return this.Wa()||this.f&a.ka}};b.prototype={Yc:/\s/,Dc:/^[\+\-]?(\d*\.)?\d+/,url:/^url\(\s*("([^"]*)"|'([^']*)'|([!#$%&*-~]*))\s*\)/i,wb:/^\-?[_a-z][\w-]*/i,Rc:/^("([^"]*)"|'([^']*)')/,sc:/^#([\da-f]{6}|[\da-f]{3})/i,Wc:{px:a.o,em:a.o,ex:a.o,mm:a.o,cm:a.o,"in":a.o,pt:a.o,pc:a.o,deg:a.da,rad:a.da,grad:a.da},cc:{rgb:1,rgba:1,hsl:1,hsla:1},next(c) {
  function e(p,y){p=
  new b.lb(p,y);if(!c){m.J.push(p);m.$++}return p}function f(){m.$++;return null}
  let h;
  let l;
  let k;
  let g;
  var m=this;
  if(this.$<this.J.length)return this.J[this.$++];for(;this.Yc.test(this.sa.charAt(this.ch));)this.ch++;if(this.ch>=this.sa.length)return f();l=this.ch;h=this.sa.substring(this.ch);k=h.charAt(0);switch(k){case "#":if(g=h.match(this.sc)){this.ch+=g[0].length;return e(a.h,g[0])}break;case '"':case "'":if(g=h.match(this.Rc)){this.ch+=g[0].length;return e(a.Pb,g[2]||g[3]||"")}break;case "/":case ",":this.ch++;
  return e(a.Ha,k);case "u":if(g=h.match(this.url)){this.ch+=g[0].length;return e(a.URL,g[2]||g[3]||g[4]||"")}}if(g=h.match(this.Dc)){k=g[0];this.ch+=k.length;if(h.charAt(k.length)==="%"){this.ch++;return e(a.ka,`${k}%`);}if(g=h.substring(k.length).match(this.wb)){k+=g[0];this.ch+=g[0].length;return e(this.Wc[g[0].toLowerCase()]||a.Jb,k)}return e(a.S,k)}if(g=h.match(this.wb)){k=g[0];this.ch+=k.length;if(k.toLowerCase()in d.Hb.wa||k==="currentColor"||k==="transparent")return e(a.h,k);if(h.charAt(k.length)===
  "("){this.ch++;if(k.toLowerCase()in this.cc){
    h=p => p&&p.f&a.S;g=p => p&&p.f&(a.S|a.ka);
    const j=(p, y) => p&&p.a===y;
    const n=() => m.next(1);
    if((k.charAt(0)==="r"?g(n()):h(n()))&&j(n(),",")&&g(n())&&j(n(),",")&&g(n())&&(k==="rgb"||k==="hsa"||j(n(),",")&&h(n()))&&j(n(),")"))return e(a.h,this.sa.substring(l,this.ch));return f()
  }return e(a.jb,k)}return e(a.R,k)}this.ch++;return e(a.hb,k)
},n() {return this.J[this.$-- -2]},all() {for(;this.next(););
return this.J},ba(c, e) {for(var f=[],h,l;h=this.next();){if(c(h)){l=true;this.n();break}f.push(h)}return e&&!l?null:f}};return b})();d.gb=function(b){this.d=b};d.gb.prototype={F:0,Gc() {
  const b=this.Na;
  let a;
  return!b||(a=this.Z())&&(b.x!==a.x||b.y!==a.y)
},Nc() {
  const b=this.Na;
  let a;
  return!b||(a=this.Z())&&(b.g!==a.g||b.e!==a.e)
},vb() {
  const b=this.d;
  const a=b.getBoundingClientRect();
  const c=d.P===9;
  const e=d.Ua===7;
  const f=a.right-a.left;
  return{x:a.left,y:a.top,g:c||e?b.offsetWidth:f,e:c||e?b.offsetHeight:
  a.bottom-a.top,rd:e&&f?b.offsetWidth/f:1}
},Z() {return this.F?this.oa||(this.oa=this.vb()):this.vb()},rc() {return!!this.Na},ua() {++this.F},Da() {if(!--this.F){if(this.oa)this.Na=this.oa;this.oa=null}}};(() => {function b(a){const c=d.na.Sa(a);return function(){if(this.F){const e=this.ob||(this.ob={});return c in e?e[c]:(e[c]=a.call(this))}else return a.call(this)};}d.k={F:0,xa(a) {function c(e){this.d=e;this.nb=this.O()}d.va(c.prototype,d.k,a);c.Ub={};return c},
w() {
  const a=this.O();
  const c=this.constructor.Ub;
  return a?a in c?c[a]:(c[a]=this.za(a)):null
},O:b(function(){
  let a=this.d;
  let c=this.constructor;
  const e=a.style;
  a=a.currentStyle;
  const f=this.Pa;
  const h=this.ab;
  const l=c.Sb||(c.Sb=d.i+f);
  c=c.Tb||(c.Tb=d.Ka+h.charAt(0).toUpperCase()+h.substring(1));return e[c]||a.getAttribute(l)||e[h]||a.getAttribute(f)
}),B:b(function(){return!!this.w()}),rb:b(function(){
  const a=this.O();
  const c=a!==this.nb;
  this.nb=a;return c
}),X:b,ua() {++this.F},Da() {--this.F||delete this.ob}}})();
d.db=d.k.xa({Pa:`${d.i}background`,ab:`${d.Ka}Background`,Wb:{scroll:1,fixed:1,local:1},Ba:{"repeat-x":1,"repeat-y":1,repeat:1,"no-repeat":1},Ab:{"padding-box":1,"border-box":1,"content-box":1},Hc:{top:1,right:1,bottom:1,left:1,center:1},Oc:{contain:1,cover:1},Tc:{top:1,bottom:1},Ac:{left:1,right:1},Aa:{ga:"backgroundClip",h:"backgroundColor",K:"backgroundImage",ia:"backgroundOrigin",s:"backgroundPosition",u:"backgroundRepeat",ma:"backgroundSize"},za(b) {
  function a(o){return o&&(o.H()&&d.m(o.a)||
  o.a==="auto"&&"auto")}
  const c=this.d.currentStyle;
  let e;
  let f;
  let h;
  const l=d.p.mb;
  const k=l.Ha;
  const g=l.R;
  const m=l.h;
  let j;
  let n;
  let p=0;
  const y=this.Hc;
  let s;
  let v;
  let i;
  let q;
  const u={G:[]};
  if(this.Qa()){e=new d.p(b);for(h={};f=e.next();){j=f.f;n=f.a;if(!h.z&&j&l.jb&&n==="linear-gradient"){s={Q:[],z:n};for(v={};f=e.next();){j=f.f;n=f.a;if(j&l.hb&&n===")"){v.color&&s.Q.push(v);s.Q.length>1&&d.va(h,s);break}if(j&m){if(s.T||s.ta){f=e.n();if(f.f!==k)break;e.next()}v={color:d.N(n)};f=e.next();if(f.H())v.zb=d.m(f.a);else e.n()}else if(j&l.da&&!s.T&&!s.ta&&!v.color&&!s.Q.length)s.T=
  new d.Gb(f.a);else if(j&l.R&&n==="to"&&!s.ta&&!s.T&&!v.color&&!s.Q.length){i=this.Tc;q=this.Ac;f=e.ba(o => !(o&&o.f&l.R&&(o.a in i||o.a in q)));j=f.length;f=[f[0]&&f[0].a,f[1]&&f[1].a];if(j<1||j>2||j>1&&(f[0]in i&&f[1]in i||f[0]in q&&f[1]in q))break;s.ta=f}else if(j&k&&n===","){if(v.color){s.Q.push(v);v={}}}else break}}else if(!h.z&&j&l.URL){h.xb=n;h.z="image"}else if((f&&f.H()||f.f&g&&f.a in y)&&!h.V){e.n();h.V=new d.Fa(e.ba(o => !(o&&o.H()||o.f&g&&o.a in y),false))}else if(j&
  g)if(n in this.Ba&&!h.Va)h.Va=n;else if(n in this.Ab&&!h.qa){h.qa=n;if((f=e.next())&&f.f&g&&f.a in this.Ab)h.pa=f.a;else{h.pa=n;e.n()}}else if(n in this.Wb&&!h.pb)h.pb=n;else return null;else if(j&m&&!u.color)u.color=d.N(n);else if(j&k&&n==="/"&&!h.ra&&h.V){f=e.next();if(f.f&g&&f.a in this.Oc)h.ra=new d.ea(f.a);else if(s=a(f)){v=a(e.next());if(!v){v=s;e.n()}h.ra=new d.ea(s,v)}else return null}else if(j&k&&n===","&&h.z){h.$a=b.substring(p,e.ch-1);p=e.ch;u.G.push(h);h={}}else return null}if(h.z){h.$a=
  b.substring(p);u.G.push(h)}u.bc=h.pa}else this.Eb(d.P<9?function(){
    const o=this.Aa;
    const r=c[`${o.s}X`];
    const G=c[`${o.s}Y`];
    const A=c[o.K];
    const B=c[o.h];
    if(B!=="transparent")u.color=d.N(B);if(A!=="none")u.G=[{z:"image",xb:(new d.p(A)).next().a,Va:c[o.u],V:new d.Fa((new d.p(`${r} ${G}`)).all())}]
  }:function(){
    let o=this.Aa;
    let r=/\s*,\s*/;
    const G=c[o.K].split(r);
    let A=c[o.h];
    let B;
    let I;
    let J;
    let L;
    let H;
    let w;
    if(A!=="transparent")u.color=d.N(A);if((L=G.length)&&G[0]!=="none"){A=c[o.u].split(r);B=c[o.s].split(r);I=c[o.ia].split(r);J=c[o.ga].split(r);o=c[o.ma].split(r);
    u.G=[];for(r=0;r<L;r++)if((H=G[r])&&H!=="none"){w=o[r].split(" ");u.G.push({$a:`${H} ${A[r]} ${B[r]} / ${o[r]} ${I[r]} ${J[r]}`,z:"image",xb:(new d.p(H)).next().a,Va:A[r],V:new d.Fa((new d.p(B[r])).all()),qa:I[r],pa:J[r],ra:new d.ea(w[0],w[1])})}}
  });return u.color||u.G[0]?u:null
},Eb(b) {
  const a=d.P>8;
  const c=this.Aa;
  const e=this.d.runtimeStyle;
  const f=e[c.K];
  const h=e[c.h];
  const l=e[c.u];
  let k;
  let g;
  let m;
  let j;
  if(f)e[c.K]="";if(h)e[c.h]="";if(l)e[c.u]="";if(a){k=e[c.ga];g=e[c.ia];j=e[c.s];m=e[c.ma];if(k)e[c.ga]="";if(g)e[c.ia]="";if(j)e[c.s]=
  "";if(m)e[c.ma]=""}b=b.call(this);if(f)e[c.K]=f;if(h)e[c.h]=h;if(l)e[c.u]=l;if(a){if(k)e[c.ga]=k;if(g)e[c.ia]=g;if(j)e[c.s]=j;if(m)e[c.ma]=m}return b
},O:d.k.X(function(){return this.Qa()||this.Eb(function(){
  const b=this.d.currentStyle;
  const a=this.Aa;
  return `${b[a.h]} ${b[a.K]} ${b[a.u]} ${b[`${a.s}X`]} ${b[`${a.s}Y`]}`;
});}),Qa:d.k.X(function(){const b=this.d;return b.style[this.ab]||b.currentStyle.getAttribute(this.Pa)}),lc(b, a, c, e) {
  const f=this.d;
  let h=a.Z();
  a=h.g;h=h.e;if(b!=="border-box")if((c=c.w())&&(c=
  c.ca)){a-=c.l.c(f)+c.r.c(f);h-=c.t.c(f)+c.b.c(f)}if(b==="content-box")if(b=e.w()){a-=b.l.c(f)+b.r.c(f);h-=b.t.c(f)+b.b.c(f)}return{g:a,e:h}
},yc() {let b=0;if(d.Ua<7){b=this.d;b=`${b.style[`${d.Ka}PngFix`]||b.currentStyle.getAttribute(`${d.i}png-fix`)}`==="true"}return b},B:d.k.X(function(){return(this.Qa()||this.yc())&&!!this.w()})});d.fb=d.k.xa({Mc:["Top","Right","Bottom","Left"],Bc:{thin:"1px",medium:"3px",thick:"5px"},za() {
  const b={};
  const a={};
  const c={};
  let e=false;
  let f=true;
  let h=true;
  let l=true;
  this.Fb(function(){for(let k=
      this.d.currentStyle,
      g=0,
      m,
      j,
      n,
      p,
      y,
      s,
      v;g<4;g++){n=this.Mc[g];v=n.charAt(0).toLowerCase();m=a[v]=k[`border${n}Style`];j=k[`border${n}Color`];n=k[`border${n}Width`];if(g>0){if(m!==p)h=false;if(j!==y)f=false;if(n!==s)l=false}p=m;y=j;s=n;c[v]=d.N(j);n=b[v]=d.m(a[v]==="none"?"0":this.Bc[n]||n);if(n.c(this.d)>0)e=true}});return e?{ca:b,ud:a,md:c,wd:l,nd:f,vd:h}:null
},O:d.k.X(function(){
  const b=this.d;
  const a=b.currentStyle;
  let c;
  b.tagName in d.Sc&&b.offsetParent.currentStyle.borderCollapse==="collapse"||this.Fb(() => {c=
  `${a.borderWidth}|${a.borderStyle}|${a.borderColor}`});return c
}),Fb(b) {
  const a=this.d.runtimeStyle;
  const c=a.borderWidth;
  const e=a.borderColor;
  if(c)a.borderWidth="";if(e)a.borderColor="";b=b.call(this);if(c)a.borderWidth=c;if(e)a.borderColor=e;return b
}});d.eb=d.k.xa({Pa:"border-image",ab:"borderImage",Ba:{stretch:1,round:1,repeat:1,space:1},za(b) {
  let a=null;
  let c;
  let e;
  let f;
  let h;
  let l;
  let k;
  let g=0;
  const m=d.p.mb;
  const j=m.R;
  const n=m.S;
  const p=m.ka;
  if(b){c=new d.p(b);a={};for(const y=i => i&&i.f&m.Ha&&i.a==="/",
        s=i => i&&
        i.f&j&&i.a==="fill",
        v=() => {h=c.ba(i => !(i.f&(n|p)));if(s(c.next())&&!a.fill)a.fill=true;else c.n();if(y(c.next())){g++;l=c.ba(i => !i.H()&&!(i.f&j&&i.a==="auto"));if(y(c.next())){g++;k=c.ba(i => !i.Wa())}}else c.n()};b=c.next();){e=b.f;f=b.a;if(e&(n|p)&&!h){c.n();v()}else if(s(b)&&!a.fill){a.fill=true;v()}else if(e&j&&this.Ba[f]&&!a.repeat){a.repeat={e:f};if(b=c.next())if(b.f&j&&this.Ba[b.a])a.repeat.cb=b.a;else c.n()}else if(e&m.URL&&!a.src)a.src=
  f;else return null}if(!a.src||!h||h.length<1||h.length>4||l&&l.length>4||g===1&&l.length<1||k&&k.length>4||g===2&&k.length<1)return null;if(!a.repeat)a.repeat={e:"stretch"};if(!a.repeat.cb)a.repeat.cb=a.repeat.e;b=(i, q) => ({
    t:q(i[0]),
    r:q(i[1]||i[0]),
    b:q(i[2]||i[0]),
    l:q(i[3]||i[1]||i[0])
  });a.slice=b(h,i => d.m(i.f&n?`${i.a}px`:i.a));if(l&&l[0])a.ca=b(l,i => i.H()?d.m(i.a):i.a);if(k&&k[0])a.sd=b(k,i => i.Wa()?d.m(i.a):i.a)}return a
}});d.kb=d.k.xa({za(b) {b=
new d.p(b);for(var a=[],c;(c=b.next())&&c.H();)a.push(d.m(c.a));return a.length>0&&a.length<5?{t:a[0],r:a[1]||a[0],b:a[2]||a[0],l:a[3]||a[1]||a[0]}:null},O:d.k.X(function(){
  let b=this.d;
  const a=b.runtimeStyle;
  const c=a.padding;
  if(c)a.padding="";b=b.currentStyle.padding;if(c)a.padding=c;return b
})});d.la={Ya(b) {function a(c,e,f,h){this.d=c;this.qb=e;this.C=f;this.parent=h}d.va(a.prototype,d.la,b);return a},Xa() {return false},Bb:d.hc,Ea() {this.B()?this.sb():this.j()},tc() {this.d.runtimeStyle.borderColor=
"transparent"},j() {}};d.Mb=d.la.Ya({Ec:/^,+|,+$/g,xc:/,+/g,Ca(b, a) {(this.La||(this.La=[]))[b]=a||void 0},Ea() {
  const b=this.La;
  let a;
  if(b&&(a=b.join(",").replace(this.Ec,"").replace(this.xc,","))!==this.Rb)this.Rb=this.d.runtimeStyle.background=a
},j() {this.d.runtimeStyle.background="";delete this.La}});d.Kb=d.la.Ya({gc:N.createElement("canvas"),U:1,Xa() {return this.C.M.rb()},B() {const b=this.C;return b.M.B()||b.v.B()},sb() {
  const b=this.C;
  const a=b.M;

  const c=
  a.w();

  let e;
  let f;
  let h=0;
  let l;
  let k;
  if(c){e=[];if(f=c.G)for(;l=f[h++];)if(l.z==="linear-gradient"){k=a.lc(e.qa,this.qb,b.W,b.ya);if(k.e>0&&k.g>0){k=(l.ra||d.ea.Ib).c(this.d,k.g,k.e,k.g,k.e);e.push(`url(${this.mc(l,k.g,k.e)}) ${this.Yb(l.V)} / ${k.g}px ${k.e}px ${l.pb||""} ${l.qa||""} ${l.pa||""}`)}}else e.push(l.$a);if(c.color)e.push(`${c.color.q} ${c.bc||""}`);this.parent.Ca(this.U,e.join(","))}
},Yb(b) {return b?b.J.map(a => a.a).join(" "):"0 0";},mc(b, a, c) {
  let e=this.d;
  const f=b.Q;
  const h=f.length;
  let l=d.Ga.nc(e,a,c,b);
  b=l.zc;
  const k=this.gc;
  const g=k.getContext("2d");
  l=g.createLinearGradient(l.Pc,l.Qc,l.ic,l.jc);
  const m=[];
  let j;
  let n;
  let p;
  for(j=0;j<h;j++)m.push(f[j].zb?f[j].zb.c(e,b):j===0?0:j===h-1?b:null);for(j=1;j<h;j++)if(m[j]===null){n=m[j-1];e=j;do p=m[++e];while(p===null);m[j]=n+(p-n)/(e-j+1)}for(j=0;j<h;j++)l.addColorStop(m[j]/b,f[j].color.q);k.width=a;k.height=c;g.fillStyle=l;g.fillRect(0,0,a,c);return k.toDataURL()
},j() {this.parent.Ca(this.U)}});d.Lb=d.la.Ya({u:"repeat",Ob:"stretch",
Nb:"round",U:0,Xa() {return this.C.v.rb()},B() {return this.C.v.B()},sb() {
  const b=this;
  const a=b.C.v.w();
  const c=b.C.W.w();
  const e=b.qb.Z();
  const f=a.repeat;
  const h=f.e;
  const l=f.cb;
  const k=b.d;
  let g=0;
  d.na.Zc(a.src,m => {
    function j(R,S,W,X,Y,Z,T,t,x,C){D.push(`<pattern patternUnits="userSpaceOnUse" id="pattern${O}" x="${h===i?R+W/2-x/2:R}" y="${l===i?S+X/2-C/2:S}" width="${x}" height="${C}"><svg width="${x}" height="${C}" viewBox="${Y} ${Z} ${T} ${t}" preserveAspectRatio="none"><image xlink:href="${v}" x="0" y="0" width="${y}" height="${s}" /></svg></pattern>`);z.push(`<rect x="${R}" y="${S}" width="${W}" height="${X}" fill="url(#pattern${O})" />`);O++}
    const n=e.g;
    const p=e.e;
    var y=m.g;
    var s=m.e;
    var v=b.vc(a.src,y,s);
    var i=b.u;
    let q=b.Ob;
    m=b.Nb;
    const u=Math.ceil;
    let o=d.m("0");
    let r=a.ca||(c?c.ca:{t:o,r:o,b:o,l:o});
    o=r.t.c(k);
    const G=r.r.c(k);
    const A=r.b.c(k);
    r=r.l.c(k);
    let B=a.slice;
    const I=B.t.c(k);
    const J=B.r.c(k);
    const L=B.b.c(k);
    B=B.l.c(k);
    const H=n-r-G;
    const w=p-o-A;
    const Q=y-B-J;
    const U=s-I-L;
    let M=h===q?H:Q*o/I;
    let E=l===q?w:U*G/J;
    let F=h===q?H:Q*A/L;
    q=l===q?w:U*r/B;

    var D=
    [];

    var z=[];
    var O=0;
    if(h===m){M-=(M-(H%M||M))/u(H/M);F-=(F-(H%F||F))/u(H/F)}if(l===m){E-=(E-(w%E||E))/u(w/E);q-=(q-(w%q||q))/u(w/q)}m=[`<svg width="${n}" height="${p}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">`];j(0,0,r,o,0,0,B,I,r,o);j(r,0,H,o,B,0,Q,I,M,o);j(n-G,0,G,o,y-J,0,J,I,G,o);j(0,o,r,w,0,I,B,U,r,q);if(a.fill)j(r,o,H,w,B,I,Q,U,M||F||Q,q||E||U);j(n-G,o,G,w,y-J,I,J,U,G,E);j(0,p-A,r,A,0,s-L,B,L,r,A);j(r,p-A,H,A,B,s-L,Q,L,F,A);j(n-G,p-A,G,A,y-J,s-L,J,L,G,A);m.push(`<defs>${D.join("\n")}</defs>${z.join("\n")}</svg>`);b.parent.Ca(b.U,`url(data:image/svg+xml,${escape(m.join(""))}) no-repeat border-box border-box`);g&&b.parent.Ea()
  },b);g=1
},vc: (() => {const b={};return (a, c, e) => {
  let f=b[a];
  let h;
  if(!f){f=new Image;h=N.createElement("canvas");f.src=a;h.width=c;h.height=e;h.getContext("2d").drawImage(f,0,0);f=b[a]=h.toDataURL()}return f
};})(),Bb() {if(this.B()){
  const b=this.d;
  const a=b.runtimeStyle;
  const c=this.C.v.w().ca;
  a.borderStyle="solid";if(c){a.borderTopWidth=`${c.t.c(b)}px`;a.borderRightWidth=`${c.r.c(b)}px`;a.borderBottomWidth=`${c.b.c(b)}px`;a.borderLeftWidth=`${c.l.c(b)}px`}this.tc()
}},j() {const b=this.d.runtimeStyle;this.parent.Ca(this.U);b.borderColor=b.borderStyle=b.borderWidth=""}});d.ib = (() => {
  function b(i,q){i.className+=` ${q}`}function a(i){
    const q=v.slice.call(arguments,1);
    let u=q.length;
    setTimeout(() => {if(i)for(;u--;)b(i,q[u])},0)
  }function c(i){
    const q=v.slice.call(arguments,1);
    let u=q.length;
    setTimeout(() => {if(i)for(;u--;){let o=q[u];o=s[o]||(s[o]=
    new RegExp(`\\b${o}\\b`,"g"));i.className=i.className.replace(o,"")}},0)
  }

  class e {
    constructor(i) {
      function q(){if(!S){
        let t;
        let x;
        const C=d.P;
        let P=i.currentStyle;
        let K=P.getAttribute(h)==="true";
        const $=P.getAttribute(k)!=="false";
        const aa=P.getAttribute(g)!=="false";
        T=P.getAttribute(l);T=C>7?T!=="false":T==="true";if(!R){R=1;i.runtimeStyle.zoom=1;P=i;for(var ba=1;P=P.previousSibling;)if(P.nodeType===1){ba=0;break}ba&&b(i,p)}D.ua();if(K&&(x=D.Z())&&(t=N.documentElement||N.body)&&(x.y>t.clientHeight||x.x>t.clientWidth||x.y+x.e<0||x.x+x.g<
        0)){if(!Y){Y=1;d.Ja.I(q)}}else{S=1;Y=R=0;d.Ja.aa(q);if(C===9){z={M:new d.db(i),v:new d.eb(i),W:new d.fb(i),ya:new d.kb(i)};O=[z.M,z.W,z.v,z.ya];F=new d.Mb(i,D,z);E=[new d.Kb(i,D,z,F),new d.Lb(i,D,z,F)]}else{z={M:new d.db(i),W:new d.fb(i),v:new d.eb(i),Zb:new d.bd(i),$b:new d.ed(i),ya:new d.kb(i),Xc:new d.jd(i)};O=[z.M,z.W,z.v,z.Zb,z.$b,z.ya,z.Xc];F=new d.hd(i,D,z);E=[new d.dd(i,D,z,F),new d.$c(i,D,z,F),new d.cd(i,D,z,F),new d.ad(i,D,z,F)];i.tagName==="IMG"&&E.push(new d.fd(i,D,z,F));F.ld=E}if(t=i.currentStyle.getAttribute(`${d.i}watch-ancestors`)){t=parseInt(t,10);x=0;for(K=i.parentNode;K&&(t==="NaN"||x++<t);){w(K,"onpropertychange",H);w(K,"onmouseenter",G);w(K,"onmouseleave",A);w(K,"onmousedown",B);if(K.tagName in d.ub){w(K,"onfocus",J);w(K,"onblur",L)}K=K.parentNode}}if(T){d.ha.I(o);d.ha.Kc()}o(0,1)}if(!W){W=1;C<9&&w(i,"onmove",u);w(i,"onresize",u);w(i,"onpropertychange",r);aa&&w(i,"onmouseenter",G);if(aa||$)w(i,"onmouseleave",A);$&&w(i,"onmousedown",B);if(i.tagName in d.ub){w(i,"onfocus",J);w(i,"onblur",L)}d.ja.I(u);
        d.D.I(Q)}D.Da()
      }}function u(){D&&D.rc()&&o()}function o(t,x){if(!Z)if(S){D.ua();for(var C=O.length;C--;)O[C].ua();C=0;for(var P=E.length,K=D.Nc();C<P;C++)E[C].Bb();for(C=0;C<P;C++)if(x||K||t&&E[C].Xa())E[C].Ea();if(x||K||t||D.Gc())F.Ea();for(t=O.length;t--;)O[t].Da();D.Da()}else R||q()}function r(){S&&!(event&&event.propertyName in y)&&o(1)}function G(){a(i,m)}function A(){c(i,m,j)}function B(){a(i,j);d.Ia.I(I)}function I(){c(i,j);d.Ia.aa(I)}function J(){a(i,n)}function L(){c(i,n)}function H(){const t=
      event.propertyName;if(t==="className"||t==="id"||t.indexOf("style.")===0)r()}function w(t,x,C){t.attachEvent(x,C);X.push([t,x,C])}function Q(){if(W){for(let t=X.length, x;t--;){x=X[t];x[0].detachEvent(x[1],x[2])}d.D.aa(Q);W=0;X=[]}}function U(){if(!Z){
        let t;
        let x;
        Q();Z=1;if(E){t=0;for(x=E.length;t<x;t++){E[t].pd=1;E[t].j()}}F.j();T&&d.ha.aa(o);d.ja.aa(o);E=F=D=z=O=i=null;M.tb=M=0
      }}
      var M=this;
      var E;
      var F;
      var D=new d.gb(i);
      var z;
      var O;
      var R;
      var S;
      var W;
      var X=[];
      var Y;
      var Z;
      var T;
      M.tb=i;M.wc=q;M.j=U
    }

    static oc(i) {const q=i.uniqueID;return f[q]||(f[q]=new e(i))}
    static j(i) {i=i.uniqueID;const q=f[i];if(q){q.j();delete f[i]}}

    static od() {
      const i=[];
      let q;
      if(f){for(const u in f)if(f.hasOwnProperty(u)){q=f[u];i.push(q.tb);q.j()}f={}}return i
    }
  }

  var f={};
  var h=`${d.i}lazy-init`;
  var l=`${d.i}poll`;
  var k=`${d.i}track-active`;
  var g=`${d.i}track-hover`;
  var m=`${d.fa}hover`;
  var j=`${d.fa}active`;
  var n=`${d.fa}focus`;
  var p=`${d.fa}first-child`;
  var y={background:1,bgColor:1,display:1};
  var s={};
  var v=[];
  return e
})();d.version="2.0beta2-SNAPSHOT";d.supportsVML=d.Db;d.attach=b => {if(d.P===9||d.P<9&&d.Db)d.ib.oc(b).wc()};d.detach=
b => {d.ib.j(b)}})(window, document);
