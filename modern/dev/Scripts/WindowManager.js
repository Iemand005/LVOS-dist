/*\
   \________
   / ______/\                                               \\
  / /     /\ \    LWM (Lasse's Window Manager)               \\
 /_/_____/  \ \   Targeting: ES5 (with custom ES6 extensions) \\
 \ \     \  / /   Copyright: Lasse Lauwerys © 2023 - 2026     //
  \ \_____\/ /    Created: 17/12/2023                        //
   \_______\/                                               //
   /
\*/

let useTransform = true;
let useScale = false;

var isLocal = location.protocol === "file:" || location.hostname === "localhost";
let allowUpdateRateLimit = false;
const defaultWindowWidth = 640;
const defaultWindowHeight = 480;

if (!capabilities.supportsTransform) useTransform = false;
if (document.documentMode && document.documentMode < 9) allowUpdateRateLimit = false;
if (document.documentMode && document.documentMode < 8) useScale = true;

/** @satisfies {Record<string, boolean>} */
var flags = (() => {
	let _noBlurFullscreen = true;
	let _useTransform = useTransform;
	let _useScale = useScale;
	let _compositorResize = true;
	let _useViewTransitionMaximize = true;
	let _preserveMaximizeAspect = false;
	let _exposeAndDesktops = true;
	let _enableExtensions = true;

	/** @param {boolean} value */
	function setCompositorResize(value) {
		document.body.classList.toggle("compositor-animations", !!value);
		if (value) _useViewTransitionMaximize = false;
		_compositorResize = value;
	}

	return {
		/** @type {boolean} */ 	aeroSnap: true,
		/** @type {boolean} */ 	updateRateLimit: allowUpdateRateLimit,
		/** @type {boolean} */ 	useDragOverlay: true,
		/** @type {boolean} */ 	broadcastWindowMoves: !document.documentMode,
		/** @type {boolean} */ 	useAnimations: true,
		/** @type {boolean} */ 	ieDropCompatibleMode: true,
		/** @type {boolean} */ 	bootAnimation: true,
		/** @type {boolean} */ 	verboseLogs: false,
		/** @type {boolean} */ 	loadDialogs: false,
		/** @type {boolean} */ 	desktopButtons: true,

		get noBlurFullscreen() { return _noBlurFullscreen || false; },
		set noBlurFullscreen(value) {
			_noBlurFullscreen = !!value;
			updateFullscreenBlurState();
		},

		get useTransform() { return _useTransform || false; },
		set useTransform(value) {
			_useTransform = value;
			windowManager.forEachWindow(dialog => { dialog.useTransform = value; });
		},

		get useScale() { return _useScale || false; },
		set useScale(value) {
			_useScale = value;
			windowManager.forEachWindow(dialog => { dialog.useScale = value; });
		},

		get compositorResize() { return _compositorResize || false; },
		set compositorResize(value) {
			setCompositorResize(value);
		},

		get useViewTransitionMaximize() { return _useViewTransitionMaximize || false; },
		set useViewTransitionMaximize(value) {
			if (value) setCompositorResize(false);
			_useViewTransitionMaximize = value;
		},

		get preserveMaximizeAspect() { return _preserveMaximizeAspect || false; },
		set preserveMaximizeAspect(value) {
			document.body.classList.toggle("preserve-aspect", !!value);
			_preserveMaximizeAspect = value;
		},

		get exposeAndDesktops() { return _exposeAndDesktops || false; },
		set exposeAndDesktops(value) {
			_exposeAndDesktops = value;
			if (window.desktopManager && typeof window.desktopManager.setExposéEnabled === "function")
				window.desktopManager.setExposéEnabled(value);
		},

		get enableExtensions() { return _enableExtensions || false; },
		set enableExtensions(value) {
			_enableExtensions = value;
			window.windowManager.extensions.forEach(ext => {
				window.windowManager.toggleExtensionEnabled(ext, value);
			});
		}
	};
})();

//#region Window Manager

/** @class */
class WindowManager {
    constructor() {
        /** @type {DialogMap} @const */
        this._windows = {};
        /** @type {DesktopState | null} */
        this._windowStates = null;
        /** @type {Record<string, boolean> | null} */
        this._extensionStates = null;
        this._extensionLoadHookAdded = false;
        this._isWindowUpdatesEnabled = false;
        this.isDragging = false;
        this.dragAction = new DragAction;
        /** @type {number} */
        this.snapFullThreshold = 30;
        /** @type {number} */
        this.snapSideThreshold = 30;
        /** @type {number} */
        this.heightSnapReleaseThreshold = 10;
        /** @type {number} */
        this.snapGapWidth = 0.5;
        /** @type {boolean} */ this.snapInsertGaps = true;
        /** @type {"" | SnapType} */
        this._snapZone = "";
        /** @type {Coord} */
        this.pointerPosition = { x: 0, y: 0 };
        /** @type {boolean} */
        this._heightSnapReleased = false;
        /** @type {Dialog | null} */
        this.activeDialog = null;
        this.topZ = 100;
        this.loaded = false;
        this.canSave = true;
        /** @type {number} Counter of active state restores that must not write state back. */
        this._suspendSave = 0;

        try {
            const hasLocalStorage = typeof localStorage !== "undefined";
            if (!hasLocalStorage) this.canSave  = false;
        } catch(ex) { console.warn("Local storage access denied.", ex); }

        this.ticking = false;
        /** @type {PointerEvent | MouseEvent | null} Newest drag event waiting for the next frame. */
        this._pendingDragEvent = null;
        this.flipped = false;
        /** @type {Dialog | null} */
        this.focusedDialog = null;
        /** @type {boolean} Set while applying a broadcast from another tab, so applying it never re-broadcasts (echo loop prevention). */
        this.synchronizing = false;

        this.channel = "BroadcastChannel" in window && new BroadcastChannel("lvos") || null;

        if (this.channel) this.channel.onmessage = ev => {
            let data = ev.data;
            if (typeof data === "string") try { data = JSON.parse(data); } catch (ex) { return console.warn(ex); }
            if (!data || typeof data !== "object" || typeof data.type !== "string") return;
            windowManager.handleBroadcast(data.type, data.data, data.id);
        };

        /** @type {WindowManager} */
        const self = this;
        this.resizeHandler = () => {
            WindowManager.updateWindowRect();
            self.forEachWindow(window => { window.update(); });
        };

        /** @param {PointerEvent | MouseEvent} event */
        this.windowDragEvent = event => {
            try {
                if (event && !event.which && !event.button && event.buttons === 0 && self.isDragging)
                    return  self.disableDialogDrag();
                Helpers.cancelDomEvent(event);

                const isTouch = "pointerType" in event && event.pointerType === "touch";
                self.setPointerPosition(event.clientX, event.clientY);

                if (flags.updateRateLimit) {
                    self._pendingDragEvent = event;
                    if (self.ticking) return;
                    self.ticking = true;
                    window.requestAnimationFrame(() => {
                        const pending = self._pendingDragEvent;
                        self._pendingDragEvent = null;
                        self.ticking = false;
                        if (!pending) return;
                        const touch = "pointerType" in pending && pending.pointerType === "touch";
                        windowManager.handleWindowDrag(pending.clientX, pending.clientY, touch);
                    });
                } else windowManager.handleWindowDrag(event.clientX, event.clientY, isTouch);
            } catch (ex) { console.warn(ex); }
        };

        /** @type {Map<Element, WindowGroup>} */
        this.snapGroups = new Map();
        /** @type {Extension[]} */
        this.extensions = [];
    }

    get windows() { return this._windows; }

    get windowStates() {
		if (!this._windowStates) this._loadStates();
		return this._windowStates;
	}

    _loadStates() {
        try {
            const wState = localStorage.getItem("windowState");
            if (wState !== null) this._windowStates = JSON.parse(wState);
            const exState = localStorage.getItem("extensionState");
            if (exState !== null) this._extensionStates = JSON.parse(exState);
        } catch (ex) { console.warn(ex); }
    }

    get extensionStates() {
		if (!this._extensionStates) this._loadStates();
		return this._extensionStates;
	}

    get state() {
		/** @type {DesktopState} */
		const state = {};
		windowManager.forEachWindow((window, id) => { state[id] = window.getState(); });
		return state;
	}

    get isWindowUpdatesEnabled() { return this._isWindowUpdatesEnabled; }

    set isWindowUpdatesEnabled(value) {
		if (value) window.addEventListener("resize", this.resizeHandler, false);
		else window.removeEventListener("resize", this.resizeHandler, false);
		this._isWindowUpdatesEnabled = value;
	}

    /** @param {number} topZ */
    setTopZ(topZ) { this.topZ = topZ; }

    saveState() {
        if (!this.loaded || this._suspendSave || window.top !== window.self) return;
        if (!this.canSave || !("localStorage" in window)) return;

        try {
            const state = Object.assign({}, this.windowStates, this.state);
            this._windowStates = state;
            localStorage.setItem("windowState", JSON.stringify(state));
        } catch (exception) {
            handleStorageException(exception);
        }
    }

    /** @param {Dialog} [dialog] */
    loadState(dialog) {
        // TODO: cache per-dialog state in memory on creation and restore from there instead of re-parsing localStorage each call
        if (!this.canSave || !("localStorage" in window)) return;
        try {
            this._suspendSave++;
            try {
                const windowStates = this.windowStates;
                this.loaded = true;
                if (!windowStates) return;
                if (dialog && dialog.id) {
                    var state = windowStates[dialog.id];
                    if (state) dialog.loadState(state);
                    this.updateTopZ(dialog.z);
                } else {
                    for (const id in windowStates) if (windowStates.hasOwnProperty(id)) try {
                        const d = this.windows[id];
                        var state = windowStates[id];
                        if (state)
                            if (d) d.loadState(state);
                            else if (state.open) {
                                const app = appManager.getApp(id);
                                if (app) {
                                    const d2 = windowManager.launchApp(app);
                                    if (d2) d2.loadState(state);
                                }
                            }
                    } catch (ex) { console.warn(ex); }
                    this.updateTopZ();
                }
            } finally { this._suspendSave--; }
        } catch (exception) { handleStorageException(exception); }
    }

    saveExtensionStates() {
        if (!this.canSave || !("localStorage" in window)) return;
        try {
            const states = this.extensionStates || {};
            this.extensions.forEach(ext => { states[ext.id] = ext.enabled === true; });
            this._extensionStates = states;
            localStorage.setItem("extensionState", JSON.stringify(states));
        } catch (exception) { handleStorageException(exception); }
    }

    restoreExtensionStates() {
        const states = this.extensionStates;
        if (!states) return;
        const self = this;
        this.extensions.forEach(ext => { if (states && typeof states[ext.id] === "boolean") self.toggleExtensionEnabled(ext, states[ext.id]); });
    }

    /**
     * @template [T=WindowManager]
     * @this {WindowManager}
     * @param {WindowCallback<T>} callback
     * @param {T} [thisArg]
     * @returns {void}
     */
    forEachWindow(callback, thisArg) {
        const context = thisArg || this;
        for (const id in this.windows) if (this.windows.hasOwnProperty(id)) {
            const dialog = this.windows[id];
            if (dialog && callback.call(/** @type {T} */(context), dialog, id)) break;
        }
    }

    synchronizeStates() { this.forEachWindow(dialog => { dialog.reportState(); }); }

    /**
     * @param {HTMLElement} element
     * @returns {Application}
     */
    createAppFromElement(element) { return { id: element.id, exists: true }; }

    /** @param {Application} application */
    loadApp(application) {
        try {
            appManager.addApp(application);
            if (flags.desktopButtons) addLaunchButton(createLaunchButton(application));
            if (flags.loadDialogs)
                return this.launchApp(application);
        } catch(ex) { console.warn("App load failed", ex); return null; }
    }

    /** @param {Application} application */
    launchApp(application) {
        try {
            return this._windows[application.id] = new Dialog(application);
        } catch(ex) { console.warn("App launch failed", ex); return null; }
    }

    /**
     * Activate an application: launch a new window, restore a closed one, or
     * bring an already open window to the front.
     * @param {Application} application
     * @returns {Dialog | null}
     */
    openApp(application) {
        const multiple = application.multiple;
        const existing = !multiple && this.windows[application.id];
        const dialog = multiple ? this.spawnApp(application) : existing || this.launchApp(application);
        if (!dialog) return null;
        if (!multiple && !existing) this.loadState(dialog);

        if (dialog.isOpen && dialog._stateOpen !== false) {
            dialog.activate();
            dialog.setZ();
        } else dialog.launch();
        return dialog;
    }

    /** @param {Application} application */
    spawnApp(application) {
        if (!application || !application.id) return null;

        let id = application.id;
        let n = 1;
        while (this._windows[id]) id = `${application.id}#${++n}`;

        return this.launchApp(Object.assign({}, application, { id }));
    }

    /**
     * @param {string} url
     * @param {string} [title]
     * @param {string} [id]
     * @param {string} [iconUrl]
     * @param {boolean} [iconPixelated]
     */
    installApp(url, title, id, iconUrl, iconPixelated) {
        /** @type {Application} */
        const application = { src: url, id: id || `custom.${Helpers.getDomain(url)}`, title: title || Helpers.getSiteName(url) || "unkle" };
        if (iconUrl) application.iconUrl = iconUrl;
        if (iconPixelated) application.iconPixelated = !!iconPixelated;
        this.loadApp(application);
        if (!this.windows[application.id]) this.launchApp(application);
        this.saveInstalledApp(application);
    }

    get installedApps() {
		if (typeof localStorage === "undefined") return [];
		try {
			const string = localStorage.getItem("installedApps");
			if (!string) return [];
			const apps = JSON.parse(string);
			return apps instanceof Array ? apps : [];
		} catch (ex) { console.warn(ex); return []; }
	}

    /** @param {Application} application */
    saveInstalledApp(application) {
        if (!this.canSave || typeof localStorage === "undefined") return;
        try {
            const apps = this.installedApps;
            if (apps.some(app => app.id === application.id)) return;
            apps.push(application);
            localStorage.setItem("installedApps", JSON.stringify(apps));
        } catch (exception) {
            handleStorageException(exception);
        }
    }

