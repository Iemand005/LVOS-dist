/** @typedef {"WebKitFS"} StorageAPI */

function probeAllStorage() {
	return {
		OPFS: !!navigator.storage && typeof navigator.storage.getDirectory === "function",
		CacheAPI: "caches" in window,
		IndexedDB: !!window.indexedDB,
		ChromeFileSystem: "webkitRequestFileSystem" in window,
		LocalStorage: "localStorage" in window,
		WebSQL: "openDatabase" in window,
		GoogleGears: typeof window.GearsFactory !== "undefined",
		FlashBridge: (() => {
			try { return !!new ActiveXObject("ShockwaveFlash.ShockwaveFlash"); }
			catch (e) { return !!navigator.plugins && !!navigator.plugins["Shockwave Flash"]; }
		})(),
		IE_userData: (() => {
			try { return !!document.createElement("div").addBehavior; } catch (e) { return false; }
		})(),
		ActiveX_FSO: (() => {
			try { return !!new ActiveXObject("Scripting.FileSystemObject"); } catch (e) { return false; }
		})(),
		JavaApplets: typeof navigator.javaEnabled === "function" && navigator.javaEnabled()
	};
}

function VfsError(code, path) {
	this.code = code;
	this.path = path;
	this.message = code + (path ? `: ${path}` : "");
}

/** @class */
class FSDriver {
    constructor() {
        this.readOnly = false;
    }

    init(cb) { cb(null); }
    stat(path, cb) { cb(new VfsError("ENOSYS", path)); }
    readdir(path, cb) { cb(new VfsError("ENOSYS", path)); }
    read(path, cb) { cb(new VfsError("ENOSYS", path)); }
    write(path, data, meta, cb) { cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path)); }
    mkdir(path, cb) { cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path)); }
    remove(path, cb) { cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path)); }
}

FSDriver.prototype.rename = null;

function vfsDefer(cb) {
	return (err, res) => {
		setTimeout(() => { cb(err, res); }, 0);
	};
}

function vfsNow() { return Date.now ? Date.now() : +new Date(); }

function vfsBasename(path) {
	const p = String(path || "/");
	if (p === "/") return "";
	return p.slice(p.lastIndexOf("/") + 1);
}

function vfsParent(path) {
	const p = String(path || "/");
	return p.slice(0, p.lastIndexOf("/")) || "/";
}

function vfsNormalize(path) {
    const out = [];
    const parts = String(path || "/").split("/");
    let i;
    let part;
    for (i = 0; i < parts.length; i++) {
		part = parts[i];
		if (part === "..") out.pop();
		else if (part !== "" && part !== ".") out.push(part);
	}
    return `/${out.join("/")}`;
}

function vfsJoin(base, name) {
	return vfsNormalize(`${base === "/" ? "" : base}/${name}`);
}

function vfsFileInfo(type, kind, size, meta, created, modified) {
	const now = vfsNow();
	return {
		type,
		kind: kind || (type === "dir" ? "dir" : "file"),
		size: typeof size === "number" ? size : 0,
		created: typeof created === "number" ? created : now,
		modified: typeof modified === "number" ? modified : now,
		meta: meta || {}
	};
}

function vfsClone(value) {
	if (value === null || typeof value === "undefined") return value;
	if (typeof JSON !== "undefined" && JSON && typeof JSON.stringify === "function") {
		try { return JSON.parse(JSON.stringify(value)); } catch (ex) {}
	}
	if (value instanceof Array) {
		const arr = [];
		let i;
		for (i = 0; i < value.length; i++) arr.push(vfsClone(value[i]));
		return arr;
	}
	if (typeof value === "object") {
		const copy = {};
		let key;
		for (key in value) if (Object.prototype.hasOwnProperty.call(value, key)) copy[key] = vfsClone(value[key]);
		return copy;
	}
	return value;
}

function vfsSize(data) {
	if (typeof data === "string") return data.length;
	if (typeof data === "undefined" || data === null) return 0;
	if (typeof JSON !== "undefined" && JSON && typeof JSON.stringify === "function") {
		try { return JSON.stringify(data).length; } catch (ex) { return 0; }
	}
	return 0;
}

function vfsFail(code, path, cb) { cb(new VfsError(code, path)); }

