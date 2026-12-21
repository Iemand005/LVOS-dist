// Settings handler
// Lasse Lauwerys © 2024

class SettingsHandler {
    constructor() { // First class declarations, then the functions and as last the initialisation. The defer attribute does give us the ability to call functions before declaration since the file is loaded and parsed, but only gets executed after the DOM and all other files get loaded.
        this.storage = typeof localStorage !== "undefined" && localStorage || (typeof ActiveXStorage !== "undefined" && new ActiveXStorage());
    }

    get(key) {
        if (!this.storage) return null;
        const value = this.storage.getItem(key);
        if (value == null) return null;
        try { return JSON.parse(value); } catch (ex) { return value; }
    }

    set(key, value) { if (this.storage) this.storage.setItem(key, value); }

    /** @param {{[key:string]: boolean}} flags */
    saveFlags(flags) {
        const saved = {};
        for (const flagId in flags) {
            if (!flags.hasOwnProperty(flagId) || flagId.charAt(0) === "_") continue;
            saved[flagId] = flags[flagId];
        }
        this.set("flags", JSON.stringify(saved));
    }

    /** @param {{[key:string]: boolean}} flags */
    restoreFlags(flags) {
        const saved = this.get("flags");
        if (!saved || typeof saved !== "object") return;
        for (const flagId in saved) {
            if (!saved.hasOwnProperty(flagId)) continue;
            if (typeof flags[flagId] === "boolean" && typeof saved[flagId] === "boolean") {
                flags[flagId] = saved[flagId];
            }
        }
    }

    /** @param {{[key:string]: boolean}} flags */
    loadFlags(flags) {
        const handler = this;
        handler.restoreFlags(flags);
        const flagsElement = document.createElement("ul");
        for (const flagId in flags) {
            if (!flags.hasOwnProperty(flagId) || flagId.charAt(0) === "_") continue;
            const flag = flags[flagId];

            switch (typeof flag) {
                case "boolean":
                    const row = document.createElement("li");

                    (currentKey => {
                        const toggle = document.createElement("input");
                        toggle.type = "checkbox";
                        toggle.id = `flag-${flagId}`;
                        toggle.checked = flag || false;

                        toggle.onchange = () => {
                            flags[currentKey] = toggle.checked;
                            handler.saveFlags(flags);
                        };

                        const label = document.createElement("label");
                        label.htmlFor = toggle.id;
                        label.appendChild(document.createTextNode(Helpers.formatCamelCase(flagId)));

                        row.appendChild(toggle);
                        row.appendChild(label);

                        flagsElement.appendChild(row);
                    })(flagId);

                    break;
            }
        }
        const settingsElement = document.getElementById("settings");
        if (settingsElement) settingsElement.appendChild(flagsElement);
    }
}

var settings = new SettingsHandler();


/** The body-level theme classes available in Styles/themes.css. */
const THEMES = ["blur", "default-theme", "flippy", "glass", "gnome", "mac-os", "mica", "modern", "modern-blur", "windows", "windows-10", "windows-11", "windows-95"];

/** Base themes that other themes rely on. */
const BASE_THEMES = {
	"windows-95": "windows",
	"windows-10": "windows",
	"windows-11": "windows",
	"mac-os": "modern"
};

/** Values used when a colour setting has never been changed. */
const DEFAULT_COLOR = "#ff8000";
const DEFAULT_ACCENT_COLOR = "#ff8000";

/** @param {string} theme */
function applyStartButtonIcon(theme) {
	const startButton = document.getElementById("start-button");
	if (!startButton) return;
	if (theme ==="windows-10") {
		const logoIcon = document.createElement("img");
		logoIcon.onload = () => {
			if (startButton){
				startButton.innerText = "";
				startButton.appendChild(logoIcon);
			}
		};
		logoIcon.src = "Assets/Windows-10.svg";
	} else if (startButton.getElementsByTagName("img").length) {
		startButton.innerText = "Start";
	}
}

