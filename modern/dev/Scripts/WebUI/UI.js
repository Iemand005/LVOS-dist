class UI {
    /** Escape text for safe HTML insertion. @param {string} value */
    static escapeHTML(value) {
        return String(value == null ? "" : value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    /** @param {{label: string, onToggle: (checked: boolean) => void}[]} items  */
    static toggleList(items) {

        const list = document.createElement("ul");
        items.forEach(item => {
            const listItem = document.createElement("li");
            const label = document.createElement('label');
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            label.textContent = item.label;
            checkbox.ontoggle = () => item.onToggle(checkbox.checked);
            listItem.appendChild(label);
            label.appendChild(checkbox);
            list.appendChild(listItem);
        });

        return list;
    }

    /**
     * @param {string} title
     * @param {HTMLElement} content
     */
    static section(title, content) {
        const section = document.createElement("section");
        const header = document.createElement("h2");
        header.textContent = title;
        section.appendChild(header);
        section.appendChild(content);
        return section;
    }

    /** @param {{title: string, content: HTMLElement}[]} sections */
    static sections(sections) {
        const article = document.createElement("article");
        sections.forEach(section => {
            article.appendChild(UI.section(section.title, section.content));
        });
        return article;
    }

    /**
     * Ensure dock controls exist (baked HTML may already provide them) and return them.
     * @param {HTMLElement | null} container
     */
    static mountDockControls(container) {
        if (!container) return { startButton: null, clock: null };
        let startButton = container.querySelector("#start-button");
        if (!startButton) {
            startButton = document.createElement("button");
            startButton.id = "start-button";
            startButton.textContent = "Start";
            container.appendChild(startButton);
        }
        let clock = container.querySelector("#clock");
        if (!clock) {
            const clockEl = document.createElement("time");
            clockEl.setAttribute("is", "odometer-time");
            clockEl.id = "clock";
            container.appendChild(clockEl);
            clock = clockEl;
        }
        return { startButton /** @type {HTMLButtonElement} */, clock /** @type {HTMLElement} */ };
    }

    /**
     * Ensure the settings button exists (baked HTML may already provide it).
     * @param {HTMLElement | null} container
     */
    static mountSettingsButton(container) {
        if (!container) return null;
        let button = container.querySelector("#settings-button");
        if (!button) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.id = "settings-button";
            btn.textContent = "Settings";
            container.appendChild(btn);
            button = btn;
        }
        return /** @type {HTMLButtonElement} */ (button);
    }
}

/**
 * Markup builders used by the build script to bake static UI into HTML.
 * Keep these in sync with the runtime behavior that enhances them.
 */
UI.html = {
	/** Start button + clock for the desktop dock. */
	dockControls() {
		return '<button id="start-button">Start</button>\n\t\t\t\t\t\t' +
			'<time id="clock" is="odometer-time"></time>';
	},
	/** Settings button for the app list. */
	settingsButton() {
		return '<button type="button" id="settings-button">Settings</button>';
	}
};

if (typeof module !== "undefined" && module.exports) module.exports = UI;

/**
 * @param {HTMLElement} content
 * @param {string} id
 */
class Tab {
    constructor(content, id) {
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
    createButton(asButton) {
        /** @type {HTMLButtonElement | HTMLAnchorElement | null} */
        let button = null;
        if (asButton) {
            button = document.createElement("button");
        } else {
            button = document.createElement("a");
            button.href = `#${this.content.id}`;
        }
        button.className = "tab-button";
        if (asButton) {
            button.type = "button";
            button.setAttribute("role", "tab");
        }

        this.button = button;

        return button;
    }

    /** @param {string} title */
    setTitle(title) {
        if (this.button) this.button.innerText = title;
    }
}

/**
 * @param {HTMLElement} parent
 * @param {boolean} [hasButtons]
 */
class TabScroller {
    constructor(parent, hasButtons) {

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
    addTab(content, title, onActivate) {
        const index = this.tabs.length;
        const tab = new Tab(content, `tab-${index}`);
        tab.onActivate = onActivate || null;
        if (this.buttonHeader) tab.content.setAttribute("aria-labelledby", `tab-button-${index}`);
        this.tabs.push(tab);
        
        this.element.appendChild(tab.content);
        
        if (this.buttonHeader) {
            const button = tab.createButton(true);
            button.id = `tab-button-${index}`;
            button.setAttribute("aria-controls", tab.content.id);
            button.addEventListener("click", () => this.activateTab(index, true));
            this.buttonHeader.appendChild(button);
            if (title) tab.setTitle(title);
        }

        if (this.tabs.length === 1) this.activateTab(0, false);
    }

    restoreFromHash() {
        const hash = window.location.hash.slice(1);
        const index = this.tabs.findIndex(tab => tab.content.id === hash);
        if (index >= 0) {
            this.activateTab(index, false, false);
            this.element.scrollLeft = index * this.element.clientWidth;
        }
        this.hashSyncEnabled = true;
        return index >= 0;
    }

    setupScollHandler() {
        const self = this;
        this.element.addEventListener("scroll", () => {
            if (!self.element.clientWidth || self.tabs.length === 0) return;
            let index = Math.round(self.element.scrollLeft / self.element.clientWidth);
            index = Math.max(0, Math.min(index, self.tabs.length - 1));
            self.activateTab(index, false);
        }, { passive: true });
    }

    /** @param {number} index @param {boolean} [scrollToTab] @param {boolean} [updateHash] */
    activateTab(index, scrollToTab, updateHash) {
        const tab = this.tabs[index];
        if (!tab) return;

        const changed = this.currentTab !== index;
        this.currentTab = index;
        this.tabs.forEach((item, itemIndex) => {
            if (!item.button) return;
            const active = itemIndex === index;
            item.button.classList.toggle("active", active);
            item.button.setAttribute("aria-selected", String(active));
            item.button.tabIndex = active ? 0 : -1;
        });

        if (this.hashSyncEnabled && updateHash !== false && window.location.hash !== `#${tab.content.id}`) {
            const url = new URL(window.location.href);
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
    }
}

// Expose the shared UI components on the VulpOS instance so apps (and other
// consumers) can source them from `os.ui` instead of a separate script load.
if (typeof UI !== "undefined") {
	UI.Tab = Tab;
	UI.TabScroller = TabScroller;
}
if (typeof window !== "undefined" && window.os) {
	/** @type {any} */
	const ui = window.os.ui || (window.os.ui = /** @type {any} */ ({}));
	ui.UI = (typeof UI !== "undefined" ? UI : ui.UI);
	ui.Tab = Tab;
	ui.TabScroller = TabScroller;
}