function createMemoryDriver() {
	const root = { type: "dir", created: vfsNow(), modified: vfsNow(), meta: {}, children: {} };

	function getNode(path) {
		const p = vfsNormalize(path);
		const parts = p === "/" ? [] : p.slice(1).split("/");
		let node = root;
		let i;
		for (i = 0; i < parts.length; i++) {
			if (!node || node.type !== "dir" || !node.children || !Object.prototype.hasOwnProperty.call(node.children, parts[i])) return null;
			node = node.children[parts[i]];
		}
		return node;
	}

	function getParent(path) {
		const p = vfsNormalize(path);
		if (p === "/") return { parent: null, name: "" };
		const name = vfsBasename(p);
		return { parent: getNode(vfsParent(p)), name, path: p };
	}

	const driver = new FSDriver();
	driver.readOnly = false;
	driver.init = cb => { cb(null); };
	driver.stat = (path, cb) => {
		const node = getNode(path);
		if (!node) return vfsFail("ENOENT", path, cb);
		cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
	};
	driver.readdir = (path, cb) => {
		const node = getNode(path);
		if (!node) return vfsFail("ENOENT", path, cb);
		if (node.type !== "dir") return vfsFail("ENOTDIR", path, cb);
		const names = [];
		let key;
		for (key in node.children) if (Object.prototype.hasOwnProperty.call(node.children, key)) names.push(key);
		cb(null, names);
	};
	driver.read = (path, cb) => {
		const node = getNode(path);
		if (!node) return vfsFail("ENOENT", path, cb);
		if (node.type === "dir") return vfsFail("EISDIR", path, cb);
		cb(null, vfsClone(node.data));
	};
	driver.write = (path, data, meta, cb) => {
		const p = vfsNormalize(path);
		const info = getParent(p);
		if (!info.parent || info.parent.type !== "dir") return vfsFail("ENOENT", p, cb);
		const existing = info.parent.children[info.name];
		if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
		const now = vfsNow();
		info.parent.children[info.name] = {
			type: "file",
			kind: (meta && meta.kind) || (existing && existing.kind) || "file",
			data: vfsClone(data),
			meta: meta || (existing && existing.meta) || {},
			created: existing && existing.created ? existing.created : now,
			modified: now
		};
		info.parent.modified = now;
		cb(null);
	};
	driver.mkdir = (path, cb) => {
		const p = vfsNormalize(path);
		if (p === "/") return cb(null);
		const info = getParent(p);
		if (!info.parent || info.parent.type !== "dir") return vfsFail("ENOENT", p, cb);
		const existing = info.parent.children[info.name];
		if (existing) return vfsFail("EEXIST", p, cb);
		const now = vfsNow();
		info.parent.children[info.name] = { type: "dir", kind: "dir", meta: {}, created: now, modified: now, children: {} };
		info.parent.modified = now;
		cb(null);
	};
	driver.remove = (path, cb) => {
		const p = vfsNormalize(path);
		if (p === "/") return vfsFail("EPERM", p, cb);
		const info = getParent(p);
		if (!info.parent || info.parent.type !== "dir" || !Object.prototype.hasOwnProperty.call(info.parent.children, info.name))
			return vfsFail("ENOENT", p, cb);
		const node = info.parent.children[info.name];
		if (node.type === "dir") {
			let key;
			for (key in node.children) if (Object.prototype.hasOwnProperty.call(node.children, key)) return vfsFail("ENOTEMPTY", p, cb);
		}
		delete info.parent.children[info.name];
		info.parent.modified = vfsNow();
		cb(null);
	};
	driver.rename = (oldPath, newPath, cb) => {
		const oldP = vfsNormalize(oldPath);
		const newP = vfsNormalize(newPath);
		const src = getParent(oldP);
		const dest = getParent(newP);
		if (!src.parent || !Object.prototype.hasOwnProperty.call(src.parent.children, src.name)) return vfsFail("ENOENT", oldP, cb);
		if (!dest.parent || dest.parent.type !== "dir") return vfsFail("ENOENT", newP, cb);
		if (Object.prototype.hasOwnProperty.call(dest.parent.children, dest.name)) return vfsFail("EEXIST", newP, cb);
		dest.parent.children[dest.name] = src.parent.children[src.name];
		delete src.parent.children[src.name];
		src.parent.modified = vfsNow();
		dest.parent.modified = vfsNow();
		cb(null);
	};
	return driver;
}
function createAppFS(getApps) {
	const SUFFIX = ".app";

	function appFileName(app) {
		const id = app && (app.id || app.title) ? String(app.id || app.title) : "app";
		return id + SUFFIX;
	}

	function find(path) {
        const apps = typeof getApps === "function" ? getApps() : {};
        let key;
        let app;
        for (key in apps) {
			if (!Object.prototype.hasOwnProperty.call(apps, key)) continue;
			app = apps[key];
			if (app && `/${appFileName(app)}` === path) return app;
		}
        return null;
    }

	function readOnly(path, cb) { vfsFail("EROFS", path, cb); }

	const driver = new FSDriver();
	driver.readOnly = true;
	driver.init = cb => { cb(null); };
	driver.stat = (path, cb) => {
		const p = vfsNormalize(path);
		if (p === "/") return cb(null, vfsFileInfo("dir", "dir", 0, {}));
		const app = find(p);
		if (!app) return vfsFail("ENOENT", p, cb);
		cb(null, vfsFileInfo("file", "app", vfsSize(app), { id: app.id, name: app.title || app.id, title: app.title || app.id, displayName: app.title || app.id, iconUrl: app.iconUrl || "", iconPixelated: !!app.iconPixelated }));
	};
	driver.readdir = (path, cb) => {
        const p = vfsNormalize(path);
        if (p !== "/") return vfsFail(find(p) ? "ENOTDIR" : "ENOENT", p, cb);
        const apps = typeof getApps === "function" ? getApps() : {};
        const names = [];
        let key;
        let app;
        for (key in apps) {
			if (!Object.prototype.hasOwnProperty.call(apps, key)) continue;
			app = apps[key];
			if (app) names.push(appFileName(app));
		}
        cb(null, names);
    };
	driver.read = (path, cb) => {
		const p = vfsNormalize(path);
		const app = find(p);
		if (!app) return vfsFail("ENOENT", p, cb);
		cb(null, app);
	};
	driver.write = (path, data, meta, cb) => { readOnly(path, cb); };
	driver.mkdir = (path, cb) => { readOnly(path, cb); };
	driver.remove = (path, cb) => { readOnly(path, cb); };
	driver.rename = null;
	return driver;
}

