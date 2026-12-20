(() => {
	const FILE_ICON = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><path fill='%23ffffff' stroke='%23999999' stroke-width='2' stroke-linejoin='round' d='M12 4h17l9 9v31H12z'/><path fill='none' stroke='%23999999' stroke-width='2' stroke-linejoin='round' d='M29 4v9h9'/></svg>";
	const APP_ICON = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><rect x='6' y='6' width='36' height='36' rx='7' fill='%236b7280'/><rect x='15' y='15' width='8' height='8' rx='1.5' fill='%23ffffff'/><rect x='25' y='15' width='8' height='8' rx='1.5' fill='%23ffffff'/><rect x='15' y='25' width='8' height='8' rx='1.5' fill='%23ffffff'/><rect x='25' y='25' width='8' height='8' rx='1.5' fill='%23ffffff'/></svg>";
	const FOLDER_ICON = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><path fill='%23f4c542' d='M3 11h15l4 5h23v25H3z'/></svg>";

	LVMessenger.get("os", os => {
		const viewElement = document.getElementById("file-view");
		if (!viewElement) return;
		const view = viewElement;
		/** @type {HTMLInputElement | null} */
		const address = /** @type {HTMLInputElement | null} */ (document.getElementById("address"));
		/** @type {HTMLElement | null} */
		const count = document.getElementById("file-count");
		/** @type {HTMLInputElement | null} */
		const searchInput = /** @type {HTMLInputElement | null} */ (document.getElementById("search"));
		/** @type {string} */
		let searchQuery = "";
		/** @type {HTMLSelectElement | null} */
		const viewSelect = /** @type {HTMLSelectElement | null} */ (document.getElementById("view"));
		/** @type {string} */
		let viewMode = "grid";
		/** @type {string[]} */
		let history = [];
		let historyIndex = -1;
		let currentPath = "/home/Desktop";
		let navigationToken = 0;

		function setStatus(message) {
			if (count) count.textContent = message;
		}
		function updateCount() {
			if (!count) return;
			const total = view.querySelectorAll(".file-item").length;
			count.textContent = total + (total === 1 ? " item" : " items");
		}
		function applySearchFilter() {
			const q = String(searchQuery || "").trim().toLowerCase();
			view.querySelectorAll(".file-item").forEach(item => {
				const labelEl = item.querySelector("label");
				const label = labelEl ? (labelEl.textContent || "") : (item.textContent || "");
				const match = !q || String(label).toLowerCase().includes(q);
				item.classList.toggle("search-hidden", !match);
				item.classList.toggle("hidden", !match);
			});
		}
		const VIEW_CLASSES = ["list", "list-view", "view-list", "listview", "grid", "grid-view", "view-grid", "gridview", "icons"];
		function viewClassesFor(mode) {
			if (mode === "list") return ["list", "list-view", "view-list", "listview"];
			return ["grid", "grid-view", "view-grid", "gridview", "icons"];
		}
		function applyViewMode() {
			const toAdd = viewClassesFor(viewMode);
			function applyTo(el) {
				if (!el || !el.classList) return;
				VIEW_CLASSES.forEach(c => { el.classList.remove(c); });
				toAdd.forEach(c => { el.classList.add(c); });
			}
			applyTo(view);
			view.querySelectorAll("ul").forEach(applyTo);
		}
		function normalizePath(path) {
			if (!os || !os.fs || typeof os.fs.normalize !== "function") return path || "/";
			return os.fs.normalize(path || "/");
		}
		function joinPath(base, name) {
			const b = normalizePath(base);
			return normalizePath(`${b === "/" ? "" : b}/${name}`);
		}
		function parentPath(path) {
			const p = normalizePath(path);
			if (p === "/") return "/";
			return p.slice(0, p.lastIndexOf("/")) || "/";
		}
		function labelFor(path) {
			const p = normalizePath(path);
			return p === "/" ? "/" : p.slice(p.lastIndexOf("/") + 1);
		}
		function openPath(path) {
			const p = normalizePath(path);
			if (!os || typeof os.openFile !== "function") return;
			os.openFile(p, null, err => {
				if (err) {
					console.error(`Could not open ${p}`, err);
					setStatus(`Could not open ${labelFor(p)}`);
				}
			});
		}

		function renderEntries(path, names, token) {
			if (token !== navigationToken || currentPath !== path) return;
			if (!names || !names.length) {
				renderWithLayout(path, [], token);
				return;
			}
			let pending = names.length;
			const entries = [];
			names.forEach(name => {
				const full = joinPath(path, name);
				os.fs.stat(full, (err, info) => {
					if (token !== navigationToken || currentPath !== path) return;
					const kind = (!err && info && info.type === "dir") ? "dir" : "file";
					let icon = FILE_ICON;
					if (kind === "dir") icon = FOLDER_ICON;
					else if (/.app$/i.test(name)) icon = (info && info.meta && info.meta.iconUrl) || APP_ICON;
					const iconPixelated = !!(info && info.meta && info.meta.iconPixelated);
					let displayName = name;
					if (!err && info && info.meta) {
						displayName = info.meta.displayName || info.meta.name || info.meta.title || displayName;
					}
					if (displayName === name && /.app$/i.test(name)) displayName = name.replace(/\.app$/i, "");
					entries.push({ name: displayName, layoutName: name, path: full, file: full, kind, icon, iconPixelated });
					pending--;
					if (pending > 0) return;
					entries.sort((a, b) => {
						if (a.kind === b.kind) return String(a.name).localeCompare(String(b.name));
						return a.kind === "dir" ? -1 : 1;
					});
					renderWithLayout(path, entries, token);
				});
			});
		}

		function renderWithLayout(path, entries, token) {
			if (token !== navigationToken || currentPath !== path) return;
			function draw(icons) {
				if (token !== navigationToken || currentPath !== path) return;
				view.replaceChildren();
				os.to(view).addFileView(entries.map(entry => ({
                    name: entry.name,
                    layoutName: entry.layoutName,
                    icon: entry.icon,
                    iconPixelated: !!entry.iconPixelated,
                    file: entry.path,

                    onFileDoubleClick() {
                        if (entry.kind === "dir") goTo(entry.path, true);
                        else openPath(entry.path);
                    }
                })), undefined, undefined, { folder: path, icons: icons || {} });
				const __items = view.querySelectorAll(".file-item");
				entries.forEach((entry, i) => {
					const __item = __items[i];
					if (__item) { __item.dataset.path = entry.path; __item.dataset.name = entry.layoutName; }
				});
				applySearchFilter();
				applyViewMode();
				if (entries.length) updateCount();
				else setStatus("0 items");
			}
			if (typeof os.loadLayout === "function") {
				os.loadLayout(path, (err, icons) => {
					if (token !== navigationToken || currentPath !== path) return;
					draw(err ? {} : (icons || {}));
				});
				return;
			}
			draw({});
		}

		function goTo(path, push) {
			const p = normalizePath(path);
			currentPath = p;
			navigationToken++;
			const token = navigationToken;
			if (push) {
				history = history.slice(0, historyIndex + 1);
				history.push(p);
				historyIndex++;
			}
			if (address) address.value = p;
			os.fs.readdir(p, (err, names) => {
				if (token !== navigationToken || currentPath !== p) return;
				if (err) {
					view.replaceChildren();
					setStatus(`Could not read ${p}`);
					return;
				}
				renderEntries(p, names || [], token);
			});
		}

		const mount = document.getElementById("mount");
		if (mount) mount.style.display = "none";

		const back = document.querySelector('nav button[aria-label="Back"]');
		if (back) back.addEventListener("click", () => {
			const index = historyIndex - 1;
			if (index < 0 || index >= history.length) return;
			historyIndex = index;
			goTo(history[index], false);
		});
		const forward = document.querySelector('nav button[aria-label="Forward"]');
		if (forward) forward.addEventListener("click", () => {
			const index = historyIndex + 1;
			if (index < 0 || index >= history.length) return;
			historyIndex = index;
			goTo(history[index], false);
		});
		const up = document.querySelector('nav button[aria-label="Up"]');
		if (up) up.addEventListener("click", () => { goTo(parentPath(currentPath), true); });
		const refresh = document.querySelector('nav button[aria-label="Refresh"]');
		if (refresh) refresh.addEventListener("click", () => { goTo(currentPath, false); });

		if (searchInput) {
			searchInput.addEventListener("input", () => {
				searchQuery = searchInput.value || "";
				applySearchFilter();
			});
		}

		if (address) {
			address.addEventListener("keydown", ev => {
				if (ev.key === "Enter") {
					ev.preventDefault();
					goTo(address.value, true);
				}
			});
		}

		if (viewSelect) {
			viewSelect.addEventListener("change", () => {
				viewMode = viewSelect.value || "grid";
				applyViewMode();
			});
		}

		function createNewFile() {
			let name = "new file.txt";
			let index = 1;
			function attempt() {
				const full = joinPath(currentPath, name);
				os.fs.exists(full, (err, exists) => {
					if (exists) {
						name = `new file (${index}).txt`;
						index++;
						attempt();
						return;
					}
					os.fs.write(full, "", {}, writeErr => {
						if (writeErr) {
							console.error("Could not create file", writeErr);
							setStatus("Could not create file");
							return;
						}
						goTo(currentPath, false);
					});
				});
			}
			attempt();
		}

		let contextMenu = null;
		function getContextMenu() {
			if (contextMenu) return contextMenu;
			if (os && typeof os.createContextMenu === "function") contextMenu = os.createContextMenu(document);
			else if (os && typeof os.ContextMenu === "function") {
				contextMenu = new os.ContextMenu();
				if (contextMenu && contextMenu.element && !contextMenu.element.parentNode && document.body)
					document.body.appendChild(contextMenu.element);
			}
			return contextMenu;
		}
		function renameItem(oldPath) {
			const oldName = labelFor(oldPath);
			const newName = window.prompt("Rename to:", oldName);
			if (!newName || newName === oldName) return;
			const newPath = joinPath(parentPath(oldPath), newName);
			os.fs.rename(oldPath, newPath, err => {
				if (err) {
					console.error(`Could not rename ${oldPath}`, err);
					setStatus("Could not rename");
					return;
				}
				goTo(currentPath, false);
			});
		}

		document.addEventListener("contextmenu", ev => {
			const cm = getContextMenu();
			if (!cm) return;
			ev.preventDefault();
			const targetItem = ev.target && typeof ev.target.closest === "function" ? ev.target.closest(".file-item") : null;
			const targetPath = targetItem && targetItem.dataset ? targetItem.dataset.path : null;
			const items = [{ label: "New file", onClick: createNewFile }];
			if (targetPath) items.push({ label: "Rename", onClick() { renameItem(targetPath); } });
			cm.setItems(items);
			cm.open(ev.clientX, ev.clientY);
		});
					document.addEventListener("mousedown", ev => {
				if (contextMenu && contextMenu.element && contextMenu.element.contains(ev.target)) return;
				if (contextMenu) contextMenu.close();
			});

		applyViewMode();

		let started = false;
		function openRequestedPath(file, path) {
			const target = typeof path === "string" && path ? path : (typeof file === "string" ? file : "");
			if (!target) return false;
			if (target.charAt(0) !== "/") return false;
			const p = normalizePath(target);
			started = true;
			goTo(p, true);
			return true;
		}

		let start = "/home/Desktop";
		try {
			const pending = LVMessenger.callParent("get-mounted-directory");
			if (typeof pending === "string" && pending) start = pending;
			else if (pending && typeof pending === "object" && typeof pending.path === "string") start = pending.path;
		} catch (ex) {}

		if (typeof LVMessenger.registerFileOpenHandler === "function")
			LVMessenger.registerFileOpenHandler((file, path) => {
				openRequestedPath(file, path);
			});

		if (!started) goTo(start, true);

		if (typeof LVMessenger.receive === "function") {
			LVMessenger.receive((type, data) => {
				if (type === "open-path" && data && data.path) goTo(String(data.path), true);
			});
		}
	});
})();
