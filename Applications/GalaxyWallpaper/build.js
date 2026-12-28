const fs=require("fs"),path=require("path"),root=__dirname,htmlPath=path.join(root,"index.html"),outDir=path.join(root,"docs"),outPath=path.join(outDir,"index.html"),html=fs.readFileSync(htmlPath,"utf8");let out=html.replace(/<script\s+src="[^"]+"\s+defer\s*><\/script>\s*\n?/g,"");const scripts=["VulpAPI/VulpAPI.js","WebGraphics/Graphics.js","WebGraphics/Graphics2D.js","galaxy.js"];let inlined="";for(const s of scripts){const t=fs.readFileSync(path.join(root,s),"utf8");inlined+=`<script>
${t}
<\/script>
`}out=out.replace("</body>",inlined+"</body>"),fs.existsSync(outDir)||fs.mkdirSync(outDir,{recursive:!0}),fs.writeFileSync(outPath,out),console.log("Built",outPath);