function createLocalStorageDriver(prefix) {
	const base = String(prefix || "vfs:");
	function storage() {
		try { return window.localStorage; } catch (ex) { return null; }
	}
	function key(path) { return base + vfsNormalize(path); }
	function load(path) {
		const store = storage();
		if (!store) return null;
		const raw = store.getItem(key(path));
		if (raw === null || typeof raw === "undefined") return null;
		try { return JSON.parse(raw); } catch (ex) { return null; }
	}
	function save(path, node, cb) {
		const store = storage();
		if (!store) return vfsFail("ENOSPC", path, cb);
		try { store.setItem(key(path), JSON.stringify(node)); }
		catch (ex) { return vfsFail("ENOSPC", path, cb); }
		cb(null);
	}
	function ensureRoot(cb) {
		const root = load("/");
		if (root && root.type === "dir") return cb(null);
		save("/", { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() }, cb);
	}
	function listChildren(path) {
        const store = storage();
        const names = [];
        const p = vfsNormalize(path);
        const prefixKey = key(p === "/" ? "/" : `${p}/`);
        let i;
        let k;
        let rest;
        let name;
        let slash;
        if (!store) return names;
        for (i = 0; i < store.length; i++) {
			k = store.key(i);
			if (!k || k.indexOf(prefixKey) !== 0) continue;
			rest = k.slice(prefixKey.length);
			if (!rest) continue;
			slash = rest.indexOf("/");
			name = slash === -1 ? rest : rest.slice(0, slash);
			if (name && !names.includes(name)) names.push(name);
		}
        return names;
    }

	const driver = new FSDriver();
	driver.readOnly = false;
	driver.init = cb => { ensureRoot(cb); };
	driver.stat = (path, cb) => {
		const p = vfsNormalize(path);
		const node = load(p);
		if (!node) return vfsFail("ENOENT", p, cb);
		cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
	};
	driver.readdir = (path, cb) => {
		const p = vfsNormalize(path);
		const node = load(p);
		if (!node) return vfsFail("ENOENT", p, cb);
		if (node.type !== "dir") return vfsFail("ENOTDIR", p, cb);
		cb(null, listChildren(p));
	};
	driver.read = (path, cb) => {
		const p = vfsNormalize(path);
		const node = load(p);
		if (!node) return vfsFail("ENOENT", p, cb);
		if (node.type === "dir") return vfsFail("EISDIR", p, cb);
		cb(null, vfsClone(node.data));
	};
	driver.write = (path, data, meta, cb) => {
		const p = vfsNormalize(path);
		const parent = load(vfsParent(p));
		if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
		const existing = load(p);
		if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
		const now = vfsNow();
		save(p, { type: "file", kind: (meta && meta.kind) || (existing && existing.kind) || "file", data: vfsClone(data), meta: meta || (existing && existing.meta) || {}, created: existing && existing.created ? existing.created : now, modified: now }, cb);
	};
	driver.mkdir = (path, cb) => {
		const p = vfsNormalize(path);
		if (p === "/") return ensureRoot(cb);
		const parent = load(vfsParent(p));
		if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
		if (load(p)) return vfsFail("EEXIST", p, cb);
		const now = vfsNow();
		save(p, { type: "dir", kind: "dir", meta: {}, created: now, modified: now }, cb);
	};
	driver.remove = (path, cb) => {
		const p = vfsNormalize(path);
		if (p === "/") return vfsFail("EPERM", p, cb);
		const node = load(p);
		const store = storage();
		if (!node) return vfsFail("ENOENT", p, cb);
		if (!store) return vfsFail("ENOSPC", p, cb);
		if (node.type === "dir" && listChildren(p).length) return vfsFail("ENOTEMPTY", p, cb);
		store.removeItem(key(p));
		cb(null);
	};
	driver.rename = null;
	return driver;
}
function createIndexedDBDriver(dbName, storeName, options) {
	let db = null;
	let storageBucket = null;
	let opening = false;
	let pending = [];
	const activeTransactions = [];
	const DB_NAME = String(dbName || "VulpOS_FS");
	const STORE_NAME = String(storeName || "nodes");
	const persistent = !!(options && options.persistent);

	function finishOpen(err) {
		opening = false;
		const callbacks = pending;
		pending = [];
		let i;
		for (i = 0; i < callbacks.length; i++) callbacks[i](err || null, err ? undefined : db);
	}

	function openWith(factory, cb) {
		const idb = factory || window.indexedDB || window.webkitIndexedDB || window.mozIndexedDB || window.msIndexedDB;
		if (!idb) return cb(new VfsError("ENOSYS", "/"));
		let req;
		try { req = idb.open(DB_NAME, 1); } catch (ex) { return cb(new VfsError("ENOSYS", "/")); }
		req.onupgradeneeded = event => {
			const database = req.result || (event && event.target && event.target.result);
			if (database && !database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME);
		};
		req.onsuccess = () => { db = req.result; cb(null, db); };
		req.onerror = () => { cb(new VfsError("EIO", "/")); };
	}

	function openNormal(cb) {
		if (typeof navigator !== "undefined" && navigator.storage && typeof navigator.storage.persist === "function") {
			try {
				const request = navigator.storage.persist();
				if (request && typeof request.then === "function") request.then(() => {}, () => {});
			} catch (ex) {}
		}
		openWith(window.indexedDB || window.webkitIndexedDB || window.mozIndexedDB || window.msIndexedDB, cb);
	}

	function openDb(cb) {
		if (db) return cb(null, db);
		if (opening) { pending.push(cb); return; }
		opening = true;
		pending.push(cb);
		if (persistent && typeof navigator !== "undefined" && navigator.storageBuckets && typeof navigator.storageBuckets.open === "function") {
			try {
				navigator.storageBuckets.open(DB_NAME, { persisted: true, durability: "strict" }).then(bucket => {
					storageBucket = bucket;
					if (bucket && bucket.indexedDB) openWith(bucket.indexedDB, finishOpen);
					else openNormal(finishOpen);
				}, () => { openNormal(finishOpen); });
				return;
			} catch (ex) {}
		}
		openNormal(finishOpen);
	}
	function withStore(mode, cb, fn) {
		openDb((err, database) => {
            if (err) return cb(err);
            let tx;
            let store;
            try {
				tx = database.transaction([STORE_NAME], mode);
				store = tx.objectStore(STORE_NAME);
			} catch (ex) { return cb(new VfsError("EIO", "/")); }
            activeTransactions.push(tx);
            function release() {
				const index = activeTransactions.indexOf(tx);
				if (index !== -1) activeTransactions.splice(index, 1);
			}
            tx.oncomplete = release;
            tx.onabort = release;
            fn(store, tx);
        });
	}
	function get(store, path, cb) {
		const req = store.get(vfsNormalize(path));
		req.onsuccess = () => { cb(null, req.result || null); };
		req.onerror = () => { cb(new VfsError("EIO", path)); };
	}
	function put(store, path, value, cb) {
		const req = store.put(value, vfsNormalize(path));
		req.onsuccess = () => { cb(null); };
		req.onerror = () => { cb(new VfsError("EIO", path)); };
	}
	function del(store, path, cb) {
		const req = store["delete"](vfsNormalize(path));
		req.onsuccess = () => { cb(null); };
		req.onerror = () => { cb(new VfsError("EIO", path)); };
	}
	function allKeys(store, cb) {
		const keys = [];
		if (store.getAllKeys) {
			const req = store.getAllKeys();
			req.onsuccess = () => { cb(null, req.result || []); };
			req.onerror = () => { cb(new VfsError("EIO", "/")); };
			return;
		}
		const cursorReq = store.openCursor();
		cursorReq.onsuccess = event => {
			const cursor = event && event.target ? event.target.result : cursorReq.result;
			if (cursor) { keys.push(cursor.key); cursor["continue"](); return; }
			cb(null, keys);
		};
		cursorReq.onerror = () => { cb(new VfsError("EIO", "/")); };
	}
	function ensureRoot(cb) {
		withStore("readwrite", cb, store => {
			get(store, "/", (err, node) => {
				if (err) return cb(err);
				if (node && node.type === "dir") return cb(null);
				put(store, "/", { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() }, cb);
			});
		});
	}
	function listChildren(path, cb) {
		withStore("readonly", cb, store => {
			allKeys(store, (err, keys) => {
                if (err) return cb(err);
                const names = [];
                const p = vfsNormalize(path);
                const prefix = p === "/" ? "/" : `${p}/`;
                let i;
                let k;
                let rest;
                let name;
                let slash;
                for (i = 0; i < keys.length; i++) {
					k = String(keys[i]);
					if (k.indexOf(prefix) !== 0) continue;
					rest = k.slice(prefix.length);
					if (!rest) continue;
					slash = rest.indexOf("/");
					name = slash === -1 ? rest : rest.slice(0, slash);
					if (name && !names.includes(name)) names.push(name);
				}
                cb(null, names);
            });
		});
	}

	const driver = new FSDriver();
	driver.readOnly = false;
	driver.init = cb => { ensureRoot(cb); };
	driver.stat = (path, cb) => {
		const p = vfsNormalize(path);
		withStore("readonly", cb, store => {
			get(store, p, (err, node) => {
				if (err) return cb(err);
				if (!node) return vfsFail("ENOENT", p, cb);
				cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
			});
		});
	};
	driver.readdir = (path, cb) => {
		const p = vfsNormalize(path);
		withStore("readonly", cb, store => {
			get(store, p, (err, node) => {
				if (err) return cb(err);
				if (!node) return vfsFail("ENOENT", p, cb);
				if (node.type !== "dir") return vfsFail("ENOTDIR", p, cb);
				listChildren(p, cb);
			});
		});
	};
	driver.read = (path, cb) => {
		const p = vfsNormalize(path);
		withStore("readonly", cb, store => {
			get(store, p, (err, node) => {
				if (err) return cb(err);
				if (!node) return vfsFail("ENOENT", p, cb);
				if (node.type === "dir") return vfsFail("EISDIR", p, cb);
				cb(null, vfsClone(node.data));
			});
		});
	};
	driver.write = (path, data, meta, cb) => {
		const p = vfsNormalize(path);
		withStore("readwrite", cb, store => {
			get(store, vfsParent(p), (err, parent) => {
				if (err) return cb(err);
				if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
				get(store, p, (err2, existing) => {
					if (err2) return cb(err2);
					if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
					const now = vfsNow();
					put(store, p, { type: "file", kind: (meta && meta.kind) || (existing && existing.kind) || "file", data: vfsClone(data), meta: meta || (existing && existing.meta) || {}, created: existing && existing.created ? existing.created : now, modified: now }, cb);
				});
			});
		});
	};
	driver.mkdir = (path, cb) => {
		const p = vfsNormalize(path);
		if (p === "/") return ensureRoot(cb);
		withStore("readwrite", cb, store => {
			get(store, vfsParent(p), (err, parent) => {
				if (err) return cb(err);
				if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
				get(store, p, (err2, existing) => {
					if (err2) return cb(err2);
					if (existing) return vfsFail("EEXIST", p, cb);
					const now = vfsNow();
					put(store, p, { type: "dir", kind: "dir", meta: {}, created: now, modified: now }, cb);
				});
			});
		});
	};
	driver.remove = (path, cb) => {
		const p = vfsNormalize(path);
		if (p === "/") return vfsFail("EPERM", p, cb);
		withStore("readwrite", cb, store => {
			get(store, p, (err, node) => {
				if (err) return cb(err);
				if (!node) return vfsFail("ENOENT", p, cb);
				if (node.type !== "dir") return del(store, p, cb);
				allKeys(store, (err2, keys) => {
                    if (err2) return cb(err2);
                    const prefix = p === "/" ? "/" : `${p}/`;
                    let i;
                    let key;
                    for (i = 0; i < keys.length; i++) {
						key = String(keys[i]);
						if (key !== p && key.indexOf(prefix) === 0) return vfsFail("ENOTEMPTY", p, cb);
					}
                    del(store, p, cb);
                });
			});
		});
	};
	driver.rename = null;
	return driver;
}
function createWebKitFSDriver(omni, name) {
	const fileName = String(name || "vfs.json");
	function readState(cb) {
		if (!omni || !omni.webkitFs) return cb(new VfsError("ENOSYS", "/"));
		omni.readFromChromeLegacyFS(fileName).then(result => {
			try { cb(null, JSON.parse(String(result || ""))); } catch (ex) { cb(null, { "/": { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() } }); }
		}, () => { cb(null, { "/": { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() } }); });
	}
	function writeState(state, cb) {
		if (!omni || !omni.webkitFs) return cb(new VfsError("ENOSYS", "/"));
		omni.writeToChromeLegacyFS(fileName, JSON.stringify(state)).then(() => { cb(null); }, () => { cb(new VfsError("EIO", "/")); });
	}
	function listChildren(state, path) {
        const names = [];
        const p = vfsNormalize(path);
        const prefix = p === "/" ? "/" : `${p}/`;
        let key;
        let rest;
        let name;
        let slash;
        for (key in state) {
			if (!Object.prototype.hasOwnProperty.call(state, key)) continue;
			if (key.indexOf(prefix) !== 0) continue;
			rest = key.slice(prefix.length);
			if (!rest) continue;
			slash = rest.indexOf("/");
			name = slash === -1 ? rest : rest.slice(0, slash);
			if (name && !names.includes(name)) names.push(name);
		}
        return names;
    }

	const driver = new FSDriver();
	driver.readOnly = false;
	driver.init = cb => {
		if (!omni) return cb(new VfsError("ENOSYS", "/"));
		omni.init("WebKitFS", err => {
			if (err) return cb(err);
			readState((err2, state) => {
				if (err2) return cb(err2);
				if (!state["/"]) state["/"] = { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() };
				writeState(state, cb);
			});
		});
	};
	driver.stat = (path, cb) => {
		readState((err, state) => {
			const p = vfsNormalize(path);
			const node = state[p];
			if (err) return cb(err);
			if (!node) return vfsFail("ENOENT", p, cb);
			cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
		});
	};
	driver.readdir = (path, cb) => {
		readState((err, state) => {
			const p = vfsNormalize(path);
			const node = state[p];
			if (err) return cb(err);
			if (!node) return vfsFail("ENOENT", p, cb);
			if (node.type !== "dir") return vfsFail("ENOTDIR", p, cb);
			cb(null, listChildren(state, p));
		});
	};
	driver.read = (path, cb) => {
		readState((err, state) => {
			const p = vfsNormalize(path);
			const node = state[p];
			if (err) return cb(err);
			if (!node) return vfsFail("ENOENT", p, cb);
			if (node.type === "dir") return vfsFail("EISDIR", p, cb);
			cb(null, vfsClone(node.data));
		});
	};
	driver.write = (path, data, meta, cb) => {
		readState((err, state) => {
			const p = vfsNormalize(path);
			if (err) return cb(err);
			if (!state[vfsParent(p)] || state[vfsParent(p)].type !== "dir") return vfsFail("ENOENT", p, cb);
			const existing = state[p];
			if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
			const now = vfsNow();
			state[p] = { type: "file", kind: (meta && meta.kind) || (existing && existing.kind) || "file", data: vfsClone(data), meta: meta || (existing && existing.meta) || {}, created: existing && existing.created ? existing.created : now, modified: now };
			writeState(state, cb);
		});
	};
	driver.mkdir = (path, cb) => {
		readState((err, state) => {
			const p = vfsNormalize(path);
			if (err) return cb(err);
			if (p === "/") { if (!state["/"]) state["/"] = { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() }; return writeState(state, cb); }
			if (!state[vfsParent(p)] || state[vfsParent(p)].type !== "dir") return vfsFail("ENOENT", p, cb);
			if (state[p]) return vfsFail("EEXIST", p, cb);
			const now = vfsNow();
			state[p] = { type: "dir", kind: "dir", meta: {}, created: now, modified: now };
			writeState(state, cb);
		});
	};
	driver.remove = (path, cb) => {
		readState((err, state) => {
			const p = vfsNormalize(path);
			if (err) return cb(err);
			if (p === "/") return vfsFail("EPERM", p, cb);
			const node = state[p];
			if (!node) return vfsFail("ENOENT", p, cb);
			if (node.type === "dir" && listChildren(state, p).length) return vfsFail("ENOTEMPTY", p, cb);
			delete state[p];
			writeState(state, cb);
		});
	};
	driver.rename = null;
	return driver;
}

