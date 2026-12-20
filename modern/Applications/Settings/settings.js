
Loader.onVulpOS(os => {
	const content = document.getElementById("content");
	const root = document.getElementById("root");
	if (!content || !root || !os || !os.settings) return;

	const api = os.settings;
	let navButtons = [];

	function refresh() {
		const current = api.getState();
		const colorInputs = content.querySelectorAll('input[type="color"]');
		if (colorInputs[0]) colorInputs[0].value = current.color || "#000000";
		if (colorInputs[1]) colorInputs[1].value = current.accentColor || "#000000";
	}

	const THEME_LABELS = {
		"default-theme": "Default",
		"blur": "Blur",
		"flippy": "Flippy",
		"glass": "Glass (Blur)",
		"gnome": "GNOME",
		"mac-os": "macOS",
		"mica": "Mica",
		"modern": "Modern",
		"modern-blur": "Modern Blur",
		"windows": "Windows",
		"windows-10": "Windows 10",
		"windows-11": "Windows 11",
		"windows-95": "Windows 95"
	};

	const themeIds = api.THEMES || Object.keys(THEME_LABELS);
	const themeOptions = [{ value: "", label: "None" }];
	Object.keys(THEME_LABELS).forEach(id => {
		if (themeIds.includes(id)) themeOptions.push({ value: id, label: THEME_LABELS[id] });
	});
	themeIds.forEach(id => {
		if (THEME_LABELS[id] || themeOptions.some(option => option.value === id)) return;
		themeOptions.push({ value: id, label: id });
	});

	function selectItem(label, value, options, onInput) {
		return { label, value, options, onInput };
	}

	function makePage(description) {
		const builder = os.newTag();
		builder.container.className = "settings-page";
		const intro = document.createElement("p");
		intro.className = "page-intro";
		intro.textContent = description;
		builder.container.appendChild(intro);
		return builder;
	}

	function addSection(page, title, items) {
		return page.addHeader(title).addList(items);
	}

	// Keep the tab buttons in the sidebar and the pages in the content pane.
	const tabs = new os.ui.TabScroller(null, true);
	root.appendChild(tabs.buttonHeader);
	content.appendChild(tabs.element);

	const state = os.settings.getState();
	
	const appearance = makePage("Make the desktop and its windows feel like yours. Changes apply instantly.");
	addSection(appearance, "Theme", [
		selectItem("Theme", state.theme, themeOptions, api.setTheme),
		{ label: "Colour debug", state: state.colorDebug, onInput: api.toggleColorDebug },
		{ label: "Squircles", state: state.squircles, onInput: api.toggleSquircles }
	]);
	addSection(appearance, "Colours and borders", [
		{ label: "Window colour", value: state.color, type: "color", live: true, onInput(value) { api.setColor(value); } },
		{ label: "Reset window colour", onClick() { api.resetColor(); refresh(); } },
		{ label: "Accent colour", value: state.accentColor, type: "color", live: true, onInput(value) { api.setAccentColor(value); } },
		{ label: "Reset accent colour", onClick() { api.resetAccentColor(); refresh(); } },
		{ label: "Border size", value: state.borderSize, type: "range", min: 0, max: 50, step: 0.01,
			onInput(value) { api.setBorderSize(value); } }
	]);

	const wallpaper = makePage("Choose a live background, one of the built-in wallpapers, or your own image.");
	addSection(wallpaper, "Desktop background", [
		selectItem("Wallpaper", state.wallpaper, state.wallpaperOptions, value => {
			api.setWallpaper(value);
			refresh();
		}),
		{ label: "Choose image…", fileInput: true, accept: "image/*", onFiles(files) {
			const file = files && files[0];
			if (!file) return;
			const reader = new FileReader();
			reader.onload = event => {
				if (event.target) api.applyWallpaperDataUrl(String(event.target.result));
				refresh();
			};
			reader.readAsDataURL(file);
		} }
	]);

	const apps = makePage("Manage the apps that ship with VulpOS and add your own from the web.");
	addSection(apps, "Extensions", (os.wm.extensions || []).map(extension => ({
        label: extension.name,
        state: extension.enabled || false,

        onInput(enabled) {
			os.wm.toggleExtensionEnabled(extension, enabled);
		}
    })));
	let installUrl = "";
	const installSection = addSection(apps, "Install an app", [
		{ label: "App URL", value: "", type: "url", live: true, placeholder: "https://example.com",
			onInput(value) { installUrl = String(value || ""); } },
		{ label: "Install", onClick() { install(false); } },
		{ label: "Install proxied", onClick() { install(true); } }
	]);
	const urlInput = installSection.container.querySelector("input[type=url]");
	function install(useProxy) {
		const value = urlInput ? urlInput.value : installUrl;
		if (!String(value || "").trim()) return;
		api.installApp(value, useProxy);
		installUrl = "";
		if (urlInput) urlInput.value = "";
	}

	const advanced = makePage("Experimental switches. These are the same flags used by the desktop.");
	addSection(advanced, "Flags", Object.keys(os.flags).map(key => {
		if (key.charAt(0) === "_") return undefined;
		return { label: os.Helpers.formatCamelCase(key), state: os.flags[key] || false, onInput(enabled) {
			os.flags[key] = enabled;
		} };
	}));

	const pages = [
		{ title: "Appearance", container: appearance.container },
		{ title: "Wallpaper", container: wallpaper.container },
		{ title: "Apps", container: apps.container },
		{ title: "Advanced", container: advanced.container }
	];

	pages.forEach((page, index) => {
		// The scroller only owns the nav buttons; each click swaps one page in.
		tabs.addTab(document.createElement("span"), page.title);
		tabs.tabs[index].button.addEventListener("click", () => {
			content.replaceChildren(page.container);
		});
	});
	content.replaceChildren(pages[0].container);

	navButtons = Array.prototype.slice.call(tabs.buttonHeader.querySelectorAll("button"));

	if (typeof LVMessenger !== "undefined" && LVMessenger.receive) {
		LVMessenger.receive((type, data) => {
			if (type === "settings-change" && data) refresh(data);
		});
	}
});