    loadInstalledApps() {
        if (!this.canSave || typeof localStorage === "undefined") return;
        try { this.installedApps.forEach(function(app) { if (app && app.src) this.loadApp(app); }, this); }
        catch (exception) { handleStorageException(exception); }
    }

    /**
     * @param {string} url
     * @param {string} [proxyUrl]
     */
    installAppProxied(url, proxyUrl) {
        this.installApp((proxyUrl || (proxyUrl = "https://browz.netlify.app/browz-set-cookie/")) + url, Helpers.getSiteName(url) || "unkle", `custom.${Helpers.getDomain(url)}`, Helpers.getFaviconUrl(url));
    }

    /**
     * @param {Application} application
     * @param {number} x Pointer position when the drag was dropped, in pixels.
     * @param {number} y Pointer position when the drag was dropped, in pixels.
     * @param {Coord} [offset] Pointer position relative to the window centre when the drag started.
     * @param {Partial<DialogState>} [state] The saved state that was dragged with the window.
     */
    dropApplication(application, x, y, offset, state) {
        let dialog;
        if (application.multiple) dialog = this.spawnApp(application);
        else {
            if (!this.windows[application.id]) this.loadApp(application);
            if (!this.windows[application.id]) this.launchApp(application);
            dialog = this.windows[application.id];
        }
        if (!dialog) return null;

        dialog.target.classList.remove("animating");

        // Restore the dragged state (size and other properties) first, without letting
        // its saved position win: the window is then placed under the cursor below.
        dialog.loadState(state || { x: dialog.x, y: dialog.y });
        dialog.launch();
        dialog.setZ();

        if (typeof x === "number" && typeof y === "number")
            dialog.moveCenterTo(x - (offset ? offset.x : 0), y - (offset ? offset.y : 0), false);

        // If the drop landed on a snap edge, apply the same snap behavior as a drag.
        if (flags.aeroSnap) {
            const section = this.getSnapContainer(dialog);
            const snapZone = this.getSnapZone(x, y, section);
            if (snapZone) this.snapDialog(dialog, snapZone);
        }

        void dialog.target.offsetLeft;

        return dialog;
    }

    /** @param {boolean} enabled */
    toggleDragging(enabled) {
        ClickOffset.toggleDragEventHandler(enabled, this.windowDragEvent, "grabbing");
        this.isDragging = enabled;
    }

    getVisualizerApps() {
        /** @type {Application[]} */
        const apps = [];
        this.forEachWindow(dialog => {
            if (dialog.application.audioVisualizer) apps.push(dialog.application);
        });
        return apps;
    }

    injectApplications(...args) {
        for (let i = 0; i < args.length; i++)
            args[i].forEach(windowManager.loadApp, windowManager);
        windowManager.loadState();
    }

    static updateWindowRect() {
        const rect = WindowManager._windowRect;
        rect.width = window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || (document.body && document.body.clientWidth) || 0;
        rect.height = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || (document.body && document.body.clientHeight) || 0;
        const inset = WindowManager.windowRectInset;
        rect.top = inset.top !== null ? inset.top : -Infinity;
        rect.left = inset.left !== null ? inset.left : -Infinity;
        rect.right = inset.right !== null ? rect.width - inset.right : Infinity;
        rect.bottom = inset.bottom !== null ? rect.height - inset.bottom : Infinity;
    }

    static get windowRect() { return WindowManager._windowRect; }

    /** @param {Dialog} dialog */
    focusDialog(dialog) {
        if (this.focusedDialog !== null && this.focusedDialog.target)
            this.focusedDialog.target.removeAttribute("focus");
        dialog.target.setAttribute("focus", String(true));
        this.focusedDialog = dialog;
    }

    initializeDialogs() {
        const self = this;
        const stop = () => { self.disableDialogDrag(); };
        const event = capabilities.supportsPointer ? "pointerup" : "mouseup";
        if (typeof document !== "undefined") document.addEventListener(event, stop, false);
        if (typeof window !== "undefined") window.addEventListener(event, stop, false);
        // Capture-phase fallback: if something stops bubbling during a drag, still stop it.
        if (typeof window !== "undefined") window.addEventListener(event, stop, true);
        if (capabilities.supportsPointer && typeof document !== "undefined")
            document.addEventListener("pointercancel", stop, false);
        if (capabilities.supportsPointer && typeof window !== "undefined")
            window.addEventListener("pointercancel", stop, false);
        if (capabilities.supportsPointer && typeof window !== "undefined")
            window.addEventListener("pointercancel", stop, true);
        if (!capabilities.supportsPointer && typeof document !== "undefined")
            document.addEventListener("mouseup", stop, false);
        if (!capabilities.supportsPointer && typeof window !== "undefined")
            window.addEventListener("mouseup", stop, false);

        this.dragAction.set(0);
        if (typeof document !== "undefined") {
            const dialogs = document.getElementsByClassName("window");

            for (const element of dialogs) {
                if (Helpers.isElement(element))
                    self.loadApp(self.createAppFromElement(element));
            }
        }
        this.loadState();

    }

    /**
     * @param {MouseEvent | PointerEvent} event
     * @param {Dialog} dialog
     * @param {number} [id]
     */
    windowActivationEvent(event, dialog, id) {
        try {
            let node = event && (event.target || event.srcElement);
            let isInteractive = false;
            while (node && Helpers.isElement(node) && node.nodeType === 1) {
                const tn = (node.tagName || "").toLowerCase();
                if (tn === "input" || tn === "textarea" || tn === "select" || tn === "button" || tn === "a" || tn === "label" || tn === "output") { isInteractive = true; break; }
                if (node.hasAttribute && node.hasAttribute("contenteditable")) { isInteractive = true; break; }
                node = node.parentElement;
            }
            if (isInteractive) { try { dialog.focus(); } catch (ex) { console.warn(ex); } return dialog; }
        } catch (ex) { console.warn(ex); }

        Helpers.cancelDomEvent(event);

        if (window.desktopManager && window.desktopManager.isExposé) {
            const root = document.querySelector("main");
            if (root) {
                const section = dialog.target.closest("#window-section, .window-section");
                let origin = -1;
                if (section) for (let i = 0; i < window.desktopManager.desktops.length; i++) {
                    const d = window.desktopManager.desktops[i];
                    if (d && d.target === section) { origin = i; break; }
                }
                dialog._exposeOrigin = origin >= 0 ? { index: origin, x: dialog.x, y: dialog.y } : null;
                dialog.detachToRootKeepingVisual(root);
            }
        } else dialog.clearExposéVisual();

        if (capabilities.supportsPointer && event && "pointerId" in event && event.target instanceof HTMLElement && typeof event.target.setPointerCapture === "function") try {
            const captureTarget = event.target;
            captureTarget.setPointerCapture(event.pointerId);
            const stopDrag = () => {
                captureTarget.removeEventListener("pointerup", stopDrag, false);
                captureTarget.removeEventListener("pointercancel", stopDrag, false);
                captureTarget.removeEventListener("lostpointercapture", stopDrag, false);
                windowManager.disableDialogDrag();
            };
            captureTarget.addEventListener("pointerup", stopDrag, false);
            captureTarget.addEventListener("pointercancel", stopDrag, false);
            captureTarget.addEventListener("lostpointercapture", stopDrag, false);
        } catch (ex) { console.warn(ex); }
        this.activeDialog = dialog;
        this.isTouchDrag = event && "pointerType" in event && event.pointerType === "touch";
        this.enableDialogDrag();
        this.dragAction.set(id || 0);
        dialog.setClickOffset(event.clientX, event.clientY);
        dialog.stopAnimating();
        dialog.activate();
        this._snapZone = "";
        this._heightSnapReleased = false;
        if (this.isTouchDrag && this.hasExtensionHook("onWindowDragStart"))
            this.notifyExtensions("onWindowDragStart", dialog, this.dragAction.direction, true);
        return dialog;
    }

    /**
     * @param {number} newX
     * @param {number} newY
     * @param {boolean} [isTouch]
     */
    handleWindowDrag(newX, newY, isTouch) {
        if (!this.isDragging) return;
        const dialog = this.activeDialog;
        if (!dialog || !dialog.clickOffset) return;

        if (dialog.maximized) {
            if (!flags.aeroSnap) return;
            const snapSection = this.getSnapContainer(dialog);
            const area = this.snapArea(snapSection);
            dialog.remapClickOffset(0, 0, area.width, area.height);
            dialog.maximized = false;
        } else if (dialog.snapped) {
            const frame = dialog._snapFrame;
            if (frame) dialog.remapClickOffset(frame.x, frame.y, frame.width, frame.height);
            this.unsnapDialog(dialog);
        }

        /** @type {Coord} */
        const difference = { x: newX - dialog.clickOffset.clickPosition.x, y: newY - dialog.clickOffset.clickPosition.y };

        if (dialog.heightSnapped) {
            const gestureDirection = this.dragAction.direction;
            if (gestureDirection === 0) {
                if (difference.y > this.heightSnapReleaseThreshold) dialog.toggleHeightSnapped(false);
            } else if (gestureDirection && this.isVerticalResizeDirection(gestureDirection))
                this.leaveHeightSnappedByResize(dialog);
        }

        const dragScale = typeof dialog._exposeVisualScale === "number" && dialog._exposeVisualScale > 0 ? dialog._exposeVisualScale : 1;
        if (typeof dialog._exposeVisualScale === "number" && !dialog._exposeGrab && dialog.clickOffset && dialog.content) {
            const grabRect = dialog.content.getBoundingClientRect();
            if (grabRect.width) dialog._exposeGrab = {
                x: (dialog.clickOffset.clickPosition.x - grabRect.left) / dragScale,
                y: (dialog.clickOffset.clickPosition.y - grabRect.top) / dragScale
            };
        }
        this.dragAction.execute(dialog, dialog.clickOffset, dragScale === 1 ? difference : { x: difference.x / dragScale, y: difference.y / dragScale });

        this.setPointerPosition(newX, newY);

        const snap = !(window.desktopManager && window.desktopManager.isExposé);
        if (snap) {
            const snapZone = this.getGestureSnapZone(dialog, this.dragAction.direction, newX, newY);
            const previousSnapZone = this._snapZone;
            if (snapZone !== previousSnapZone) {
                this._snapZone = snapZone;
                if (this.hasExtensionHook("onWindowSnapZoneChange"))
                    this.notifyExtensions("onWindowSnapZoneChange", dialog, snapZone, previousSnapZone, !!isTouch, this.dragAction.direction);
            }
            if (this.hasExtensionHook("onWindowDragMove"))
                this.notifyExtensions("onWindowDragMove", dialog, { x: newX, y: newY, isTouch: !!isTouch, direction: this.dragAction.direction, snapZone: this._snapZone, previousSnapZone });
        } else this.updateExposéDragScale(dialog, newX, newY);

        if (dialog.moveEvents && dialog.exchangeDialogMoveEvent) dialog.exchangeDialogMoveEvent(difference);
    }

    /**
     * @param {Dialog} dialog
     * @param {number} x
     * @param {number} y
     */
    updateExposéDragScale(dialog, x, y) {
        const desktopManager = window.desktopManager;
        if (!desktopManager || typeof dialog._exposeVisualScale !== "number" || !dialog.target || !dialog.content) return;
        const content = dialog.content;
        const grab = dialog._exposeGrab;
        if (!grab) return;

        const index = desktopManager.getDesktopIndexAt(x, y);
        let k = 1;
        if (index >= 0) {
            const desktop = desktopManager.desktops[index];
            if (!desktop) return;
            const desktopTarget = desktop.target;
            const area = desktopTarget.getBoundingClientRect();
            if (area.width && desktopTarget.offsetWidth) k = area.width / desktopTarget.offsetWidth;
        }
        if (!k) k = 1;

        const current = dialog._exposeContentScale || 1;
        if (Math.abs(k - current) >= 0.002) {
            dialog._exposeContentScale = k;
            dialog._exposeVisualScale = k;
            content.style.transition = "scale 280ms cubic-bezier(0.44, 0.41, 0, 1)";
            content.style.scale = String(k);
            if (dialog._exposeScaleTimer) clearTimeout(dialog._exposeScaleTimer);
            dialog._exposeScaleTimer = setTimeout(() => {
                dialog._exposeScaleTimer = 0;
                content.style.transition = "";
            }, 300);
        }

        const rendered = content.getBoundingClientRect();
        const targetRect = dialog.target.getBoundingClientRect();
        if (!rendered.width || !targetRect.width) return;
        const renderedScale = dialog._exposeVisualWidth ? rendered.width / dialog._exposeVisualWidth : k;
        if (!renderedScale) return;
        content.style.transform = `translate(${Helpers.toPixels((x - grab.x * renderedScale - targetRect.left) / renderedScale)},${Helpers.toPixels((y - grab.y * renderedScale - targetRect.top) / renderedScale)})`;
    }

    /**
     * @param {number} x Pointer position.
     * @param {number} y Pointer position.
     * @param {HTMLElement | null} [section] The desktop section the gesture belongs to. Its own frame is what the edges are measured against, so a window on any desktop snaps to that desktop's edges rather than the first one's.
     * @returns {"" | "maximize" | "left" | "right"}
     */
    getSnapZone(x, y, section) {
        const area = section || this.getSnapContainer();
        const rect = area ? area.getBoundingClientRect() : null;
        const left = rect ? rect.left : 0;
        const top = rect ? rect.top : 0;
        const right = rect ? rect.right : (left + this.snapArea(area).width);

        const nearLeft = x <= left + this.snapSideThreshold;
        const nearRight = x >= right - this.snapSideThreshold;
        if (nearLeft && nearRight) return (x - left <= right - x) ? "left" : "right";
        if (nearLeft) return "left";
        if (nearRight) return "right";
        if (y <= top + this.snapFullThreshold) return "maximize";

        return "";
    }

    /** @param {number} direction */
    isVerticalResizeDirection(direction) {
        return direction === 1 || direction === 3 || direction === 5 || direction === 6 || direction === 7 || direction === 8;
    }