/** @param {string} theme */
function setThemeOption(theme) {
	const previous = settings.get("theme");
	const blurWasOn = previous === "blur" || previous === "glass" || previous === "modern-blur";
	const previousBase = BASE_THEMES[previous];
	if (previous && previous !== theme) {
		if (THEMES.includes(previous)) DesktopManager.removeTheme(previous);
		if (previous === "glass") DesktopManager.removeTheme("blur");
		if (previous === "modern-blur") {
			DesktopManager.removeTheme("blur");
			DesktopManager.removeTheme("modern");
		}
		if (previousBase) DesktopManager.removeTheme(previousBase);
	}
	if (theme && THEMES.includes(theme)) {
		if (theme !== "modern-blur") setTheme(theme);
		if (theme === "glass") setTheme("blur");
		if (theme === "modern-blur") {
			setTheme("modern");
			setTheme("blur");
		}
		if (BASE_THEMES[theme]) setTheme(BASE_THEMES[theme]);
		applyStartButtonIcon(theme);
		settings.set("theme", theme);
	} else {
		DesktopManager.removeTheme("blur");
		DesktopManager.removeTheme("glass");
		settings.set("theme", "");
	}
	if (theme === "blur" || theme === "glass") DesktopManager.removeTheme("modern");
	else if (blurWasOn && theme !== "modern-blur") setTheme("modern");
	if (typeof windowManager !== "undefined" && typeof windowManager.broadcastTheme === "function")
		windowManager.broadcastTheme();
}

/** @param {boolean} enabled */
function toggleColorDebug(enabled) {
	document.body.classList.toggle("color-debug", enabled);
	settings.set("color-debug", enabled);
}

/** @param {boolean} enabled */
function toggleSquircles(enabled) {
	document.body.classList.toggle("squircles", enabled);
	settings.set("squircles", enabled);
}

/** @param {number} size */
function setBorderSize(size) {
	settings.set("borderSize", size);
	if (typeof windowManager !== "undefined" && windowManager.windows) {
		for (const index in windowManager.windows) if (windowManager.windows.hasOwnProperty(index)) windowManager.windows[index].borderSize = size;
	}
}

function hexToRGB(hex) {
	if (typeof hex === "undefined" || !hex) return;
	// var int = parseInt(hex.replace('#', ''), 16);
	const bla = 0;
	return {r: (bla >> 16) & 255, g: (bla >> 8) & 255, b: bla & 255};
}

function isColorDark(color) {
	if (typeof color === "undefined") return;
	const rgb = hexToRGB(color);
	if (!rgb) return false;
	return 0.2126*rgb.r + 0.7152*rgb.g + 0.0722*rgb.b < 128;
}

function setColor(color){
	if (typeof color !== "string" || !color) return;
	settings.set("color", color);
	if (elements.color) elements.color.value = color;

	const isWhite = isColorDark(color);
	if (!("windowManager" in window) || !windowManager || !windowManager.windows) return;
	for (const index in windowManager.windows) if (windowManager.windows.hasOwnProperty(index)) {
		const dialog = windowManager.windows[index];
		if (!dialog || !dialog.target) continue;
		const content = dialog.target.getElementsByTagName("content")[0];
		if (!(content instanceof HTMLElement)) continue;
		content.style.backgroundColor = color;
		content.style.color = isWhite ? "white" : "black";
	}
	if (window.metaThemeColor) window.metaThemeColor.setAttribute("content", color);
}

/** Remove the inline window colours and restore the original theme colour. */
function resetColor() {
	settings.set("color", "");
	if (elements.color) elements.color.value = DEFAULT_COLOR;
	if ("windowManager" in window && windowManager && windowManager.windows) {
		for (const index in windowManager.windows) if (windowManager.windows.hasOwnProperty(index)) {
			const dialog = windowManager.windows[index];
			if (!dialog || !dialog.target) continue;
			const content = dialog.target.getElementsByTagName("content")[0];
			if (content instanceof HTMLElement) {
				content.style.backgroundColor = "";
				content.style.color = "";
			}
		}
	}
	if (window.metaThemeColor) window.metaThemeColor.setAttribute("content", DEFAULT_COLOR);
}

