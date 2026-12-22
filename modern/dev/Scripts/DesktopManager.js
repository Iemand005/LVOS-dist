/**
 * @author Lasse Lauwerys
 * @version 1.0.1
 * @copyright Lasse Lauwerys © 2026
 */
/** @type {Launchpad?} */
const launchpad = typeof Launchpad !== "undefined" ? new Launchpad : null;

const supportsObjectFit = Boolean(document.documentElement && document.documentElement.style && typeof document.documentElement.style.objectFit !== "undefined");


function loadScript(url, callback) {
  const script = document.createElement("script");
  script.src = url;

  script.onload = callback;

  document.head.appendChild(script);
}

function init() {

	if (location.protocol === "file:") try {
		/**@type {NodeListOf<HTMLScriptElement>}*/
		const scripts = document.querySelectorAll("script[type=\"module\"]");
		scripts.forEach(/**@type {HTMLScriptElement}*/s => {
			const replacement = document.createElement("script");
			replacement.src = s.src;
			try {

				s.replaceWith(replacement);
			} catch(ex) {}
		});
	} catch(ex) {}

	window.metaThemeColor = document.querySelector("meta[name=\"theme-color\"]") || undefined;
	if (window.__LVMessenger)
		window.__LVMessenger.accent = window.metaThemeColor;
}

function ready(fn) {
	if (document.readyState === "complete" || document.readyState === "interactive") {
		setTimeout(fn, 0);
		return;
	}
	window.addEventListener("DOMContentLoaded", fn, false);
}
ready(init);

const eventPrevent = /** @type {Event} */event => { event.preventDefault(); };