class OmniFS {
    constructor() {
        this.webkitSize = 5 * 1024 * 1024;
        this.webkitFs = null;
        this.apis = [];
        this.mounts = {};
        this.watchers = {};
    }

    normalize(path) { return vfsNormalize(path); }

    _emit(path, type) {
        const p = this.normalize(path);
        const list = this.watchers[p];
        const evt = { type: type || "change", path: p };
        let i;
        if (!list) return;
        for (i = 0; i < list.length; i++) {
            try { list[i](evt); } catch (ex) {}
        }
    }

    _notify(path, type) {
        this._emit(path, type);
    }

    watch(path, fn) {
        const p = this.normalize(path);
        if (typeof fn !== "function") return;
        if (!this.watchers[p]) this.watchers[p] = [];
        this.watchers[p].push(fn);
    }

    unwatch(path, fn) {
        const p = this.normalize(path);
        const list = this.watchers[p];
        const next = [];
        let i;
        if (!list) return;
        if (!fn) { delete this.watchers[p]; return; }
        for (i = 0; i < list.length; i++) if (list[i] !== fn) next.push(list[i]);
        if (next.length) this.watchers[p] = next; else delete this.watchers[p];
    }

    init(api, cb) {
        const self = this;
        let callback = typeof cb === "function" ? cb : () => {};
        if (typeof api === "function") { callback = api; api = "WebKitFS"; }
        if (!api) api = "WebKitFS";
        if (this.apis.includes(api)) {
            vfsDefer(callback)(null);
            return typeof Promise !== "undefined" ? Promise.resolve() : { then(ok) { if (ok) ok(); return this; }, "catch": function () { return this; } };
        }
        function run(resolve, reject) {
            switch (api) {
                case "WebKitFS":
                    if (!window.webkitRequestFileSystem) {
                        self.apis.push(api);
                        reject("webkitRequestFileSystem not supported here.");
                        return;
                    }
                    window.webkitRequestFileSystem(window.PERSISTENT, self.webkitSize, fs => {
                        self.webkitFs = fs;
                        self.apis.push(api);
                        resolve(fs);
                    }, err => { reject(err); });
                    return;
                default:
                    self.apis.push(api);
                    resolve(null);
                    return;
            }
        }
        if (typeof Promise !== "undefined") {
            const promise = new Promise((resolve, reject) => { run(resolve, reject); });
            promise.then(v => { callback(null, v); }, e => { callback(e); });
            return promise;
        }
        run(v => { vfsDefer(callback)(null, v); }, e => { vfsDefer(callback)(e); });
        return { then() { return this; }, "catch": function () { return this; } };
    }