/** @param {string} color */
function setAccentColor(color) {
	if (typeof color !== "string" || !color) return;
	if (elements.accent) elements.accent.value = color;
	settings.set("accentColor", color);
	const isWhite = isColorDark(color);
	const metro = document.getElementById("metro");
	if (metro) {
		metro.style.backgroundColor = color;
		metro.style.color = isWhite ? "white" : "black";
	}
	const charms = document.getElementById("charms");
	if (charms) {
		charms.style.backgroundColor = color;
		charms.style.color = isWhite ? "white" : "black";
	}
}

/** Restore the default accent colour on the taskbar and settings flyout. */
function resetAccentColor() {
	settings.set("accentColor", "");
	if (elements.accent) elements.accent.value = DEFAULT_ACCENT_COLOR;
	["metro", "charms"].forEach(id => {
		const element = document.getElementById(id);
		if (!element) return;
		element.style.backgroundColor = "";
		element.style.color = "";
	});
}

function loadSettings() {
	loadThemeSetting();
	restoreWallpaperSetting();
	setColor(settings.get("color"));
	setAccentColor(settings.get("accentColor"));
}

/** Show the "Select image" button only while the image option is active. */
function updateWallpaperImageButton() {
	if (!elements.wallpaperImageButton || !elements.wallpaperSelect) return;
	elements.wallpaperImageButton.hidden = elements.wallpaperSelect.value !== "image";
}

/** @returns {{value: string, label: string}[]} The wallpapers offered by the charms flyout and Settings app. */
function getWallpaperOptions() {
	const options = [{ value: "", label: "None" }];
	if (typeof appManager !== "undefined" && appManager && typeof appManager.forEachWallpaper === "function") {
		appManager.forEachWallpaper((app, id) => {
			options.push({ value: `registered:${id}`, label: app.title || id });
		});
	}
	options.push({ value: "image", label: "Image\u2026" });
	return options;
}

/** Fill the wallpaper dropdown with the registered wallpapers plus the image option. */
function loadWallpaperOptions() {
	if (!elements.wallpaperSelect) return;
	const current = settings.get("wallpaper") || "";
	elements.wallpaperSelect.innerHTML = "";
	getWallpaperOptions().forEach(option => {
		const optionElement = document.createElement("option");
		optionElement.value = option.value;
		optionElement.textContent = option.label;
		elements.wallpaperSelect.appendChild(optionElement);
	});
	elements.wallpaperSelect.value = current;
	updateWallpaperImageButton();
}

/** Apply the stored wallpaper selection on startup. */
function restoreWallpaperSetting() {
	loadWallpaperOptions();
	const wallpaper = settings.get("wallpaper");
	if (typeof wallpaper !== "string" || !wallpaper) return;
	if (wallpaper === "image") return; // handled by the cached wallpaper loader
	if (wallpaper.indexOf("registered:") === 0 && window.desktopManager &&
		typeof window.desktopManager.applyRegisteredWallpaper === "function") {
		window.desktopManager.applyRegisteredWallpaper(wallpaper.slice("registered:".length));
	}
}

/** @param {string} value */
function setWallpaperOption(value) {
	settings.set("wallpaper", value);
	updateWallpaperImageButton();
	if (value === "image") {
		// Reload the image that was picked before (if any) instead of asking again.
		if (typeof loadWallpaperFromCache === "function") loadWallpaperFromCache();
		return;
	}
	if (value.indexOf("registered:") === 0) {
		const id = value.slice("registered:".length);
		if (window.desktopManager && typeof window.desktopManager.applyRegisteredWallpaper === "function")
			window.desktopManager.applyRegisteredWallpaper(id);
		return;
	}
	if (window.desktopManager) {
		if (typeof window.desktopManager.restoreDefaultWallpaper === "function")
			window.desktopManager.restoreDefaultWallpaper();
		if (typeof window.desktopManager.clearWallpaperCache === "function")
			window.desktopManager.clearWallpaperCache();
	}
}

