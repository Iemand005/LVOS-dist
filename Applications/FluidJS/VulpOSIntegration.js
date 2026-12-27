Loader.onVulpOS((os) => {
	if (!os) return;
	os.addEventListener('pointerdown', window.fluidPointerDown);
	os.addEventListener('pointermove', window.fluidPointerMove);
	os.addEventListener('pointerup', window.fluidPointerUp);
	os.addEventListener('pointercancel', window.fluidPointerUp);
});