const onLoad = () => {

	const desktop = document.getElementById("desktop");
	if (desktop) desktop.onmousedown = () => {
		DesktopManager.toggleCharms(false);
        if (launchpad) launchpad.close();
        contextMenu.close();
	};

    // var wallpaper = window.windows["wallpaper"];
    // if (wallpaper instanceof HTMLIFrameElement) {
    //     wallpaper.onerror = function () {
    //         if (wallpaper instanceof HTMLIFrameElement) wallpaper.src = "https://iemand005.github.io/FrostedColours/";
    //     }
    //     wallpaper.src = wallpaper.src
    // }

	const applist = document.getElementById("applist");

	if (applist)
		applist.onsubmit = eventPrevent;

	const appButtons = document.getElementById("dockapplist");

	if (appButtons) {
		const controls = (typeof UI !== "undefined" && UI.mountDockControls)
			? UI.mountDockControls(appButtons)
			: null;
		let startButton = controls && controls.startButton || document.getElementById("start-button");
		if (!startButton) {
			startButton = document.createElement("button");
			startButton.innerHTML = "Start";
			startButton.id = "start-button";
			appButtons.appendChild(startButton);
		}
		startButton.addEventListener("click", () => {
			if (launchpad) launchpad.toggle();
		}, false);

        // /** @type {HTMLTimeElement | OdometerTime} */
        let clock = controls && controls.clock || document.getElementById("clock");
		if (!clock) {
			clock = document.createElement("time", { is: "odometer-time" });
			clock.id = "clock";
			appButtons.appendChild(clock);
		}

		const updateClock = () => {
            const date = new Date();
            clock.dateTime = date.toISOString();
            if (!("tracks" in clock))
                clock.innerHTML = date.toLocaleTimeString();
            setTimeout(updateClock, 1000 - (Date.now() % 1000));
		};

		updateClock();
	}

	document.body.ondragover = window.ondragover = ev => {
		Helpers.cancelDomEvent(ev);
		if (ev.dataTransfer && ev.dataTransfer.dropEffect === "none") ev.dataTransfer.dropEffect = "copy";
	};

	document.body.ondrop = ev => {
		Helpers.cancelDomEvent(ev);
		setDesktopDragOpacity("");
		if (!ev.dataTransfer) return;

		if (isFileDrag(ev)) {
			handleWallpaperDrop(ev);
			return;
		}


        ev.dataTransfer.dropEffect = "copy";


        const dt = ev.dataTransfer;
        if (!dt) return;

        dt.dropEffect = "copy";

        let json = "";
        let plain = "";
        let uriList = "";
        let html = "";

        try {
            json = dt.getData("application/json") || "";
            plain = dt.getData("text/plain") || "";
            uriList = dt.getData("text/uri-list") || "";
            html = dt.getData("text/html") || "";
        } catch (exception) { }

        try { if (!plain) plain = dt.getData("Text") || ""; } catch (exception) { }
        try { if (!uriList) uriList = dt.getData("URL") || ""; } catch (exception) { }

        let droppedUrl = "";
        if (uriList) {
            const line = uriList.split(/\r?\n/).find(entry => {
                entry = entry.trim();
                return entry && entry.charAt(0) !== "#";
            });
            droppedUrl = line ? line.trim() : "";
        }

        if (!json && plain && /^[[{]/.test(plain.trim())) json = plain.trim();

        /** @type {DialogDropState | null} */
        let data = null;

        // If text/html carries a hidden JSON blob, prefer it because text/plain may be overridden.
        if (html) {
            try {
                const newDoc = new DOMParser().parseFromString(html, "text/html");
                const trimmed = ((newDoc.body && newDoc.body.textContent) || html).trim();
                if (trimmed) data = JSON.parse(trimmed);
            } catch (exception) {
                data = null;
            }
        }

        if (!data && json) {
            try { data = JSON.parse(json); } catch (exception) { data = null; }
        }

        if (data && data.app && window.windowManager) {
            window.windowManager.dropApplication(data.app, ev.clientX, ev.clientY, data.offset, data.state);
            return;
        }

        const imageUrl = Helpers.getImageUrlFromDrop && Helpers.getImageUrlFromDrop(ev);
        if (imageUrl) {
            const imageFolder = Helpers.closestFolderContent && Helpers.closestFolderContent(ev.target);
            Helpers.addDesktopFile(imageUrl, ev.clientX, ev.clientY, undefined, undefined, imageFolder);
            return;
        }

        // If it's not our internal drop, treat the dropped URL as an app to open.
        if (!droppedUrl && plain && !/^\{|\[/.test(plain.trim())) {
            droppedUrl = plain.trim();
        }

        if (!droppedUrl) {
            if (window.Helpers && typeof window.Helpers.logDroppedData === "function") window.Helpers.logDroppedData(ev, "desktop: no droppedUrl");
            else console.log("[drop debug] desktop: no droppedUrl", ev && ev.dataTransfer ? ev.dataTransfer.types : null, ev && ev.dataTransfer);
            return;
        }

        let url;
        try { url = new URL(droppedUrl, location.href).href; } catch (exception) { return; }

        let existing = null;
        // Try to find an app with this src (or distSrc)
        for (const id in window.appManager.apps) {
            if (window.appManager.apps.hasOwnProperty(id)) {
                const a = window.appManager.apps[id];
                if (a && (a.src === url || a.distSrc === url)) { existing = a; break; }
            }
        }
        if (existing) {
            window.windowManager.dropApplication(existing, ev.clientX, ev.clientY);
            return;
        }

        // Create a basic app for the dropped URL and open it.
        const newApp = window.appManager.createApp(url, url, `dropped.${Date.now()}`);
        window.appManager.addApp(newApp);
        window.windowManager.dropApplication(newApp, ev.clientX, ev.clientY);
	};

	if ("serviceWorker" in navigator) navigator.serviceWorker.register("./Scripts/sw.js")["then"](reg => {
		console.log("Service Worker registered!", reg);
	})["catch"](err => {
		console.warn("Registration of service worker failed:", err);
	});

    document.onselectstart = event => !!(event && event.ctrlKey);

    if (window.desktopManager) window.desktopManager.init();

	if (window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
		window.desktopManager.populateDesktopShortcuts();
	else
		window.os.to("desktop-folder").addFileView([
			{ name: "Konk", icon: "Assets/icon-192.png"},
			{ name: "Kink", icon: "Assets/icon-192.png"},
			{ name: "Kenk", icon: "Assets/icon-192.png"},
			{ name: "Kank", icon: "Assets/icon-192.png"}
		]);

	contextMenu = new ContextMenu;

	const launchpadElement = document.getElementById("launchpad");

	if (launchpad && launchpadElement) {
		launchpad.init(launchpadElement);

		if (typeof appManager !== "undefined") {
			appManager.forEachApp(launchpad.addApp.bind(launchpad));
			// launchpad.open();
			appManager.reloadWallpaper();
		}
	}
};

function createDesktop() {
    const windowSection = document.createElement("section");
    windowSection.className = "window-section";

    const wallpaper = document.getElementById("wallpaper").cloneNode(true);
    windowSection.appendChild(wallpaper);

    const sourceFolder = document.getElementById("desktop-folder");
    if (sourceFolder) {
        const desktopFolder = sourceFolder.cloneNode(false);
        desktopFolder.removeAttribute("id");
        desktopFolder.classList.add("desktop-folder");
        while (desktopFolder.firstChild) desktopFolder.removeChild(desktopFolder.firstChild);
        windowSection.appendChild(desktopFolder);
    }

    const dockArea = document.getElementById("dock-area").cloneNode(true);
    windowSection.appendChild(dockArea);

	windowSection.onpointerup = () => {
		windowSection.scrollIntoView();
		// document.scrollingElement.scrollTop = 0;
	};

    return windowSection;
}

/**
 * @param {string} [name] @param {HTMLElement} [desktopElement]
 * @param desktopElement
 */
class Desktop {
    constructor(name, desktopElement) {
        this.name = name;

        this.target = desktopElement || createDesktop();
    }

    /** @param {Dialog} dialog */
    insertWindow(dialog) {
        dialog.setParentElement(this.target);
    }
}

window.addEventListener("load", onLoad, false);

class ContextMenu {
    constructor() {
        this.element = document.getElementById("context-menu");
        if (!this.element) {
            this.element = document.createElement("div");
            this.element.className = "context-menu";
            this.element.id = "context-menu";
        }
    }

    /**
     * @param {number} x
     * @param {number} y
     */
    open(x, y) {
        // translateElement(this.element, x, y);
        this.element.style.left = Helpers.toPixels(x);
        this.element.style.top = Helpers.toPixels(y);
        this.element.classList.add("open");
    }

    close() {
        this.element.classList.remove("open");
    }

    /** @param {{label: string, onClick: ()=>void}[]} items */
    setItems(items) { // ODOO I dont want it alwas recreatign the html if i desn need to
        new window.os.UIBuilder(this.element, true).addList(items);
    }
}

if (window.os) window.os.ContextMenu = ContextMenu;
window.ContextMenu = ContextMenu;

/** @type {ContextMenu | null} */
var contextMenu;


document.addEventListener("contextmenu", e => {
	if (!contextMenu) return;
	console.log("tarnk");
    e.preventDefault();
	contextMenu.setItems([
		{ label: "New file", onClick() {console.log("hi"); }},
		{ label: "silly", onClick() {console.log("hi"); }}
	]);
    contextMenu.open(e.clientX, e.clientY);
}, false);

window.addEventListener("keydown", function(event) {
  switch (event.key) {
    case "F11":
      event.preventDefault();

      void document.documentElement.requestFullscreen();
      break;
    case "F10":
      event.preventDefault();
      const c = windowManager.windows["console"];
	  if (c) {
		  c.open();
		  c.maximize();
	  }
      break;
    case "F9":
        event.preventDefault();
        this.alert("I'm alive!");
		break;
    case "F8":
        event.preventDefault();
        downloadSettings();
        break;
  }
}, false);

class DesktopManager {
    constructor() {

        /** @type {HTMLImageElement | null} */
        this.wallpaperImage = null;
        /** @type {Desktop[]} */
        this.desktops = [];

        /** @type {TabScroller | null} */
        this.scrollTabs = null;

        /** @type {Node | null} */
        this.desktopParent = null;
        /** @type {Node | null} */
        this.desktopNextSibling = null;

        /** @type {(() => void) | null} */
        this._endAnim = null;
    }

    get isExposé() { return Boolean(document.scrollingElement && document.scrollingElement.scrollTop); }

    /**
     * @param {number} x
     * @param {number} y
     * @returns {number} The index of the desktop whose area contains the point, or -1.
     */
    getDesktopIndexAt(x, y) {
        for (let i = 0; i < this.desktops.length; i++) {
            const desktop = this.desktops[i];
            if (!desktop) continue;
            const element = desktop.target;
            const rect = element.getBoundingClientRect();
            if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return i;
        }
        return -1;
    }

    init() {
        if (flags.bootAnimation) this.playBootAnimation();

        const windowSection = document.getElementById("window-section");
        if (windowSection) {
            this.desktopParent = windowSection.parentNode;
            this.desktopNextSibling = windowSection.nextSibling;
        }

        this.setExposéEnabled(!(typeof flags !== "undefined" && flags.exposeAndDesktops === false));


        initApps();

        if (document.documentMode === 9) {
            const script = document.createElement("script");
            script.src = "./Scripts/Animation.js";
            const head = document.getElementsByTagName("head")[0];
            if (head) head.appendChild(script);
            // Helpers.load
        }

        if (flags.bootAnimation)
            setTimeout(this.finishBootAnimationEarly.bind(this), 200);
    }

    get overlay() { return document.getElementById("overlay"); }
    get desktopIndex() { return this.scrollTabs ? Math.round(this.scrollTabs.element.scrollLeft / window.innerWidth) : 0; }
    set desktopIndex(index) { if (this.scrollTabs) this.scrollTabs.element.scrollLeft = index * window.innerWidth; }
    get currentDesktop() { return this.desktops[this.desktopIndex]; }

    /**
     * @param {boolean} visible
     * @param {boolean} [animate]
     * @param {string} [extraClass]
     */
    toggleOverlayVisible(visible, animate, extraClass) {
        const overlay = this.overlay;
        if (!overlay) return;
        if (visible) overlay.classList.add("open");
        else overlay.classList.remove("open");

        if (animate !== false) overlay.classList.add("animating");
        else overlay.classList.remove("animating");

        if (extraClass) overlay.classList.add(extraClass);
    }

    resetOverlay() {
        const overlay = this.overlay;
        if (!overlay) return;
        overlay.className = "";
    }

    /** @typedef {"zoom" | "flip"} AnimationName */

    /** @param {AnimationName} [name] */
    playBootAnimation(name) {
        this.toggleOverlayVisible(true, false, name || "zoom");
        const overlay = this.overlay;
        if (!overlay) return;
        const logo = document.getElementById("boot-logo");
        if (!logo) return;
        const log = logo;

        log.className = "";

        const self = this;
        this._endAnim = () => {
            self.toggleOverlayVisible(false);

            Helpers.animateElement(log, () => {
                log.classList.add("end");
            });
        };

        Helpers.animateElement(log, () => {
            log.classList.add("neutral");

        }, "transform", function() {
            log.classList.add("neutral-big");
            if (this._endAnim) setTimeout(this._endAnim, 500);
        }, this, 2000);
    }

    finishBootAnimationEarly() {
        if (this._endAnim) this._endAnim();
    }

    isExposéSupported() {
        return "TabScroller" in window && !(document.documentMode && document.documentMode < 10);
    }

    /** @param {boolean} enabled */
    setExposéEnabled(enabled) {
        if (enabled) this.enableExposé();
        else this.disableExposé();
    }

    enableExposé() {
        if (this.scrollTabs || !this.isExposéSupported()) return;

        const windowSection = document.getElementById("window-section");
        if (!windowSection) return;

        if (!this.desktopParent) {
            this.desktopParent = windowSection.parentNode;
            this.desktopNextSibling = windowSection.nextSibling;
        }

        document.body.classList.add("exposé");

        const main = document.getElementById("desktop-area");
        this.scrollTabs = main ? new TabScroller(main) : null;
        this.addDesktop("Main", windowSection);
        this.addDesktop();
        this.addDesktop();
        if (window.os && window.os._layoutReady) this.populateDesktopShortcuts();
    }

    disableExposé() {
        document.body.classList.remove("exposé");

        const windowSection = document.getElementById("window-section");
        const parent = this.desktopParent || document.getElementById("desktop-area");
        if (windowSection && parent) {
            if (this.desktopNextSibling && this.desktopNextSibling.parentNode === parent)
                parent.insertBefore(windowSection, this.desktopNextSibling);
            else parent.appendChild(windowSection);
        }

        if (this.scrollTabs && this.scrollTabs.container && this.scrollTabs.container.parentNode)
            this.scrollTabs.container.parentNode.removeChild(this.scrollTabs.container);

        this.scrollTabs = null;
        this.desktops = [];
        this.gapDesktop = null;
    }

    /**
     * @param {string} [name] @param {HTMLElement} [desktopElement]
     * @param desktopElement
     */
    addDesktop(name, desktopElement) {
        if (!this.scrollTabs) return;
        const desktop = new Desktop(name || `Desktop ${this.desktops.length + 1}`, desktopElement);
        this.scrollTabs.addTab(desktop.target);
        this.desktops.push(desktop);

        this.addOrMoveDesktopGap();
    }

    addOrMoveDesktopGap() {
        if (!this.scrollTabs) return;
        if (!this.gapDesktop) {
            this.gapDesktop = document.createElement("div");
            this.gapDesktop.className = "tab-page";
        }
        this.scrollTabs.element.appendChild(this.gapDesktop);
    }

    static supportsFileView() {
        return !!(document && document.body && document.body.classList && document.getElementById && typeof Helpers !== "undefined" && typeof Helpers.createList === "function");
    }

    getAppShortcutIcon(app) {
        if (app && app.iconUrl) return app.iconUrl;
        if (app && (app.src || app.distSrc) && typeof Helpers !== "undefined" && typeof Helpers.getDomain === "function") {
            const domain = Helpers.getDomain(app.distSrc || app.src || "");
            if (domain) return `https://${domain}/favicon.ico`;
        }
        return "Assets/icon-192.png";
    }

    openApplicationsFolder() {
        const os = window.os;
        if (os && typeof os.openFile === "function") os.openFile("/home/Desktop/Applications", null, () => {});
        return null;
    }

    getApplicationShortcutItems() {
        const self = this;
        const items = [];
        if (typeof appManager === "undefined") return items;
        appManager.forEachApp(app => {
            if (!app || app.hidden) return;
            items.push({
                name: app.title || app.id,
                icon: self.getAppShortcutIcon(app),
                iconPixelated: !!(app && app.iconPixelated),
                appId: app.id
            });
        });
        items.sort((a, b) => String(a.name).localeCompare(String(b.name)));
        return items;
    }

    getDesktopFolders() {
        const nodes = document.querySelectorAll("#desktop-folder, .desktop-folder");
        const folders = [];
        for (let i = 0; i < nodes.length; i++) if (nodes[i]) folders.push(nodes[i]);
        return folders;
    }

    populateDesktopShortcuts() {
        const folders = this.getDesktopFolders();
        const os = window.os;
        if (!folders.length || !os || !os.fs) return;
        const self = window.desktopManager;
        const token = (this._populateToken || 0) + 1;
        this._populateToken = token;
        folders.forEach(folder => {
            while (folder.firstChild) folder.removeChild(folder.firstChild);
        });
        const desktopPath = "/home/Desktop";
        function isCurrent() { return token === self._populateToken; }
        function render(items) {
            if (!isCurrent()) return;
            const apply = (err, icons) => {
                if (!isCurrent()) return;
                const layout = { folder: desktopPath, icons: err ? {} : (icons || {}) };
                folders.forEach(folder => {
                    if (!folder.parentNode) return;
                    if (typeof os.loadLayout === "function") window.os.to(folder).addFileView(items, undefined, undefined, layout);
                    else window.os.to(folder).addFileView(items);
                });
            };
            if (typeof os.loadLayout === "function") os.loadLayout(desktopPath, apply);
            else apply(null, {});
        }
        os.fs.readdir(desktopPath, (err, names) => {
            const items = [];
            let pending;
            if (!isCurrent()) return;
            if (err || !names) {
                render([{
                    name: "Applications",
                    icon: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><path fill='%23f4c542' d='M3 11h15l4 5h23v25H3z'/></svg>",
                    file: "/home/Desktop/Applications",
                    onFileDoubleClick() { os.openFile("/home/Desktop/Applications", null, () => {}); }
                }]);
                return;
            }
            pending = names.length;
            if (!pending) { render([]); return; }
            names.forEach(name => {
                const full = `${desktopPath === "/" ? "" : desktopPath}/${name}`;
                os.fs.stat(full, (statErr, info) => {
                    if (!isCurrent()) return;
                    const isDir = !statErr && info && info.type === "dir";
                    const icon = isDir
                        ? "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><path fill='%23f4c542' d='M3 11h15l4 5h23v25H3z'/></svg>"
                        : ((info && info.meta && info.meta.iconUrl) ? info.meta.iconUrl : "Assets/icon-192.png");
                    let displayName = name;
                    if (!statErr && info && info.meta) {
                        displayName = info.meta.displayName || info.meta.name || info.meta.title || displayName;
                    }
                    if (displayName === name && /\.app$/i.test(name)) displayName = name.replace(/\.app$/i, "");
                    items.push({
                        name: displayName,
                        layoutName: name,
                        icon,
                        iconPixelated: !!(info && info.meta && info.meta.iconPixelated),
                        file: full,
                        onFileDoubleClick() { os.openFile(full, null, () => {}); }
                    });
                    pending--;
                    if (pending > 0) return;
                    items.sort((a, b) => {
                        const ad = a.file === "/home/Desktop/Applications" ? 0 : 1;
                        const bd = b.file === "/home/Desktop/Applications" ? 0 : 1;
                        if (ad !== bd) return ad - bd;
                        return String(a.name).localeCompare(String(b.name));
                    });
                    render(items);
                });
            });
        });

        const applist = document.getElementById("applist");
        if (applist && DesktopManager.supportsFileView()) applist.style.display = "none";
    }

    /** @param {string} theme */
    static removeTheme(theme) {
        document.body.classList.remove(theme);
    }

    /** @param {boolean} [force] */
    static toggleCharms(force) {
        const charms = document.getElementById("charms");
        if (!charms) return;
        if (charms.classList.toggle.length) return charms.classList.toggle("open", force);
        // if (charms.classList.contains("open")) charms.classList.remove("open")
        if (force) charms.classList.add("open");
        else charms.classList.remove("open");
        return force === true;
    }

    static getWallpaper() {
        return document.getElementById("wallpaper");
    }

    /**
     * @param {string} url
     * @param {string} [blurredUrl]
     * @param {()=>void | null} [onError]
     */
    applyWallpaperImage(url, blurredUrl, onError) {
        this.wallpaperImage = document.createElement("img");
        this.wallpaperImage.onerror = () => {
            console.warn("Failed to load wallpaper image!");
            if (onError) onError();
        };

        const self = this;

        const loadHandler = () => {
            const wallpaper = DesktopManager.getWallpaper();
            if (!wallpaper || !self.wallpaperImage) return;
            while (wallpaper.firstChild) wallpaper.removeChild(wallpaper.firstChild);
            // wallpaper.setAttribute("data-wallpaper-src", url);
            if (typeof blurredUrl === "string") wallpaper.setAttribute("data-blurred-src", blurredUrl);
            else wallpaper.removeAttribute("data-blurred-src");

            wallpaper.classList.toggle("legacy-wallpaper", !supportsObjectFit);
            wallpaper.style.backgroundImage = "";
            wallpaper.appendChild(self.wallpaperImage);
        };

        this.wallpaperImage.onload = loadHandler;

        if (supportsObjectFit) {
            this.wallpaperImage.src = url;
            this.wallpaperImage.className = "wallpaper-image";
        } else {
            this.wallpaperImage.className = "wallpaper-image legacy-wallpaper-image";
            this.wallpaperImage.removeAttribute("src");
            this.wallpaperImage.style.backgroundImage = `url('${url.replace(/'/g, "\\'")}')`;
            loadHandler();
        }
        if (blurredUrl) this.wallpaperImage.setAttribute("blurred-src", blurredUrl);

    }

    /** Recreate the wallpaper frame that the registered wallpaper apps render in. */
    ensureWallpaperFrame() {
        const wallpaper = DesktopManager.getWallpaper();
        if (!wallpaper) return null;
        // Scope the lookup to this wallpaper container: the document contains several
        // wallpaper frames (desktop + exposé views) sharing the same id, so a global
        // lookup would grab one in the wrong view.
        let frame = wallpaper.querySelector ? wallpaper.querySelector("iframe, #wallpaper-frame") : null;
        if (frame instanceof HTMLIFrameElement) return frame;
        frame = document.createElement("iframe");
        frame.id = "wallpaper-frame";
        frame.frameBorder = "0";
        wallpaper.appendChild(frame);
        return frame;
    }

    /** Remove whatever is currently shown (image or frame) so switching is clean. */
    clearWallpaperContent() {
        const wallpaper = DesktopManager.getWallpaper();
        if (!wallpaper) return;
        this.wallpaperImage = null;
        while (wallpaper.firstChild) wallpaper.removeChild(wallpaper.firstChild);
        wallpaper.classList.remove("legacy-wallpaper");
        wallpaper.classList.remove("legacy-wallpaper-image");
        wallpaper.removeAttribute("data-blurred-src");
        wallpaper.style.backgroundImage = "";
    }

    /**
     * Apply one of the registered (provisioned) wallpaper apps, e.g. Frosted Colours or Horizon Background.
     * @param id
     */
    applyRegisteredWallpaper(id) {
        this.clearWallpaperContent();
        const frame = this.ensureWallpaperFrame();
        if (!frame) return;
        if (typeof appManager !== "undefined" && typeof appManager.setWallpaper === "function")
            appManager.setWallpaper(id);
        else frame.src = "https://iemand005.github.io/FrostedColours/";
    }

    /** Restore the default registered wallpaper (the first one registered). */
    restoreDefaultWallpaper() {
        let defaultId = "colors";
        if (typeof appManager !== "undefined" && appManager._wallpaper)
            defaultId = appManager._wallpaper.id;
        this.applyRegisteredWallpaper(defaultId);
    }

    /** Forget the user-picked wallpaper image so "None" persists across reloads. */
    clearWallpaperCache() {
        const fs = getWallpaperVfs();
        if (!fs) return;
        fs.readdir(WALLPAPER_VFS_DIR, (err, names) => {
            const list = (!err && names && names.length) ? names : [];
            list.forEach(name => {
                if (isWallpaperFileName(name)) fs.remove(`${WALLPAPER_VFS_DIR}/${name}`, () => {});
            });
        });
    }
}

/** @param {string} theme */
function setTheme(theme) {
        document.body.classList.add(theme);
	if (theme === "glass" && typeof window.injectGlassFilters === "function") window.injectGlassFilters();
    window.windowManager.synchronizeStates();
}

window.desktopManager = new DesktopManager();

function isFileDrag(ev) {
	const transfer = ev && ev.dataTransfer;
	const types = transfer && transfer.types;
	if (!types) return false;
	for (let i = 0; i < types.length; i++) {
		if (String(types[i]).toLowerCase() === "files") return true;
	}
	return false;
}

function setDesktopDragOpacity(opacity) {
	const desktop = document.getElementById("desktop");
	if (desktop) desktop.style.opacity = opacity;
}

// Drag and drop wallpaper support: drag and drop an image file onto the desktop to set it as wallpaper.
window.ondrag = document.ondrag = (ev = window.event) => {
    if (!isFileDrag(ev)) return;
    setDesktopDragOpacity("0.5");
};

window.ondragleave = document.ondragleave = (ev = window.event) => {
    if (!isFileDrag(ev)) return;
    setDesktopDragOpacity("");
};

window.ondragend = document.ondragend = () => {
    setDesktopDragOpacity("");
};

/**
 * Wallpaper is stored as a file in the virtual OS filesystem so it can be
 * opened and replaced from the file manager.
 */
var WALLPAPER_VFS_DIR = "/home/Pictures";
const WALLPAPER_VFS_PATH = "/home/Pictures/Wallpaper.png";

function getWallpaperVfs() {
	return window.os && window.os.fs ? window.os.fs : null;
}

function dataUrlMime(dataUrl) {
	const match = /^data:([^;,]+)/.exec(String(dataUrl || ""));
	return match ? match[1] : "";
}

function wallpaperPathForDataUrl(dataUrl) {
	// Keep a stable, single path so the file is easy to find/replace/watch.
	return WALLPAPER_VFS_PATH;
}

function isWallpaperFileName(name) {
	return /^Wallpaper\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(String(name || ""));
}

/**
 * Store wallpaper image in the virtual filesystem (data URL string).
 * @param {Blob} blob
 * @param {string} dataUrl
 */
function saveWallpaperToCache(blob, dataUrl) {
	if (typeof dataUrl !== "string" || !dataUrl) return;
	const fs = getWallpaperVfs();
	if (!fs) {
		// FS not ready yet; keep a temporary fallback and migrate on next load.
		try { if (typeof settings !== "undefined" && settings.set) settings.set("wallpaperImage", dataUrl); } catch (ex) {
			try { window.localStorage.setItem("wallpaperImage", dataUrl); } catch (ex2) {}
		}
		return;
	}

	const targetPath = wallpaperPathForDataUrl(dataUrl);
	fs.mkdirp(WALLPAPER_VFS_DIR, () => {
		// Remove old Wallpaper.* variants so the desktop has a single canonical file.
		fs.readdir(WALLPAPER_VFS_DIR, (err, names) => {
			const list = (!err && names && names.length) ? names : [];
			let pending = 0;
			function finishWrite() {
				fs.write(targetPath, dataUrl, { kind: "file", mime: dataUrlMime(dataUrl) || "image/png" }, writeErr => {
					if (writeErr) console.warn("Failed to save wallpaper to VFS:", writeErr);
				});
			}
			list.forEach(name => {
				if (!isWallpaperFileName(name)) return;
				const full = `${WALLPAPER_VFS_DIR}/${name}`;
				if (full === targetPath) return;
				pending++;
				fs.remove(full, () => {
					pending--;
					if (pending <= 0) finishWrite();
				});
			});
			if (pending === 0) finishWrite();
		});
	});
}

/** @returns {boolean} True when the user chose a registered wallpaper, so cached images should not override it. */
function hasRegisteredWallpaperSelection() {
	if (typeof settings === "undefined" || !settings || typeof settings.get !== "function") return false;
	const selection = settings.get("wallpaper");
	return typeof selection === "string" && selection.indexOf("registered:") === 0;
}

function readLegacyWallpaperDataUrl() {
	const key = "wallpaperImage";
	let cachedWallpaper;
	try {
		cachedWallpaper = typeof settings !== "undefined" ? settings.get(key) : window.localStorage.getItem(key);
	} catch (ex) {
		try { cachedWallpaper = window.localStorage.getItem(key); } catch (ex2) {}
	}
	return typeof cachedWallpaper === "string" && cachedWallpaper ? cachedWallpaper : null;
}

/**
 * Load wallpaper from the virtual filesystem. Migrates legacy storage if found.
 */
function loadWallpaperFromCache() {
	if (hasRegisteredWallpaperSelection()) return;
	const fs = getWallpaperVfs();
	if (!fs) {
		// Retry until the OS filesystem is mounted.
		setTimeout(loadWallpaperFromCache, 50);
		return;
	}

	fs.readdir(WALLPAPER_VFS_DIR, (err, names) => {
		const candidates = [];
		if (!err && names && names.length) {
			names.forEach(name => {
				if (isWallpaperFileName(name)) candidates.push(`${WALLPAPER_VFS_DIR}/${name}`);
			});
		}
		// Prefer canonical path when present.
		candidates.sort((a, b) => {
			if (a === WALLPAPER_VFS_PATH) return -1;
			if (b === WALLPAPER_VFS_PATH) return 1;
			return a.localeCompare(b);
		});

		function tryNext(index) {
			if (index >= candidates.length) {
				// Migrate legacy data URL (old localStorage / pre-VFS cache) into the VFS.
				const legacy = readLegacyWallpaperDataUrl();
				if (legacy && window.desktopManager) {
					window.desktopManager.applyWallpaperImage(legacy);
					saveWallpaperToCache(null, legacy);
					return;
				}
				// Also migrate legacy IndexedDB if present (best effort).
				migrateLegacyIndexedDbWallpaper();
				return;
			}
			const path = candidates[index];
			fs.read(path, (readErr, data) => {
				if (!readErr && typeof data === "string" && data && window.desktopManager) {
					window.desktopManager.applyWallpaperImage(data);
					return;
				}
				tryNext(index + 1);
			});
		}

		tryNext(0);
	});
}

function migrateLegacyIndexedDbWallpaper() {
	if (typeof indexedDB === "undefined" || window.location.protocol === "file:") return;
	try {
		const request = indexedDB.open("LVOSWallpaperDB", 1);
		request.onerror = () => {};
		request.onsuccess = () => {
			const db = request.result;
			try {
				const store = db.transaction(["wallpapers"], "readonly").objectStore("wallpapers");
				const getReq = store.get("current");
				getReq.onsuccess = () => {
					const result = getReq.result;
					if (result && result.blob && window.desktopManager && !hasRegisteredWallpaperSelection()) {
						const reader = new FileReader();
						reader.onload = e => {
							const dataUrl = e && e.target ? e.target.result : null;
							if (typeof dataUrl === "string" && dataUrl) {
								window.desktopManager.applyWallpaperImage(dataUrl);
								saveWallpaperToCache(result.blob, dataUrl);
							}
						};
						reader.readAsDataURL(result.blob);
					} else {
						try { db.close(); } catch (ex) {}
					}
				};
				getReq.onerror = () => { try { db.close(); } catch (ex) {} };
			} catch (ex) {
				try { db.close(); } catch (ex2) {}
			}
		};
	} catch (ex) {}
}

/**
 * Handle dropped files and apply image files as wallpaper.
 * @param {DragEvent} ev
 */
function handleWallpaperDrop(ev, folder) {
    ev.preventDefault();
    ev.stopPropagation();
    setDesktopDragOpacity("");


    if (!ev.dataTransfer || !ev.dataTransfer.files) return;

    const files = ev.dataTransfer.files;
    var folder = arguments.length > 1 ? arguments[1] : null;
    if (!folder) folder = document.getElementById("desktop-folder") || document.body;
    for (let i = 0; i < files.length; i++) {
        Helpers.addDesktopFile(files[i], ev.clientX + i * 24, ev.clientY + i * 24, undefined, undefined, folder);
    }

    for (const file of files) {
        // Only process image files
        if (!file.type || !file.type.match(/^image\//)) continue;

        const reader = new FileReader();
        reader.onload = e => {
            if (!e.target) return;
            const dataUrl = e.target.result;
			if (!(typeof dataUrl === "string")) return;

            try {
                if (window.desktopManager) {
                    window.desktopManager.applyWallpaperImage(dataUrl);
                    saveWallpaperToCache(file, dataUrl);
                }
            } catch (ex) {}
        };
        reader.readAsDataURL(file);
        break; // Only use the first image
    }
}

window.ondrop = document.ondrop = handleWallpaperDrop;

// Load cached wallpaper on initialization
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadWallpaperFromCache, false);
} else {
    loadWallpaperFromCache();
}

let jebNumber = 0;

window.addEventListener("keydown", function(event) {
	if (event.key === "Shift" || event.keyCode === 16) {
		document.body.classList.add("slow-animations");
	}

	console.log(event.key)

	if (event.key === "j" && jebNumber === 0) {
		jebNumber++;
	} else if (event.key === "e" && jebNumber === 1) {
		jebNumber++;
	} else if (event.key === "b" && jebNumber === 2) {
		setTheme("jeb");
	}

	if (event.ctrlKey) switch (event.key) {
		case "ArrowLeft": this.desktopManager.desktopIndex--;
		case "ArrowRight": this.desktopManager.desktopIndex++;
	}
}, false);

window.addEventListener("keyup", event => {
  if (event.key === "Shift" || event.keyCode === 16) {
    document.body.classList.remove("slow-animations");
  }
}, false);

var wallpaper = DesktopManager.getWallpaper();
if (wallpaper) {
	wallpaper.ondragover = ev => { ev.preventDefault(); };
	wallpaper.ondrop = ev => { ev.preventDefault(); };
}

const vv = window.visualViewport;

if (vv) {
	const v = vv;
	const updateZoomClass = () => {
	  if (!document.body) return;
	  document.body.classList.toggle('zoomed', v.scale > 1.01);
	};

	v.addEventListener('resize', updateZoomClass);
	if (document.body) updateZoomClass();
	else window.addEventListener('DOMContentLoaded', updateZoomClass, { once: true });
}