    /** @param {Dialog} dialog */
    leaveHeightSnappedByResize(dialog) {
        const drawnHeight = this.snapArea(this.getSnapContainer(dialog)).height;
        Helpers.setClass(dialog.target, "height-snapped", false);
        dialog._endSnapTransition();
        this._heightSnapReleased = true;

        dialog._y = 0;
        dialog._height = drawnHeight;
        dialog.updatePosition();
        dialog.updateHeight();

        dialog.clickOffset.height = dialog.height,
        dialog.clickOffset.startX = dialog.x,
        dialog.clickOffset.startY = dialog.y;
    }

    /**
     * @param {Dialog} dialog
     * @param {number} direction The gesture's drag direction, read before it is reset. Only ever unset before a gesture has set one, and an unset direction claims nothing.
     * @param {number} x Pointer position.
     * @param {number} y Pointer position.
     * @returns {"" | SnapType}
     */
    getGestureSnapZone(dialog, direction, x, y) {
        if (!flags.aeroSnap || dialog.heightSnapped || this._heightSnapReleased) return "";

        const section = this.getSnapContainer(dialog);

        if (direction === 1 || direction === 3) {
            const bounds = WindowManager.windowRect;
            const threshold = this.snapFullThreshold;
            const atEdge = direction === 1 ?
                dialog.y <= bounds.top + threshold :
                dialog.y + dialog.height >= this.snapArea(section).height - threshold;
            return atEdge ? "height" : "";
        }

        return direction === 0 ? this.getSnapZone(x, y, section) : "";
    }

    /**
     * @param {Dialog} [dialog]
     * @returns {HTMLElement | null}
     */
    getSnapContainer(dialog) {
        const target = dialog && dialog.target;
        const section = target && target.closest && /** @type {HTMLElement | null} */ (target.closest("#window-section, .window-section"));
        return section || document.getElementById("window-section");
    }

    /**
     * @param {HTMLElement} section
     * @returns {WindowGroup}
     */
    getSnapGroup(section) {
        let group = this.snapGroups.get(section);
        if (!group) this.snapGroups.set(section, group = { windows: [] });
        return group;
    }

    /** @param {HTMLElement | null} [section] */
    snapArea(section) {
        const area = section || this.getSnapContainer();
        return area ? { width: area.clientWidth, height: area.clientWidth } : { width: Helpers.getViewportWidth(),  height: Helpers.getViewportHeight() };
    }

    /**
     * @param {number} x
     * @param {number} y
     */
    setPointerPosition(x, y) {
        this.pointerPosition.x = x, this.pointerPosition.y = y;
    }

    /**
     * @param {Dialog} dialog
     * @param {"" | SnapType} zone
     */
    snapDialog(dialog, zone) {
        if (zone === "height" || zone === "maximize") this.unsnapDialog(dialog);
        if (zone === "height") return dialog.toggleHeightSnapped(true);
        if (zone === "maximize") return dialog.maximize();
        if (zone === "left" || zone === "right") this.tileDialog(dialog, zone);
    }

    /**
     * @param {Dialog} dialog
     * @param {"left" | "right"} side Which end of the group it joins.
     */
    tileDialog(dialog, side) {
        const section = this.getSnapContainer(dialog);
        if (!section) return;
        const group = this.getSnapGroup(section);
        const windows = /** @type {WindowTile[]} */ (group.windows);

        const index = this.findSnapTile(dialog.id, section);
        const tile = index === -1 ? { id: dialog.id, width: 0.5 } : windows[index];

        if (!tile) return;
        if (index !== -1) windows.splice(index, 1);
        if (side === "left") windows.unshift(tile);
        else windows.push(tile);
        if (this.snapInsertGaps) this.fitSnapGaps(section, windows, side);

        this.reflowSnapGroup(section);
        dialog.toggleSnapped(true);
    }

    /**
     * @param {HTMLElement} section The desktop section the group tiles inside.
     * @param {WindowTile[]} tiles
     * @param {"left" | "right"} [side] Which half the lone window is held in. Read from the window's current offset when omitted.
     */
    fitSnapGaps(section, tiles, side) {
        // Remove existing gaps in-place so callers keep the same array reference.
        for (let i = tiles.length - 1; i >= 0; i--) {
            const tile = tiles[i];
            if (tile && tile.gap) tiles.splice(i, 1);
        }

        if (tiles.length !== 1) return;
        const firstTile = tiles[0];
        if (!firstTile || !firstTile.id) return;
        const dialog = this.windows[firstTile.id];
        if (!side && dialog && dialog.target) {
            const rect = dialog.target.getBoundingClientRect();
            const origin = section.getBoundingClientRect();
            side = rect.left - origin.left <= origin.width / 2 ? "left" : "right";
        }

        tiles.splice(side === "right" ? 0 : 1, 0, { gap: true, width: this.snapGapWidth });
    }

    /**
     * @param {string} id
     * @param {HTMLElement} section
     */
    findSnapTile(id, section) {
        return this.getSnapGroup(section).windows.findIndex(dialog => dialog.id === id);
    }

    /** @param {Dialog} dialog */
    unsnapDialog(dialog) {
        const section = this.getSnapContainer(dialog);
        if (!section) return;
        const group = this.getSnapGroup(section);
        const windows = /** @type {WindowTile[]} */ (group.windows);

        const index = this.findSnapTile(dialog.id, section);
        if (index === -1) return;

        /** @type {"left" | "right" | undefined} */
        let survivorSide;
        if (windows.length === 2 && this.snapInsertGaps)
            if (index === 0) survivorSide = "right";
            else if (index === 1) survivorSide = "left";

        windows.splice(index, 1);
        dialog.toggleSnapped(false);

        if (this.snapInsertGaps) this.fitSnapGaps(section, windows, survivorSide);

        this.reflowSnapGroup(section);
    }

    /**
     * @param {HTMLElement} section
     * @returns {HTMLElement}
     */
    getSnapSpacer(section) {
        const group = this.getSnapGroup(section);
        return group.spacer || (group.spacer = document.createElement("div"), group.spacer.className = "snap-spacer", group.spacer);
    }

    /** @param {HTMLElement} section */
    reflowSnapGroup(section) {
        const group = this.getSnapGroup(section);
        const tiles = /** @type {WindowTile[]} */ (group.windows);

        for (let s = tiles.length - 1; s >= 0; s--) {
            const stale = tiles[s];
            if (!stale || stale.gap) continue;
            const staleWindow = stale.id ? this.windows[stale.id] : null;
            if (!staleWindow || !staleWindow.target || !staleWindow.target.parentNode || this.getSnapContainer(staleWindow) !== section) tiles.splice(s, 1);
        }

        /** @type {Record<string, boolean>} */
        const members = {};
        tiles.forEach(tile => {
            if (tile.id) members[tile.id] = true;
        });

        for (const id in this.windows) if (this.windows.hasOwnProperty(id)) {
            const dialog = this.windows[id];
            if (!dialog || !dialog.target || members[id]) continue;
            if (this.getSnapContainer(dialog) !== section) continue;
            dialog.target.style.removeProperty("flex");
            dialog.target.style.removeProperty("order");
        }

        const area = this.snapArea(section);
        let remaining = 1;
        let offset = 0;
        /** @type {HTMLElement | null} */
        let usedSpacer = null;

        for (let k = 0; k < tiles.length; k++) {
            const tile = tiles[k];
            if (!tile) continue;

            const isLast = k === tiles.length - 1;
            const width = !this.snapInsertGaps && isLast ? remaining : (tile.width || 0.5);
            remaining -= width;

            const member = tile.id ? this.windows[tile.id] : null;
            const element = tile.gap ? this.getSnapSpacer(section) : (member && member.target);
            if (!element) continue;

            if (element.parentNode !== section) section.appendChild(element);

            element.style.order = String(k);
            element.style.flex = `${width} 1 0%`;
            if (tile.gap) usedSpacer = element;

            if (member && !tile.gap) member._snapFrame = { x: offset * area.width, y: 0, width: width * area.width, height: area.height };

            offset += width;
        }

        const spacer = /** @type {HTMLElement | null} */ (group.spacer);
        if (spacer && usedSpacer !== spacer) {
            spacer.style.removeProperty("order");
            spacer.style.removeProperty("flex");
            if (spacer.parentNode) spacer.parentNode.removeChild(spacer);
        }
    }

    disableDialogDrag() {
        if (this.activeDialog) this.activeDialog._ctrlDrag = false;
        if (!this.isDragging) return;
        if (this._pendingDragEvent && this.activeDialog) {
            const pending = this._pendingDragEvent;
            this._pendingDragEvent = null;
            this.ticking = false;
            try {
                const pendingTouch = "pointerType" in pending && pending.pointerType === "touch";
                this.handleWindowDrag(pending.clientX, pending.clientY, pendingTouch);
            } catch (ex) { console.warn(ex); }
        }
        const dragDirection = this.dragAction.direction;
        const activeDialog = this.activeDialog;
        this.dragAction.set();
        this.toggleDragging(false);
        try { this.saveState(); } catch (ex) { console.warn(ex); }
        if (!activeDialog) return;

        try {
            if (this.isTouchDrag) activeDialog.setDragScale(1);

            const snap = !(window.desktopManager && window.desktopManager.isExposé);
            if (snap) {
                const snapZone = this.getGestureSnapZone(activeDialog, dragDirection, this.pointerPosition.x, this.pointerPosition.y);
                if (snapZone) this.snapDialog(activeDialog, snapZone);
                if (this.hasExtensionHook("onWindowDragEnd"))
                    this.notifyExtensions("onWindowDragEnd", activeDialog, {
                        snapZone,
                        direction: dragDirection,
                        isTouch: !!this.isTouchDrag,
                        releasedInSnapZone: !!snapZone,
                        snapped: !!snapZone && !!(activeDialog.snapped || activeDialog.maximized || activeDialog.heightSnapped)
                    });
                this._snapZone = "";
                this.isTouchDrag = false;
            } else {
                const desktopIndex = window.desktopManager.getDesktopIndexAt(this.pointerPosition.x, this.pointerPosition.y);
                if (desktopIndex >= 0) activeDialog.dropIntoDesktop(desktopIndex);
                else activeDialog.flyBackToExposéOrigin();
                this.isTouchDrag = false;
            }

            if (!activeDialog.moveEvents) return;

            activeDialog.exchangeDialogMouseUpEvent();
        } catch (ex) { console.warn(ex); }
    }

    enableDialogDrag() { this.toggleDragging(true); }

    /** @param {number} [newZ]  */
    updateTopZ(newZ) {
        if (typeof newZ === "number")
            this.topZ = Math.max(this.topZ, newZ + 1);
        else this.forEachWindow(function(dialog) {
            if (dialog.z >= this.topZ) this.setTopZ(dialog.z + 1);
        });
    }

    /** @param {string} [id] */
    getWindowById(id) { return id && this.windows[id] || null; }

    /**
     * @param {MessageType} type
     * @param {unknown} [data]
     * @param {string} [id]
     */
    broadcast(type, data, id) {
        if (this.channel) LVMessenger.broadcast(this.channel, type, data, id);
    }

    broadcastTheme() {
        if (document.hasFocus()) this.broadcast("theme", { className: document.body.className });
    }

    /**
     * @param {MessageType} type
     * @param {unknown | HTMLElement} [data]
     * @param {string} [id]
     */
    handleBroadcast(type, data, id) {
        if (type === "theme" && Helpers.isElement(data))
            return this.forEachWindow(dialog => { dialog.messageFrame("theme", { className: document.body.className = data.className }); });
        if (type !== "dialog-state")
            return LVMessenger.messageReceived(type, data, id);
        if (!data || !id) return;

        let dialog = this.getWindowById(id);
        if (!dialog) {
            const app = appManager.getApp(id);
            if (!app) return;
            this.loadApp(app);
            dialog = this.getWindowById(id);
        }
        if (!dialog) return;
        this.synchronizing = false;
        try { dialog.loadState(data); } finally {}
    }

    /**
     * @param {HTMLElement} el
     * @returns {Dialog | null}
     */
    getWindowOwningElement(el) {
        let found = null;
        this.forEachWindow(dialog => dialog.body === el && !!(found = dialog));
        return found;
    }

    /**
     * @param {Extension} extension
     * @returns {Extension | null} The registered extension, or null when it is not one.
     */
    registerExtension(extension) {
        if (!extension || typeof extension !== "object") return null;
        if (typeof extension.enabled !== "boolean") extension.enabled = true;

        const states = this.extensionStates;
        if (extension.id && states && typeof states[extension.id] === "boolean")
            extension.enabled = states[extension.id];

        if (extension.id) {
            const existing = this.getExtension(extension.id);
            if (existing) {
                this.syncExtensionStylesheet(existing, false);
                this.extensions.splice(this.extensions.indexOf(existing), 1);
            }
        }

        this.extensions.push(extension);

        if (!this._extensionLoadHookAdded) {
            const self = this;
            window.addEventListener("load", () => { self.restoreExtensionStates(); }, false);
            this._extensionLoadHookAdded = true;
            if (document.readyState === "complete") this.restoreExtensionStates();
        }

        this.syncExtensionStylesheet(extension);
        if (extension.enabled) this.notifyExtension(extension, "onEnable");
        if (extension.flags) Object.defineProperties(flags, extension.flags);
        this.saveExtensionStates();

        return extension;
    }

    /**
     * @param {string} id
     * @returns {Extension | null}
     */
    getExtension(id) { return this.extensions.find(ext => ext.id === id) || null; }

    /**
     * @param {Extension} ext
     * @param {boolean} [enabled]
     */
    toggleExtensionEnabled(ext, enabled) {
        if (!ext || typeof ext !== "object") return false;
        if (typeof enabled === "undefined") enabled = !ext.enabled;
        if (ext.enabled === enabled) return enabled;
        ext.enabled = enabled;
        this.syncExtensionStylesheet(ext);
        this.notifyExtension(ext, enabled ? "onEnable" : "onDisable");
        this.saveExtensionStates();
        return enabled;
    }

