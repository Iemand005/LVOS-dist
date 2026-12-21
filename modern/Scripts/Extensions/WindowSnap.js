(() => {
    var wm = window.windowManager;
    if (!wm || typeof wm.registerExtension !== "function") return;

    class WindowSnap {
        constructor() {
            this.element = document.createElement("div");
            this.element.id = "window-snap";
            this._snapped = "";
            /** @type {HTMLElement | null} */
            this._section = null;
            this.followOrigin = null;
            this.following = false;
            this.transform = new Transformable(this.element);
            if (document.documentMode && document.documentMode < 9) return;
            this.element.classList.add("hidden");
        }

        get hidden() { return this.element.classList.contains("hidden"); }
        set hidden(enable) { if (enable) this.element.classList.add("hidden"); else this.element.classList.remove("hidden"); }

        init() {
            var snapParent = (windowManager && windowManager.getSnapContainer()) || document.getElementById("window-section") || document.getElementById("desktop") || document.body;
            this._section = snapParent;
            snapParent.insertBefore(this.element, snapParent.firstChild);
        }

        /** @param {Dialog} dialog */
        attachTo(dialog) {
            var section = windowManager.getSnapContainer(dialog);
            if (!section) return;
            this._section = section;
            if (this.element.parentNode !== section || section.firstChild !== this.element)
                section.insertBefore(this.element, section.firstChild);
        }

        /**
         * @param {Dialog} dialog
         * @param {number} [outset]
         * @param {number} [direction]
         * @param {boolean} [noAnimation]
         * @param {boolean} [isTouch]
         * @param {boolean} [preserveSnapped]
         */
        moveToDialog(dialog, outset = 0, direction, noAnimation, isTouch, preserveSnapped) {
            var el = this.element;

            // A: entering/moving between snap zones disables following.
            this.following = false;
            this.followOrigin = null;

            var wasHidden = this.hidden;

            this.attachTo(dialog);
            var targetHidden = !outset;
            if (!preserveSnapped) this._snapped = "";
            if (!direction) outset = 0;
            var s = (WindowSnap._sides[direction || 0] || WindowSnap._sides[0]);
            if (!s) return;
            var top = dialog.top - (s.top ? outset : 0);
            var left = dialog.left - (s.left ? outset : 0);
            var right = dialog.right - (s.right ? outset : 0);
            var bottom = dialog.bottom - (s.bottom ? outset : 0);

            el.style.zIndex = dialog.z.toString();
            if (isTouch && !direction) dialog.setDragScale(0.9);

            // Jump-prevention: fold a non-zero transform into the inset before retargeting.
            var transform = (this.transform && this.transform._transform) ? this.transform._transform : {};
            var tx = transform.x || 0;
            var ty = transform.y || 0;
            // Capture the current rendered position (computed style), not the inline target,
            // so a mid-animation entry/exit morphs from where the indicator actually is.
            el.style.transition = "none";
            var cs = getComputedStyle(el);
            var ciTop = parseFloat(cs.top) || 0;
            var ciRight = parseFloat(cs.right) || 0;
            var ciBottom = parseFloat(cs.bottom) || 0;
            var ciLeft = parseFloat(cs.left) || 0;
            Helpers.insetElement(el, ciTop + ty, ciLeft + tx, ciRight - tx, ciBottom - ty);
            this.transform.move(0, 0);
            void el.offsetWidth;
            el.style.transition = "";

            var self = this;
            var apply = () => { Helpers.insetElement(self.element, top, left, right, bottom); };

            if (noAnimation) {
                if (wasHidden) Helpers.insetElement(el, dialog.top, dialog.left, dialog.right, dialog.bottom);
                apply();
                this.hidden = targetHidden;
                el.style.transition = "";
                el.classList.remove("animating", "animating-inset", "animating-transform");
                return;
            }

            // FIRST: if it was hidden, start from directly behind the window
            if (wasHidden) Helpers.insetElement(el, dialog.top, dialog.left, dialog.right, dialog.bottom);

            Helpers.animateElement(el, apply, propertyName => propertyName === "transform" || propertyName === "translate" || propertyName === "scale", () => { el.style.transition = ""; }, self, 500, true);

            // Start the opacity fade only after the transition property is restored.
            this.hidden = targetHidden;
        }

        /** @param {number} inset */
        setInset(inset) { Helpers.insetElement(this.element, inset); }

        areaWidth() {
            var section = this._section || (windowManager && windowManager.getSnapContainer()) || document.getElementById("window-section");
            return section ? section.clientWidth : Helpers.getViewportWidth();
        }

        /** @param {"left" | "right"} side */
        setHalfInset(side) {
            var half = Math.round(this.areaWidth() / 2);
            var inset = WindowSnap.margin;
            Helpers.insetElement(this.element, inset, side === "left" ? inset : half + inset, side === "left" ? half + inset : inset, inset);
        }

        /** @param {Dialog} dialog */
        setHeightInset(dialog) {
            var inset = WindowSnap.margin;
            Helpers.insetElement(this.element, inset, Math.max(inset, dialog.x - inset), Math.max(inset, this.areaWidth() - dialog.x - dialog.width - inset), inset);
        }

        /**
         * @param {SnapType} type
         * @param {Dialog} dialog The window the offer is about, which the full-height indicator frames and the others only need for their z-order.
         */
        snap(type, dialog) {
            if (type === this._snapped) return;
            this._snapped = type;

            this.attachTo(dialog);
            this.element.classList.remove("animating-inset", "animating-transform");

            // Entering a snap zone disables following and clears any transform.
            this.following = false;
            this.followOrigin = null;
            var el = this.element;
            var transform = (this.transform && this.transform._transform) ? this.transform._transform : {};
            var tx = transform.x || 0;
            var ty = transform.y || 0;
            // Capture the current rendered position (computed style), not the inline target,
            // so a mid-animation entry/exit morphs from where the indicator actually is.
            el.style.transition = "none";
            var cs = getComputedStyle(el);
            var ciTop = parseFloat(cs.top) || 0;
            var ciRight = parseFloat(cs.right) || 0;
            var ciBottom = parseFloat(cs.bottom) || 0;
            var ciLeft = parseFloat(cs.left) || 0;
            Helpers.insetElement(el, ciTop + ty, ciLeft + tx, ciRight - tx, ciBottom - ty);
            this.transform.move(0, 0);
            void el.offsetWidth;
            el.style.transition = "";

            if (dialog && this.hidden) {
                this.element.classList.remove("animating", "animating-inset", "animating-transform");
                this.moveToDialog(dialog, 0, undefined, true, false, true);
                void this.element.offsetWidth;
            }

            this.hidden = false;
            this.element.style.zIndex = dialog.z.toString();

            el.classList.add("animating-inset");
            Helpers.animateElement(this.element, function() {
                switch(type) {
                    case "maximize": this.setInset(WindowSnap.margin); break;
                    case "left":
                    case "right": this.setHalfInset(type); break;
                    case "height": this.setHeightInset(dialog); break;
                }
            }, undefined, () => { el.style.transition = ""; }, this, 500);
        }

        /**
         * @param {Dialog} dialog
         * @param {boolean} [keepScale] Skip the scale reset, for a touch drag still in progress.
         */
        hideBehind(dialog, keepScale) {
            if (!keepScale) dialog.setDragScale(1);
            if (this.hidden) return;
            this._snapped = "";
            var el = this.element;
            el.classList.remove("animating", "animating-inset", "animating-transform");

            // Jump-prevention: fold a non-zero transform into the inset before retargeting.
            var transform = this.transform._transform;
            var tx = transform.x || 0;
            var ty = transform.y || 0;
            if (tx || ty) {
                el.style.transition = "none";
                var insetStr = el.style.inset;
                var ciTop = 0;
                var ciRight = 0;
                var ciBottom = 0;
                var ciLeft = 0;
                if (insetStr) {
                    var parts = insetStr.trim().split(/\s+/).map(v => parseFloat(v) || 0);
                    if (parts.length === 1) ciTop = ciRight = ciBottom = ciLeft = parts[0] || 0;
                    else if (parts.length === 2) { ciTop = ciBottom = parts[0] || 0; ciLeft = ciRight = parts[1] || 0; }
                    else if (parts.length === 3) { ciTop = parts[0] || 0; ciLeft = ciRight = parts[1] || 0; ciBottom = parts[2] || 0; }
                    else { ciTop = parts[0] || 0; ciRight = parts[1] || 0; ciBottom = parts[2] || 0; ciLeft = parts[3] || 0; }
                } else {
                    var cs = getComputedStyle(el);
                    ciTop = parseFloat(cs.top) || 0;
                    ciRight = parseFloat(cs.right) || 0;
                    ciBottom = parseFloat(cs.bottom) || 0;
                    ciLeft = parseFloat(cs.left) || 0;
                }
                Helpers.insetElement(el, ciTop + ty, ciLeft + tx, ciRight - tx, ciBottom - ty);
                this.transform.move(0, 0);
                void el.offsetWidth;
            }

            el.classList.add("animating-inset");
            Helpers.animateElement(el, () => {
                Helpers.insetElement(el, dialog.top, dialog.left, dialog.right, dialog.bottom);
            }, "top", () => {
                Helpers.animateElement(el, () => {
                    el.classList.add("hidden");
                });
            });

            // Record follow origin and enable following.
            var origin = { left: dialog.left, top: dialog.top };
            this.followOrigin = origin;
            this.following = true;

            // Zero the transform (already zero after a fold).
            this.transform.move(0, 0);
        }

        fadeOut() {
            this._snapped = "";
            this.following = false;
            this.followOrigin = null;
            var el = this.element;
            el.classList.remove("animating", "animating-inset", "animating-transform");
            el.style.transition = "";
            this.hidden = true;
        }
    }

    WindowSnap.margin = 15;

    WindowSnap._sides = [
		{ top: true, right: true, bottom: true, left: true },
		{ top: true, right: false, bottom: false, left: false },
		{ top: false, right: true, bottom: false, left: false },
		{ top: false, right: false, bottom: true, left: false },
		{ top: false, right: false, bottom: false, left: true },
		{ top: true, right: false, bottom: false, left: true },
		{ top: true, right: true, bottom: false, left: false },
		{ top: false, right: true, bottom: true, left: false },
		{ top: false, right: false, bottom: true, left: true }
	];

    /** @type {WindowSnap | null} */
    var instance = null;

    function ensure() {
		if (!instance) instance = new WindowSnap();
		if (!instance.element.parentNode) instance.init();
		api.instance = instance;
		return instance;
	}

    /** @type {Extension} */
    var api = {
		id: "window-snap",
		name: "Window Snap Indicator",
		description: "Shows the snap preview overlay while dragging windows.",
		enabled: true,
		settings: {},
		stylesheet: "./Scripts/Extensions/styles/WindowSnap.css",
		instance: null,
		onEnable() {
			ensure();
		},
		onDisable() {
			if (instance && instance.element && instance.element.parentNode)
				instance.element.parentNode.removeChild(instance.element);
			if (instance) {
				instance._snapped = "";
				instance.following = false;
				instance.followOrigin = null;
				instance.hidden = true;
				if (instance.transform && typeof instance.transform.move === "function") instance.transform.move(0, 0);
				instance.element.className = "hidden";
				instance.element.style.cssText = "";
			}
		},
		onWindowDragStart(dialog, direction, isTouch) {
			var s = ensure();
			s.moveToDialog(dialog, 0, direction, true, isTouch);
			s.hidden = false;
		},
		onWindowResizeDragStart(dialog, direction, isTouch) {
			var s = ensure();
			s.moveToDialog(dialog, 20, direction, false, isTouch);
		},
		onWindowSnapZoneChange(dialog, snapZone, previousSnapZone, isTouch) {
			var s = ensure();
			if (snapZone) {
				if (previousSnapZone) s.hideBehind(dialog, !!isTouch);
				s.snap(snapZone, dialog);
			} else {
				s.hideBehind(dialog, !!isTouch);
			}
		},
		onWindowDragMove(dialog, info) {
			var s = ensure();
			if (!info.snapZone && info.isTouch && !s.following)
				s.moveToDialog(dialog, 20, info.direction, false, true);
			if (s.following) {
				var origin = s.followOrigin;
				if (origin) s.transform.move(dialog.left - origin.left, dialog.top - origin.top);
			}
		},
		onWindowDragEnd(dialog, info) {
			var s = ensure();
			if (info.releasedInSnapZone) s.fadeOut();
			else if (info.isTouch || !dialog.maximized) s.hideBehind(dialog);
		}
	};

    if (window.windowManager) wm.registerExtension(api);
})();
