
//#region Foundational Helpers

const isBlink = "chrome" in window;
const isIE = typeof window !== "undefined" && typeof document !== "undefined" && !!window.MSInputMethodContext && document.documentMode === 11;
/** @type {"webkitTransitionEnd" | "transitionend"} */
const transitionEndEvent = ("transition" in document.documentElement.style) ? "transitionend" : ("webkitTransition" in document.documentElement.style) ? "webkitTransitionEnd" : "transitionend";
const capabilities = {
	supportsTransitions: true,
	supportsTransform: true,
	supportsPointer: typeof window !== "undefined" && "PointerEvent" in window  && !("MSPointerEvent" in window)
};
(() => {
	const style = document.createElement("div").style;
	capabilities.supportsTransitions = ("transition" in style ||"WebkitTransition" in style ||"MozTransition" in style ||"OTransition" in style ||"msTransition" in style);
	capabilities.supportsTransform = ( "transform" in style || "webkitTransform" in style || "msTransform" in style || "mozTransform" in style || "OTransform" in style);
})();

/** @class */
class Helpers {
    /**
     * @param {string} url
     * @param {()=>void} callback
     */
    static loadScript(url, callback) {
        const script = document.createElement("script");
        script.src = url;

        script.onload = callback;

        document.head.appendChild(script);
    }

    /** @param {Event} event */
    static cancelDomEvent(event) {
        try {
            if (typeof event.preventDefault === "function") event.preventDefault();
            if (typeof event.stopPropagation === "function") event.stopPropagation();
            event.returnValue = false;
            event.cancelBubble = true;
            return false;
        } catch(ex) { console.warn("Failed co tancel dom evemnt.txt", ex); }
        return false;
    }

    /** @param {string} url */
    static getFaviconUrl(url) { return `https://${Helpers.getDomain(url)}/favicon.ico`; }

    /** @param {string} url */
    static getDomain(url) {
        const regged = url.replace(/^[a-z]+:\/\/+/i, "").split("/")[0];
        return regged && regged.split("?")[0];
    }

    /** @param {string} url */
    static getSiteName(url) {
        const domain = Helpers.getDomain(url);
        const parts = domain && domain.split(".");
        const name = parts && (parts.length >= 2 ? parts[parts.length - 2] : parts[0]);
        return name ? name.charAt(0).toUpperCase() + name.slice(1) : null;
    }

    /**
     * @param {any} [object]
     * @returns {object is HTMLElement}
     */
    static isElement(object) { return object && ("nodeType" in object) || false; }

    /** @param {Window} window */
    static getWindowChromeHeight(window) {
        return window.outerHeight - Helpers.getViewportHeight();
    }

    static translateElement(element, x, y) { Helpers.transformElement(element, { x, y }); }

    static transformElement(element, t) {
        let transform = "";
        if (t.x && t.y) transform += `translate(${Helpers.toPixels(t.x)},${Helpers.toPixels(t.y)})`;
        else if (t.x && t.y && t.z) transform += `translate(${Helpers.toPixels(t.x)},${Helpers.toPixels(t.y)},${Helpers.toPixels(t.z)})`;
        else if (t.x) transform += `translateX(${Helpers.toPixels(t.x)})`;
        else if (t.y) transform += `translateY(${Helpers.toPixels(t.y)})`;
        else if (t.z) transform += `translateZ(${Helpers.toPixels(t.z)})`;
        if (t.skewX) transform += ` skewX(${Helpers.toDegrees(t.skewX)})`;
        if (t.scaleX === 1) t.scaleX = undefined;
        if (t.scaleY === 1) t.scaleY = undefined;
        if (t.scaleX && t.scaleY) transform += `scale(${t.scaleX},${t.scaleY})`;
        else if (t.scaleX) transform += `scaleX(${t.scaleX})`;
        else if (t.scaleY) transform += `scaleY(${t.scaleY})`;
        if (t.rotate) transform += `rotate(${Helpers.toDegrees(t.rotate)})`;
        if (t.rotateX) transform += `rotateX(${Helpers.toDegrees(t.rotateX)})`;
        if (t.rotateY) transform += `rotateY(${Helpers.toDegrees(t.rotateY)})`;
        if (t.rotateZ) transform += `rotateZ(${Helpers.toDegrees(t.rotateZ)})`;
        if ("msTransform" in element.style) element.style.msTransform = transform;
        else element.style.transform = transform;
    }

    /**
     * @param {HTMLElement} element
     * @param {number} top
     * @param {number} [left]
     * @param {number} [right]
     * @param {number} [bottom]
     */
    static insetElement(element, top, left, right, bottom) {
        if ("inset" in element.style)
            if (typeof left === "undefined") element.style.inset = Helpers.toPixels(top);
        else element.style.inset = `${Helpers.toPixels(top)} ${Helpers.toPixels(right || 0)} ${Helpers.toPixels(bottom || 0)} ${Helpers.toPixels(left)}`;
        else {
            if (typeof left === "undefined") left = top, right = top, bottom = top;
            element.style.top = Helpers.toPixels(top);
            element.style.left = Helpers.toPixels(left);
            if (typeof right !== "undefined") element.style.right = Helpers.toPixels(right);
            if (typeof bottom !== "undefined") element.style.bottom = Helpers.toPixels(bottom);
        }
    }

