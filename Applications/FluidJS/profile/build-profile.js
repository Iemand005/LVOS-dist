const fs=require("fs"),path=require("path"),babel=require("@babel/core"),root=path.resolve(__dirname,".."),args=process.argv.slice(2),docModeArg=args.find(e=>/^--docmode=/i.test(e)),docMode=docModeArg?docModeArg.split("=")[1]:"11",outDir=path.resolve(__dirname,"out"),outFile=path.resolve(outDir,"index.profile.html");function read(e){return fs.readFileSync(e,"utf8")}const buildSrc=read(path.resolve(root,"build.js")),polyMatch=buildSrc.match(/const polyfill = `([\s\S]*?)`;\n/);if(!polyMatch)throw new Error("Could not extract polyfill from build.js");const rafHook=`// ---- profiler rAF hook ----
window.__profilerRafQueue = [];
window.requestAnimationFrame = function (cb) {
  window.__profilerRafQueue.push(cb);
  return window.__profilerRafQueue.length;
};
window.cancelAnimationFrame = function () {};
`,sources=["Fluid.js","WebGraphics/Graphics.js","WebGraphics/Graphics2D.js","CanvasFluid.js","profile/profiler.js"],combined=sources.map(e=>{const t=path.resolve(root,e);if(!fs.existsSync(t))throw new Error("Missing source: "+e);return"// ---- "+e+` ----
`+read(t)+`
`}).join(`
`),result=babel.transformSync(combined,{babelrc:!1,configFile:path.resolve(root,"babel.config.json"),filename:"profile-bundle.js",sourceMaps:!1,comments:!1,compact:!1});if(!result||typeof result.code!="string")throw new Error("Babel did not return compiled code.");const bundle=rafHook+polyMatch[1]+`
`+result.code,safeBundle=bundle.replace(/<\/script/gi,"<\\/script");let html=read(path.resolve(root,"index.html"));const srcRe=/\bsrc\s*=\s*(["'])(.*?)\1/i,isLocal=e=>e&&!/^([a-z]+:)?\/\//i.test(e)&&!/^data:/i.test(e);html=html.replace(/<script\b([^>]*)>\s*<\/script>\s*/gi,(e,t)=>{const o=(t||"").match(srcRe);return o&&isLocal(o[2])?"":e}),html=html.replace(/<meta[^>]*http-equiv\s*=\s*(["'])X-UA-Compatible\1[^>]*>/i,'<meta http-equiv="X-UA-Compatible" content="IE='+docMode+'">'),/http-equiv\s*=\s*(["'])X-UA-Compatible\1/i.test(html)||(html=html.replace(/<head>/i,`<head>
	<meta http-equiv="X-UA-Compatible" content="IE=`+docMode+'">')),html=html.replace(/<\/body>/i,"	<script>"+safeBundle+`<\/script>
</body>`),fs.mkdirSync(outDir,{recursive:!0}),fs.writeFileSync(outFile,html,"utf8"),console.log("Profiling IE build: "+outFile+" ("+Buffer.byteLength(safeBundle,"utf8")+" bytes JS, IE="+docMode+")");