    /**
     * @param {Extension} ext
     * @param {boolean} [enabled]
     */
    syncExtensionStylesheet(ext, enabled) {
        if (!ext || typeof ext !== "object") return;
        const href = ext.stylesheet || ext.styleSheet || ext.css;
        if (!href || typeof href !== "string") return;

        const id = `lvos-extension-style-${(ext.id || href).replace(/[^a-z0-9_-]+/gi, "-")}`;
        const active = typeof enabled === "boolean" ? enabled : ext.enabled === true;
        const existing = document.getElementById(id);

        if (active) {
            if (existing) {
                if (existing.getAttribute("href") !== href) existing.setAttribute("href", href);
                return;
            }
            const link = document.createElement("link");
            link.id = id;
            link.rel = "stylesheet";
            link.type = "text/css";
            link.href = href;
            link.setAttribute("data-extension-id", ext.id || "");
            (document.head || document.documentElement).appendChild(link);
            return;
        }

        if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    }

    /** @type {WindowManager["notifyExtension"]} */
    notifyExtension(ext, hook) {
        const callback = /** @type {Function | undefined} */ (ext && ext[hook]);
        if (typeof callback !== "function") return;
        try { return callback.apply(ext, Array.prototype.slice.call(arguments, 2)); }
        catch (ex) { console.warn(`Extension '${ext.id || "unknown"}' failed on ${hook}:`, ex); }
    }

    /** @type {WindowManager["notifyExtensions"]} */
    notifyExtensions(hook) {
        const args = Array.prototype.slice.call(arguments, 1);

        for (const ext of this.extensions) {
            if (ext && ext.enabled) this.notifyExtension(...[ext, hook].concat(args));
        }
    }

    /**
     * @param {string} hook
     * @returns {boolean}
     */
    hasExtensionHook(hook) {
        for (const ext of this.extensions) {
            if (ext && ext.enabled && typeof ext[hook] === "function") return true;
        }

        return false;
    }
}

/** @type {Bounds} */
WindowManager.windowRectInset = { top: 0, left: -100, right: -100, bottom: -100 };
WindowManager._windowRect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };

//#endregion

//#region ClickOffset

/** @class */
class ClickOffset {
    constructor() {
        /** @type {Coord} */
        this.clickPosition = { x: 0, y: 0 };
        this.height = 0;
        this.width = 0;
        this.startY = 0;
        this.startX = 0;
        this.start = 0;
        this.last = 0;
        this.position = new Vector;
        this.lastPosition = new Vector;
        this.difference = new Vector;

        /** @type {DragHandler | null} */
        this.dragHandler = null;
    }

    /** @param {MouseEvent} [ev] */
    static disableOverlay(ev) {
        if (ev && ((ev.buttons || ev.which || ev.button) || (window.windowManager && window.windowManager.isDragging))) return;
        const o = ClickOffset._overlay;
        if (o.remove) o.remove(); else if (o.parentNode) o.parentNode.removeChild(o);
    }

    reset() {
        this.start = this.last = Date.now();
        this.position.x = 0, this.position.y = 0;
        return this;
    }

    /**
     * @param {number} x
      @param {number} y */
    update(x, y) {
        this.last = Date.now();
        this.position.x = x, this.position.y = y;
        const lastPosition = this.position.clone();
        this.difference = this.lastPosition.clone().sub(this.position);
        this.lastPosition = lastPosition;
        return this;
    }

    clear() { this.clickPosition.x = 0; this.clickPosition.y = 0; }

    /**
     * @param {number} x
     * @param {number} y
     * @param {number} [width]
     * @param {number} [height]
     * @param {number} [startX]
     * @param {number} [startY]
     */
    init(x, y, width, height, startX, startY) {
        this.reset(); this.clickPosition.x = x; this.clickPosition.y = y;
        if (typeof width === "number" && typeof height === "number" && typeof startX === "number" && typeof startY === "number")
            this.width = width, this.height = height, this.startX = startX, this.startY = startY;
        return this;
    }

    /**
     * @param {boolean} enable
     * @param {(ev:PointerEvent|MouseEvent)=>void} handler
     * @param {Cursor} [cursor]
     */
    static toggleDragEventHandler(enable, handler, cursor) {
        if (enable) document.addEventListener("pointermove", handler, false);
        else document.removeEventListener("pointermove", handler, false);
        if (!flags.useDragOverlay || !this._overlay)
            return windowManager.forEachWindow(dialog => { dialog.togglePointerEvents(!enable); });
        this._overlay.style.cursor = cursor || "";
        if (enable) document.body.appendChild(this._overlay); else this.disableOverlay();
    }

    /**
     * @param {boolean} enable
     * @param {Cursor} [cursor]
     */
    toggleDragEventHandler(enable, cursor) {
        if (this.dragHandler) ClickOffset.toggleDragEventHandler(enable, this.dragHandler, cursor);
    }
}

ClickOffset._overlay = document.createElement("div");
ClickOffset._overlay.className = "drag-overlay";
ClickOffset._overlay.style.display = "block";

/** @type {const} */(["mousemove", "mouseup", "mouseout"]).forEach(t => { window.addEventListener(t, ClickOffset.disableOverlay, false); });

//#endregion

//#region Dialog

/** @param {unknown} exception */
function handleStorageException(exception) {
	localStorage.windowState = null;
	windowManager.canSave = false;
	console.warn(exception);
}

/** @returns {Element | null} */
function getDialogTemplate() {
	const template = document.querySelector("template") || document.getElementById("window-template");
	if (!template) return null;
	if (template instanceof HTMLTemplateElement) return template.content.children[0] || null;

	const legacy = /** @type {{ children?: HTMLCollection, childNodes: NodeListOf<ChildNode> }} */ (template);
	return legacy.children ? legacy.children[0] || null : /** @type {Element} */ (legacy.childNodes[1]);
}

/** @param {Application} application */
function createLaunchButton(application) {
	const openButton = document.createElement("button");
	openButton.appendChild(document.createTextNode(application.title || "?"));
	openButton.onclick = () => {
		windowManager.openApp(application);
	};
	return openButton;
}
/** @type {HTMLElement | null} */
let appList;
/** @param {HTMLElement} button */
function addLaunchButton(button) {
	if (!appList) appList = document.getElementById("applist");
	if (appList) appList.appendChild(button);
}

const windowButtons = { eject: 0, full: 1, close: 2 };

/** @returns {number} */
function getTaskbarHeight() {
	if (typeof window === "undefined" || !window.getComputedStyle || !document.body) return 0;
	const height = parseFloat(window.getComputedStyle(document.body).getPropertyValue("--taskbar-height"));
	return isNaN(height) ? 0 : height;
}

/**
 * @author Lasse Lauwerys
 * @param {Application} application
 * @class
 */
