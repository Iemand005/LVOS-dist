
class Launchpad {
    constructor() {
        /** @type {HTMLElement | null} */
        this.element = null;
        this.list = document.createElement("ul");
        this._isMobile = true;
        /** @type {null | ((app: Application)=>void) | null} */
        this.onAppLaunch = null;
        /** @type {HTMLElement | null} */
        this.toggleButton = null;
    }

    /** @param {HTMLElement} element */
    init(element) {
        const closeButton = document.createElement("button");
        const self = this;
        closeButton.onclick = () => { self.close(); };
        closeButton.textContent = "Close";
        element.appendChild(closeButton);

        element.appendChild(this.list);
        this.element = element;
        this.toggleButton = document.getElementById("start-button");
        this._syncToggle();

        const container = document.getElementById("main-frame");
        if (container) mobileFrameManager.init(container);
    }

    _syncToggle() {
        if (!this.toggleButton) return;
        const open = this.isOpen;
        this.toggleButton.classList.toggle("active", open);
        this.toggleButton.setAttribute("aria-expanded", String(open));
    }

    open() {
        if (!this.element) return;
        this.element.classList.add("open");
        this._syncToggle();
    }

    close() {
        if (!this.element) return;
        this.element.classList.remove("open");
        this._syncToggle();
    }

    toggle() {
        if (!this.element) return;
        if (this.isOpen) this.close();
        else this.open();
    }

    get isOpen() { return Boolean(this.element && this.element.classList.contains("open")); }

    /** @param {Application} app */
    _createMobileButton(app) {
        const title = (app && app.title) || "?";
        const openButton = document.createElement("button");
        openButton.appendChild(document.createTextNode(title.charAt(0).toUpperCase()));

        if (app && app.accentColor) openButton.style.background = app.accentColor;

        const iconUrl = app && app.iconUrl;
        if (iconUrl) {
            const icon = document.createElement("img");
            icon.onload = () => {
                openButton.textContent = "";
                openButton.appendChild(icon);
            };
            icon.src = iconUrl;
            icon.alt = `${app.title} Logo`;
            if (app && app.iconPixelated) {
                icon.classList.add("pixelated", "icon-pixelated", "pixelated-icon");
                icon.style.imageRendering = "pixelated";
            }
        }

        return openButton;
    }

    /** @param {Dialog | Application} app */
    addApp(app) {
        const appElement = document.createElement("li");
        let openButton;

        if ("createOpenButton" in app) {
            openButton = app.createOpenButton();
        } else {
            openButton = this._createMobileButton(app);
            openButton.onclick = () => {
                const os = window.os;
                if (os && typeof os.openAppById === "function" && app && app.id) {
                    os.openAppById(app.id);
                    if (launchpad) launchpad.close();
                    return;
                }
                const wm = window.windowManager;
                if (wm && typeof wm.openApp === "function") {
                    wm.openApp(app);
                    if (launchpad) launchpad.close();
                    return;
                }
                if (wm && typeof wm.launchApp === "function") {
                    let dialog = app && app.multiple ? wm.spawnApp(app) : (wm.windows && app && app.id ? wm.windows[app.id] : null);
                    if (!dialog) dialog = wm.launchApp(app);
                    if (dialog && typeof dialog.launch === "function") dialog.launch();
                    if (launchpad) launchpad.close();
                    return;
                }
                mobileFrameManager.open(app);
            };

            const appLabel = document.createElement("label");
            appLabel.textContent = (app && app.title) || "Unknown";
            appElement.appendChild(appLabel);
        }

        appElement.appendChild(openButton);
        this.list.appendChild(appElement);
    }

    get isMobile() { return this._isMobile; }
    set isMobile(value) { this._isMobile = value; }
}

class MobileFrameManager {
    constructor() {
        /** @type {{[id: string]: HTMLIFrameElement}} */
        this._frames = {};
        /** @type {string?} */
        this._activeId = null;
        /** @type {HTMLElement?} */
        this._container = null;
    }

    /** @param {HTMLElement} container */
    init(container) {
        this._container = container;
    }

    /** @param {Application} app */
    open(app) {
        if (!app.id || !app.src || !this._container) return;

        if (this._frames[app.id]) {
            this._showFrame(app.id);
            return;
        }

        const frame = document.createElement("iframe");
        frame.setAttribute("frameborder", "0");
        frame.src = app.src;
        this._frames[app.id] = frame;
        this._container.appendChild(frame);
        this._showFrame(app.id);
    }

    /** @param {string} id */
    _showFrame(id) {
        if (!this._container) return;
        const keys = Object.keys(this._frames);

        for (const key of keys) {
            if (key) {
                const frame = this._frames[key];
                if (frame) frame.style.display = key === id ? "block" : "none";
            }
        }

        this._activeId = id;
        this._container.classList.add("open");
    }

    hide() {
        if (!this._container) return;
        this._container.classList.remove("open");
    }

    goBack() {
        if (!this._activeId) return false;
        const frame = this._frames[this._activeId];
        if (frame && frame.contentWindow) {
            frame.contentWindow.history.back();
            return true;
        }
        return false;
    }

    getActiveFrame() {
        if (!this._activeId) return null;
        return this._frames[this._activeId] || null;
    }

    getActiveId() {
        return this._activeId;
    }
}

var mobileFrameManager = new MobileFrameManager;
window.mobileFrameManager = mobileFrameManager;
