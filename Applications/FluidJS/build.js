const fs=require("fs"),path=require("path"),root=__dirname,args=process.argv.slice(2),unity=args.includes("--unity"),ie=args.includes("--ie"),noBabel=args.includes("--no-babel"),useBabel=ie&&!noBabel,outDirName=args.find(e=>!e.startsWith("--"))||"docs",outDir=path.resolve(root,outDirName),indexPath=path.resolve(root,"index.html");function ensureDir(e){fs.mkdirSync(e,{recursive:!0})}function read(e){return fs.readFileSync(e,"utf8")}function isLocalSrc(e){return e&&!/^([a-z]+:)?\/\//i.test(e)&&!/^data:/i.test(e)}function copyDir(e,i){ensureDir(i);for(const r of fs.readdirSync(e,{withFileTypes:!0})){const o=path.join(e,r.name),n=path.join(i,r.name);r.isDirectory()?copyDir(o,n):r.isFile()&&fs.copyFileSync(o,n)}}function collectLocalScripts(e){const i=/<script\b([^>]*)>\s*<\/script>/gi,r=/\bsrc\s*=\s*(["'])(.*?)\1/i,o=[];let n;for(;(n=i.exec(e))!==null;){const u=(n[1]||"").match(r);if(!u)continue;const s=u[2];isLocalSrc(s)&&o.push(s)}return o}function stripLocalScripts(e){const i=/\bsrc\s*=\s*(["'])(.*?)\1/i;return e.replace(/<script\b([^>]*)>\s*<\/script>\s*/gi,(r,o)=>{const n=(o||"").match(i);if(!n)return r;const l=n[2];return isLocalSrc(l)?"":r})}const polyfill=`// ---- IE11 polyfills ----
if (typeof Math.hypot !== 'function') {
  Math.hypot = function () {
    var sum = 0;
    var i = 0;
    for (i = 0; i < arguments.length; i++) {
      var n = Number(arguments[i]);
      if (n === Infinity || n === -Infinity) return Infinity;
      sum += n * n;
    }
    return Math.sqrt(sum);
  };
}
if (typeof Array.from !== 'function') {
  Array.from = function (arrayLike, mapFn, thisArg) {
    if (arrayLike == null) throw new TypeError('Array.from requires an array-like object');
    var list = Object(arrayLike);
    var len = Number(list.length) || 0;
    var result = new Array(len);
    var i = 0;
    for (i = 0; i < len; i++) {
      var value = list[i];
      result[i] = mapFn ? mapFn.call(thisArg, value, i) : value;
    }
    return result;
  };
}
if (typeof Float32Array === "undefined") {
  window.Float32Array = function(size) {
    var array = new Array(size);
    for (var i = 0; i < size; i++) array[i] = 0;
    return array;
  };
}
if (!window.performance) window.performance = {};
if (!window.performance.now) {
  window.performance.now = function() {
    return new Date().getTime();
  };
}
(function() {
  var last = 0;
  var vendors = ['ms', 'moz', 'webkit', 'o'];
  for (var x = 0; x < vendors.length && !window.requestAnimationFrame; ++x) {
    window.requestAnimationFrame = window[vendors[x] + 'RequestAnimationFrame'];
    window.cancelAnimationFrame = window[vendors[x] + 'CancelAnimationFrame'] || window[vendors[x] + 'CancelRequestAnimationFrame'];
  }
  if (!window.requestAnimationFrame) {
    window.requestAnimationFrame = function(callback) {
      var curr = new Date().getTime();
      var timeToCall = Math.max(0, 16 - (curr - last));
      var id = window.setTimeout(function() { callback(curr + timeToCall); }, timeToCall);
      last = curr + timeToCall;
      return id;
    };
  }
  if (!window.cancelAnimationFrame) {
    window.cancelAnimationFrame = function(id) { clearTimeout(id); };
  }
}());
`;async function main(){const e=read(indexPath),i=unity||ie?["Fluid.js","WebGraphics/Graphics.js","WebGraphics/Graphics2D.js","CanvasFluid.js"]:collectLocalScripts(e);i.length===0&&(console.error("No local scripts found in index.html"),process.exit(1)),console.log((ie?"IE build":useBabel?"Babel build":"ES6 build")+" - bundling scripts in order:"),i.forEach(c=>console.log(" - "+c));const o=i.map(c=>{const t=path.resolve(root,c);if(!fs.existsSync(t))throw new Error("Script not found: "+c);return"// ---- "+c+` ----
`+read(t)+`
`}).join(`
`);let n=o;if(useBabel){const t=require("@babel/core").transformSync(o,{babelrc:!1,configFile:path.resolve(root,"babel.config.json"),filename:"bundle.js",sourceMaps:!1,comments:!1,compact:!1});if(!t||typeof t.code!="string")throw new Error("Babel did not return compiled code.");n=t.code}const l=ie?polyfill+n:n;if(ensureDir(outDir),unity){const t=await require("terser").minify(l,{ecma:ie?5:2020,compress:{defaults:!0,passes:3,pure_getters:!0,toplevel:!0},mangle:{toplevel:!0},format:{comments:!1}});if(t.error)throw t.error;if(typeof t.code!="string")throw new Error("Terser did not return code.");const w="	<script>"+t.code+`<\/script>
`;let f=stripLocalScripts(e).replace(/<\/body>/i,w+"</body>");const p=ie?"index.unity.html":"index.html";if(ie&&(f=f.replace(/<\/body>/i,`	<script>(function(){if(navigator.pointerEnabled!==false)return;var c=document.querySelector('canvas');if(!c||!window.fluidPointerDown)return;var down=false;function e(ev){ev=ev||window.event;return {clientX:ev.clientX,clientY:ev.clientY,pointerId:'mouse'};}c.onmousedown=function(ev){down=true;window.fluidPointerDown(e(ev));};c.onmousemove=function(ev){if(!down)return;window.fluidPointerMove(e(ev));};document.onmouseup=function(ev){if(!down)return;down=false;window.fluidPointerUp(e(ev));};}());<\/script>
`+"</body>")),fs.writeFileSync(path.resolve(outDir,p),f,"utf8"),ie){let a=f;a=a.replace(/<meta[^>]*http-equiv\s*=\s*(["'])X-UA-Compatible\1[^>]*>\s*/i,""),/<head>/i.test(a)&&(a=a.replace(/<head>/i,`<head>
	<meta http-equiv="x-ua-compatible" content="IE=11">
	<HTA:APPLICATION APPLICATIONNAME="Fluid" BORDER="thin" CAPTION="yes" SHOWINTASKBAR="yes" SINGLEINSTANCE="no" SYSMENU="yes" SCROLL="no" WINDOWSTATE="normal" />`)),fs.writeFileSync(path.resolve(outDir,"fluids.hta"),a,"utf8")}console.log("Built unity to "+outDir),console.log(" - "+p+" ("+Buffer.byteLength(t.code,"utf8")+" bytes JS, minified+inlined)"),ie&&console.log(" - fluids.hta (HTA, minified+inlined)");return}const u=l;fs.writeFileSync(path.resolve(outDir,"app.js"),u,"utf8");let s=stripLocalScripts(e);const d=`	<script src="app.js"><\/script>
`;/<\/body>/i.test(s)?s=s.replace(/<\/body>/i,d+"</body>"):s+=`
`+d,fs.writeFileSync(path.resolve(outDir,"index.html"),s,"utf8");const m=path.resolve(root,"WebGraphics");fs.existsSync(m)&&(copyDir(m,path.resolve(outDir,"WebGraphics")),console.log("Copied WebGraphics/")),console.log("Built to "+outDir),console.log(" - index.html"),console.log(" - app.js")}main().catch(e=>{console.error(e&&e.stack?e.stack:e),process.exit(1)});