class Dialog {
    constructor(application) {
        /** @type {number} */
        this._x = 0;
        /** @type {number} */
        this._y = 0;
        /** @type {number} */
        this._z = 0;
        /** @type {number} */
        this._width = Math.max(1, Math.min(defaultWindowWidth, window.innerWidth - 40));
        /** @type {number} */
        this._height = Math.max(1, Math.min(defaultWindowHeight, window.innerHeight - 40));
        this._isMinWidth = false;
        this._isMinHeight = false;
        /** @type {Window | null} */
        this._popupWindow = null;
        /** @type {string| null} */
        this._src = null;
        this._loaded = false;
        this.velocityTracking = false;
        this.velocityX = 0;
        this.velocityY = 0;
        this._minWidth = application.minWidth || 169;
        this._minHeight = application.minHeight || 30;
        this._maxWidth = 2000;
        this._maxHeight = 1000;
        this._minAspectRatio = 0;
        this._maxAspectRatio = Infinity;
        this._aspectRatio = 0;
        this._aspectRatioEnabled = false;
        this._constrainAspectRatioInner = false;
        this._constrainAspectRatioLine = false;
        /** @type {boolean} */
        this._useTransform = useTransform;
        this._useScale = useScale;
        this._skew = 0;
        this._rotation = 0;
        /** @type {Transformable | null} */
        this._contentTransform = null;
        this._maximizing = false;
        /** @type {boolean | null} */
        this._maximizePending = null;
        this.maximizeAnimations = 0;

        /** @type {boolean} */
        this.fixed = false;
        /** @type {boolean} */
        this.moveEvents = false;
        /** @type {boolean} */
        this.scroll = false;

        /** Tracks the persisted open/closed state. The isOpen property is backed by a CSS class that gets applied asynchronously in a requestAnimationFrame, so it cannot be used for saving state synchronously! */
        this._stateOpen = false;
        this._killing = false;

        /** @type {{_fsTimeout: number | null, _fsRaf: number | null, _fsToken: number | null, _fsTokenAtStart: number | null }} @const */
        this._animationProps = { _fsTimeout: 0, _fsRaf: null, _fsToken: null, _fsTokenAtStart: null };

        /** @type {Application} */
        this.application = application;

        this._id = application.id || application.title || "";
        this._title = application.title;
        /** @type {HTMLButtonElement[]} */
        this.buttons = [];
        this.clickOffset = new ClickOffset;
        this._popupPositionInterval = 0;
        this._ctrlDrag = false;
        this.dragging = false;
        /** @type {HTMLImageElement| null} */
        this._appIcon = null;

        /** @type {HTMLElement | WindowElement} */
        let target;

        if (application.exists) {
            const element = this._id && document.getElementById(this._id);
            if (!element) throw new Error(`Couldn't find a window in DOM with ID: ${this._id}. Cannot create a dialog off oof existing DOM without one existing. (exists = true on application someone said).`);
            target = element;
        } else {
            const template = getDialogTemplate();
            if (!template) throw new Error("Can't find dialog template!");
            target = /** @type {HTMLElement} */(template.cloneNode(true));
        }

        this.target = target;

        this._transform = new Transformable(this.target);

        this.setWidth(this._width);
        this.setHeight(this._height);

        const self = this;
        /**
         * @param {MouseEvent | PointerEvent} [ev]
         * @param {number} [id]
         */
        this.activationHandler = (ev, id) => {
            let target = ev && ev.target;
            if (!ev) {
                const event = window.event;
                if (event) target = event.srcElement, ev = /** @type {MouseEvent} */(event);
                if (!ev) return;
            }
            self._ctrlDrag = !!(ev && ev.ctrlKey);
            if (self._ctrlDrag) return ev.stopImmediatePropagation();

            if (target instanceof HTMLElement && target.classList.contains("touch") && (!("pointerType" in ev) || ev.pointerType !== "touch"))
                return false;
            windowManager.windowActivationEvent(ev, self, id);
            return true;
        };

        if (application.exists) {
            const doc = this.frame && this.frame.contentDocument;
            if (doc && doc.readyState !== "complete" && application.src) this.openUrl(application.src);
        } else if (application.src) this.openUrl(application.src);

        this.attachWindowTarget();

        if (application.classes && typeof application.classes === "object")
            application.classes.forEach(clazz => { target.classList.add(clazz); }, this); // `class` is a reserved keyword.
        if (application.title) this.setTitle(application.title);
        this.fixed = application.fixed || false;
        this.scroll = application.scroll || false;

        if (!Array.isArray(application.permissions)) application.permissions = [];
        if (!application.permissions.includes("fullscreen")) application.permissions.push("fullscreen");
        this.setPermissions(application.permissions);

        this.moveEvents = application.moveEvents || false;

        this.setIcon(this.getMiniIconUrl(), () => {
            self.setIcon(self.getIconUrl());
        });

        this.toggleButton(windowButtons.close, true);
        this.toggleButton(windowButtons.full, true);
        if (this.verifyEjectCapability()) this.toggleButton(windowButtons.eject, true);

        this.exchangeDialogMouseUpEvent = this.messageFrame.bind(this, "mouseUp", { difference: new Vector });

        /** @param {Coord} difference */
        this.exchangeDialogMoveEvent = function(difference) { this.messageFrame("windowMove", self.clickOffset.update(difference.x, difference.y)); };
        const buttons = target.getElementsByTagName("button");

        if(this.resizable) this._createSizers();

        target.onselectstart = /** @type {Event} */event => { if (!self._ctrlDrag) Helpers.cancelDomEvent(event); };

        const body = this.body;
        if (body) body.onload = () => {
            try { self.verifyEjectCapability(); }
            catch (exception) { console.warn(exception); if (buttons[0]) buttons[0].style.display = "none"; }
        };

        const header = this.titleBar;
        if (header) {
            header.onselectstart = () => false;
            target.ondblclick = event => {
                if (!header) return;
                const rect = Helpers.getRect(header);
                if (!rect || event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;

            let node = event.target instanceof HTMLElement ? event.target : null;
            const sizer = node && node.closest ? /** @type {HTMLElement | null} */ (node.closest(".sizer-1, .sizer-2, .sizer-3, .sizer-4, .sizer-5, .sizer-6, .sizer-7, .sizer-8")) : null;
            if (sizer && sizer.parentElement === target) {
                if (sizer.classList.contains("sizer-1") || sizer.classList.contains("sizer-5") || sizer.classList.contains("sizer-6")) {
                    if (self.maximized) self.toggleMaximizeButton();
                    else {
                        if (self.snapped) windowManager.unsnapDialog(self);
                        self.toggleHeightSnapped();
                    }
                }
                return;
            }
            while (node && node !== header) {
                if (node.nodeName && node.nodeName.toLowerCase() === "button") return;
                node = node.parentElement;
            }
            self.toggleMaximizeButton();
            };
        }

        if (capabilities.supportsPointer) target.onpointerdown = this.activationHandler;
        else target.onmousedown = this.activationHandler;

        const ejectButton = buttons[windowButtons.eject];
        if (ejectButton) ejectButton.onclick = this.eject.bind(this);

        const closeButton = buttons[windowButtons.close];
        if (closeButton) closeButton.onclick = this.close.bind(this);
        const fullscreenButton = buttons[windowButtons.full];
        if (fullscreenButton) {
            this._maximizeButton = fullscreenButton;
            fullscreenButton.onclick = () => { self.toggleMaximizeButton(); };
        }

        windowManager._suspendSave++;
        try { this.toggleOpen(false); } finally { windowManager._suspendSave--; }
        this.updateMaximizeButton();

        target.ondragstart = event => {
            if (!(event.ctrlKey || self._ctrlDrag) || !event.dataTransfer || !self.application)
                return event.preventDefault();

            /** @type {DialogDropState} */
            const dragState = { state: self.getState(), app: self.application };

            const rect = Helpers.getRect(self.target);
            dragState.offset = {
                x: event.clientX - (rect.left + rect.width / 2),
                y: event.clientY - (rect.top + rect.height / 2)
            };

            const data = JSON.stringify(dragState);
            const transfer = event.dataTransfer;

            let useFallback = flags.ieDropCompatibleMode;

            if (!useFallback) {
                try {
                    transfer.setData("application/json", data);
                    transfer.setData("text/plain", self.src || self.title || self.id);
                    if (self.src) transfer.setData("text/uri-list", self.src);
                    transfer.setData("text/html", data);
                } catch (ex) { console.warn(ex);
                    useFallback = true;
                }
            }

            if (useFallback) {
                transfer.setData("Text", data);
                transfer.setData("URL", self.src || "https://example.com");
            }

            transfer.effectAllowed = "copyMove";
            self.target.classList.add("hidden");
        };

        target.ondragend = () => { self._ctrlDrag = false; };

        if (this.id) windowManager.windows[this.id] = this;

        this.updateUseTransform(this.useTransform);
        this.updateScale(this.useScale);
        this.update();
        this.moveCenterTo(Helpers.getViewportWidth() / 2, Helpers.getViewportHeight() / 2);

        if (this.frame) this.frame.addEventListener("load", () => { self._loaded = true; }, false);

        this.originalBody = this.body;
        if (!this.scroll && this.originalBody) this.originalBody.style.overflow = "hidden";

        windowManager.notifyExtensions("onWindowLaunch", this);
    }

    /**
     * @param {string} name
     * @param {Element} [parent]
     */
    getElementByTagOrClassName(name, parent) {
        const target = parent || this.target;
        const element = target.getElementsByTagName(name)[0] || (target.getElementsByClassName && target.getElementsByClassName(name)[0]) || null;
        return Helpers.isElement(element) ? element : null;
    }

    /** @param {HTMLElement} element */
    setParentElement(element) {
        const target = this.target;
        if (target.parentNode === element) {
            this.attachWindowTarget();
            return;
        }

        if (typeof element.moveBefore === "function" && target.isConnected) try {
            element.moveBefore(target, null);
            this.attachWindowTarget();
            return;
        } catch (ex) { console.warn("Not eligible for a move (e.g. a shadow root): use the compatible path.", ex); }

        element.appendChild(target);
        this.attachWindowTarget();
    }

    /** @param {number} i */
    moveToDesktop(i) {
        if (this.snapped && window.windowManager) windowManager.unsnapDialog(this);
        const desktop = window.desktopManager && window.desktopManager.desktops[i];
        if (desktop) desktop.insertWindow(this);
    }

    /** @param {HTMLElement} root */
    detachToRootKeepingVisual(root) {
        const target = this.target;
        const before = target.getBoundingClientRect();
        this.setParentElement(root);
        const after = target.getBoundingClientRect();
        if (!before.width || !after.width) return;
        const scale = before.width / after.width;
        const content = this.content;
        if (!content || !scale) return;

        content.style.transformOrigin = "0 0";
        content.style.scale = String(scale);
        const measured = content.getBoundingClientRect();
        Helpers.translateElement(content, (before.left - measured.left) / scale, (before.top - measured.top) / scale);

        this._exposeVisualScale = scale;
        this._exposeContentScale = scale;
        this._exposeVisualWidth = after.width;
    }

    /** Remove the exposé inverse transform left on the content element, if any. */
    clearExposéVisual() {
        /** @type {Coord & {index:number} | null} */
        this._exposeOrigin = null;
        if (typeof this._exposeVisualScale !== "number") return;
        const content = this.content;
        if (content) {
            content.style.transform = "";
            content.style.transformOrigin = "";
            content.style.scale = "";
            content.style.transition = "";
        }
        if (this._exposeScaleTimer) {
            clearTimeout(this._exposeScaleTimer);
            this._exposeScaleTimer = 0;
        }
        this._exposeVisualScale = undefined;
        this._exposeVisualWidth = undefined;
        this._exposeContentScale = undefined;
        /** @type {Coord | null} */
        this._exposeGrab = null;
    }

    /** @param {number} i */
    dropIntoDesktop(i) {
        let visualLeft = null;
        let visualTop = null;
        const unscaledWidth = this._exposeVisualWidth;
        if (this.content) {
            const rendered = this.content.getBoundingClientRect();
            if (rendered.width) visualLeft = rendered.left, visualTop = rendered.top;
        }
        this.moveToDesktop(i);
        this.clearExposéVisual();
        if (visualLeft === null || visualTop === null || !this.target || !unscaledWidth) return;
        const placed = this.target.getBoundingClientRect();
        if (!placed.width) return;
        const desktopScale = placed.width / unscaledWidth;
        if (!desktopScale) return;
        this.move(this.x + (visualLeft - placed.left) / desktopScale, this.y + (visualTop - placed.top) / desktopScale);
    }

    /** Reinsert the window into the desktop it was dragged from and animate it back to its pre-drag position there. */
    flyBackToExposéOrigin() {
        const origin = this._exposeOrigin;
        this.clearExposéVisual();
        if (!origin || !window.desktopManager) return;
        const desktop = window.desktopManager.desktops[origin.index];
        if (!desktop) return;
        desktop.insertWindow(this);
        this.move(origin.x, origin.y, false);
        this.animate(this.updatePosition);
    }

    /** @param {boolean} [createTouchSizers] */
    _createSizers(createTouchSizers) {
        const self = this;
        const target = this.target;

        if (typeof createTouchSizers === "undefined") createTouchSizers = capabilities.supportsPointer;

        /**
         * @this {Dialog}
         * @param {number} id
         */
        const createSizer = id => {
            const sizerId = `sizer-${id}`;

            let sizer = self.getElementByTagOrClassName(sizerId);
            if (!sizer || !(Helpers.isElement(sizer))) sizer = document.createElement("div");
            sizer.draggable = false;
            sizer.setAttribute("unselectable", "on");
            sizer.id = id.toString();
            sizer.classList.add(sizerId);
            /** @param {PointerEvent | MouseEvent} ev */
            const pointerDown = ev => {
                if (!self.activationHandler || !self.activationHandler(ev, id)) return;
                windowManager.dragAction.set(id);
                if (windowManager.isTouchDrag && windowManager.hasExtensionHook("onWindowResizeDragStart"))
                    windowManager.notifyExtensions("onWindowResizeDragStart", self, id, true);
                Helpers.cancelDomEvent(ev);
            };
            const pointerUp = () => { windowManager.disableDialogDrag(); };
            if (capabilities.supportsPointer) sizer.onpointerdown = pointerDown, sizer.onpointerup = pointerUp, sizer.onpointercancel = pointerUp;
            else sizer.onmousedown = pointerDown;
            target.appendChild(sizer);

            if (createTouchSizers) {
                const touchSizerId = `touch-sizer-${id}`;

                let touchSizer = self.getElementByTagOrClassName(touchSizerId);
                if (!touchSizer || !Helpers.isElement(touchSizer)) touchSizer = document.createElement("div");

                touchSizer.draggable = false;
                touchSizer.id = `touch-${id}`;
                touchSizer.classList.add(touchSizerId);
                touchSizer.classList.add("touch");

                if (capabilities.supportsPointer)
                    touchSizer.onpointerdown = pointerDown, touchSizer.onpointerup = pointerUp, touchSizer.onpointercancel = pointerUp;

                target.appendChild(touchSizer);
            }
        };

        for (let i = 0; i < 8; i++) createSizer.call(this, i + 1);
    }

    reportState() {
        this.messageFrame("window-size", {});
        this.messageFrame("theme", {className: document.body.className});
        windowManager.broadcastTheme();
    }

    /**
     * @param {boolean} [forceOpen]
     * @param {boolean} [kill]
     */
    toggleOpen(forceOpen, kill) {
        const self = this;
        const wasOpen = this._stateOpen;
        this._stateOpen = forceOpen || false;
        this.toggleClassAnimated("open", forceOpen, a => a === "opacity", opened => {
            // if (kill && !opened) self.kill();
            if (opened) {
                self.reportState();
                windowManager.notifyExtensions("onWindowOpen", self);
            } else windowManager.notifyExtensions("onWindowClose", self);
        }, opening => {
            self._stateOpen = opening;
            if (opening) self.activate();
        });

        windowManager.saveState();
        self.reportState();
        if (wasOpen !== this._stateOpen) this.broadcastState({ open: this._stateOpen === true });
    }

    /**
     * @param {boolean} [create]
     * @returns {HTMLIFrameElement| null}
     */
    getOrCreateFrame(create) {
        const frame = this.frame;
        if (frame || create === false) return frame;
        const body = this.body;
        if (!body) return null;
        try {
            const frameEl = document.createElement("iframe");
            body.appendChild(frameEl);
            return frameEl;
        } catch (ex) { console.warn(ex); }
        return null;
    }

    get isOpen() { return Boolean(this.target.classList.contains("open")); }
    set isOpen(open) { this.toggleOpen(open); }
    get frame() { return this.target.getElementsByTagName("iframe")[0] || null; }
    get resizable() { return this.application.resizable !== false; }
    set resizable(v) { if (v) this._createSizers(); }
    get src() { return this._src || this.application.src; }
    set src(value) { this.openUrl(value); }

    get body() {
		const content = this.content;
		if (!content) return null;
		return this.getElementByTagOrClassName("article", content);
	}

    get titleBar() { return this.getElementByTagOrClassName("header"); }
    get x() { return this._x * Helpers.getViewportWidth(); } // TODO: derive from cached WindowManager.windowRect/work-area bounds
    set x(x) { if (typeof x === "number") this.move(x, this.y); }
    get y() { return this._y * Helpers.getViewportHeight(); }

    set y(y) {
		if (typeof y === "number") this.move(this.x, y);
	}

    get z() { return this._z; }
    set z(z) { this.setZ(z); }
    get width() { return this._width; }
    set width(width) { this.setWidth(width); }
    get height() { return this._height; }
    set height(height) { this.setHeight(height); }
    get minWidth() { return this._minWidth; }
    set minWidth(width) { this.setMinSize(width, this.minHeight); }
    get minHeight() { return this._minHeight; }
    set minHeight(height) { this.setMinSize(this.minWidth, height); }
    get maxWidth() { return this._maxWidth; }
    set maxWidth(width) { this.setMaxSize(width, this.maxHeight); }
    get maxHeight() { return this._maxHeight; }
    set maxHeight(height) { this.setMaxSize(this.maxWidth, height); }
    get position() { return new Vector(this.x, this.y); }
    set position(position) { if (position instanceof Vector) this.move(position.x, position.y); }
    get size() { return new Vector(this.width, this.height); }

    set size(size) {
		if (typeof size.x !== "number" || typeof size.y !== "number") return;
		this.resize(size.x, size.y);
	}

    get aspectRatio() { return this.width / this.height; }
    set aspectRatio(aspect) { this.width = this.height * aspect; }

    /** The target width/height ratio that the window is constrained to when {@link Dialog#constrainAspectRatio} is enabled. 0 (or a non-positive value) means no constraint. */
    get aspectRatioConstraint() { return this._aspectRatio; }

    set aspectRatioConstraint(aspect) { this._aspectRatio = typeof aspect === "number" && aspect > 0 ? aspect : 0; }

    /** Whether the window's {@link Dialog#aspectRatioConstraint} should be enforced by {@link Dialog#resize}. When enabled, resizing always keeps the window at the constraint ratio. */
    get constrainAspectRatio() { return this._aspectRatioEnabled; }

    set constrainAspectRatio(enabled) {
		if (!this._aspectRatio) this._aspectRatio = this.aspectRatio;
		this._aspectRatioEnabled = !!enabled;
	}

    /** Selects how corner resizes behave when {@link Dialog#constrainAspectRatio} is enabled. The axis that is locked switches automatically based on which side of the corner's diagonal (the aspect ratio line) the mouse is on, so the resize stays a proper right angle instead of a single axis. - `true` (inner / L shape): locks the SMALLER axis, so the window hugs the corner under the mouse. - `false` (outer / V shape, default): locks the LARGER axis, so the mouse goes away from the window. */
    get constrainAspectRatioInner() { return this._constrainAspectRatioInner; }

    set constrainAspectRatioInner(enabled) { this._constrainAspectRatioInner = !!enabled; }

    /** Forces corner resizes (when {@link Dialog#constrainAspectRatio} is enabled) to keep the dragged corner on a straight line, instead of snapping between the L (inner) and V (outer) axis paths. The dragged corner is pinned to the window's own diagonal and the size follows the cursor's projection onto that diagonal, so it scales along a straight path in between the other modes. */
    get constrainAspectRatioLine() { return this._constrainAspectRatioLine; }

    set constrainAspectRatioLine(enabled) { this._constrainAspectRatioLine = !!enabled; }
    get minAspectRatio() { return this._minAspectRatio; }
    set minAspectRatio(aspect) { this.width = this.height * aspect; }
    get maxAspectRatio() { return this._maxAspectRatio; }
    set maxAspectRatio(aspect) { this.width = this.height * aspect; }
    get top() { return this.y; }

    set top(top) {
		const bounds = WindowManager.windowRect;
		let bottom = this.bottomFromTop;
		if (bounds.bottom !== Infinity && bottom >= bounds.bottom - 0.5) bottom = bounds.bottom;
		if (top < bounds.top) top = bounds.top;
		const height = Math.max(Math.min(bottom - top, this.maxHeight), this.minHeight);
		top = bottom - height;
		this._height = height;
		this._y = top / Helpers.getViewportHeight();
		if (this.useTransform) {
			this.target.style.height = Helpers.toPixels(height);
			this.updateTransform();
		} else this.setInset(top, this.left, this.right, Helpers.getViewportHeight() - bottom);
		this._isMinHeight = height === this.minHeight;
	}

    get left() { return this.x; }

    set left(left) {
		const bounds = WindowManager.windowRect;
		let right = this.rightFromLeft;
		if (bounds.right !== Infinity && right >= bounds.right - 0.5) right = bounds.right;
		if (left < bounds.left) left = bounds.left;
		const width = Math.max(Math.min(right - left, this.maxWidth), this.minWidth);
		left = right - width;
		this._width = width;
		this._x = left / Helpers.getViewportWidth();
		if (this.useTransform) {
			this.target.style.width = Helpers.toPixels(width);
			this.updateTransform();
		} else this.setInset(this.top, left, Helpers.getViewportWidth() - right, this.bottom);
		this._isMinWidth = width === this.minWidth;
	}

    get rightFromLeft() { return this.x + this.width; }
    set rightFromLeft(right) { this.width = right - this.x; }
    get right() { const rfl = this.rightFromLeft; return typeof rfl === "number" && rfl === rfl ? Helpers.getViewportWidth() - rfl : 0; }

    set right(right) {
		if (typeof right === "number") {
			const bounds = WindowManager.windowRect;
			if (right > bounds.right) right = bounds.right;
			if (right < bounds.left) right = bounds.left;
			this.width = (Helpers.getViewportWidth() - right) - this.x;
		}
	}

    get bottomFromTop() { return this.y + this.height; }
    set bottomFromTop(bottom) { this.height = bottom - this.y; }
    get bottom() { const bft = this.bottomFromTop; return typeof bft === "number" && bft === bft ? Helpers.getViewportHeight() - bft : 0; }

    set bottom(bottom) {
		if (typeof bottom === "number") {
			const bounds = WindowManager.windowRect;
			if (bottom > bounds.bottom) bottom = bounds.bottom;
			if (bottom < bounds.top) bottom = bounds.top;
			this.height = (Helpers.getViewportHeight() - bottom) - this.y;
		}
	}

    get inset() { return (this.bottom + this.right + this.left + this.top) / 4; }
    set inset(inset) { this.bottom = this.right = this.left = this.top = inset; }
    get isMinWidth() { return this._isMinWidth; }
    get isMinHeight() { return this._isMinHeight; }
    get useTransform() { return this._useTransform; }
    set useTransform(value) { this.updateUseTransform(value); }
    get useScale() { return this._useScale; }
    set useScale(value) { this.updateScale(value); }

    get title() {
		if (this._title) return this._title;
		if (this.application.title) return this.application.title;
		const titleElement = this.getTitleElement();
		return titleElement && titleElement.innerHTML ? titleElement.innerHTML : this.id;
	}

    set title(title) { this.setTitle(title); }
    get maximized() { return this.target.classList.contains("maximized"); }
    set maximized(enable) { this.toggleMaximized(enable); }
    get snapped() { return this.target.classList.contains("snapped"); }
    set snapped(enable) { this.toggleSnapped(enable); }
    get heightSnapped() { return this.target.classList.contains("height-snapped"); }
    set heightSnapped(enable) { this.toggleHeightSnapped(enable); }

    get windowTarget() {
		const target = this.target;
		return target && "dialog" in target ? /** @type {WindowElement} */ (target) : null;
	}

    /**
     * The dialog template is cloned before the custom element upgrades, so this
     * has to run again once the target is connected to the document.
     */
    attachWindowTarget() {
        const target = this.windowTarget;
        if (!target) return;
        target.dialog = this;
        target.setViewTransitionName(this.id);
    }

    /** @param {string} title */
    setTitle(title) {
        this._title = title;
        const titleElement = this.getTitleElement();
        if (titleElement) titleElement.innerHTML = title;
    }

    get id() { return this._id || (this.target.id) || "unk"; }

    set id(id) {
		this._id = id;
		windowManager.windows[id] = this;
		this.target.setAttribute("id", id);
		this.attachWindowTarget();
	}

    get content() { return this.getElementByTagOrClassName("content"); }

    get contentTransform() {
		if (this._contentTransform) return this._contentTransform;
		const content = this.content;
		if (!content) return null;
		return this._contentTransform = new Transformable(content);
	}

    get transform() { return this._transform; }

    set borderSize(value) {
		if (!this.content) return;
		this.content.style.padding = Helpers.toPixels(value);
		this.content.style.border = Helpers.toPixels(value);
		this.content.style.borderRadius = Helpers.toPixels(value);
	}

    get borderSize() { return this.content && Helpers.fromPixels(this.content.style.padding); }
    get killable() { return true; }
    get popup() { return this._popupWindow; }
    set skew(skew) { this.setSkew(skew); }
    set scaleY(scaleY) { this.setScaleY(scaleY); }
    set rotation(rotation) { this.setRotation(rotation); }
    get icon() { return this._appIcon; }
    get iconUrl() { return this.getIconUrl(); }
    set opacity(/** @type {number} */opacity) { this.target.style.opacity = String(opacity); }
    get opacity() { return this.target.style.opacity !== "" ? Number(this.target.style.opacity) : 1; }
    set permissions(perms) { this.setPermissions(perms); }

    get permissions() {
		const frame = this.frame;
		if (!frame) return [];
		const allowance = frame.getAttribute("allow");
		return allowance ? allowance.split(";").map(perm => perm.trim()) : [];
	}

    setPermissions(/** @type {PermissionMap[]} */perms) {
        const frame = this.frame;
        if (!frame) return;
        frame.setAttribute("allow", perms.join(";"));
    }

    getIconUrl() {
        return this.application.iconUrl || (this.application.src && Helpers.getFaviconUrl(this.application.src)) || null;
    }

    getMiniIconUrl() {
        return this.application.src ? Helpers.getFaviconUrl(this.application.src) : null;
    }

    /**
     * @param {string | null} iconUrl
     * @param {()=>void} [onError]
     */
    setIcon(iconUrl, onError) {
        if (!iconUrl) return onError && onError();
        const header = this.titleBar;
        if (!header) return;
        this._appIcon = header.getElementsByTagName("img")[0] || null;
        if (!this._appIcon) return;

        const self = this;
        this._appIcon.onload = () => {
            if (self._appIcon) self._appIcon.classList.add("loaded");
        };

        this._appIcon.onerror = e => {
            if (self._appIcon) self._appIcon.classList.remove("loaded");
            console.warn(e);
            if (onError) onError();
        };

        if (this.application && this.application.iconPixelated) {
            this._appIcon.classList.add("pixelated", "icon-pixelated", "pixelated-icon");
            this._appIcon.style.imageRendering = "pixelated";
        } else {
            this._appIcon.classList.remove("pixelated", "icon-pixelated", "pixelated-icon");
            this._appIcon.style.imageRendering = "";
        }

        this._appIcon.src = iconUrl;
    }

    /** @param {number} skew */
    setSkew(skew) {
        this._skew = skew;
        this.updateTransform();
        this.transform
    }

    /**
     * @param {number} [scaleX]
     * @param {number} [scaleY]
     * @param {boolean} [update]
     * @param {boolean} [noAnimation]
     */
    setScale(scaleX, scaleY, update, noAnimation) {
        const content = this.content;
        if (!content || this.maximized || this._maximizing) return;
        content.style.transformOrigin = "center";
        if (this.contentTransform) this.contentTransform.scale(scaleX, scaleY, update !== false, !noAnimation);
    }

    /**  @param {number} [scale] */
    setDragScale(scale) {
        const next = scale || 1;

        this.transform.scale(next, next, false);

        const content = this.content;
        if (!content || this.maximized || this._maximizing) return;
        content.style.transformOrigin = "center";
        content.style.scale = next === 1 ? "" : `${next} ${next}`;
    }

    /** @param {number} scaleX */
    setScaleX(scaleX) { this.transform.scale(scaleX, this.transform._transform.scaleY); }

    /** @param {number} scaleY */
    setScaleY(scaleY) { this.transform.scale(this.transform._transform.scaleX, scaleY); }

    /** @param {number} rotation */
    setRotation(rotation) {
        this._rotation = rotation;
        this.updateTransform();
    }

    focus() { windowManager.focusDialog(this); }

    activate() {
        this.focus();
        this.setZ();
        this.messageFrame("open");
    }

    getTitleElement() { return this.getElementByTagOrClassName("h1"); }
    open() { return this.toggleOpen(true); }
    close() { return this.toggleOpen(false); }

    /**
     * @param {boolean} [ofBody]
     * @param {number} [index]
     */
    getRect(ofBody, index) { return Helpers.getRect(ofBody && this.body || this.target, index); }

    /** @param {number} index */
    getButton(index) { return this.titleBar && this.titleBar.getElementsByTagName("button")[index]; }

    createOpenButton() {
        const openButton = document.createElement("button");
        this.buttons.unshift(openButton);
        openButton.appendChild(document.createTextNode(this.title || "?"));

        const self = this;
        openButton.onclick = () => {
            windowManager.openApp(self.application);
        };
        return openButton;
    }

    /**
     * @param {number} x
     * @param {number} y
     */
    setClickOffset(x, y) {
        const rect = this.getRect();
        return this.clickOffset.init(x, y, this.width || rect.width, this.height || rect.height, this.x, this.y);
    }

    /**
     * @param {number} frameX Left edge of the drawn frame.
     * @param {number} frameY Top edge of the drawn frame.
     * @param {number} frameWidth Width of the drawn frame.
     * @param {number} frameHeight Height of the drawn frame.
     */
    remapClickOffset(frameX, frameY, frameWidth, frameHeight) {
        const offset = this.clickOffset;
        if (!offset || frameWidth <= 0 || frameHeight <= 0) return;

        offset.clickPosition.x = this.x + (offset.clickPosition.x - frameX) * (this.width / frameWidth);
        offset.clickPosition.y = this.y + (offset.clickPosition.y - frameY) * (this.height / frameHeight);
    }

    verifyEjectCapability() { return Boolean(this.application.src); }

    get href() {
        return this.application.src || null;
    }

    /** @param {boolean} enable */
    togglePointerEvents(enable) {
        const target = this.target;
        if (enable === null) enable = target.style.pointerEvents === "none";
        if (enable) while (target.classList.contains("dragging")) target.className = target.className.replace("dragging", "");
        else if (!target.classList.contains("dragging")) target.className = `${target.className} dragging`;

        this.dragging = !enable;

        const events = enable ? "auto" : "none";
        target.style.pointerEvents = events;
        if (this.originalBody) this.originalBody.style.pointerEvents = events;
        const frame = this.frame;
        if (frame) frame.style.pointerEvents = events;
        return events;
    }

    /**
     * @param {number} buttonId
     * @param {boolean} [enable]
     */
    toggleButton(buttonId, enable) {
        const button = this.getButton(buttonId);
        if (typeof enable === "undefined") enable = button.disabled;
        return button.disabled = !enable;
    }

    stopAnimating() {
        if (!this._snappingOut) this.target.classList.remove("animating");
        else if (this.target._animationState !== this._snappingOutState)
            this._snappingOut = false, this._snappingOutState = null;
    }

    /**
     * @param {(this:Dialog)=>void} [onToggled]
     * @param {TransitionEndCallback} [onTransitionEnd]
     * @param {(this:Dialog)=>void} [onEnd]
     * @param {number} [timeout]
     * @param {boolean} [flip] Play the toggled change as a FLIP (see {@link flipElement}).
     */
    animate(onToggled, onTransitionEnd, onEnd, timeout, flip) {
        Helpers.animateElement(this.target, onToggled, onTransitionEnd, onEnd, this, timeout, flip);
    }

    /**
     * @param {string} className
     * @param {boolean} [force]
     * @param {TransitionEndCallback} [onTransitionEnd]
     * @param {(this:Dialog,enabled:boolean)=>void} [onEnd]
     * @param {(this:Dialog,enabled:boolean)=>void} [onToggled]
     * @param {number} [timeout] Safety net: a property whose transition keeps being restarted never fires transitionend, so without this the animation can hang with `animating` still on the element.
     */
    toggleClassAnimated(className, force, onTransitionEnd, onEnd, onToggled, timeout) {
        const self = this;
        let enabled = false;
        this.animate(() => {
            enabled = Helpers.setClass(self.target, className, force);
            if (onToggled) onToggled.call(self, enabled);
        }, onTransitionEnd, () => { if (onEnd) onEnd.call(self, enabled); }, timeout);
    }

    _endSnapTransition() { this._snappingOut = false, this._snappingOutState = null; }

    /**
     * @param {string} className
     * @param {boolean} [enable]
     * @param {boolean} [useFlip]
     * @param {TransitionEndCallback} [onTransitionEnd]
     * @param {(this:Dialog)=>void} [onEnable]
     */
    _toggleSnap(className, enable, useFlip, onTransitionEnd, onEnable) {
        const target = this.target;
        if (enable === null || typeof enable === "undefined") enable = !target.classList.contains(className);
        if (target.classList.contains(className) === enable) return;
        this.updateMaximizeButton(enable || this.maximized ||
            (className === "snapped" && this.heightSnapped) ||
            (className === "height-snapped" && this.snapped));
        if (enable && onEnable) onEnable.call(this);

        this._snappingOut = !enable;
        this._snappingOutState = null;

        const self = this;
        const onEnd = () => { self._endSnapTransition(); };
        if (useFlip) this.animate(() => { Helpers.setClass(self.target, className, enable); }, onTransitionEnd, onEnd, 1000, true);
        else this.toggleClassAnimated(className, enable, onTransitionEnd, onEnd, undefined, 1000);

        this._snappingOutState = target._animationState || null;
    }

    /** @param {boolean} [enable] */
    toggleSnapped(enable) {
        this._toggleSnap("snapped", enable, true, name => name === "translate" || name === "scale");
    }

    /** @param {boolean} [enable] */
    toggleHeightSnapped(enable) {
        this._toggleSnap("height-snapped", enable, false, name => name === "height" || name === "transform", function () { this.move(this.x, 0); });
    }

    toggleMaximizeButton() {
        const snapped = this.snapped || this.heightSnapped;
        if (this.snapped) windowManager.unsnapDialog(this);
        if (this.heightSnapped) this.toggleHeightSnapped(false);
        if (!snapped) this.toggleMaximized();
    }

    /** @param {boolean} [restored] */
    updateMaximizeButton(restored) {
        const button = this._maximizeButton;
        if (!button) return;
        if (typeof restored !== "boolean") restored = this.maximized || this.snapped || this.heightSnapped;
        button.classList.toggle("restored", restored);
        if (restored) button.setAttribute("aria-label", "Restore");
        else button.removeAttribute("aria-label");
    }

    /** @param {boolean} [enable] */
    toggleMaximized(enable) {

        if (typeof enable !== "boolean") enable = !this.maximized;
        if (this.maximized === enable || this._maximizePending === enable) return;
        this._maximizePending = enable;
        if (enable && this.snapped && windowManager) windowManager.unsnapDialog(this);
        if (enable && this.heightSnapped) this.toggleHeightSnapped(false);
        this.updateMaximizeButton(enable || this.snapped || this.heightSnapped);

        const self = this;
        const target = this.target;
        const content = this.content;

        let fsTimeout = 0;

        this.setZ();

        this.broadcastState({ maximized: enable === true });

        this.maximizeAnimations++;

        if (flags.useViewTransitionMaximize && this.windowTarget)
            return this.windowTarget.toggleMaximizedVT(enable, () => { self._maximizePending = null; updateFullscreenBlurState(); });

        if (capabilities.supportsTransitions) {
            if (!flags.compositorResize) this.toggleClassAnimated("maximized", enable, name => name === "transform" || name === "width", undefined, function(isMaximized) {
                if (this.useTransform && this.target) this.toggleMinSizeConstraints(isMaximized);
                this.maximizeAnimations--;
                updateFullscreenBlurState();
            }); else this.toggleClassAnimated("scaled-max", enable, "transform", function(enabled) {
                if (fsTimeout) clearTimeout(fsTimeout);
                this._maximizing = enabled;
                this._maximizePending = null;
                target.classList.toggle("maximized", enabled);
                updateFullscreenBlurState();
                target.style.pointerEvents = "";
                if (this.transform) this.transform.scale(1, 1, undefined, true);
                this.updateTransform();
                if (!content) { this.maximizeAnimations--; return; }
                Helpers.transformElement(content, {x: 0, y: 0, scaleX: 1, scaleY: 1});
                content.style.width = "";
                content.style.height = "";
                if (!enabled) content.style.transformOrigin = "center";
                this.maximizeAnimations--;
            }, function(enabled) {
                this._maximizing = enabled;
                const startWidth = this.width;
                const startHeight = this.height;
                const windowSection = document.getElementById("window-section");
                const height = (windowSection ? windowSection.clientHeight : window.innerHeight) - getTaskbarHeight();
                let scaleX = window.innerWidth / startWidth;
                let scaleY = height / startHeight;
                target.style.transformOrigin = "top left";
                target.style.pointerEvents = "none";
                if (content) {
                    content.style.scale = "";
                    content.style.transformOrigin = "";
                    content.style.transition = "";
                }
                if (!enabled) { scaleX = 1 / scaleX; scaleY = 1 / scaleY; }
                if (this.transform) this.transform.scale(scaleX, scaleY, false);
                this.updateTransform();
                const targetWidth = enabled ? window.innerWidth : self.width;
                const targetHeight = enabled ? height : self.height;
                fsTimeout = setTimeout(() => {
                    requestAnimationFrame(() => {
                        if (!content) return;
                        content.style.width = Helpers.toPixels(targetWidth);
                        content.style.height = Helpers.toPixels(targetHeight);
                        void content.offsetWidth;
                        Helpers.transformElement(content, {x: 0, y: 0, scaleX: 1 / scaleX, scaleY: 1 / scaleY});
                    });
                }, 50);
            });
        } else {
            const startPos = self.position;
            const startSize = self.size;
            enable = !target.classList.contains("maximized");
            const toggleMaximized = () => {
                self.x = startPos.x; self.y = startPos.y;
                self.width = startSize.x; self.height = startSize.y;
                self.target.classList.toggle("maximized", enable);
            };
            if (!enable) toggleMaximized();
            Anim.animate(300, t => {
                const ease = Anim.easeSharpCenterStrong(t);
                if (enable) {
                    self.x = Anim.lerp(startPos.x, 0, ease); self.y = Anim.lerp(startPos.y, 0, ease);
                    self.width = Anim.lerp(startSize.x, window.innerWidth, ease); self.height = Anim.lerp(startSize.y, window.innerHeight, ease);
                } else {
                    self.x = Anim.lerp(0, startPos.x, ease); self.y = Anim.lerp(0, startPos.y, ease);
                    self.width = Anim.lerp(window.innerWidth, startSize.x, ease); self.height = Anim.lerp(window.innerHeight, startSize.y, ease);
                }
            }, () => { self.maximizeAnimations--; self._maximizePending = null; if (enable) toggleMaximized(); });
        }
    }

    maximize() { this.toggleMaximized(true); }

    /**
     * @param {MessageType} type
     * @param {unknown} [message]
     */
    messageFrame(type, message) {
        const frame = this.frame;
        if (frame) LVMessenger.broadcastToChild(type, frame, message);
    }

    /** @param {boolean} [animate] */
    updateTransform(animate) {
        if (this.useTransform && this.transform)
            if (this._maximizing) this.transform.move(0, 0, animate);
            else this.transform.move(this.x, this.y, animate);
    }

    updatePosition() {
        if (this.useTransform) this.updateTransform();
        else this.setInset(this.top, this.left, this.right, this.bottom);

        windowManager.notifyExtensions("onWindowMove", this);
    }

    /** @param {Partial<DialogState>} [overrides] The state fields that actually changed. */
    broadcastState(overrides) {
        if (!windowManager || !flags.broadcastWindowMoves || !document.hasFocus()) return;
        if (this.id) windowManager.broadcast("dialog-state", overrides || this.getState(), this.id);
    }

    /**
     * @param {number} [x]
     * @param {number} [y]
     * @param {boolean} [update]
     * @param {boolean} [animate]
     */
    move(x, y, update, animate) {
        if (this.fixed) return;
        const prevX = this.x;
        const prevY = this.y;
        if (typeof x === "undefined" || x === null) x = this.x;
        if (typeof y === "undefined" || y === null) y = this.y;
        if (this.heightSnapped) y = this.y;
        if (typeof this._exposeVisualScale !== "number") {
            const bounds = WindowManager.windowRect;
            if (x < bounds.left) x = bounds.left;
            if (bounds.right !== Infinity && x > bounds.right - this.width) x = bounds.right - this.width;
            if (y < bounds.top) y = bounds.top;
            if (bounds.bottom !== Infinity && y > bounds.bottom - this.height) y = bounds.bottom - this.height;
        }
        const windowWidth = Helpers.getViewportWidth();
        const windowHeight = Helpers.getViewportHeight();
        const previousX = this._x;
        const previousY = this._y;
        this._x = x / windowWidth, this._y = y / windowHeight;
        if (this.velocityTracking) this.velocityX = this.x - prevX, this.velocityY = this.y - prevY;

        if (update !== false)
            if (animate) this.animate(this.updatePosition);
            else this.updatePosition();

        if (previousX === this._x && previousY === this._y) return;
        const state = {};
        if (previousX !== this._x) state.x = this.x;
        if (previousY !== this._y) state.y = this.y;
        this.broadcastState(state);
    }

    /**
     * @param {number} centerX
     * @param {number} centerY
     * @param {boolean} [animate]
     */
    moveCenterTo(centerX, centerY, animate) {
        this.move(centerX - this.width / 2, centerY - this.height / 2, true, animate);
    }

    /** @param {number} [z] */
    setZ(z) {
        if (this.fixed) return;
        const prev = this._z;
        if (typeof z === "undefined") { if (this._z !== windowManager.topZ) this._z = ++windowManager.topZ; }
        else this._z = z;
        if (Helpers.isElement(this.target)) this.target.style.zIndex = String(this._z);
        if (prev !== this._z) this.broadcastState({ z: this._z });
    }

    updateWidth() { this.useTransform || this.useScale ? this.target.style.width = Helpers.toPixels(this._width) : this.target.style.right = Helpers.toPixels(this.right); }
    updateHeight() { this.useTransform || this.useScale ? this.target.style.height = Helpers.toPixels(this._height) : this.target.style.bottom = Helpers.toPixels(this.bottom); }

    /**
     * @param {"width"|"height"} axis
     * @param {number} size
     * @param {boolean} [update]
     * @param {boolean} [animate]
     */
    _setSize(axis, size, update, animate) {
        if (typeof size !== "number" || axis === "height" && !this.target) return;
        const isW = axis === "width";
        const b = WindowManager.windowRect;
        const far = isW ? b.right : b.bottom;
        const near = isW ? b.left : b.top;
        const pos = isW ? this.x : this.y;
        if (far !== Infinity) {
            const overflow = pos + size - far;
            if (overflow > 0) { let np = pos - overflow; if (near !== undefined && np < near) np = near; isW ? this.move(np) : this.move(this.x, np); }
            size = Math.min(size, far - (isW ? this.x : this.y));
        }
        if (isW) { this._width = Math.max(Math.min(size, this.maxWidth), this.minWidth); this._isMinWidth = this._width === this.minWidth; }
        else { this._height = Math.max(Math.min(size, this.maxHeight), this.minHeight); this._isMinHeight = this._height === this.minHeight; }
        if (update !== false) animate ? this.animate(isW ? this.updateWidth : this.updateHeight) : (isW ? this.updateWidth() : this.updateHeight());
    }

    /**
     * @param {number} width - The new width value.
     * @param {boolean} [update] - Whether to immediately update the dialog layout.
     * @param {boolean} [animate] - Whether to animate the resize transition.
     */
    setWidth(width, update, animate) { this._setSize("width", width, update, animate); }

    /**
     * @param {number} height - The new height value.
     * @param {boolean} [update] - Whether to immediately update the dialog layout.
     * @param {boolean} [animate] - Whether to animate the resize transition.
     */
    setHeight(height, update, animate) { this._setSize("height", height, update, animate); }

    /**
     * @param {number} [width]
     * @param {number} [height]
     * @param {ResizeDirection} [direction] Which handle is being resized. When given, the edges opposite the handle stay put (so resizing up/left/top-left also moves the window).
     */
    resize(width, height, direction) {
        if (this.fixed) return;
        if (typeof width === "undefined" || width === null) width = this.width;
        if (typeof height === "undefined" || height === null) height = this.height;
        if (this.heightSnapped) height = this.height;

        const oldWidth = this.width;
        const oldHeight = this.height;

        if (this._aspectRatioEnabled && this._aspectRatio) this._resizeWithAspect(width, height, direction);
        else this._resizeFree(width, height, direction);

        if (oldWidth !== this.width || oldHeight !== this.height) {
            const state = {};
            if (oldWidth !== this.width) state.width = this.width;
            if (oldHeight !== this.height) state.height = this.height;
            this.broadcastState(state);
        }
    }

    /**
     * @param {number} width
     * @param {number} height
     * @param {ResizeDirection} [direction]
     */
    _resizeFree(width, height, direction) {
        const oldX = this.x;
        const oldY = this.y;
        const oldW = this.width;
        const oldH = this.height;
        const bounds = WindowManager.windowRect;
        const maxW = this._maxWidth;
        const maxH = this._maxHeight;
        const minW = this._minWidth;
        const minH = this._minHeight;

        width = Math.max(Math.min(width, maxW), minW);
        height = Math.max(Math.min(height, maxH), minH);

        let newW = width;
        let newH = height;

        if (direction === "left" || direction === "bottom-left" || direction === "top-left")
            newW = Math.min(newW, oldX + oldW - bounds.left);
        else if (direction !== "top" && direction !== "bottom")
            newW = Math.min(newW, bounds.right - oldX);

        if (direction === "top" || direction === "top-left" || direction === "top-right")
            newH = Math.min(newH, oldY + oldH - bounds.top);
        else if (direction !== "left" && direction !== "right")
            newH = Math.min(newH, bounds.bottom - oldY);

        if (newW === oldW && newH === oldH) return;

        let newX = oldX;
        let newY = oldY;

        switch (direction) {
            case "bottom-left":
            case "left": newX = oldX + oldW - newW; break;
            case "top-left": newX = oldX + oldW - newW;
            case "top-right":
            case "top": newY = oldY + oldH - newH; break;
        }

        this._width = newW;
        this._height = newH;
        this._isMinWidth = newW === minW;
        this._isMinHeight = newH === minH;
        if (newX !== oldX || newY !== oldY) this.move(newX, newY);
        this.updateWidth();
        this.updateHeight();
    }

    /**
     * @param {number} width
     * @param {number} height
     * @param {ResizeDirection} [direction]
     */
    _resizeWithAspect(width, height, direction) {
        const ratio = this._aspectRatio;
        const oldX = this.x;
        const oldY = this.y;
        const oldW = this.width;
        const oldH = this.height;
        const oldRight = oldX + oldW;
        const oldBottom = oldY + oldH;
        const bounds = WindowManager.windowRect;
        const maxW = this._maxWidth;
        const maxH = this._maxHeight;
        const minW = this._minWidth;
        const minH = this._minHeight;

        const isCorner = direction === "top-left" || direction === "top-right" || direction === "bottom-left" || direction === "bottom-right";

        let newW;
        let newH;
        if (isCorner && this._constrainAspectRatioLine) {
            let fX;
            let fY;
            let cX;
            let cY;
            let diagX;
            let diagY;
            switch (direction) {
                case "top-left":
                    fX = oldRight; fY = oldBottom;
                    cX = oldRight - width; cY = oldBottom - height;
                    diagX = -1; diagY = -1 / ratio;
                    break;
                case "top-right":
                    fX = oldX; fY = oldBottom;
                    cX = oldX + width; cY = oldBottom - height;
                    diagX = 1; diagY = -1 / ratio;
                    break;
                case "bottom-left":
                    fX = oldRight; fY = oldY;
                    cX = oldRight - width; cY = oldY + height;
                    diagX = -1; diagY = 1 / ratio;
                    break;
                default:
                    fX = oldX; fY = oldY;
                    cX = oldX + width; cY = oldY + height;
                    diagX = 1; diagY = 1 / ratio;
                    break;
            }
            let scale = ((cX - fX) * diagX + (cY - fY) * diagY) / (diagX * diagX + diagY * diagY);
            if (scale < 0) scale = 0;
            newW = scale;
            newH = scale / ratio;
        } else {
            if (width < 0) width = 0;
            if (height < 0) height = 0;

            let driveByWidth;
            if (direction === "top" || direction === "bottom")
                driveByWidth = false;
            else if (isCorner) {
                const boxRatio = height ? width / height : (width > 0 ? Infinity : 1);
                driveByWidth = this._constrainAspectRatioInner ? boxRatio <= ratio : boxRatio > ratio;
            } else driveByWidth = true;

            if (driveByWidth) {
                newW = Math.max(Math.min(width, maxW), minW);
                newH = newW / ratio;
                if (newH > maxH) { newH = maxH; newW = newH * ratio; }
                if (newH < minH) { newH = minH; newW = newH * ratio; }
            } else {
                newH = Math.max(Math.min(height, maxH), minH);
                newW = newH * ratio;
                if (newW > maxW) { newW = maxW; newH = newW / ratio; }
                if (newW < minW) { newW = minW; newH = newW / ratio; }
            }
        }

        const fromLeft = direction === "left" || direction === "bottom-left" || direction === "top-left";
        newW = Math.min(newW, fromLeft ? oldRight - bounds.left : bounds.right - oldX);
        newH = newW / ratio;
        const fromTop = direction === "top" || direction === "top-left" || direction === "top-right";
        newH = Math.min(newH, fromTop ? oldBottom - bounds.top : bounds.bottom - oldY);
        newW = newH * ratio;

        const minScale = Math.max(minW, minH * ratio);
        const maxScale = Math.min(maxW, maxH * ratio);
        if (newW < minScale) newW = minScale;
        if (newW > maxScale) newW = maxScale;
        newH = newW / ratio;

        if (newW === oldW && newH === oldH) return;

        let newX = oldX;
        let newY = oldY;
        switch (direction) {
            case "bottom-left": newX = oldRight - newW;  break;
            case "top-left":    newX = oldRight - newW;
            case "top-right":   newY = oldBottom - newH; break;
            case "left":        newX = oldRight - newW;
            case "right":       newY = oldY + oldH / 2 - newH / 2; break;
            case "top":         newY = oldBottom - newH;
            case "bottom":      newX = oldX + oldW / 2 - newW / 2; break;
        }

        this._width = newW;
        this._height = newH;
        this._isMinWidth = newW === minW;
        this._isMinHeight = newH === minH;

        if (newX !== oldX || newY !== oldY) this.move(newX, newY);
        this.updateWidth();
        this.updateHeight();
    }

    update() { this.move(); this.resize(); }

    /**
     * @param {number} [width]
     * @param {number} [height]
     * @param {boolean} [update]
     */
    setMinSize(width, height, update) {
        this._minWidth = typeof width === "number" ? width : 180;
        this._minHeight = typeof height === "number" ? height : 200;
        if (update !== false) this.resize();
    }

    /**
     * @param {number} [width]
     * @param {number} [height]
     */
    setMaxSize(width, height) {
        this._maxWidth = typeof width === "number" ? width : 180;
        this._maxHeight = typeof height === "number" ? height : 200;
        this.resize();
    }

    updateBodyOffset() {
        const bodyRect = this.getRect(true);
        return { width: this.width - bodyRect.width, height: this.height - bodyRect.height, x: this.x - bodyRect.x, y: this.y - bodyRect.y };
    }

    /**
     * @param {number} width
     * @param {number} height
     */
    resizeBody(width, height) {
        const offset = this.updateBodyOffset();
        this.resize(width + offset.width, height + offset.height);
    }

    /**
     * @param {number} x
     * @param {number} y
     */
    moveBody(x, y) {
        const offset = this.updateBodyOffset();
        this.move(x + offset.x, y + offset.y);
    }

    /**
     * @param {number} top
     * @param {number} left
     * @param {number} [right]
     * @param {number} [bottom]
     */
    setInset(top, left, right, bottom) {
        if (this.useScale) Helpers.insetElement(this.target, top, left);
        else Helpers.insetElement(this.target, top, left, right, bottom);
    }

    /** @param {string} [url] */
    openUrl(url) {
        const self = this;
        const frame = this.getOrCreateFrame(true);
        if (!frame)
            return setTimeout(() => { self.openUrl(url); }, 5);

        let timeout = -1;
        const refreshLayout = () => {
            try { self.updateBodyOffset(); self.resize(self.width, self.height); self.update(); } catch (ex) { console.warn(ex); }
        };

        frame.onload = () => {
            clearTimeout(timeout);
            self.reportState();
            refreshLayout();
            setTimeout(refreshLayout, 50);
        };

        const baseUrls = [url || this.src, this.application.distSrc];
        if (!isLocal) baseUrls.reverse();
        const urls = baseUrls.concat(this.application.altUrls || []);
        function tryNext() {
            let nextUrl;
            while (urls.length && !(nextUrl = urls.shift()));
            if (!nextUrl || !frame) return;
            frame.src = nextUrl;
            self._src = nextUrl;
            clearTimeout(timeout);
            timeout = setTimeout(tryNext, 3000);
        }

        frame.addEventListener("error", tryNext, false);

        tryNext();
    }

    refresh() { if (this.frame) this.openUrl(this.frame.src); }

    launch() {
        this._killing = false;
        if (!this.target.parentNode) this.insertIntoDOM();
        this.target.classList.remove("hidden");
        if (flags.useAnimations) {
            const target = this.target;
            const clearLaunch = () => {
                target.classList.remove("launching");
                target.removeEventListener("animationend", clearLaunch, false);
            };
            target.classList.remove("launching");
            void target.offsetWidth;
            target.classList.add("launching");
            target.addEventListener("animationend", clearLaunch, false);
            setTimeout(clearLaunch, 600);
        }
        
        this.open();
    }

    kill() {
        if (this._killing) return;
        this._killing = true;
        const parent = this.target.parentElement;
        if (parent && this.killable) parent.removeChild(this.target);
        this.target.classList.remove("open");
        this._stateOpen = false;
        this.fileOpenHandler = null;
        windowManager.saveState();
    }

    eject() { this.createPopOut(), this.close(); }

    createPopOut() {
        const body = this.body;
        const titleBar = this.titleBar;
        if (!body || !this.href) return;
        const rect = body.getBoundingClientRect();
        const v = Helpers.getViewBoxPosition();
        const th = titleBar && titleBar.getBoundingClientRect().height || 0;
        this._popupWindow = window.open(this.href, this.title || "LVOS", Helpers.stringifyWindowOpenProperties({
            scrollbars: true, resizable: true, status: false, location: false, toolbar: false, menubar: false,
            width: rect.width, height: rect.height, left: rect.left + v.x, top: rect.top + v.y + th
        }));
        if (!this._popupWindow) return;
        const self = this;
        const prev = { x: -1, y: -1, w: -1, h: -1 };
        const wChrome = Helpers.getWindowChromeHeight(window);
        const pChrome = Helpers.getWindowChromeHeight(this._popupWindow);
        this._popupPositionInterval = setInterval(() => {
            const p = self._popupWindow;
            if (!p || p.closed) { clearInterval(self._popupPositionInterval); self._popupPositionInterval = 0; self.launch(); return; }
            const ox = Math.round(p.screenX);
            const oy = Math.round(p.screenY);
            const w = Math.round(p.outerWidth);
            const h = Math.round(p.innerHeight || p.outerHeight);
            if (ox !== prev.x || oy !== prev.y) { self.moveBody(ox - window.screenX, oy - window.screenY - wChrome + pChrome); prev.x = ox; prev.y = oy; }
            if (w !== prev.w || h !== prev.h) { self.resizeBody(w, h); prev.w = w; prev.h = h; }
        }, 100);
    }

    /** @param {boolean} useTransform */
    updateUseTransform(useTransform) {
        this._useTransform = useTransform;
        const target = this.target;
        if (useTransform) target.style.top = "", target.style.left = "";
        else target.style.transform = "", target.style.webkitTransform = "",
            target.style.width = "", target.style.height = "";

        this.updateScale(this.useScale);
        this.update();
    }

    /** @param {boolean} useScale */
    updateScale(useScale) {
        this._useScale = useScale;
        const target = this.target;
        if (useScale) {
            target.style.right = "";
            target.style.bottom = "";
            this.toggleMinSizeConstraints(this.maximized);
        } else {
            if (this.useTransform) return;
            const right = this.right;
            const bottom = this.bottom;
            if (right === right) target.style.right = Helpers.toPixels(right);
            if (bottom === bottom) target.style.bottom = Helpers.toPixels(bottom);
        }
        target.classList.toggle("use-scale", useScale);

        this.update();
    }

    /** @param {boolean} [isMaximized] */
    toggleMinSizeConstraints(isMaximized) {
        this.target.style.minWidth = isMaximized ? "100%" : Helpers.toPixels(this.minWidth);
        this.target.style.minHeight = isMaximized ? "100%" : Helpers.toPixels(this.minHeight);
    }

    /** @returns {DialogState} */
    getState() {
        return { title: this.title || this.id || "Unc", x: this.x, y: this.y, z: this.z, width: this.width || this.minWidth, height: this.height || this.minHeight, open: this._stateOpen || this.isOpen || false, maximized: this.maximized };
    }

    /** @param {Partial<DialogState>} state */
    loadState(state) {
        if ("open" in state)
            if (state.open) this.launch();
            else this.toggleOpen(false);
        if ("title" in state) this.title = state.title;
        if ("x" in state || "y" in state)
            this.move("x" in state ? state.x : this.x, "y" in state ? state.y : this.y, true, false);
        if ("z" in state && typeof state.z === "number") this.setZ(state.z);
        if ("width" in state || "height" in state)
            this.resize("width" in state ? state.width : this.width, "height" in state ? state.height : this.height);
        if ("maximized" in state) this.toggleMaximized(state.maximized === true);
    }

    /** @param {string} id */
    getElementById(id) {
        const frame = this.frame;
        return frame && frame.contentDocument && frame.contentDocument.getElementById(id);
    }

    insertIntoDOM() {
        const container = document.getElementById("window-section");
        if (container) container.appendChild(this.target);
        this.attachWindowTarget();
    }

    /**
     * @param {string} id The id of the element
     * @param {string} [stylesheet] The stylesheet the pip window should use
     */
    moveElementIntoPipById(id, stylesheet) {
        const targetElement = this.getElementById(id);
        if (targetElement && Modern) Modern.toggleElementPip(targetElement, window => {
            window.onresize = () => {
                if (!(targetElement instanceof HTMLCanvasElement)) return;
                targetElement.width = targetElement.clientWidth;
                targetElement.height = targetElement.clientHeight;
            };
        }, stylesheet);
    }
}

//#endregion

//#region DragAction

/** @class */
class DragAction {
    constructor() {
        /** @type {DragFunction} */
        this.execute = () => {};
        /** @type {DragFunction[]} */
        const resizeFunctions = [
            function move(dialog, offset, d){ dialog.move(offset.startX + d.x, offset.startY + d.y); },
            function top(dialog, offset, d){ dialog.resize(offset.width, offset.height - d.y, "top"); },
            function right(dialog, offset, d){ dialog.resize(offset.width + d.x, offset.height, "right"); },
            function bottom(dialog, offset, d){ dialog.resize(offset.width, offset.height + d.y, "bottom"); },
            function left(dialog, offset, d){ dialog.resize(offset.width - d.x, offset.height, "left"); },
            function topLeft(dialog, offset, d){ dialog.resize(offset.width - d.x, offset.height - d.y, "top-left"); },
            function topRight(dialog, offset, d){ dialog.resize(offset.width + d.x, offset.height - d.y, "top-right"); },
            function bottomRight(dialog, offset, d){ dialog.resize(offset.width + d.x, offset.height + d.y, "bottom-right"); },
            function bottomLeft(dialog, offset, d){ dialog.resize(offset.width - d.x, offset.height + d.y, "bottom-left"); }
        ];
        this.resizeFunctions = resizeFunctions;
        this.direction = 0;
    }

