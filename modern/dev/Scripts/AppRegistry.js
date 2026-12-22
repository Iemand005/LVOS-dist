/* AppRegistry - Lightweight app registry for VulpOS and VulpOS Mobile.
   Provides app registration, iteration, and persistence
   without the full WindowManager/Dialog desktop scaffolding.

   Save and load are intentionally separate from adding:
	 addApp(app)  - adds to registry only, no localStorage
	 saveApp(app) - persists one app to localStorage only
	 loadApps()   - loads from localStorage into registry only
*/

let canSave = true;
let hasLocalStorage = false;

var isLocal = location.protocol === "file:" || location.hostname === "localhost";

try {
	hasLocalStorage = typeof localStorage !== "undefined";
} catch (ex) {
	hasLocalStorage = false;
}

if (!hasLocalStorage) canSave = false;

/** @param {string} url */
function getSiteName(url) {
	const domain = Helpers.getDomain(url);
	if (!domain) return "";
	const parts = domain.split(".");
	/** @type {string} */
	const name = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
	return name.charAt(0).toUpperCase() + name.slice(1);
}

/** @param {*} exception */
function handleStorageException(exception) {
	console.error(exception);
	console.warn("A problem occurred, app state saving has been disabled for this session.");
	canSave = false;
}

class AppManager {
    constructor() {
        /** @type {{[id:string]: Application}} */
        this._apps = {};
        /** @type {{[id:string]: Application}} */
        this._wallpapers = {};
        /** @type {Application | null} */
        this._wallpaper = null;
        this._fileTypes = {};
    }

    registerFileType(extension, appId) {
        const key = normalizeFileExtension(extension);
        if (key && appId) this._fileTypes[key] = appId;
    }

    getAppForFileType(extension) {
        const key = normalizeFileExtension(extension);
        return key ? (this._fileTypes[key] || null) : null;
    }

    get fileTypes() { return this._fileTypes; }

    /** @param {Application} app */
    addApp(app) {
        if (!app || typeof app !== "object") return;
        if (!app.id) app.id = app.title || "unknown";
        this._apps[app.id] = app;
        if (app.fileTypes instanceof Array) app.fileTypes.forEach(function(extension) {
            this.registerFileType(extension, app.id);
        }, this);
        if (app.wallpaper)  {
            this._wallpapers[app.id] = app;
            if (!this._wallpaper) this._wallpaper = app;
        }
    }

    /**
    //  * @param {arguments: any[]}
     */
    addApps(...args) {
        for (let i = 0; i < args.length; i++)
            if (args[i] instanceof Array) args[i].forEach(this.addApp, this);
    }

    /** @param {string} id */
    getApp(id) {
        if (!id) return null;
        return this._apps[id] || null;
    }

    /** @param {string} id */
    removeApp(id) {
        if (!id) return;
        delete this._apps[id];

        this._fileTypes = {};
        this.forEachApp(function(app) {
            if (!(app.fileTypes instanceof Array)) return;
            app.fileTypes.forEach(function(extension) { this.registerFileType(extension, app.id); }, this);
        }, this);
    }

    /** @param {{[id:string]: Application}} map @param {(app: Application, id: string)=>void} callback */
    _forEach(map, callback) {
        if (typeof callback !== "function") return;
        for (const id in map)
            if (map.hasOwnProperty(id) && map[id]) callback(map[id], id);
    }

    /** @param {(app: Application, id: string)=>void} callback */
    forEachApp(callback) {
        this._forEach(this._apps, callback);
    }

    /** @param {(app: Application, id: string)=>void} callback */
    forEachWallpaper(callback) {
        this._forEach(this._wallpapers, callback);
    }

    get apps() { return this._apps; }

    /* --- Persistence (localStorage) --- */

    get installedApps() {
		if (!hasLocalStorage) return [];
		try {
			const string = localStorage.getItem("installedApps");
			if (string === null) return [];
			const apps = JSON.parse(string);
			return apps instanceof Array ? apps : [];
		} catch (exception) {
			if (exception instanceof Error) console.error(exception.message);
			return [];
		}
	}

    /** @param {Application} app */
    saveApp(app) {
        if (!canSave || !hasLocalStorage) return;
        if (!app || typeof app !== "object" || !app.id) return;
        try {
            const apps = this.installedApps;
            if (apps.some(existing => existing.id === app.id)) return;
            apps.push(app);
            localStorage.setItem("installedApps", JSON.stringify(apps));
        } catch (exception) {
            handleStorageException(exception);
        }
    }

    loadApps() {
        if (!canSave || !hasLocalStorage) return;
        const self = this;
        try {
            this.installedApps.forEach(app => {
                if (app && app.src) self.addApp(app);
            });
        } catch (exception) {
            handleStorageException(exception);
        }
    }

    /**
     * @param {string} url
     * @param {string} title
     * @param {string} id
     * @param {string} [iconUrl]
     * @param {boolean} [iconPixelated]
     */
    createApp(url, title, id, iconUrl, iconPixelated) {
        /** @type {Application} */
        const app = {
            src: url,
            id: id || `custom.${Helpers.getDomain(url)}`,
            title: title || getSiteName(url)
        };
        if (iconUrl) app.iconUrl = iconUrl;
        if (iconPixelated) app.iconPixelated = !!iconPixelated;
        return app;
    }

    /** @param {string} id */
    setWallpaper(id) {
        // Use the frame that lives in the main (first) wallpaper container; other
        // views keep their own frames with the same id.
        const wallpaper = document.getElementById("wallpaper");
        let wallpaperFrame = wallpaper && wallpaper.querySelector ? wallpaper.querySelector("iframe") : null;
        if (!(wallpaperFrame instanceof HTMLIFrameElement)) wallpaperFrame = document.getElementById("wallpaper-frame");
        if (!(wallpaperFrame instanceof HTMLIFrameElement)) return;

        const app = this.getApp(id);
        if (!app) return;

        wallpaperFrame.onerror = () => {
            if (app && app.distSrc) wallpaperFrame.src = app.distSrc;
        };

        wallpaperFrame.src = isLocal ? app.src : app.distSrc || app.src;
    }

    /**
     * @param {string} id
     * @param {HTMLIFrameElement} frame
     * @param {(url: string | null)=>void} [onLoad]
     */
    openAppInIFrame(id, frame, onLoad) {
        let timeout = -1;
        /** @type {string | null} */
        let src = null;

        frame.onload = () => {
            clearTimeout(timeout);
            if (onLoad) onLoad(src);
        };

        const application = this.getApp(id);
        if (!application) return;

        const baseUrls = [application.src, application.distSrc];

        if (!isLocal) baseUrls.reverse();

        const fallbackUrls = baseUrls.concat(application.altUrls);

        let index = 0;

        function tryNext() {
            const url = fallbackUrls[index++];
            if (index >= fallbackUrls.length || !frame || !url) return;

            frame.src = url;
            src = url;

            clearTimeout(timeout);
            timeout = setTimeout(tryNext, 3000);
        }

        frame.addEventListener("error", tryNext);

        tryNext();
    }

    reloadWallpaper() {
        if (this._wallpaper) this.setWallpaper(this._wallpaper.id)
    }
}

/* --- Registry (no persistence) --- */

function normalizeFileExtension(extension) {
	return String(extension || "").replace(/^\./, "").toLowerCase();
}

var appManager = new AppManager;
window.appManager = appManager;
