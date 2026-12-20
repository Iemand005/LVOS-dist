(() => {
	function setTracking(dialog, enabled) {
		dialog.velocityTracking = !!enabled;
		if (!enabled) {
			dialog.velocityX = 0;
			dialog.velocityY = 0;
			dialog.skew = 0;
			if (typeof dialog.setScaleY === "function") dialog.setScaleY(1);
		}
	}

	if (window.windowManager) window.windowManager.registerExtension({
		id: "jelly",
		name: "Jelly",
		description: "Makes your windows move around sloshy!",
		enabled: false,
		onEnable() {
			window.windowManager.forEachWindow(dialog => { setTracking(dialog, true); });
		},
		onDisable() {
			window.windowManager.forEachWindow(dialog => { setTracking(dialog, false); });
		},
		onWindowLaunch(dialog) {
			setTracking(dialog, true);
		},
		onWindowMove(dialog) {
			if (!dialog.velocityTracking) return;
			dialog.skew = -dialog.velocityX / 3;
			if (typeof dialog.setScaleY === "function") dialog.setScaleY(1 - dialog.velocityY / 100);
		}
	});
})();