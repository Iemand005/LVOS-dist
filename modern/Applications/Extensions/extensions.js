Loader.onVulpOS(e=>{const n=document.querySelector("main");n&&e.to(n).addList(e.wm.extensions.map(a=>({label:a.name,state:a.enabled||!1,onInput(t){e.wm.toggleExtensionEnabled(a,t)}})))});