    writeToChromeLegacyFS(fileName, textData) {
        const self = this;
        return new Promise((resolve, reject) => {
            if (!self.webkitFs) return reject("webkitRequestFileSystem not initialized.");
            self.webkitFs.root.getFile(fileName, { create: true }, fileEntry => {
                fileEntry.createWriter(fileWriter => {
                    fileWriter.onwriteend = () => { resolve(`Saved via Chrome Legacy FS to${fileEntry.toURL()}`); };
                    fileWriter.onerror = reject;
                    const blob = new Blob([textData], { type: "text/plain" });
                    fileWriter.write(blob);
                }, reject);
            }, reject);
        });
    }

    readFromChromeLegacyFS(fileName) {
        const self = this;
        return new Promise((resolve, reject) => {
            if (!self.webkitFs) return reject("webkitRequestFileSystem not initialized.");
            self.webkitFs.root.getFile(fileName, { create: false }, fileEntry => {
                fileEntry.file(file => {
                    const reader = new FileReader();
                    reader.onloadend = function () { resolve(this.result); };
                    reader.onerror = reject;
                    reader.readAsText(file);
                }, reject);
            }, reject);
        });
    }

    prototypewriteToOPFS(fileName, content) {
        return new Promise((resolve, reject) => {
            if (!navigator.storage || typeof navigator.storage.getDirectory !== "function") {
                return reject(new Error("OPFS wordt niet ondersteund door deze browser."));
            }
            navigator.storage.getDirectory().then(root => root.getFileHandle(fileName, { create: true })).then(fileHandle => {
                let currentWritable;
                return fileHandle.createWritable().then(writable => {
                    currentWritable = writable;
                    return writable.write(content);
                }).then(() => currentWritable.close());
            }).then(() => {
                resolve("Data veilig opgeslagen in OPFS sandbox!");
            })["catch"](error => {
                reject(error);
            });
        });
    }

