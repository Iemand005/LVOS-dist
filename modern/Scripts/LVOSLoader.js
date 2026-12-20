/** @class */
function Loader() { }

/**
 * @param {Document | HTMLScriptElement} target
 * @param {string} modernEvent
 * @param {(this: any, ev?: Event) => any} fn
 */
Loader._onEventReady = (target, modernEvent, fn) => {
	let done = false;

	/** @param {Event} [ev] */
	function finish(ev) {
		if (!done) {
			done = true;
			fn.call(target, ev);
		}
	}

	if (target.readyState === "complete")
		return finish();

	if (target.addEventListener) target.addEventListener(modernEvent, finish, false);
	else if (target.attachEvent) target.attachEvent("onreadystatechange", () => {
		if (target.readyState === "complete" || (target !== document && target.readyState === "loaded"))
			finish(window.event);
	});
};

/** @param {() => void} fn */
Loader.onReady = fn => {
	if (document.readyState === "interactive" && !document.attachEvent)
		return fn();
	Loader._onEventReady(document, "DOMContentLoaded", fn);
};

/** @param {string} url */
Loader.loadStyleSheet = url => {
	const head = document.head || document.getElementsByTagName("head")[0] || document.documentElement;
	const link = document.createElement("link");
	link.rel = "stylesheet";
	link.type = "text/css";
	link.href = url;

	head.appendChild(link);
};

/**
 * @param {string} url
 * @param {GlobalEventHandlers["onload"]} [onLoad]
 */
Loader.loadScript = (url, onLoad) => {
	const head = document.head || document.getElementsByTagName("head")[0] || document.documentElement;
	const script = document.createElement("script");
	script.type = "text/javascript";
	script.src = url;
	script.defer = true;

	if (onLoad) Loader._onEventReady(script, "load", onLoad);

	head.appendChild(script);
};

/** @type {(()=>void) | null} */
Loader.onLoad = null;

/** @param {(os: VulpOS)=>void} callback */
Loader.onVulpOS = callback => {
	Loader.onLoad = () => { LVMessenger.get("os", callback); };
};

/**
 * Best-effort: inject legacy polyfills for runtimes that clearly need them.
 * This keeps standalone/legacy app pages working even if they forgot the script tag.
 */
Loader.injectPolyfills = () => {
	const src = (Loader._script && Loader._script.src) || "";
	const dir = src.substring(0, src.lastIndexOf("/") + 1);
	const hasPromise = typeof Promise !== "undefined";
	const hasFetch = typeof fetch !== "undefined";
	if (!hasPromise || !hasFetch) Loader.loadScript(`${dir}LegacyPolyfills.js`);
};

/**
 * @param {Element | null} el
 * @param {string} attrName
 */
function hasAttributeCompat(el, attrName) {
	return el && (typeof el.hasAttribute === "function" ? el.hasAttribute(attrName) : typeof el.getAttribute(attrName) === "string");
}

/** @returns {HTMLScriptElement | null} */
function getCurrentScriptCompat() {
	if (document.currentScript && "src" in document.currentScript)
		return document.currentScript;

	const scripts = document.getElementsByTagName("script");
	for (let i = scripts.length - 1; i >= 0; i--) {
		const script = scripts[i];
		if (!script) return null;
		const src = script.src || "";
		if (src.includes("LVOSLoader.js"))
			return script;
	}
	return null;
}

const loaderScript = getCurrentScriptCompat();
Loader._script = loaderScript;
const hasTheme = hasAttributeCompat(loaderScript, "data-theme");

Loader.onReady(() => {
	if (loaderScript) {
		Loader.injectPolyfills();
		const scriptSrc = loaderScript.src;
		const scriptDir = scriptSrc.substring(0, scriptSrc.lastIndexOf("/") + 1);

		Loader.loadStyleSheet(`${scriptDir}../Styles/general.css`);

		if (hasTheme) {
			console.log("LVOSLoader: data-theme detected!");
			Loader.loadStyleSheet(`${scriptDir}../Styles/themes.css`);
		} else {
			console.log("LVOSLoader: no data-theme attribute.");
		}

		if (typeof LVMessenger !== "undefined") {
			if (Loader.onLoad) Loader.onLoad();
			if (hasTheme) LVMessenger.registerThemeChangeHandler();
		} else {
			Loader.loadScript(`${scriptDir}Messenger.js`, () => {
				console.log("Messenger.js loaded!");

if(Loader.onLoad)			Loader.onLoad();

				if (hasTheme) LVMessenger.registerThemeChangeHandler();
			});
		}

	}
});
