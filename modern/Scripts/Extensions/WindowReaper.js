
var reapDelay = 10000;
var timeout = 0;

if (window.windowManager) window.windowManager.registerExtension({
	id: "window-reaper",
	name: "Window Reaper",
	description: "Kills windows when they are closed.",
	enabled: true,
	settings: {
		get delay() { return reapDelay; },
		set delay(value) { reapDelay = value; }
	},
	onWindowOpen() {
		if (timeout) clearTimeout(timeout);
	},
	onWindowClose(dialog) {
		timeout = setTimeout(() => {
			dialog.kill();
		}, reapDelay);
	}
});