    /** @param {number} [direction] */
    set(direction) { this.execute = this.resizeFunctions[this.direction = direction || 0] || (() => {}); }
}

//#endregion

let fullscreenBlurWatchInstalled = false;

function updateFullscreenBlurState() {
	const anyFullscreen = !!document.querySelector(".window.open.maximized");
	document.body.classList.toggle("no-blur", anyFullscreen && flags.noBlurFullscreen === true);
	ensureFullscreenBlurWatch();
}

function ensureFullscreenBlurWatch() {
	if (fullscreenBlurWatchInstalled || typeof MutationObserver === "undefined" || !document.body) return;
	fullscreenBlurWatchInstalled = true;
	new MutationObserver(updateFullscreenBlurState).observe(document.body, {
		childList: true,
		subtree: true,
		attributes: true,
		attributeFilter: ["class"]
	});
}

//#region Event Listeners

window.addEventListener("resize", WindowManager.updateWindowRect, false);
window.addEventListener("load", WindowManager.updateWindowRect, false);
window.addEventListener("load", updateFullscreenBlurState, false);
// window.addEventListener("unload", function() { windowManager && windowManager.saveState(); }, false);
window.addEventListener("dragover", ev => {
	if (!Helpers.hasLvosFilePayload || !Helpers.hasLvosFilePayload(ev)) Helpers.cancelDomEvent(ev);
}, false);
window.addEventListener("drop", e => { e.preventDefault(); }, false);

//#endregion

//#region Global Variables

/** @type {VulpOS} TODO: WHy is it reffing itself */
var os = new VulpOS(flags);
window.os = os;
/** @type {WindowManager} */
var windowManager = os.wm;
window.windowManager = windowManager;
windowManager.isWindowUpdatesEnabled = true;

//#endregion

/*\  The purpose is for this website to be functional on every browser that's less than or a decade old. I created my own polyfills for some functions that don't exist in ES5, so performance on ES6 browsers is expected to be better. Meow.
 * \  Tested and confirmed functional (can work on stuff I haven't tested too.):
 *  \  Chrome for Android Chrome targeting 36 and up.
 *   \  FireFox 115 ESR and up (should work on any version that's less than 10 years old, or at least has ES5 support (2009))
 *    \  Chromium 36 (That means Chrome, Edge Chromium, Brave, Opera, ...)
 *    /  ToDo: Test on Safari on macOS 10.7 Lion and 10.15 Catalina when I have time to do so. Same goes for Firefox and Chrome versions that I have installed on these systems. From the tests in Dialogs 8.1 I expect this to work fine!
 *   /  Internet Explorer 11 Trident + EdgeHTML 12-18 (Edge Legacy)
 *  /  Pale Moon 34
 * /  Safari 5+ (Windows and Mac OS X)
\*/
