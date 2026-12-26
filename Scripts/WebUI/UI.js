function UI() {}

/** Escape text for safe HTML insertion. @param {string} value */
UI.escapeHTML = function(value) {
	return String(value == null ? "" : value)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/\"/g, "&quot;")
		.replace(/'/g, "&#39;");
};

/** @param {{label: string, onToggle: (checked: boolean) => void}[]} items  */
UI.toggleList = function(items) {

	var list = document.createElement("ul");
	items.forEach(function(item) {
		var listItem = document.createElement("li");
		var label = document.createElement('label');
		var checkbox = document.createElement("input");
		checkbox.type = "checkbox";
		label.textContent = item.label;
		checkbox.ontoggle = function() {return item.onToggle(checkbox.checked);};
		listItem.appendChild(label);
		label.appendChild(checkbox);
		list.appendChild(listItem);
	});

	return list;
};

/**
 * @param {string} title
 * @param {HTMLElement} content
 */
UI.section = function(title, content) {
	var section = document.createElement("section");
	var header = document.createElement("h2");
	header.textContent = title;
	section.appendChild(header);
	section.appendChild(content);
	return section;
};

/** @param {{title: string, content: HTMLElement}[]} sections */
UI.sections = function(sections) {
	var article = document.createElement("article");
	sections.forEach(function (section) {
		article.appendChild(UI.section(section.title, section.content));
	});
	return article;
};

/**
 * Markup builders used by the build script to bake static UI into HTML.
 * Keep these in sync with the runtime behavior that enhances them.
 */
UI.html = {
	/** Start button + clock for the desktop dock. */
	dockControls: function() {
		return '<button id="start-button">Start</button>\n\t\t\t\t\t\t' +
			'<time id="clock" is="odometer-time"></time>';
	},
	/** Settings button for the app list. */
	settingsButton: function() {
		return '<button type="button" id="settings-button">Settings</button>';
	}
};

/**
 * Ensure dock controls exist (baked HTML may already provide them) and return them.
 * @param {HTMLElement | null} container
 */
UI.mountDockControls = function(container) {
	if (!container) return { startButton: null, clock: null };
	var startButton = container.querySelector("#start-button");
	if (!startButton) {
		startButton = document.createElement("button");
		startButton.id = "start-button";
		startButton.textContent = "Start";
		container.appendChild(startButton);
	}
	var clock = container.querySelector("#clock");
	if (!clock) {
		var clockEl = document.createElement("time");
		clockEl.setAttribute("is", "odometer-time");
		clockEl.id = "clock";
		container.appendChild(clockEl);
		clock = clockEl;
	}
	return { startButton: /** @type {HTMLButtonElement} */ (startButton), clock: /** @type {HTMLElement} */ (clock) };
};

/**
 * Ensure the settings button exists (baked HTML may already provide it).
 * @param {HTMLElement | null} container
 */
UI.mountSettingsButton = function(container) {
	if (!container) return null;
	var button = container.querySelector("#settings-button");
	if (!button) {
		var btn = document.createElement("button");
		btn.type = "button";
		btn.id = "settings-button";
		btn.textContent = "Settings";
		container.appendChild(btn);
		button = btn;
	}
	return /** @type {HTMLButtonElement} */ (button);
};

if (typeof module !== "undefined" && module.exports) module.exports = UI;

/**
 * @param {HTMLElement} content
 * @param {string} id
 */
function Tab(content, id) {
	this.content = document.createElement("section");
	this.content.className = "tab-page";
	this.content.id = id;
	this.content.setAttribute("role", "tabpanel");

	if (content) this.content.appendChild(content);

	this.button = null;
	/** @type {(() => void) | null} */
	this.onActivate = null;
	this.activated = false;
}
/** @param {boolean} asButton */
Tab.prototype.createButton = function(asButton) {
	/** @type {HTMLButtonElement | HTMLAnchorElement | null} */
	var button = null;
	if (asButton) {
		button = document.createElement("button");
	} else {
		button = document.createElement("a");
		button.href = "#" + this.content.id;
	}
	button.className = "tab-button";
	if (asButton) {
		button.type = "button";
		button.setAttribute("role", "tab");
	}

	this.button = button;

	return button;
};

/** @param {string} title */
Tab.prototype.setTitle = function(title) {
	if (this.button) this.button.innerText = title;
};

/**
 * @param {HTMLElement} parent
 * @param {boolean} [hasButtons]
 */
function TabScroller(parent, hasButtons) {

	this.buttonHeader = hasButtons ? document.createElement("div") : null;

	this.element = document.createElement("div");

	this.element.className = "tab-scroller";
	/** @type {Tab[]} */
	this.tabs = [];

	this.container = this.element;

	if (hasButtons) {
		this.container = document.createElement("div");
		this.container.className = "tab-container";
			if (this.buttonHeader) {
			this.buttonHeader.className = "tab-header";
			this.container.appendChild(this.buttonHeader);
			this.container.appendChild(this.element);
			this.buttonHeader.setAttribute("role", "tablist");
		}
	}

	if (parent) parent.appendChild(this.container);

	this.currentTab = -1;
	this.hashSyncEnabled = false;
	this.setupScollHandler();
}

/**
 * @param {HTMLElement} content
 * @param {string} [title]
 * @param {() => void} [onActivate]
 */
TabScroller.prototype.addTab = function(content, title, onActivate) {
	var index = this.tabs.length;
	var tab = new Tab(content, "tab-" + index);
	tab.onActivate = onActivate || null;
	if (this.buttonHeader) tab.content.setAttribute("aria-labelledby", "tab-button-" + index);
	this.tabs.push(tab);

	this.element.appendChild(tab.content);

	if (this.buttonHeader) {
		var button = tab.createButton(true);
		button.id = "tab-button-" + index;
		button.setAttribute("aria-controls", tab.content.id);
		var self = this;
		button.addEventListener("click", function() {return self.activateTab(index, true); }, false);
		this.buttonHeader.appendChild(button);
		if (title) tab.setTitle(title);
	}

	if (this.tabs.length === 1) this.activateTab(0, false);
};

TabScroller.prototype.restoreFromHash = function() {
	var hash = window.location.hash.slice(1);
	var index = this.tabs.findIndex(function(tab) {return tab.content.id === hash;});
	if (index >= 0) {
		this.activateTab(index, false, false);
		this.element.scrollLeft = index * this.element.clientWidth;
	}
	this.hashSyncEnabled = true;
	return index >= 0;
};

TabScroller.prototype.setupScollHandler = function() {
	var self = this;
	this.element.addEventListener("scroll", function() {
		if (!self.element.clientWidth || self.tabs.length === 0) return;
		var index = Math.round(self.element.scrollLeft / self.element.clientWidth);
		index = Math.max(0, Math.min(index, self.tabs.length - 1));
		self.activateTab(index, false);
	}, { passive: true });
};

/** @param {number} index @param {boolean} [scrollToTab] @param {boolean} [updateHash] */
TabScroller.prototype.activateTab = function(index, scrollToTab, updateHash) {
	var tab = this.tabs[index];
	if (!tab) return;

	var changed = this.currentTab !== index;
	this.currentTab = index;
	this.tabs.forEach(function(item, itemIndex) {
		if (!item.button) return;
		var active = itemIndex === index;
		item.button.classList.toggle("active", active);
		item.button.setAttribute("aria-selected", String(active));
		item.button.tabIndex = active ? 0 : -1;
	});

	if (this.hashSyncEnabled && updateHash !== false && window.location.hash !== "#" + tab.content.id) {
		var url = new URL(window.location.href);
		url.hash = tab.content.id;
		window.history.replaceState(window.history.state, "", url);
	}

	if (scrollToTab) {
		this.element.scrollTo({
			left: index * this.element.clientWidth,
			behavior: "smooth"
		});
	}

	if (changed && !tab.activated && typeof tab.onActivate === "function") {
		tab.activated = true;
		tab.onActivate();
	}
};

// Expose the shared UI components on the VulpOS instance so apps (and other
// consumers) can source them from `os.ui` instead of a separate script load.
if (typeof UI !== "undefined") {
	UI.Tab = Tab;
	UI.TabScroller = TabScroller;
}
if (typeof window !== "undefined" && window.os) {
	/** @type {any} */
	var ui = window.os.ui || (window.os.ui = /** @type {any} */ ({}));
	ui.UI = (typeof UI !== "undefined" ? UI : ui.UI);
	ui.Tab = Tab;
	ui.TabScroller = TabScroller;
}