    /**
     * @param {HTMLElement} element
     * @param {string} className
     * @param {boolean} [enabled]
     */
    static setClass(element, className, enabled) {
        const re = new RegExp(`(^|\\s)${className}(\\s|$)`);
        if (typeof enabled === "undefined") enabled = !element.className.includes(className);
        if (enabled && !re.test(element.className)) element.className = (`${element.className} ${className}`).replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
        if (!enabled) element.className = element.className.replace(re, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
        return element.className.includes(className);
    }

    /**
     * @param {HTMLElement} element
     * @param {number} [index]
     */
    static getRect(element, index) {
        return index && element.getClientRects()[index] || element.getBoundingClientRect();
    }

    static getOverlay() { return document.getElementById("overlay"); }

    /** @param {WindowOpenProperties} properties */
    static stringifyWindowOpenProperties(properties) {
        return JSON.stringify(properties).replace(/true/g, "yes").replace(/false/g, "no").replace(/:/g, "=").replace(/[}{"]/g, "");
    }

    static getViewBoxPosition() {
        return { x: window.screenLeft, y: window.screenTop };
    }

    static getViewportHeight() {
        const rect = WindowManager._windowRect;
        if (rect && rect.height) return rect.height;
        return window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || (document.body && document.body.clientHeight) || 0;
    }

    static getViewportWidth() {
        const rect = WindowManager._windowRect;
        if (rect && rect.width) return rect.width;
        return window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || (document.body && document.body.clientWidth) || 0;
    }

    static toPixels(/** @type {number} */value) { return `${Math.round(value || 0)}px`; }
    static toDegrees(/** @type {number} */value) { return `${Math.round(value)}deg`; }

    /** @param {number} pixels */
    static pixelsToCentimeters(pixels) {
        return (pixels * 2.54 / 96) * (window.devicePixelRatio || 1);
    }

    /** @param {string} text */
    static fromPixels(text) {
        if (text !== null) try {
            return typeof text === "number" ? text : parseInt(text.replace("px", ""));
        } catch (ex) { console.warn("Failed to parse pixels:", ex); }
        return 0;
    }

    /**
     * @param {HTMLElement} element
     * @param {(this: any) => void} [onToggled] Applies the change. Runs synchronously.
     * @param {any} [thisArg]
     */
    static flipElement(element, onToggled, thisArg) {
        const first = element.getBoundingClientRect();

        const previousTransition = element.style.transition;
        element.style.transition = "none";

        if (onToggled) onToggled.call(thisArg || element);

        const last = element.getBoundingClientRect();
        const dx = first.left - last.left;
        const dy = first.top - last.top;
        const scaleX = last.width ? first.width / last.width : 1;
        const scaleY = last.height ? first.height / last.height : 1;

        element.style.transformOrigin = "top left";
        element.style.translate = `${Helpers.toPixels(dx)} ${Helpers.toPixels(dy)}`;
        element.style.scale = `${scaleX} ${scaleY}`;

        void element.offsetWidth;

        element.style.transition = previousTransition;
        element.classList.add("animating", "flipping");

        element._flipFrame = window.requestAnimationFrame(() => {
            element._flipFrame = 0;
            element.style.translate = "0px 0px";
            element.style.scale = "1";
        });
    }

    /**
     * Undoes everything {@link flipElement} wrote, so the element is back to its own state.
     * @param {HTMLElement} element
     */
    static clearFlip(element) {
        if (element._flipFrame) window.cancelAnimationFrame(element._flipFrame), element._flipFrame = 0;
        element.style.translate = "";
        element.style.scale = "";
        element.style.transformOrigin = "";
        element.classList.remove("flipping");
    }

    /**
     * @template {Record<string, any> | HTMLElement} [T=HTMLElement]
     * @param {HTMLElement} element
     * @param {(this: T) => void} [onToggled]
     * @param {TransitionEndCallback} [onTransitionEnd]
     * @param {(this: T) => void} [onEnd]
     * @param {T} [thisArg]
     * @param {number} [timeout]
     * @param {boolean} [flip] Play the toggled change as a FLIP (see {@link flipElement}).
     */
    static animateElement(element, onToggled, onTransitionEnd, onEnd, thisArg, timeout, flip) {
        /** @type {T} */
        const boundContext = thisArg || element;

        /** @type {AnimationState | null} */
        let state = null;

        const callEnd = cancelled => {
            if (!state || !state.active) return;
            state.active = false;
            if (state.timer) clearTimeout(state.timer);
            if (state.frame) window.cancelAnimationFrame(state.frame);
            if (state.handler) element.removeEventListener(transitionEndEvent, state.handler, false);
            if (element._animationState === state) element._animationState = null;

            element.classList.remove("animating", "animating-inset", "animating-transform");
            if (flip) Helpers.clearFlip(element);
            if (!cancelled && onEnd) onEnd.call(boundContext);
        };

        const previous = element._animationState;
        if (previous && previous.cancel) previous.cancel();

        state = element._animationState = { timer: 0, frame: 0, handler: null, active: true, flip: !!flip, cancel() { callEnd(true); } };

        if (!flags.useAnimations) {
            if (onToggled) onToggled.call(boundContext);
            return callEnd();
        }

        state.timer = timeout && setTimeout(callEnd, timeout) || 0;

        if (capabilities.supportsTransitions) {
            if (flip)
                Helpers.flipElement(element, onToggled, boundContext);
            else element.classList.add("animating");

            /** @type {(ev: TransitionEvent)=>void} */
            const animationHandler = event => {
                if (onTransitionEnd) {
                    if (typeof onTransitionEnd === "string") {
                        if (event.propertyName !== onTransitionEnd) return;
                    } else if (!onTransitionEnd(event.propertyName)) return; // TODO these ifs can probably be made one
                }

                element.removeEventListener(transitionEndEvent, animationHandler, false);
                clearTimeout(state.timer);
                callEnd();
            };

            state.handler = animationHandler;
            element.addEventListener(transitionEndEvent, animationHandler, false);
        }

        if (!flip || !capabilities.supportsTransitions) {
            state.frame = window.requestAnimationFrame(() => {
                state.frame = 0;
                if (onToggled) onToggled.call(boundContext);
            });
        }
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

    /**
     * @param {string} text
     * @returns {string}
     */
    static formatCamelCase(text) {
        if (!text) return "";
        const result = text.replace(/([A-Z])/g, " $1");
        return result.charAt(0).toUpperCase() + result.slice(1);
    }

    /** @param {Element | null} element @param {ParentNode} [scope] */
    static selectFileItem(element, scope) {
        const root = scope || closestFolderContent(element) || document;
        const selected = root.querySelectorAll(".file-item.selected");

        for (const selectedItem of selected) {
            if (selectedItem && selectedItem !== element) selectedItem.classList.remove("selected");
        }

        if (element) element.classList.add("selected");
    }

    /** @param {DOMRect} rect @param {boolean} additive @param {ParentNode} [scope] */
    static selectFileItemsInRect(rect, additive, scope) {
        const items = (scope || document).querySelectorAll(".file-item");

        for (const item of items) {
            if (!item) continue;
            const itemRect = item.getBoundingClientRect();
            const hit = !(itemRect.right < rect.left || itemRect.left > rect.right || itemRect.bottom < rect.top || itemRect.top > rect.bottom);
            if (hit) item.classList.add("selected");
            else if (!additive) item.classList.remove("selected");
        }
    }

    /**
     * Installs the rubber-band selector on a folder view. The listeners live on the
     * folder's own document so views hosted in frames work the same as the desktop.
     * @param {HTMLElement} folder
     */
    static installFolderSelector(folder) {
        if (!folder || folder.getAttribute("data-file-selector") === "installed") return;
        folder.setAttribute("data-file-selector", "installed");

        const doc = folder.ownerDocument;
        const selector = /** @type {HTMLElement} */ (folder.querySelector(".selector") || doc.createElement("div"));
        const pointer = !!capabilities.supportsPointer;
        const downEvent = pointer ? "pointerdown" : "mousedown";
        const moveEvent = pointer ? "pointermove" : "mousemove";
        const upEvent = pointer ? "pointerup" : "mouseup";
        let startX = 0;
        let startY = 0;
        let additive = false;
        let dragging = false;

        /** @param {Event} ev */
        const localPoint = ev => {
            const mouse = /** @type {MouseEvent} */ (ev);
            const rect = folder.getBoundingClientRect();
            return { x: mouse.clientX - rect.left, y: mouse.clientY - rect.top };
        };

        /** @param {Event} ev */
        const onMove = ev => {
            if (!dragging) return;
            const mouse = /** @type {MouseEvent} */ (ev);
            const rect = folder.getBoundingClientRect();
            const fromX = startX - rect.left;
            const fromY = startY - rect.top;
            const toX = mouse.clientX - rect.left;
            const toY = mouse.clientY - rect.top;

            Helpers.translateElement(selector, Math.min(fromX, toX), Math.min(fromY, toY));
            selector.style.width = Helpers.toPixels(Math.abs(toX - fromX));
            selector.style.height = Helpers.toPixels(Math.abs(toY - fromY));
            Helpers.selectFileItemsInRect(selector.getBoundingClientRect(), additive, folder);
        };

        const onUp = () => {
            if (!dragging) return;
            dragging = false;
            doc.removeEventListener(moveEvent, onMove, false);
            doc.removeEventListener(upEvent, onUp, false);

            const dragged = parseFloat(selector.style.width) > 3 || parseFloat(selector.style.height) > 3;
            if (!dragged) Helpers.selectFileItem(null, folder);
            if (selector.parentNode) selector.parentNode.removeChild(selector);
        };

        selector.className = "selector";
        selector.style.left = "0";
        selector.style.top = "0";

        folder.addEventListener(downEvent, /** @param {Event} ev */ ev => {
            const mouse = /** @type {MouseEvent} */ (ev);
            if (mouse.button !== undefined && mouse.button !== 0) return;
            additive = !!(mouse.shiftKey || mouse.ctrlKey || mouse.metaKey);
            if (!additive) Helpers.selectFileItem(null, folder);
            startX = mouse.clientX;
            startY = mouse.clientY;

            const point = localPoint(mouse);
            Helpers.translateElement(selector, point.x, point.y);
            selector.style.width = "0px";
            selector.style.height = "0px";
            if (selector.parentNode !== folder) folder.appendChild(selector);

            dragging = true;
            doc.addEventListener(moveEvent, onMove, false);
            doc.addEventListener(upEvent, onUp, false);
        }, false);
    }

    static addDesktopFile(
        file,
        clientX,
        clientY,
        onFileClick,
        onFileDoubleClick,
        folder = document.getElementById("desktop-folder")
    ) {
        if (!folder || !file) return null;
        const list = Helpers.createList([{
            label: typeof file === "string" ? fileNameFromSource(file) : (file.name || "file"),
            icon: "Assets/icon-192.png",
            onFileClick,
            onFileDoubleClick: onFileDoubleClick || defaultFileDoubleClick
        }]);
        const element = list.firstChild;
        if (!element) return null;
        element.lvFile = file;
        placeFileElement(element, folder, clientX, clientY);
        return element;
    }

    static getDesktopFile(element) {
        return element ? element.lvFile : null;
    }

    static getFileExtension(value) {
        let name = "";

        if (typeof value === "string") name = value;
        else if (value && typeof value === "object") {
            if (typeof File !== "undefined" && value instanceof File) name = value.name;
            else if (typeof value.pathname === "string") name = value.pathname;
            else if (typeof value.href === "string") name = value.href;
            else if (typeof value.name === "string") name = value.name;
        }

        if (!name) return "";
        name = name.split(/[?#]/, 1)[0].replace(/\\/g, "/");
        name = name.substring(name.lastIndexOf("/") + 1);

        const dot = name.lastIndexOf(".");
        if (dot <= 0 || dot === name.length - 1) return "";
        return name.substring(dot + 1).toLowerCase();
    }

    static isImageUrl(value) {
        if (typeof value !== "string") return false;
        const trimmed = value.trim();
        if (!trimmed) return false;
        if (/^data:image\//i.test(trimmed)) return true;
        return ["jpg", "jpeg", "png", "webp", "gif"].includes(Helpers.getFileExtension(trimmed));
    }

    static getImageUrlFromDrop(ev) {
        const dt = ev && ev.dataTransfer;
        if (!dt || isRealFileDrag(ev) || hasFilePayload(ev)) return null;

        function read(type) {
            try { return dt.getData(type) || ""; } catch (ex) { return ""; }
        }

        function firstLine(value) {
            const line = String(value || "").split(/\r?\n/, 1)[0];
            return line ? line.trim() : "";
        }

        const direct = [
            read("text/x-moz-url"),
            read("URL"),
            read("text/uri-list"),
            read("text/plain"),
            read("Text")
        ];

        for (let i = 0; i < direct.length; i++) {
            const candidate = firstLine(direct[i]);
            if (candidate && Helpers.isImageUrl(candidate)) return candidate;
        }

        const html = read("text/html");
        if (!html) return null;

        const match = html.match(/<img\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/i) ||
            html.match(/<img\b[^>]*\bsrc\s*=\s*([^\s>]+)/i);
        let source = match ? (match[2] || match[1] || "") : "";
        if (!source) return null;

        source = source.replace(/&amp;/gi, "&").trim();
        return Helpers.isImageUrl(source) ? source : null;
    }

    static logDroppedData(ev, label) {
        try {
            const dt = ev && ev.dataTransfer;
            console.log("[drop debug]", label || "unknown drop", {
                types: dt && dt.types ? Array.prototype.slice.call(dt.types) : null,
                files: dt && dt.files ? Array.prototype.map.call(dt.files, f => ({
                    name: f.name,
                    type: f.type,
                    size: f.size
                })) : null,
                items: dt && dt.items ? Array.prototype.map.call(dt.items, it => ({
                    kind: it.kind,
                    type: it.type
                })) : null
            });
            if (dt && dt.types) {
                for (const t of dt.types) {
                    try { console.log(`[drop debug] getData(${t}):`, dt.getData(t)); }
                    catch (e) { console.log(`[drop debug] getData(${t}) failed:`, e); }
                }
            }
        } catch (e) { console.warn("[drop debug] failed:", e); }
    }

    static prepareFileDropTarget(folder) {
        if (!folder || folder._fileDropTargetReady) return;
        folder._fileDropTargetReady = true;

        folder.addEventListener("dragover", ev => {
            ev.preventDefault();
            if (ev.dataTransfer) ev.dataTransfer.dropEffect = isRealFileDrag(ev) ? "copy" : "move";
        }, false);

        folder.addEventListener("drop", ev => {
            if (!ev.dataTransfer) return;

            if (isRealFileDrag(ev)) {
                ev.preventDefault();
                ev.stopPropagation();
                if (typeof handleWallpaperDrop === "function") handleWallpaperDrop(ev, folder);
                else {
                    const files = ev.dataTransfer.files;
                    for (let i = 0; i < files.length; i++)
                        Helpers.addDesktopFile(files[i], ev.clientX + i * 24, ev.clientY + i * 24, undefined, undefined, folder);
                }
                return;
            }

            const imageUrl = Helpers.getImageUrlFromDrop(ev);
            if (imageUrl) {
                ev.preventDefault();
                ev.stopPropagation();
                Helpers.addDesktopFile(imageUrl, ev.clientX, ev.clientY, undefined, undefined, folder);
                return;
            }

            const raw = ev.dataTransfer.getData("application/x-lvos-file");
            if (!raw) { Helpers.logDroppedData(ev, "folder: no lvos payload"); return; }
            ev.preventDefault();
            ev.stopPropagation();

            let payload;
            try { payload = JSON.parse(raw); } catch (ex) { Helpers.logDroppedData(ev, "folder: bad json"); return; }
            const source = findDropSource(payload, ev, folder);

            let node = ev.target;
            let inList = false;
            while (node && node !== folder) {
                if (node.nodeName === "UL") { inList = true; break; }
                node = node.parentNode;
            }

            if (!inList) {
                placeFileElement(source, folder, ev.clientX, ev.clientY);
                return;
            }

            dockFileElement(source);
            (folder.querySelector("ul") || folder).appendChild(source);
            Helpers.selectFileItem(source);
        }, false);
    }

    static normalizeLayoutIcons(icons) {
        const out = {};
        if (!icons || typeof icons !== "object") return out;
        for (const key in icons) {
            if (!Object.prototype.hasOwnProperty.call(icons, key)) continue;
            const entry = icons[key];
            if (!entry || typeof entry !== "object") continue;
            if (typeof entry.x !== "number" || typeof entry.y !== "number") continue;
            if (!isFinite(entry.x) || !isFinite(entry.y)) continue;
            out[String(key)] = { x: entry.x, y: entry.y };
        }
        return out;
    }

    static hasScrollableAncestor(folder) {
        let node = folder ? folder.parentElement : null;
        while (node && node !== document.body && node !== document.documentElement) {
            try {
                const view = node.ownerDocument && node.ownerDocument.defaultView ? node.ownerDocument.defaultView : window;
                const style = view.getComputedStyle(node);
                const overflow = style.overflowY || style.overflow;
                if (overflow === "auto" || overflow === "scroll") return true;
            } catch (ex) {}
            node = node.parentElement;
        }
        return false;
    }

    static clampIconPosition(folder, x, y) {
        const itemW = 80;
        const itemH = 88;
        const pad = 8;
        const width = folder.clientWidth || (folder.getBoundingClientRect ? folder.getBoundingClientRect().width : 0) || 1024;
        const scrollable = Helpers.hasScrollableAncestor(folder);
        const maxX = Math.max(0, width - itemW - pad);
        let clampedX = Math.max(pad, Math.min(x, maxX + pad));
        clampedX = Math.max(0, Math.min(clampedX, Math.max(0, width - itemW)));
        let clampedY = Math.max(0, y);
        if (!scrollable) {
            const height = folder.clientHeight || (folder.getBoundingClientRect ? folder.getBoundingClientRect().height : 0) || (window.innerHeight || 768);
            clampedY = Math.min(clampedY, Math.max(0, height - itemH));
        }
        return { x: Math.round(clampedX), y: Math.round(clampedY) };
    }

    static clearFolderLayout(folder) {
        if (!folder) return;
        if (typeof folder._layoutUnwatch === "function") {
            try { folder._layoutUnwatch(); } catch (ex) {}
        }
        folder._layoutUnwatch = null;
        folder._layoutFolder = null;
        folder._layoutIcons = null;
        const items = folder.querySelectorAll ? folder.querySelectorAll(".file-item") : [];
        for (let i = 0; i < items.length; i++) {
            if (!items[i]._layoutFolder) continue;
            items[i]._layoutFolder = null;
            items[i].style.position = "";
            items[i].style.left = "";
            items[i].style.top = "";
            items[i].style.margin = "";
        }
        if (folder.style) folder.style.minHeight = "";
    }

    static installFolderLayout(folder, folderPath, icons) {
        if (!folder || !folderPath) return;
        Helpers.clearFolderLayout(folder);
        folder._layoutFolder = folderPath;
        folder._layoutIcons = Helpers.normalizeLayoutIcons(icons);
        const os = window.os;
        if (os && typeof os.watchLayout === "function") {
            folder._layoutUnwatch = os.watchLayout(folderPath, nextIcons => {
                if (folder._layoutFolder !== folderPath) return;
                folder._layoutIcons = Helpers.normalizeLayoutIcons(nextIcons);
                Helpers.repositionFolderIcons(folder);
            });
        }
        const items = folder.querySelectorAll(".file-item");
        for (let i = 0; i < items.length; i++) {
            items[i]._layoutFolder = folderPath;
            if (!items[i]._layoutName) {
                const label = items[i].querySelector("label");
                items[i]._layoutName = label ? String(label.textContent || "") : "";
            }
        }
        Helpers.repositionFolderIcons(folder);
    }

    static repositionFolderIcons(folder) {
        if (!folder || !folder._layoutFolder) return;
        const nodes = folder.querySelectorAll(".file-item");
        const elements = [];
        let i;
        for (i = 0; i < nodes.length; i++) {
            if (!nodes[i] || !nodes[i]._layoutName) continue;
            if (nodes[i]._layoutFolder && nodes[i]._layoutFolder !== folder._layoutFolder) continue;
            elements.push(nodes[i]);
        }
        const icons = Helpers.normalizeLayoutIcons(folder._layoutIcons);
        const itemW = 80;
        const itemH = 88;
        const cellW = 88;
        const cellH = 96;
        const pad = 8;
        const width = folder.clientWidth || (folder.getBoundingClientRect ? folder.getBoundingClientRect().width : 0) || 1024;
        const scrollable = Helpers.hasScrollableAncestor(folder);
        const height = folder.clientHeight || (folder.getBoundingClientRect ? folder.getBoundingClientRect().height : 0) || (window.innerHeight || 768);
        const maxX = Math.max(0, width - itemW);
        const maxY = scrollable ? Infinity : Math.max(0, height - itemH);
        const occupied = [];
        const pending = [];
        let maxBottom = 0;

        function overlaps(x, y) {
            for (const o of occupied) {
                if (x < o.x + itemW && x + itemW > o.x && y < o.y + itemH && y + itemH > o.y) return true;
            }

            return false;
        }

        function place(element, x, y) {
            x = Math.max(0, Math.min(x, maxX));
            y = Math.max(0, y);
            if (!scrollable) y = Math.min(y, maxY);
            x = Math.round(x);
            y = Math.round(y);
            element.style.position = "absolute";
            element.style.left = Helpers.toPixels(x);
            element.style.top = Helpers.toPixels(y);
            element.style.margin = "0";
            occupied.push({ x, y });
            if (y + itemH > maxBottom) maxBottom = y + itemH;
        }

        for (i = 0; i < elements.length; i++) {
            const icon = icons[elements[i]._layoutName];
            if (icon) place(elements[i], icon.x, icon.y);
            else pending.push(elements[i]);
        }

        const maxCols = Math.max(1, Math.floor((width - pad) / cellW));
        const maxRows = scrollable ? 1000 : Math.max(1, Math.floor((maxY - pad) / cellH) + 1);
        function findFree() {
            for (let row = 0; row < maxRows; row++) {
                for (let col = 0; col < maxCols; col++) {
                    const x = pad + col * cellW;
                    let y = pad + row * cellH;
                    if (!scrollable && y > maxY) y = maxY;
                    if (!overlaps(x, y)) return { x, y };
                }
            }
            return { x: pad, y: scrollable ? pad + maxRows * cellH : maxY };
        }

        for (i = 0; i < pending.length; i++) {
            const spot = findFree();
            place(pending[i], spot.x, spot.y);
        }

        if (scrollable) {
            const parentHeight = folder.parentElement ? folder.parentElement.clientHeight : 0;
            const minHeight = Math.max(maxBottom + pad, parentHeight);
            folder.style.minHeight = Helpers.toPixels(minHeight);
        }
    }

    static saveDroppedIconPosition(folder, element, x, y) {
        if (!folder || !folder._layoutFolder || !element || !element._layoutName) return;
        if (element._layoutFolder && element._layoutFolder !== folder._layoutFolder) return;
        element._layoutFolder = folder._layoutFolder;
        const icons = Helpers.normalizeLayoutIcons(folder._layoutIcons);
        icons[element._layoutName] = { x: Math.round(x), y: Math.round(y) };
        folder._layoutIcons = icons;
        const parentHeight = folder.parentElement ? folder.parentElement.clientHeight : 0;
        const needed = y + 88 + 8;
        const current = parseFloat(folder.style.minHeight) || 0;
        if (needed > current) folder.style.minHeight = Helpers.toPixels(Math.max(needed, parentHeight));
        const os = window.os;
        if (os && typeof os.saveLayout === "function") os.saveLayout(folder._layoutFolder, icons, () => {});
    }

    static prepareFileItem(element, item) {
        const downEvent = capabilities.supportsPointer ? "pointerdown" : "mousedown";
        element.id = `lv-file-${++fileItemCounter}`;
        element.draggable = true;
        if (item && item.file !== undefined) element.lvFile = item.file;

        element.addEventListener(downEvent, ev => {
            if (ev.button !== undefined && ev.button !== 0) return;
            ev.stopPropagation();
            Helpers.selectFileItem(element);
        }, false);

        element.addEventListener("click", () => {
            if (item.onFileClick) item.onFileClick(element.lvFile || null, element);
        }, false);

        element.addEventListener("dblclick", () => {
            if (item.onFileDoubleClick) item.onFileDoubleClick(element.lvFile || null, element);
        }, false);

        element.addEventListener("dragstart", ev => {
            if (!ev.dataTransfer) return;
            const image = element.querySelector("img");
            if (image && typeof ev.dataTransfer.setDragImage === "function")
                ev.dataTransfer.setDragImage(image, image.offsetWidth / 2, image.offsetHeight / 2);
            ev.dataTransfer.effectAllowed = "move";
            const fileData = item.file;
            let filePath = "";
            if (typeof fileData === "string") filePath = fileData;
            else if (fileData && typeof fileData.path === "string") filePath = fileData.path;
            else if (fileData && typeof fileData.file === "string") filePath = fileData.file;
            const dragPayload = {
                id: element.id,
                name: item.label,
                icon: item.icon,
                origin: Helpers.dragOrigin
            };
            if (filePath) dragPayload.path = filePath;
            if (fileData && typeof fileData === "object" && typeof fileData.appId === "string") dragPayload.appId = fileData.appId;
            else if (element.getAttribute("data-app-id")) dragPayload.appId = element.getAttribute("data-app-id");
            ev.dataTransfer.setData("application/x-lvos-file", JSON.stringify(dragPayload));
            ev.dataTransfer.setData("text/plain", item.label);
            Helpers.selectFileItem(element);
            element.classList.add("dragging");
        }, false);

        element.addEventListener("dragend", () => { element.classList.remove("dragging"); }, false);
    }

    /** @param {IOItemList} items */
    static createList(items) {
        const list = document.createElement("ul");

        items.forEach(item => {
            if (!item) return;
            const li = document.createElement("li");

            if ("state" in item) { // Checkbox/toggle
                var label = document.createElement("label");
                label.appendChild(document.createTextNode(item.label));

                const toggle = document.createElement("input");
                toggle.type = "checkbox";
                toggle.checked = !!item.state;
                toggle.onchange = () => { item.onInput(toggle.checked); };

                label.appendChild(toggle);
                li.appendChild(label);
            } else if ("options" in item && "onInput" in item) { // Select
                var label = document.createElement("label");
                label.appendChild(document.createTextNode(item.label));

                const select = document.createElement("select");
                (item.options || []).forEach(option => {
                    const optionElement = document.createElement("option");
                    optionElement.value = option.value;
                    optionElement.textContent = option.label;
                    select.appendChild(optionElement);
                });
                select.value = item.value == null ? "" : String(item.value);
                select.onchange = () => { item.onInput(select.value); };

                label.appendChild(select);
                li.appendChild(label);
            } else if ("onClick" in item) { // Button?
                var button = document.createElement("button");
                button.onclick = () => { item.onClick(); };
                button.textContent = item.label;

                li.appendChild(button);
            } else if ("value" in item && "onInput" in item) { // Text/number/range input
                var label = document.createElement("label");
                label.appendChild(document.createTextNode(item.label));

                const input = document.createElement("input");
                input.type = item.type || "text";
                const isNumeric = item.type === "number" || item.type === "range";
                if (isNumeric) {
                    if (typeof item.min === "number") input.min = String(item.min);
                    if (typeof item.max === "number") input.max = String(item.max);
                    if (typeof item.step === "number") input.step = String(item.step);
                }
                input.value = item.value == null ? "" : String(item.value);
                if (item.placeholder) input.placeholder = item.placeholder;

                let valueLabel = null;
                if (item.type === "range") {
                    valueLabel = document.createElement("span");
                    valueLabel.className = "ui-range-value";
                    valueLabel.textContent = input.value;
                }

                const emit = () => {
                    const v = isNumeric ? Number(input.value) : input.value;
                    if (valueLabel) valueLabel.textContent = String(input.value);
                    item.onInput(v);
                };
                input.onchange = emit;
                if (item.type === "range" || item.live) input.oninput = emit;

                label.appendChild(input);
                if (valueLabel) label.appendChild(valueLabel);
                li.appendChild(label);
            } else if ("fileInput" in item && "onFiles" in item) { // File picker
                var button = document.createElement("button");
                button.type = "button";
                button.textContent = item.label;

                const fileInput = document.createElement("input");
                fileInput.type = "file";
                if (item.accept) fileInput.accept = item.accept;
                fileInput.hidden = true;
                fileInput.onchange = () => {
                    item.onFiles(fileInput.files);
                    fileInput.value = "";
                };
                button.onclick = () => { fileInput.click(); };

                li.appendChild(button);
                li.appendChild(fileInput);
            } else if ("icon" in item) { // File!
                const image = document.createElement("img");
                image.src = item.icon;
                image.draggable = false;
                const isPixelatedIcon = !!(item && (item.iconPixelated || item.pixelated || item.pixelatedIcon || item.isPixelated || (item.file && typeof item.file === "object" && (item.file.iconPixelated || item.file.pixelated || item.file.pixelatedIcon || item.file.isPixelated || (item.file.meta && (item.file.meta.iconPixelated || item.file.meta.pixelated))))));
                if (isPixelatedIcon) {
                    image.classList.add("pixelated", "icon-pixelated", "pixelated-icon");
                    image.style.imageRendering = "pixelated";
                }
                var label = document.createElement("label");
                label.textContent = item.label;

                li.className = "file-item";
                li._layoutName = item.layoutName || item.label;
                if (item.file && item.file.appId) li.setAttribute("data-app-id", item.file.appId);
                li.appendChild(image);
                li.appendChild(label);
                Helpers.prepareFileItem(li, {
                    label: item.label,
                    icon: item.icon,
                    file: item.file,
                    onFileClick: item.onFileClick,
                    onFileDoubleClick: item.onFileDoubleClick
                });
            }
            list.appendChild(li);
        });

        return list;
    }

    /** @param {string} text */
    static createHeader(text) {
        const h = document.createElement("h2");
        h.appendChild(document.createTextNode(text));
        return h;
    }

    //#endregion
}

/**
 * @class
 * @param {HTMLElement} target
 */
class Transformable {
    constructor(target) {
        this.target = target;
        /** @type {Transform} */
        this._transform = {};
        this._perspective = 100;
    }

    get perspective() { return this._perspective; }

    set perspective(value) {
		const parent = this.target.parentElement;
		if (parent) parent.style.perspective = Helpers.toPixels(this._perspective = value);
	}

    applyTransform() {
        Helpers.transformElement(this.target, this._transform);
    }

    /** @param {boolean} [animate] */
    update(animate) { if (animate) Helpers.animateElement(this.target, this.applyTransform, "transform", undefined, this, 1000); else this.applyTransform(); }

    /** @param {number} x @param {number} y @param {boolean} [animate] */
    move(x, y, animate) { this._transform.x = x; this._transform.y = y; this.update(animate); }

    /** @param {number} [x] @param {number} [y] @param {boolean} [update] @param {boolean} [animate] */
    scale(x, y, update, animate) { this._transform.scaleX = x || 1; this._transform.scaleY = y || 1; if (update) this.update(animate); }

    /** @param {number} x @param {number} [y] @param {number} [z] @param {boolean} [animate] */
    rotate(x, y, z, animate) {
        if (y === undefined && z === undefined) this._transform.rotate = x;
        else this._transform.rotateX = x, this._transform.rotateY = y, this._transform.rotateZ = z;
        this.update(animate);
    }
}

/**
 * @param {HTMLElement} container
 * @param {boolean} clearChildren
 */
class UIBuilder {
    constructor(container, clearChildren) {	
        this.container = container;
        this.UI = UI;
        if (clearChildren) { while (container.firstChild) container.removeChild(container.firstChild); }
    }

    /** @param {string} text */
    addHeader(text) {
        this.container.appendChild(Helpers.createHeader(text));
        return this;
    }

    /** @typedef {{ icon: string }} LVUIFileItem */
    /** @typedef {{ value: string, label: string }} LVUISelectOption */
    /** @typedef {({ label: string} & ({state: boolean, onInput: (enabled: boolean) => void} | {onClick: () => void} | LVUIFileItem | {options: LVUISelectOption[], value: string, onInput: (value: string) => void} | {fileInput: true, accept?: string, onFiles: (files: FileList | null) => void} | {value: string, type?: string, onInput: (value: string | number) => void, live?: boolean, placeholder?: string})) | undefined} UIItem */
    /** @typedef {Array<UIItem>} IOItemList */

    /** @param {IOItemList} items */
    addList(items) {
        this.container.appendChild(Helpers.createList(items));
        return this;
    }

    /**
     * @param {{label: string, element: HTMLElement}[]} items
     * @param {HTMLElement} container
     */
    addNavList(items, container) {
        return this.addList(items.map(item => ({
            label: item.label,

            onClick() {
                container.replaceChildren(item.element);
            }
        })));
    }

    /** @param {{ name: string, icon: string, appId?: string, onFileClick?: Function, onFileDoubleClick?: Function }[]} files */
    addFileView(files, onFileClick, onFileDoubleClick, layout) {
	const builder = this.addList(files.map(file => ({
        label: file.label || file.displayName || file.name,
        layoutName: file.layoutName || file.fileName || file.name,
        icon: file.icon,
        iconPixelated: !!(file.iconPixelated || file.pixelated || file.pixelatedIcon || file.isPixelated || (file.meta && (file.meta.iconPixelated || file.meta.pixelated))),
        file,
        onFileClick: file.onFileClick || onFileClick,
        onFileDoubleClick: file.onFileDoubleClick || onFileDoubleClick
    })));
	const folder = closestFolderContent(this.container);
	if (folder) {
		Helpers.installFolderSelector(folder);
		Helpers.prepareFileDropTarget(folder);
		if (layout && layout.folder) Helpers.installFolderLayout(folder, layout.folder, layout.icons || {});
		else Helpers.clearFolderLayout(folder);
	}
	return builder;
}

    /** @param {Notification} n */
    addNotificationView(n) {
        const h = document.createElement("h1");
        const p = document.createElement("p");
        this.container.appendChild(h);
        this.container.appendChild(p);
        return this;
    }
}

//#endregion

//#region VulpOS

/**
 * Shared handle for the optional WebGraphics libraries. The libraries are
 * loaded deferred, after the OS object exists, and publish their constructors
 * here so apps can request them without depending on load order.
 * @constructor
 */
class GraphicsAPIBridge {
    constructor() {
        /** @type {boolean} */
        this.ready = false;
        /** @type {boolean} */
        this.canvasReady = false;
        /** @type {boolean} */
        this.screenshotReady = false;
        /** @type {Function | null} */
        this.Graphics = null;
        /** @type {Function | null} */
        this.GraphicsBase = null;
        /** @type {Function | null} */
        this.Graphics2D = null;
        /** @type {Function | null} */
        this.Graphics3D = null;
        /** @type {Function | null} */
        this.CanvasMaker = null;
        /** @type {Function | null} */
        this.ScreenShooter = null;
        /** @type {((api: GraphicsAPI)=>void)[]} */
        this._readyCallbacks = [];
        /** @type {((api: GraphicsAPI)=>void)[]} */
        this._canvasCallbacks = [];
        /** @type {((api: GraphicsAPI)=>void)[]} */
        this._screenshotCallbacks = [];
    }

    /** @param {(api: GraphicsAPI)=>void} cb */
    whenReady(cb) {
        if (typeof cb !== "function") return;
        if (this.ready) cb(this);
        else this._readyCallbacks.push(cb);
    }

    /** @param {(api: GraphicsAPI)=>void} cb */
    whenCanvasReady(cb) {
        if (typeof cb !== "function") return;
        if (this.canvasReady) cb(this);
        else this._canvasCallbacks.push(cb);
    }

    _resolve() {
        if (this.ready) return;
        this.ready = true;
        const callbacks = this._readyCallbacks;
        this._readyCallbacks = [];

        for (const callback of callbacks) {
            if (callback) callback(this);
        }
    }

    _resolveCanvas() {
        if (this.canvasReady) return;
        this.canvasReady = true;
        const callbacks = this._canvasCallbacks;
        this._canvasCallbacks = [];

        for (const callback of callbacks) {
            if (callback) callback(this);
        }
    }

    /** @param {(api: GraphicsAPI)=>void} cb */
    whenScreenshotReady(cb) {
        if (typeof cb !== "function") return;
        if (this.screenshotReady) cb(this);
        else this._screenshotCallbacks.push(cb);
    }

    _resolveScreenshot() {
        if (this.screenshotReady) return;
        this.screenshotReady = true;
        const callbacks = this._screenshotCallbacks;
        this._screenshotCallbacks = [];

        for (const callback of callbacks) {
            if (callback) callback(this);
        }
    }
}

/** @param {Flags} flags */
class VulpOS {
    constructor(flags) {
        this.wm = new WindowManager;
        this.fs = new OmniFS();
        this.am = window.appManager;
        this.flags = flags;
        this.Helpers = Helpers;
        /** @class */
        this.UIBuilder = UIBuilder;
        this.ContextMenu = (typeof window !== "undefined" && window.ContextMenu) ? window.ContextMenu : null;
        /** Shared UI components (TabScroller, Tab, ...) sourced from WebUI. */
        this.ui = /** @type {VulpOS["ui"]} */ ({});
        /** Shared WebGraphics constructors, published by the deferred libraries. */
        this.graphics = new GraphicsAPIBridge;
        this._layoutReady = false;
        this._layoutQueue = [];
        this._layoutWatchers = {};
        this._configMounted = false;
        this._installLayoutHooks();
        this._mountConfig();
        this._initFileSystem();
    }

    /**
     * Convenience for apps: request the shared graphics API, optionally with a
     * callback that runs as soon as the deferred graphics bundle is ready.
     * @param {(api: GraphicsAPI)=>void} [cb]
     */
    createContextMenu(doc = document) {
        let el = null;
        try { el = doc.getElementById("context-menu"); } catch (ex) { el = null; }
        if (!el) {
            el = doc.createElement("div");
            el.className = "context-menu";
            el.id = "context-menu";
            if (doc.body) doc.body.appendChild(el);
        }
        return {
            element: el,
            open(x, y) {
                el.style.left = `${typeof x === "number" ? x : 0}px`;
                el.style.top = `${typeof y === "number" ? y : 0}px`;
                el.classList.add("open");
            },
            close() { el.classList.remove("open"); },
            setItems(items) {
                if (typeof UIBuilder === "function") new UIBuilder(el, true).addList(items);
            }
        };
    }

    requestGraphics(cb) {
        if (typeof cb === "function") this.graphics.whenReady(cb);
        return this.graphics;
    }

    _initFileSystem() {
        const self = this;
        const fs = this.fs;
        if (!fs) return;
        let rootDriver = null;
        try { if (window.indexedDB) rootDriver = createIndexedDBDriver("VulpOS_RootFS", "nodes", { persistent: true }); } catch (ex) { rootDriver = null; }
        if (!rootDriver) {
            try { if (window.localStorage) rootDriver = createLocalStorageDriver("rootvfs:"); } catch (ex2) { rootDriver = null; }
        }
        if (!rootDriver) rootDriver = createMemoryDriver();
        fs.mount("/", rootDriver, () => {
            fs.mkdirp("/apps", () => {
                fs.mount("/apps", createAppFS(() => (self.am && self.am.apps) || (window.appManager && window.appManager.apps) || {}), () => {
                    fs.mkdirp("/home/Desktop", () => {
                        fs.bind("/apps", "/home/Desktop/Applications", () => {
                            if (typeof window !== "undefined" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
                                window.desktopManager.populateDesktopShortcuts();
                        });
                    });
                });
            });
            fs.mkdirp("/home", () => {
                let driver = null;
                try { if (window.indexedDB) driver = createIndexedDBDriver("VulpOS_FS", "nodes"); } catch (ex) { driver = null; }
                if (!driver) {
                    try { if (window.localStorage) driver = createLocalStorageDriver("vfs:"); } catch (ex2) { driver = null; }
                }
                if (!driver && window.webkitRequestFileSystem) driver = createWebKitFSDriver(fs, "vfs.json");
                if (!driver) driver = createMemoryDriver();
                fs.mount("/home", driver, () => {
                    fs.mkdirp("/home/Desktop", () => {
                        fs.bind("/apps", "/home/Desktop/Applications", () => {
                            if (typeof window !== "undefined" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
                                window.desktopManager.populateDesktopShortcuts();
                        });
                    });
                });
            });
        });
    }

    _whenLayoutReady(cb) {
        if (this._layoutReady) return cb();
        this._layoutQueue.push(cb);
    }

    _markLayoutReady() {
        const queue = this._layoutQueue;
        this._layoutQueue = [];
        this._layoutReady = true;
        for (let i = 0; i < queue.length; i++) queue[i]();
    }

    _normalizeFolderPath(folder) {
        let path = String(folder || "/");
        if (this.fs && typeof this.fs.normalize === "function") path = this.fs.normalize(path);
        return path || "/";
    }

    _layoutPath(folder) {
        return `/config/layouts/${encodeURIComponent(this._normalizeFolderPath(folder))}.json`;
    }

    _normalizeIcons(value) {
        const icons = {};
        if (!value || typeof value !== "object") return icons;
        let key;
        let entry;
        for (key in value) {
            if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
            entry = value[key];
            if (!entry || typeof entry !== "object") continue;
            if (typeof entry.x !== "number" || typeof entry.y !== "number") continue;
            if (!isFinite(entry.x) || !isFinite(entry.y)) continue;
            icons[String(key)] = { x: entry.x, y: entry.y };
        }
        return icons;
    }

    _parseLayoutData(data) {
        let doc = data;
        if (typeof doc === "string") {
            try { doc = JSON.parse(doc); } catch (ex) { return {}; }
        }
        if (!doc || typeof doc !== "object") return {};
        if (doc.version !== 1) return {};
        if (!doc.icons || typeof doc.icons !== "object") return {};
        return this._normalizeIcons(doc.icons);
    }

    _readLayoutNow(folder, cb) {
        const self = this;
        if (!this.fs) return cb(null, {});
        this.fs.read(this._layoutPath(folder), (err, data) => {
            if (err) return cb(null, {});
            cb(null, self._parseLayoutData(data));
        });
    }

    _writeLayoutNow(folder, icons, cb) {
        const self = this;
        const fs = this.fs;
        const callback = typeof cb === "function" ? cb : () => {};
        if (!fs) return callback(new VfsError("ENOSYS", "/config"));
        const sanitized = this._normalizeIcons(icons);
        const path = this._layoutPath(folder);
        fs.mkdirp("/config/layouts", dirErr => {
            if (dirErr) return callback(dirErr);
            fs.write(path, { version: 1, icons: sanitized }, { kind: "config" }, writeErr => {
                if (writeErr) return callback(writeErr);
                self._notifyLayout(folder, sanitized);
                callback(null);
            });
        });
    }

    _mountConfig(cb) {
        const self = this;
        const done = typeof cb === "function" ? cb : () => {};
        if (this._configMounted) {
            setTimeout(() => { done(null); }, 0);
            return;
        }
        this._configMounted = true;
        function mountReady(err) {
            if (err) {
                self._markLayoutReady();
                done(err);
                return;
            }
            self._migrateDesktopLayout(() => {
                self._markLayoutReady();
                done(null);
            });
        }
        if (!this.fs) {
            self._markLayoutReady();
            done(new VfsError("ENOSYS", "/config"));
            return;
        }
        let driver = null;
        try { driver = createIndexedDBDriver("vulpos-config", "nodes", { persistent: true }); } catch (ex) { driver = null; }
        if (!driver) driver = createMemoryDriver();
        this.fs.mount("/config", driver, err => {
            if (!err) return mountReady(null);
            try {
                self.fs.mount("/config", createMemoryDriver(), err2 => { mountReady(err2 || null); });
            } catch (ex2) { mountReady(err || new VfsError("EIO", "/config")); }
        });
    }

    mountConfig(cb) {
        this._mountConfig(cb);
    }

    _migrateDesktopLayout(cb) {
        const self = this;
        const fs = this.fs;
        if (!fs) return cb();
        fs.read("/config/desktop.json", (readErr, data) => {
            if (readErr) return cb();
            const oldIcons = self._parseLayoutData(data);
            let attempt = 0;
            function convert() {
                fs.readdir("/home/Desktop", (dirErr, names) => {
                    if (dirErr && attempt < 100) {
                        attempt++;
                        setTimeout(convert, 20);
                        return;
                    }
                    if (dirErr) return cb();
                    const listing = names || [];
                    const converted = {};
                    let key;
                    let match;
                    let i;
                    for (key in oldIcons) {
                        if (!Object.prototype.hasOwnProperty.call(oldIcons, key)) continue;
                        match = null;
                        for (i = 0; i < listing.length; i++) {
                            if (listing[i] === key || listing[i] === `${key}.app`) { match = listing[i]; break; }
                        }
                        if (!match) continue;
                        converted[match] = oldIcons[key];
                    }
                    self._readLayoutNow("/home/Desktop", (layoutErr, currentIcons) => {
                        const merged = self._normalizeIcons(currentIcons);
                        for (key in converted) {
                            if (!Object.prototype.hasOwnProperty.call(converted, key)) continue;
                            if (!merged[key]) merged[key] = converted[key];
                        }
                        self._writeLayoutNow("/home/Desktop", merged, writeErr => {
                            if (writeErr) return cb();
                            fs.remove("/config/desktop.json", () => { cb(); });
                        });
                    });
                });
            }
            convert();
        });
    }

    _notifyLayout(folder, icons) {
        const key = this._normalizeFolderPath(folder);
        const list = this._layoutWatchers[key];
        if (!list || !list.length) return;
        const copy = list.slice();
        for (let i = 0; i < copy.length; i++) {
            try { copy[i](this._normalizeIcons(icons)); } catch (ex) {}
        }
    }

    watchLayout(folder, fn) {
        const self = this;
        const key = this._normalizeFolderPath(folder);
        if (typeof fn !== "function") return () => {};
        if (!this._layoutWatchers[key]) this._layoutWatchers[key] = [];
        this._layoutWatchers[key].push(fn);
        return () => {
            const list = self._layoutWatchers[key];
            if (!list) return;
            const next = [];
            for (let i = 0; i < list.length; i++) if (list[i] !== fn) next.push(list[i]);
            if (next.length) self._layoutWatchers[key] = next;
            else delete self._layoutWatchers[key];
        };
    }

    loadLayout(folder, cb) {
        const self = this;
        const callback = typeof cb === "function" ? cb : () => {};
        this._whenLayoutReady(() => {
            self._readLayoutNow(folder, (err, icons) => { callback(null, icons || {}); });
        });
    }

    saveLayout(folder, icons, cb) {
        const self = this;
        const callback = typeof cb === "function" ? cb : () => {};
        this._whenLayoutReady(() => {
            self._writeLayoutNow(folder, icons, err => { callback(err || null); });
        });
    }

    loadIconLayout(cb) {
        this.loadLayout("/home/Desktop", cb);
    }

    saveIconLayout(icons, cb) {
        this.saveLayout("/home/Desktop", icons, cb);
    }

    _isConfigPath(path) {
        const p = this.fs && typeof this.fs.normalize === "function" ? this.fs.normalize(path) : String(path || "/");
        return p === "/config" || p.indexOf("/config/") === 0;
    }

    _layoutParent(path) {
        const p = this._normalizeFolderPath(path);
        if (p === "/") return "/";
        return p.slice(0, p.lastIndexOf("/")) || "/";
    }

    _layoutBase(path) {
        const p = this._normalizeFolderPath(path);
        return p === "/" ? "" : p.slice(p.lastIndexOf("/") + 1);
    }

    _listLayoutFolders(cb) {
        const self = this;
        const fs = this.fs;
        if (!fs) return cb([]);
        fs.readdir("/config/layouts", (err, names) => {
            const list = [];
            if (err || !names) return cb(list);
            for (let i = 0; i < names.length; i++) {
                const name = String(names[i]);
                if (name.length <= 5 || name.slice(-5).toLowerCase() !== ".json") continue;
                let decoded;
                try { decoded = decodeURIComponent(name.slice(0, -5)); } catch (ex) { continue; }
                if (!decoded) continue;
                list.push({ name, folder: self._normalizeFolderPath(decoded) });
            }
            cb(list);
        });
    }

    _mapLayoutFolder(oldPath, newPath, folder) {
        const oldP = this._normalizeFolderPath(oldPath);
        const newP = this._normalizeFolderPath(newPath);
        if (folder === oldP) return newP;
        if (oldP === "/") return newP === "/" ? folder : newP + folder;
        if (folder.indexOf(`${oldP}/`) !== 0) return null;
        return newP === "/" ? folder.slice(oldP.length) : newP + folder.slice(oldP.length);
    }

    _syncFolderLayoutMove(oldPath, newPath, cb) {
        const self = this;
        const fs = this.fs;
        const oldP = this._normalizeFolderPath(oldPath);
        const newP = this._normalizeFolderPath(newPath);
        if (oldP === newP || !fs) return cb();
        this._whenLayoutReady(() => {
            self._listLayoutFolders(entries => {
                const pairs = [];
                let i;
                let target;
                for (i = 0; i < entries.length; i++) {
                    target = self._mapLayoutFolder(oldP, newP, entries[i].folder);
                    if (target !== null) pairs.push({ from: entries[i].folder, to: target });
                }
                let index = 0;
                function next() {
                    if (index >= pairs.length) return cb();
                    const pair = pairs[index++];
                    fs.read(self._layoutPath(pair.from), (err, data) => {
                        if (err) return next();
                        const icons = self._parseLayoutData(data);
                        self._writeLayoutNow(pair.to, icons, writeErr => {
                            if (writeErr) return next();
                            fs.remove(self._layoutPath(pair.from), () => {
                                self._notifyLayout(pair.from, {});
                                next();
                            });
                        });
                    });
                }
                next();
            });
        });
    }

    _syncFolderLayoutCopy(srcPath, destPath, cb) {
        const self = this;
        const fs = this.fs;
        const srcP = this._normalizeFolderPath(srcPath);
        const destP = this._normalizeFolderPath(destPath);
        if (srcP === destP || !fs) return cb();
        this._whenLayoutReady(() => {
            self._listLayoutFolders(entries => {
                const pairs = [];
                let i;
                let target;
                for (i = 0; i < entries.length; i++) {
                    target = self._mapLayoutFolder(srcP, destP, entries[i].folder);
                    if (target !== null) pairs.push({ from: entries[i].folder, to: target });
                }
                let index = 0;
                function next() {
                    if (index >= pairs.length) return cb();
                    const pair = pairs[index++];
                    fs.read(self._layoutPath(pair.from), (err, data) => {
                        if (err) return next();
                        self._writeLayoutNow(pair.to, self._parseLayoutData(data), () => { next(); });
                    });
                }
                next();
            });
        });
    }

    _syncFolderLayoutDelete(path, cb) {
        const self = this;
        const fs = this.fs;
        const target = this._normalizeFolderPath(path);
        if (!fs) return cb();
        this._whenLayoutReady(() => {
            self._listLayoutFolders(entries => {
                const matches = [];
                let i;
                let folder;
                for (i = 0; i < entries.length; i++) {
                    folder = entries[i].folder;
                    if (folder === target || folder.indexOf(`${target}/`) === 0) matches.push(folder);
                }
                let index = 0;
                function next() {
                    if (index >= matches.length) return cb();
                    const folder = matches[index++];
                    fs.remove(self._layoutPath(folder), () => {
                        self._notifyLayout(folder, {});
                        next();
                    });
                }
                next();
            });
        });
    }

    _syncEntryRename(oldPath, newPath, cb) {
        const self = this;
        const fs = this.fs;
        const oldP = this._normalizeFolderPath(oldPath);
        const newP = this._normalizeFolderPath(newPath);
        if (oldP === newP || !fs) return cb();
        const oldParent = this._layoutParent(oldP);
        const newParent = this._layoutParent(newP);
        const oldName = this._layoutBase(oldP);
        const newName = this._layoutBase(newP);
        if (!oldName || !newName) return cb();
        this._whenLayoutReady(() => {
            function readIfExists(folder, done) {
                fs.read(self._layoutPath(folder), (err, data) => {
                    if (err) return done(false, {});
                    done(true, self._parseLayoutData(data));
                });
            }
            readIfExists(oldParent, (exists, oldIcons) => {
                if (!exists || !oldIcons[oldName]) return cb();
                const position = oldIcons[oldName];
                if (oldParent === newParent) {
                    delete oldIcons[oldName];
                    oldIcons[newName] = position;
                    self._writeLayoutNow(oldParent, oldIcons, () => { cb(); });
                    return;
                }
                delete oldIcons[oldName];
                self._writeLayoutNow(oldParent, oldIcons, () => {
                    readIfExists(newParent, (destExists, destIcons) => {
                        destIcons[newName] = position;
                        self._writeLayoutNow(newParent, destIcons, () => { cb(); });
                    });
                });
            });
        });
    }

    _installLayoutHooks() {
        const self = this;
        const fs = this.fs;
        if (!fs || fs._layoutHooksInstalled) return;
        fs._layoutHooksInstalled = true;
        let depth = 0;

        function noopCb(cb) { return typeof cb === "function" ? cb : () => {}; }

        function statInfo(path, cb) {
            if (typeof fs.stat !== "function") return cb(null);
            fs.stat(path, (err, info) => { cb(err ? null : info); });
        }

        const origRename = fs.rename;
        if (typeof origRename === "function") fs.rename = (oldPath, newPath, cb) => {
            const callback = noopCb(cb);
            if (depth > 0 || self._isConfigPath(oldPath) || self._isConfigPath(newPath)) {
                return origRename.call(fs, oldPath, newPath, callback);
            }
            const oldP = self._normalizeFolderPath(oldPath);
            const newP = self._normalizeFolderPath(newPath);
            statInfo(oldPath, info => {
                const isDir = !!(info && info.type === "dir");
                depth++;
                origRename.call(fs, oldPath, newPath, (err, res) => {
                    depth--;
                    if (err) return callback(err, res);
                    function doneEntry() {
                        self._syncEntryRename(oldP, newP, () => { callback(null, res); });
                    }
                    if (isDir) self._syncFolderLayoutMove(oldP, newP, doneEntry);
                    else doneEntry();
                });
            });
        };

        const origCopy = fs.copy;
        if (typeof origCopy === "function") fs.copy = (src, dest, cb) => {
            const callback = noopCb(cb);
            if (depth > 0 || self._isConfigPath(src) || self._isConfigPath(dest)) {
                return origCopy.call(fs, src, dest, callback);
            }
            const srcP = self._normalizeFolderPath(src);
            const destP = self._normalizeFolderPath(dest);
            statInfo(src, info => {
                const isDir = !!(info && info.type === "dir");
                depth++;
                origCopy.call(fs, src, dest, (err, res) => {
                    depth--;
                    if (err) return callback(err, res);
                    if (!isDir) return callback(null, res);
                    self._syncFolderLayoutCopy(srcP, destP, () => { callback(null, res); });
                });
            });
        };

        const origRemove = fs.remove;
        if (typeof origRemove === "function") fs.remove = (path, cb) => {
            const callback = noopCb(cb);
            if (depth > 0 || self._isConfigPath(path)) return origRemove.call(fs, path, callback);
            const p = self._normalizeFolderPath(path);
            statInfo(path, info => {
                const isDir = !!(info && info.type === "dir");
                depth++;
                origRemove.call(fs, path, (err, res) => {
                    depth--;
                    if (err) return callback(err, res);
                    if (!isDir) return callback(null, res);
                    self._syncFolderLayoutDelete(p, () => { callback(null, res); });
                });
            });
        };

        const origRm = fs.rm;
        if (typeof origRm === "function") fs.rm = (path, cb) => {
            const callback = noopCb(cb);
            if (depth > 0 || self._isConfigPath(path)) return origRm.call(fs, path, callback);
            const p = self._normalizeFolderPath(path);
            statInfo(path, info => {
                const isDir = !!(info && info.type === "dir");
                depth++;
                origRm.call(fs, path, (err, res) => {
                    depth--;
                    if (err) return callback(err, res);
                    if (!isDir) return callback(null, res);
                    self._syncFolderLayoutDelete(p, () => { callback(null, res); });
                });
            });
        };
    }

    /** @param {HTMLElement | string | null} element */
    to(element) {
        if (typeof element === "string") element = document.getElementById(element);
        if (!element) throw new Error("Unable to find elementby ID");
        return new UIBuilder(element);
    }

    /** @param {"section"} [type] */
    newTag(type) {
        return new UIBuilder(document.createElement(type || "section"));
    }

    /** @param {string | File | URL | {appId?: string, name?: string, path?: string}} path */
    open(path) {
        if (path && typeof path === "object" && typeof path.appId === "string") {
            return !!this.openAppById(path.appId);
        }
        if (typeof path === "string" && path.indexOf("app:") === 0) {
            return !!this.openAppById(path.substring(4));
        }
        if (typeof path === "string" && this.fs && path.charAt(0) === "/") {
            let ok = false;
            this.openFile(path, undefined, err => { ok = !err; });
            return ok;
        }

        const extension = Helpers.getFileExtension(path);
        const appId = appManager.getAppForFileType(extension);
        if (!appId) return false;

        const app = appManager.getApp(appId);
        if (!app) return false;

        const dialog = this.wm.openApp(app);
        if (!dialog) return false;

        if (!dialog._pendingFiles) dialog._pendingFiles = [];
        dialog._pendingFiles.push({
            file: path,
            path: typeof path === "string" ? path : (path && path.name ? path.name : String(path))
        });
        VulpOS.deliverPendingFiles(dialog);
        return true;
    }

    /** @param {string} path @param {any} [args] @param {VfsCallback<any>} [cb] */
    openFile(path, args, cb) {
        const self = this;
        const callback = typeof cb === "function" ? cb : () => {};
        const p = String(path || "");
        const wm = this.wm || window.windowManager;
        const am = this.am || window.appManager;
        if (!p) return callback(new VfsError("EINVAL", p));
        if (!this.fs) return callback(new VfsError("ENOSYS", p));

        this.fs.stat(p, (err, info) => {
            if (err) return callback(err);
            if (!info) return callback(new VfsError("ENOENT", p));

            function openAppObject(app) {
                let dialog;
                if (!app) return callback(new VfsError("ENOENT", p));
                dialog = wm.openApp(app);
                if (!dialog) return callback(new VfsError("ENOENT", p));
                if (!dialog._pendingFiles) dialog._pendingFiles = [];
                dialog._pendingFiles.push({ file: p, path: p, args });
                VulpOS.deliverPendingFiles(dialog);
                callback(null, dialog);
            }

            if (info.type === "dir") {
                const filesApp = am && typeof am.getApp === "function" ? am.getApp("files") : null;
                var dialog;
                if (!filesApp) return callback(new VfsError("ENOHANDLER", p));
                dialog = wm.openApp(filesApp);
                if (!dialog) return callback(new VfsError("ENOENT", p));
                if (!dialog._pendingFiles) dialog._pendingFiles = [];
                dialog._pendingFiles.push({ file: p, path: p, args });
                VulpOS.deliverPendingFiles(dialog);
                return callback(null, dialog);
            }

            if (info.kind === "app" || /\.app$/i.test(p)) {
                return self.fs.read(p, (readErr, app) => {
                    if (readErr) return callback(readErr);
                    openAppObject(app);
                });
            }

            let ext = "";
            if (typeof Helpers !== "undefined" && Helpers.getFileExtension) ext = Helpers.getFileExtension(p);
            const appId = am && typeof am.getAppForFileType === "function" ? am.getAppForFileType(ext) : null;
            const app = appId && am && typeof am.getApp === "function" ? am.getApp(appId) : null;
            var dialog;
            if (!app) return callback(new VfsError("ENOHANDLER", p));
            dialog = wm.openApp(app);
            if (!dialog) return callback(new VfsError("ENOENT", p));
            if (!dialog._pendingFiles) dialog._pendingFiles = [];
            dialog._pendingFiles.push({ file: p, path: p, args });
            VulpOS.deliverPendingFiles(dialog);
            callback(null, dialog);
        });
    }

    /** @param {string} appId */
    openAppById(appId) {
        if (!appId || typeof appManager === "undefined") return null;
        const app = appManager.getApp(appId);
        if (!app) return null;
        const wm = this.wm || window.windowManager;
        if (!wm) return null;
        return wm.openApp(app);
    }

    static deliverPendingFiles(dialog) {
        if (!dialog.fileOpenHandler || !dialog._pendingFiles || !dialog._pendingFiles.length) return;

        const pending = dialog._pendingFiles.splice(0, dialog._pendingFiles.length);
        pending.forEach(item => {
            try { dialog.fileOpenHandler(item.file, item.path); }
            catch (ex) { console.warn("File open handler failed:", ex); }
        });
    }

    /** @typedef {{title: string, description: string}} Notification */

    /** @param {Notification} notification */
    pushNotification(notification) {
        const bubble = this.newTag().addNotificationView(notification).container;
        // TODO: make the bubble fly in and shit yeah!
    }
}


var fileItemCounter = 0;
Helpers.dragOrigin = `lvos-${Date.now()}-${Math.floor(Math.random() * 1000000000)}`;

/**
 * @param {Node | null} element
 * @returns {HTMLElement | null}
 */
function closestFolderContent(element) {
	while (element && element.nodeType === 1) {
		const html = /** @type {HTMLElement} */ (element);
		if (html.classList && html.classList.contains("folder-content")) return html;
		element = element.parentNode;
	}
	return null;
}

function dockFileElement(element) {
	element.classList.remove("placed");
	element.style.position = "";
	element.style.left = "";
	element.style.top = "";
	element.style.margin = "";
}

function fileNameFromSource(source) {
	const clean = String(source || "").split(/[?#]/, 1)[0];
	let name = clean.substring(clean.lastIndexOf("/") + 1);
	try { name = decodeURIComponent(name); } catch (ex) { }
	return name || "file";
}

function createFileElement(payload) {
	return Helpers.createList([{ label: payload.name, icon: payload.icon, iconPixelated: !!(payload && (payload.iconPixelated || payload.pixelated || (payload.file && payload.file.iconPixelated) || (payload.meta && payload.meta.iconPixelated))) }]).firstChild;
}

function findDropSource(payload, ev, folder) {
	const doc = (folder && folder.ownerDocument) || (ev && ev.target && ev.target.ownerDocument) || document;
	let source = payload.id && doc.getElementById(payload.id);
	if (!source && payload.id) source = document.getElementById(payload.id);
	return source || createFileElement(payload);
}

function placeFileElement(element, folder, clientX, clientY) {
	const rect = folder.getBoundingClientRect();
	dockFileElement(element);
	if (element.parentNode) element.parentNode.removeChild(element);
	folder.appendChild(element);
	const position = Helpers.clampIconPosition(folder, clientX - rect.left - (element.offsetWidth || 80) / 2, clientY - rect.top - (element.offsetHeight || 88) / 2);
	element.style.position = "absolute";
	element.style.left = Helpers.toPixels(position.x);
	element.style.top = Helpers.toPixels(position.y);
	element.style.margin = "0";
	element.classList.add("placed");
	Helpers.saveDroppedIconPosition(folder, element, position.x, position.y);
	Helpers.selectFileItem(element);
}

function defaultFileDoubleClick(file) {
	console.log(file);
	if (file && typeof file === "object" && typeof file.appId === "string" && typeof os !== "undefined" && os && typeof os.openAppById === "function") {
		os.openAppById(file.appId);
		return;
	}
	if (typeof file === "string" && file.indexOf("app:") === 0 && typeof os !== "undefined" && os && typeof os.openAppById === "function") {
		os.openAppById(file.substring(4));
		return;
	}
	if (typeof os !== "undefined" && os && typeof os.open === "function") os.open(file);
}

Helpers.closestFolderContent = closestFolderContent;

function hasFilePayload(ev) {
	const types = ev.dataTransfer && ev.dataTransfer.types;
	if (!types) return false;
	try { return Array.prototype.indexOf.call(types, "application/x-lvos-file") !== -1; }
	catch (ex) { return false; }
}

function isRealFileDrag(ev) {
	const types = ev.dataTransfer && ev.dataTransfer.types;
	if (!types) return false;
	for (let i = 0; i < types.length; i++)
		if (String(types[i]).toLowerCase() === "files") return true;
	return false;
}

Helpers.hasLvosFilePayload = hasFilePayload;
Helpers.isRealFileDrag = isRealFileDrag;

window.addEventListener("dragover", ev => {
	if (!hasFilePayload(ev)) return;
	ev.preventDefault();
	if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
}, true);

function joinVfsPath(folder, name) {
	return `${folder === "/" ? "" : folder}/${name}`;
}

function uniqueDropPath(fs, folder, name, cb) {
	const dot = name.lastIndexOf(".");
	const base = dot > 0 ? name.slice(0, dot) : name;
	const ext = dot > 0 ? name.slice(dot) : "";
	let attempt = 1;
	function next() {
		const candidate = attempt === 1 ? name : `${base} (${attempt})${ext}`;
		const full = joinVfsPath(folder, candidate);
		fs.exists(full, (err, exists) => {
			if (err) return cb(err);
			if (!exists) return cb(null, candidate, full);
			attempt++;
			if (attempt > 999) return cb(new VfsError("EEXIST", full));
			next();
		});
	}
	next();
}

function finishDroppedFile(folder, destFolder, name, clientX, clientY) {
	const os = window.os;
	if (!os) return;
	const rect = folder.getBoundingClientRect();
	const position = Helpers.clampIconPosition(folder, clientX - rect.left - 40, clientY - rect.top - 44);
	os.loadLayout(destFolder, (err, icons) => {
		const next = Helpers.normalizeLayoutIcons(err ? {} : icons);
		next[name] = position;
		os.saveLayout(destFolder, next, () => {
			if (destFolder === "/home/Desktop" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
				window.desktopManager.populateDesktopShortcuts();
		});
	});
}

function persistDroppedFile(payload, folder, ev) {
	const os = window.os;
	const fs = os && os.fs;
	if (!fs || !payload || typeof payload.path !== "string" || payload.path.charAt(0) !== "/") return false;
	const destFolder = folder && folder._layoutFolder;
	if (!destFolder) return false;
	const source = fs.normalize(payload.path);
	const parent = source.slice(0, source.lastIndexOf("/")) || "/";
	const destNorm = fs.normalize(destFolder);
	const baseName = source.slice(source.lastIndexOf("/") + 1);
	if (!baseName) return false;
	if (parent === destNorm) {
		finishDroppedFile(folder, destNorm, baseName, ev.clientX, ev.clientY);
		return true;
	}
	fs.stat(source, (err, info) => {
		if (err || !info) return;
		const isApp = info.kind === "app" || /\.app$/i.test(baseName);
		if (isApp) {
			fs.read(source, (readErr, app) => {
				if (readErr || !app || typeof app !== "object") return;
				let appName = `${typeof app.id === "string" && app.id ? app.id : baseName.replace(/\.app$/i, "")}.app`;
				appName = appName.replace(/[\/\\]/g, "_");
				const existingFull = joinVfsPath(destNorm, appName);
				function writeShortcut(name, full) {
					const meta = {
						kind: "app",
						id: app.id || "",
						name: app.title || app.id || name,
						title: app.title || app.id || name,
						displayName: app.title || app.id || name,
						iconUrl: app.iconUrl || "",
						iconPixelated: !!app.iconPixelated
					};
					fs.mkdirp(destNorm, mkErr => {
						if (mkErr) return;
						fs.write(full, app, meta, writeErr => {
							if (writeErr) return;
							finishDroppedFile(folder, destNorm, name, ev.clientX, ev.clientY);
						});
					});
				}
				fs.exists(existingFull, (existsErr, exists) => {
					if (!existsErr && exists) {
						fs.read(existingFull, (oldErr, existingApp) => {
							if (!oldErr && existingApp && existingApp.id === app.id) {
								finishDroppedFile(folder, destNorm, appName, ev.clientX, ev.clientY);
								return;
							}
							uniqueDropPath(fs, destNorm, appName, (uniqueErr, uniqueName, uniqueFull) => {
								if (uniqueErr) return;
								writeShortcut(uniqueName, uniqueFull);
							});
						});
						return;
					}
					writeShortcut(appName, existingFull);
				});
			});
			return;
		}
		uniqueDropPath(fs, destNorm, baseName, (uniqueErr, uniqueName, uniqueFull) => {
			if (uniqueErr) return;
			fs.mkdirp(destNorm, mkErr => {
				if (mkErr) return;
				fs.copy(source, uniqueFull, copyErr => {
					if (copyErr) return;
					finishDroppedFile(folder, destNorm, uniqueName, ev.clientX, ev.clientY);
				});
			});
		});
	});
	return true;
}

window.addEventListener("drop", ev => {
	if (!hasFilePayload(ev)) return;
	const raw = ev.dataTransfer.getData("application/x-lvos-file");
	if (!raw) { Helpers.logDroppedData(ev, "window: no lvos payload"); return; }
	ev.preventDefault();
	ev.stopPropagation();

	let payload;
	try { payload = JSON.parse(raw); } catch (ex) { Helpers.logDroppedData(ev, "window: bad json"); return; }

	const folder = closestFolderContent(ev.target) || document.getElementById("desktop-folder") || document.body;
	const fromThisDocument = !payload.origin || payload.origin === Helpers.dragOrigin;
	let source = null;
	if (fromThisDocument && payload.id) {
		const doc = (folder && folder.ownerDocument) || document;
		source = doc.getElementById(payload.id) || document.getElementById(payload.id);
	}
	if (!source) {
		if (persistDroppedFile(payload, folder, ev)) return;
		source = findDropSource(payload, ev, folder);
	}
	let node = ev.target;
	let inList = false;
	while (node && node !== folder) {
		if (node.nodeName === "UL") { inList = true; break; }
		node = node.parentNode;
	}
	if (!inList) placeFileElement(source, folder, ev.clientX, ev.clientY);
	else {
		dockFileElement(source);
		(folder.querySelector("ul") || folder).appendChild(source);
		Helpers.selectFileItem(source);
	}
}, true);