    resolve(path) {
        let p = this.normalize(path);
        let hops;
        let at;
        let mount;
        let rest;
        for (hops = 0; hops < 16; hops++) {
            at = p;
            while (!Object.prototype.hasOwnProperty.call(this.mounts, at)) {
                if (at === "/") return { err: new VfsError("ENOENT", path) };
                at = vfsParent(at);
            }
            mount = this.mounts[at];
            rest = at === "/" ? p : p.slice(at.length) || "/";
            if (mount && mount.driver) return { driver: mount.driver, path: rest, mount: at };
            if (mount && typeof mount.source === "string") {
                p = this.normalize(mount.source + (rest === "/" ? "" : rest));
                continue;
            }
            return { err: new VfsError("ENOENT", path) };
        }
        return { err: new VfsError("ELOOP", path) };
    }

    mount(point, driver, cb) {
        const self = this;
        const p = this.normalize(point);
        const callback = typeof cb === "function" ? cb : () => {};
        if (!driver || typeof driver.init !== "function") return vfsDefer(callback)(new VfsError("EINVAL", p));
        driver.init(vfsDefer(err => {
            if (!err) self.mounts[p] = { driver };
            callback(err || null);
        }));
    }

    bind(source, target, cb) {
        const callback = typeof cb === "function" ? cb : () => {};
        this.mounts[this.normalize(target)] = { source: this.normalize(source) };
        vfsDefer(callback)(null);
    }

