
Loader.onVulpOS(os => {
	const main = document.querySelector("main");
	if (main) os.to(main).addList(os.wm.extensions.map(extension => ({
        label: extension.name,
        state: extension.enabled || false,

        onInput(enabled) {
			os.wm.toggleExtensionEnabled(extension, enabled);
		}
    })));
});