/** @param {FileList | null} files */
function applyWallpaperFile(files) {
	if (!files || !files.length) return;
	const file = files[0];
	if (typeof file.type !== "string" || !file.type.match(/^image\//)) return;

	const reader = new FileReader();
	reader.onload = e => {
		if (!e.target) return;
		const dataUrl = e.target.result;
		if (typeof dataUrl !== "string" || !window.desktopManager) return;
		window.desktopManager.applyWallpaperImage(dataUrl, undefined, () => {
			console.warn("Failed to apply wallpaper image");
		});
		saveWallpaperToCache(file, dataUrl);
		settings.set("wallpaper", "image");
		notifySettingsChange();
	};
	reader.readAsDataURL(file);
}

/**
 * Cache a data URL as a real Blob in the desktop realm. The Settings app lives
 * in an iframe, so a File from there fails an `instanceof Blob` check here.
 * @param {string} dataUrl
 */
function cacheWallpaperDataUrl(dataUrl) {
	try {
		const comma = dataUrl.indexOf(",");
		if (comma === -1) throw new Error("Invalid data URL");
		const mimeMatch = /^data:([^;,]+)/.exec(dataUrl);
		const mime = mimeMatch ? mimeMatch[1] : "image/png";
		const binary = atob(dataUrl.substring(comma + 1));
		const bytes = new Uint8Array(binary.length);
		for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
		if (typeof saveWallpaperToCache === "function")
			saveWallpaperToCache(new Blob([bytes], { type: mime }), dataUrl);
		else settings.set("wallpaperImage", dataUrl);
	} catch (ex) {
		settings.set("wallpaperImage", dataUrl);
	}
}

/**
 * Apply a wallpaper image picked in the Settings app iframe.
 * @param {string} dataUrl
 */
function applyWallpaperDataUrl(dataUrl) {
	if (typeof dataUrl !== "string" || !dataUrl) return;
	settings.set("wallpaper", "image");
	if (window.desktopManager && typeof window.desktopManager.applyWallpaperImage === "function") {
		window.desktopManager.applyWallpaperImage(dataUrl, undefined, () => {
			console.warn("Failed to apply wallpaper image");
		});
	}
	cacheWallpaperDataUrl(dataUrl);
	updateWallpaperImageButton();
}

function loadThemeSetting() {
	const theme = settings.get("theme");
	if (THEMES.includes(theme)) {
		// Clear any hardcoded/default theme classes on <body> so the stored theme applies cleanly.
		for (let i = 0; i < THEMES.length; i++) document.body.classList.remove(THEMES[i]);
		for (const base in BASE_THEMES) {
			if (BASE_THEMES.hasOwnProperty(base)) document.body.classList.remove(BASE_THEMES[base]);
		}
		if (theme !== "modern-blur") setTheme(theme);
		if (theme === "glass") setTheme("blur");
		if (theme === "modern-blur") {
			setTheme("modern");
			setTheme("blur");
		}
		if (BASE_THEMES[theme]) setTheme(BASE_THEMES[theme]);
		if (theme === "blur" || theme === "glass") removeTheme("modern");
		applyStartButtonIcon(theme);
		if (elements.theme) elements.theme.value = theme;
	}
	const colorDebug = settings.get("color-debug");
	if (typeof colorDebug === "boolean") {
		document.body.classList.toggle("color-debug", colorDebug);
		if (elements.colorDebug) elements.colorDebug.checked = colorDebug;
	}
	const squircles = settings.get("squircles");
	if (typeof squircles === "boolean") {
		document.body.classList.toggle("squircles", squircles);
		if (elements.squircles) elements.squircles.checked = squircles;
	}
}

/** @type {{[key:string]: HTMLElement | null}} */
var elements = {
	color: null,
	accent: null,
	border: null,
	theme: null,
	colorDebug: null,
	squircles: null,
	installAppUrl: null,
	installAppButton: null,
	installAppProxiedButton: null,
	wallpaperSelect: null,
	wallpaperInput: null,
	wallpaperImageButton: null,
	resetColor: null,
	resetAccent: null
};

/**
 * @param {boolean} useProxy
 * @param {string} [url] Provide this when the caller is another frame (the Settings app).
 */
function installAppFromUrl(useProxy, url) {
	if (typeof url !== "string") url = (elements.installAppUrl && elements.installAppUrl.value) || "";
	url = String(url).trim();
	if (!url) return;
	if (typeof appManager !== "undefined") {
		let app;
		if (useProxy) {
			const proxyUrl = "https://browz.netlify.app/browz-set-cookie/";
			app = appManager.createApp(
				proxyUrl + url,
				getSiteName(url),
				`custom.${getDomain(url)}`,
				getFaviconUrl(url)
			);
		} else {
			app = appManager.createApp(url);
		}
		appManager.addApp(app);
		appManager.saveApp(app);
		if (elements.installAppUrl) elements.installAppUrl.value = "";
		return;
	}
	if (typeof windowManager !== "undefined") {
		if (useProxy && typeof windowManager.installAppProxied === "function") {
			windowManager.installAppProxied(url);
		} else if (typeof windowManager.installApp === "function") {
			windowManager.installApp(url);
		}
		if (elements.installAppUrl) elements.installAppUrl.value = "";
	}
}

/** Tell open Settings app windows that a setting changed in the charms flyout (or another frame). */
function notifySettingsChange() {
	if (typeof windowManager === "undefined" || !windowManager || typeof windowManager.forEachWindow !== "function") return;
	const state = SettingsService.getState();
	windowManager.forEachWindow(dialog => {
		if (!dialog || typeof dialog.messageFrame !== "function" || !dialog.application) return;
		if (String(dialog.application.id || "").split("#")[0] === "settings")
			dialog.messageFrame("settings-change", state);
	});
}

/**
 * The settings API handed to app iframes through `os.settings`. Every method
 * runs here, in the desktop document, where the theme classes, colour styles
 * and wallpaper element actually live.
 */
var SettingsService = {
	THEMES,

	/** @returns {{theme: string, colorDebug: boolean, squircles: boolean, color: string, accentColor: string, borderSize: number, wallpaper: string, wallpaperOptions: {value: string, label: string}[]}} */
	getState() {
		const color = settings.get("color");
		const accentColor = settings.get("accentColor");
		const borderSize = Number(settings.get("borderSize"));
		return {
			theme: settings.get("theme") || "",
			colorDebug: settings.get("color-debug") === true,
			squircles: settings.get("squircles") === true,
			color: typeof color === "string" && color ? color : DEFAULT_COLOR,
			accentColor: typeof accentColor === "string" && accentColor ? accentColor : DEFAULT_ACCENT_COLOR,
			borderSize: isFinite(borderSize) ? borderSize : 0,
			wallpaper: settings.get("wallpaper") || "",
			wallpaperOptions: getWallpaperOptions()
		};
	},

	getWallpaperOptions,

	/** @param {string} theme */
	setTheme(theme) {
		setThemeOption(String(theme || ""));
		// broadcastTheme() skips when the desktop document is not focused, which
		// is exactly the case while the user is clicking inside the Settings app.
		const className = document.body.className;
		if (typeof windowManager !== "undefined" && windowManager && typeof windowManager.forEachWindow === "function") {
			windowManager.forEachWindow(dialog => {
				if (dialog && typeof dialog.messageFrame === "function")
					dialog.messageFrame("theme", { className });
			});
		}
		notifySettingsChange();
	},

	/** @param {boolean} enabled */
	toggleColorDebug(enabled) { toggleColorDebug(!!enabled); notifySettingsChange(); },
	/** @param {boolean} enabled */
	toggleSquircles(enabled) { toggleSquircles(!!enabled); notifySettingsChange(); },
	/** @param {string} color */
	setColor(color) { setColor(color); notifySettingsChange(); },
	resetColor() { resetColor(); notifySettingsChange(); },
	/** @param {string} color */
	setAccentColor(color) { setAccentColor(color); notifySettingsChange(); },
	resetAccentColor() { resetAccentColor(); notifySettingsChange(); },
	/** @param {number | string} size */
	setBorderSize(size) { setBorderSize(Number(size) || 0); notifySettingsChange(); },
	/** @param {string} value */
	setWallpaper(value) { setWallpaperOption(String(value || "")); notifySettingsChange(); },
	/** @param {string} dataUrl */
	applyWallpaperDataUrl(dataUrl) { applyWallpaperDataUrl(dataUrl); notifySettingsChange(); },
	/** @param {string} url @param {boolean} [useProxy] */
	installApp(url, useProxy) { installAppFromUrl(!!useProxy, url); }
};

if (typeof VulpOS !== "undefined") VulpOS.prototype.settings = SettingsService;
if (window.os) window.os.settings = SettingsService;

function loadElements() {
	if (typeof flags !== "undefined") settings.loadFlags(flags);

	if (typeof flags === "undefined" || !flags.bootAnimation) {
		const logo = document.getElementById("overlay");
		// DesktopManager.
		// desktopManager.
		if (logo) logo.style.display = "none";
	}

	elements.color = document.getElementById("color");
	elements.accent = document.getElementById("accent");
	elements.border = document.getElementById("border");
	elements.theme = document.getElementById("theme");
	elements.colorDebug = document.getElementById("color-debug");
	elements.squircles = document.getElementById("squircles");
	elements.noBlurFullscreen = document.getElementById("no-blur-fullscreen");
	elements.installAppUrl = document.getElementById("install-app-url");
	elements.installAppButton = document.getElementById("install-app-button");
	elements.installAppProxiedButton = document.getElementById("install-app-proxied-button");
	elements.wallpaperSelect = document.getElementById("wallpaper-select");
	elements.wallpaperInput = document.getElementById("wallpaper-input");
	elements.wallpaperImageButton = document.getElementById("wallpaper-image-button");
	elements.resetColor = document.getElementById("resetcolor");
	elements.resetAccent = document.getElementById("resetaccent");

	const applist = document.getElementById("applist");
	const charmsButton = (typeof UI !== "undefined" && UI.mountSettingsButton)
		? UI.mountSettingsButton(applist)
		: (applist ? applist.appendChild(document.createElement("button")) : document.createElement("button"));

	if (charmsButton && !charmsButton.textContent) charmsButton.textContent = "Settings";
	if (charmsButton) charmsButton.onclick = () => { DesktopManager.toggleCharms(); };

	if (elements.border) elements.border.oninput = elements.border.onchange = function () { SettingsService.setBorderSize(this.value); };
	if (elements.accent) elements.accent.oninput = elements.accent.onchange = function () { SettingsService.setAccentColor(this.value); };
	if (elements.color) elements.color.oninput = elements.color.onchange = function () { SettingsService.setColor(this.value); };
	if (elements.theme) elements.theme.onchange = function () { SettingsService.setTheme(this.value); };
	if (elements.colorDebug) elements.colorDebug.onchange = function () { SettingsService.toggleColorDebug(this.checked); };
	if (elements.squircles) elements.squircles.onchange = function () { SettingsService.toggleSquircles(this.checked); };
	if (elements.resetColor) elements.resetColor.onclick = () => { SettingsService.resetColor(); };
	if (elements.resetAccent) elements.resetAccent.onclick = () => { SettingsService.resetAccentColor(); };
	if (elements.installAppButton) elements.installAppButton.onclick = () => { installAppFromUrl(false); };
	if (elements.installAppProxiedButton) elements.installAppProxiedButton.onclick = () => { installAppFromUrl(true); };
	if (elements.wallpaperSelect) elements.wallpaperSelect.onchange = function () { SettingsService.setWallpaper(this.value); };
	if (elements.wallpaperInput) elements.wallpaperInput.onchange = function () { applyWallpaperFile(this.files); };
	if (elements.wallpaperImageButton) elements.wallpaperImageButton.onclick = () => { if (elements.wallpaperInput) elements.wallpaperInput.click(); };
	if (elements.installAppUrl && elements.installAppUrl.form) {
		elements.installAppUrl.form.addEventListener("submit", event => {
			event.preventDefault();
			installAppFromUrl(false);
		}, false);
	}


}

addEventListener("load", () => {
	loadElements();
	loadSettings();
}, false);

/**
 * @param {*} object
 * @param {string} [fileName]
 */
function downloadObject(object, fileName) {
	const uri = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(object))}`;

	const a = document.createElement("a");
	a.setAttribute("href", uri);
	a.setAttribute("download", fileName || "öbject" + ".json");

	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
}

function downloadSettings() {
	downloadObject(localStorage);
}