    _withResolved(path, cb, fn) {
        const resolved = this.resolve(path);
        if (resolved.err) return vfsDefer(cb)(resolved.err);
        fn(resolved);
    }

    stat(path, cb) {
        const self = this;
        const p = this.normalize(path);
        this._withResolved(p, cb, resolved => {
            resolved.driver.stat(resolved.path, vfsDefer((err, info) => {
                if (!err) return cb(null, info);
                if (err.code === "ENOENT" && self._isMountPoint(p)) return cb(null, vfsFileInfo("dir", "dir", 0, {}));
                cb(err);
            }));
        });
    }

    _isMountPoint(path) {
        const p = this.normalize(path);
        let point;
        for (point in this.mounts) {
            if (!Object.prototype.hasOwnProperty.call(this.mounts, point)) continue;
            if (point === p) return true;
        }
        return false;
    }

    _hasMountedChild(path) {
        const p = this.normalize(path);
        let point;
        for (point in this.mounts) {
            if (!Object.prototype.hasOwnProperty.call(this.mounts, point)) continue;
            if (point !== "/" && vfsParent(point) === p) return true;
        }
        return false;
    }

    readdir(path, cb) {
        const self = this;
        const p = this.normalize(path);
        const resolved = this.resolve(p);
        function merge(err, names) {
            const out = err ? [] : names.slice();
            let point;
            let name;
            let i;
            let found;
            if (err && !(err.code === "ENOENT" && self._hasMountedChild(p))) return cb(err);
            for (point in self.mounts) {
                if (!Object.prototype.hasOwnProperty.call(self.mounts, point)) continue;
                if (point === "/" || vfsParent(point) !== p) continue;
                name = vfsBasename(point);
                found = false;
                for (i = 0; i < out.length; i++) if (out[i] === name) { found = true; break; }
                if (!found) out.push(name);
            }
            cb(null, out);
        }
        if (resolved.err) return merge(resolved.err, []);
        resolved.driver.readdir(resolved.path, vfsDefer(merge));
    }

    read(path, cb) {
        this._withResolved(path, cb, resolved => {
            resolved.driver.read(resolved.path, vfsDefer(cb));
        });
    }

