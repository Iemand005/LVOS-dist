// LVOS side of the screenshot tool. The actual ScreenShooter class lives in the
// WebGraphics library; this extension registers Shift+S and requests the class's
// script as a deferred library once the OS/graphics API is available.

(() => {
    const os = window.os;
    const wm = window.windowManager;
    if (!os || !wm || typeof os.graphics === "undefined") return;

    let picker = null;
    let shooter = null;
    let loading = false;

    function loadScript(src, done) {
		const script = document.createElement("script");
		script.src = src;
		script.defer = true;
		script.onload = () => { done(true); };
		script.onerror = () => { if (script.parentNode) script.parentNode.removeChild(script); done(false); };
		(document.head || document.documentElement).appendChild(script);
	}

    function requestScreenShooter() {
		if (typeof os.graphics.ScreenShooter === "function") return;
		if (loading) return;
		loading = true;

		os.graphics.whenCanvasReady(() => {
			// Prefer the compiled library bundle; fall back to the library source
			// (dev server / pages that serve Scripts/ directly).
			loadScript("./Scripts/WebGraphics/screen-shooter.dist.js", ok => {
				if (ok) { loading = false; return; }
				loadScript("./Scripts/WebGraphics/ScreenShooter.js", () => { loading = false; });
			});
		});
	}

    function getShooter() {
		if (shooter) return shooter;
		const ScreenShooter = os.graphics.ScreenShooter;
		if (typeof ScreenShooter !== "function") {
			requestScreenShooter();
			return null;
		}
		return shooter = new ScreenShooter;
	}

    function installPicker() {
		if (picker || typeof ElementPicker !== "function") return;
		picker = new ElementPicker({
			onSelect(el) {
				const tool = getShooter();
				if (tool) tool.screenshotElement(el);
			},
			onMove(el) {
				if (el.nodeName === "ARTICLE") {
					const dialog = wm.getWindowOwningElement(el);
					if (dialog && dialog.target) this.highlight(dialog.target);
				}
				else this.highlight(el);
				return true;
			}
		});
		picker.register();
	}

    function uninstallPicker() {
		if (!picker) return;
		picker.stop();
		picker = null;
	}

    if (!wm.getExtension("screen-shooter")) {
		if (window.windowManager) wm.registerExtension({
			id: "screen-shooter",
			name: "Screen Shooter",
			description: "Press Shift+S, then click an element to download a screenshot of it.",
			enabled: true,
			onEnable() {
				installPicker();
				requestScreenShooter();
			},
			onDisable: uninstallPicker
		});
	}

    // The extension itself is deferred; request the class immediately instead of
    // waiting for the first Shift+S press.
    requestScreenShooter();
})();