    write(path, data, meta, cb) {
        const self = this;
        const p = this.normalize(path);
        const callback = typeof cb === "function" ? cb : (typeof meta === "function" ? meta : () => {});
        const m = typeof meta === "function" ? {} : (meta || {});
        this._withResolved(p, callback, resolved => {
            resolved.driver.write(resolved.path, data, m, vfsDefer((err, res) => {
                if (!err) self._notify(p, "write");
                callback(err, res);
            }));
        });
    }

    mkdir(path, cb) {
        const self = this;
        const p = this.normalize(path);
        const callback = typeof cb === "function" ? cb : () => {};
        this._withResolved(p, callback, resolved => {
            resolved.driver.mkdir(resolved.path, vfsDefer((err, res) => {
                if (!err) self._notify(p, "mkdir");
                callback(err, res);
            }));
        });
    }

    remove(path, cb) {
        const self = this;
        const p = this.normalize(path);
        const callback = typeof cb === "function" ? cb : () => {};
        if (this._isMountPoint(p)) return vfsDefer(callback)(new VfsError("EBUSY", p));
        if (this._hasMountedChild(p)) return vfsDefer(callback)(new VfsError("EBUSY", p));
        this._withResolved(p, callback, resolved => {
            resolved.driver.remove(resolved.path, vfsDefer((err, res) => {
                if (!err) self._notify(p, "remove");
                callback(err, res);
            }));
        });
    }

    rename(oldPath, newPath, cb) {
        const self = this;
        const src = this.normalize(oldPath);
        const dest = this.normalize(newPath);
        const callback = typeof cb === "function" ? cb : () => {};
        if (this._isMountPoint(src) || this._isMountPoint(dest)) return vfsDefer(callback)(new VfsError("EBUSY", this._isMountPoint(src) ? src : dest));
        const rs = this.resolve(src);
        const rd = this.resolve(dest);
        if (rs.err) return vfsDefer(callback)(rs.err);
        if (rd.err) return vfsDefer(callback)(rd.err);
        if (rs.driver === rd.driver && typeof rs.driver.rename === "function") {
            return rs.driver.rename(rs.path, rd.path, vfsDefer((err, res) => {
                if (!err) { self._notify(src, "rename"); self._notify(dest, "rename"); }
                callback(err, res);
            }));
        }
        this.copy(src, dest, err => {
            if (err) return callback(err);
            self.rm(src, err2 => {
                if (err2) return callback(err2);
                self._notify(src, "rename");
                self._notify(dest, "rename");
                callback(null);
            });
        });
    }

    exists(path, cb) {
        const callback = typeof cb === "function" ? cb : () => {};
        this.stat(path, err => {
            if (!err) return callback(null, true);
            if (err && err.code === "ENOENT") return callback(null, false);
            callback(err);
        });
    }

    mkdirp(path, cb) {
        const self = this;
        const p = this.normalize(path);
        const callback = typeof cb === "function" ? cb : () => {};
        if (p === "/") return vfsDefer(callback)(null);
        this.stat(p, (err, info) => {
            if (!err) return info && info.type === "dir" ? callback(null) : callback(new VfsError("ENOTDIR", p));
            if (err.code !== "ENOENT") return callback(err);
            self.mkdirp(vfsParent(p), err2 => {
                if (err2) return callback(err2);
                self.mkdir(p, err3 => {
                    if (!err3 || err3.code === "EEXIST") return callback(null);
                    callback(err3);
                });
            });
        });
    }

    copy(src, dest, cb) {
        const self = this;
        const source = this.normalize(src);
        const target = this.normalize(dest);
        const callback = typeof cb === "function" ? cb : () => {};
        this.stat(source, (err, info) => {
            if (err) return callback(err);
            if (!info) return callback(new VfsError("ENOENT", source));
            if (info.type === "dir") {
                self.mkdir(target, err2 => {
                    if (err2 && err2.code !== "EEXIST") return callback(err2);
                    self.readdir(source, (err3, names) => {
                        let i = 0;
                        if (err3) return callback(err3);
                        function next() {
                            if (i >= names.length) return callback(null);
                            const name = names[i++];
                            self.copy(vfsJoin(source, name), vfsJoin(target, name), err4 => {
                                if (err4) return callback(err4);
                                next();
                            });
                        }
                        next();
                    });
                });
                return;
            }
            self.read(source, (err2, data) => {
                if (err2) return callback(err2);
                self.write(target, data, info.meta || {}, callback);
            });
        });
    }

    move(src, dest, cb) {
        this.rename(src, dest, cb);
    }

    rm(path, cb) {
        const self = this;
        const p = this.normalize(path);
        const callback = typeof cb === "function" ? cb : () => {};
        this.stat(p, (err, info) => {
            if (err) return callback(err);
            if (!info || info.type !== "dir") return self.remove(p, callback);
            self.readdir(p, (err2, names) => {
                let i = 0;
                if (err2) return callback(err2);
                function next() {
                    if (i >= names.length) return self.remove(p, callback);
                    const name = names[i++];
                    self.rm(vfsJoin(p, name), err3 => {
                        if (err3) return callback(err3);
                        next();
                    });
                }
                next();
            });
        });
    }
}
