function forEachIndexed(callbackfn, thisArg) {
  if (typeof callbackfn !== "function") throw new TypeError(`${callbackfn} is not a function`);
  const length = this == null || typeof this.length !== "number" ? 0 : this.length >>> 0;
  for (let i = 0; i < length; ++i) callbackfn.call(thisArg, this[i], i, this);
}
if (!Object.prototype.hasOwnProperty("forEach")) Object.defineProperty(Object.prototype, "forEach", {
  value: forEachIndexed,
  writable: true,
  configurable: true
});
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
      try {
        return !!new ActiveXObject("ShockwaveFlash.ShockwaveFlash");
      } catch (e) {
        return !!navigator.plugins && !!navigator.plugins["Shockwave Flash"];
      }
    })(),
    IE_userData: (() => {
      try {
        return !!document.createElement("div").addBehavior;
      } catch (e) {
        return false;
      }
    })(),
    ActiveX_FSO: (() => {
      try {
        return !!new ActiveXObject("Scripting.FileSystemObject");
      } catch (e) {
        return false;
      }
    })(),
    JavaApplets: typeof navigator.javaEnabled === "function" && navigator.javaEnabled()
  };
}
function VfsError(code, path) {
  this.code = code;
  this.path = path;
  this.message = code + (path ? `: ${path}` : "");
}
class FSDriver {
  constructor() {
    this.readOnly = false;
  }
  init(cb) {
    cb(null);
  }
  stat(path, cb) {
    cb(new VfsError("ENOSYS", path));
  }
  readdir(path, cb) {
    cb(new VfsError("ENOSYS", path));
  }
  read(path, cb) {
    cb(new VfsError("ENOSYS", path));
  }
  write(path, data, meta, cb) {
    cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path));
  }
  mkdir(path, cb) {
    cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path));
  }
  remove(path, cb) {
    cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path));
  }
}
FSDriver.prototype.rename = null;
function vfsDefer(cb) {
  return (err, res) => {
    setTimeout(() => {
      cb(err, res);
    }, 0);
  };
}
function vfsNow() {
  return Date.now ? Date.now() : +/* @__PURE__ */ new Date();
}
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
    try {
      return JSON.parse(JSON.stringify(value));
    } catch (ex) {
    }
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
    try {
      return JSON.stringify(data).length;
    } catch (ex) {
      return 0;
    }
  }
  return 0;
}
function vfsFail(code, path, cb) {
  cb(new VfsError(code, path));
}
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
  driver.init = (cb) => {
    cb(null);
  };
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
      kind: meta && meta.kind || existing && existing.kind || "file",
      data: vfsClone(data),
      meta: meta || existing && existing.meta || {},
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
  function readOnly(path, cb) {
    vfsFail("EROFS", path, cb);
  }
  const driver = new FSDriver();
  driver.readOnly = true;
  driver.init = (cb) => {
    cb(null);
  };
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
  driver.write = (path, data, meta, cb) => {
    readOnly(path, cb);
  };
  driver.mkdir = (path, cb) => {
    readOnly(path, cb);
  };
  driver.remove = (path, cb) => {
    readOnly(path, cb);
  };
  driver.rename = null;
  return driver;
}
function createLocalStorageDriver(prefix) {
  const base = String(prefix || "vfs:");
  function storage() {
    try {
      return window.localStorage;
    } catch (ex) {
      return null;
    }
  }
  function key(path) {
    return base + vfsNormalize(path);
  }
  function load(path) {
    const store = storage();
    if (!store) return null;
    const raw = store.getItem(key(path));
    if (raw === null || typeof raw === "undefined") return null;
    try {
      return JSON.parse(raw);
    } catch (ex) {
      return null;
    }
  }
  function save(path, node, cb) {
    const store = storage();
    if (!store) return vfsFail("ENOSPC", path, cb);
    try {
      store.setItem(key(path), JSON.stringify(node));
    } catch (ex) {
      return vfsFail("ENOSPC", path, cb);
    }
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
  driver.init = (cb) => {
    ensureRoot(cb);
  };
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
    save(p, { type: "file", kind: meta && meta.kind || existing && existing.kind || "file", data: vfsClone(data), meta: meta || existing && existing.meta || {}, created: existing && existing.created ? existing.created : now, modified: now }, cb);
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
    for (i = 0; i < callbacks.length; i++) callbacks[i](err || null, err ? void 0 : db);
  }
  function openWith(factory, cb) {
    const idb = factory || window.indexedDB || window.webkitIndexedDB || window.mozIndexedDB || window.msIndexedDB;
    if (!idb) return cb(new VfsError("ENOSYS", "/"));
    let req;
    try {
      req = idb.open(DB_NAME, 1);
    } catch (ex) {
      return cb(new VfsError("ENOSYS", "/"));
    }
    req.onupgradeneeded = (event) => {
      const database = req.result || event && event.target && event.target.result;
      if (database && !database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME);
    };
    req.onsuccess = () => {
      db = req.result;
      cb(null, db);
    };
    req.onerror = () => {
      cb(new VfsError("EIO", "/"));
    };
  }
  function openNormal(cb) {
    if (typeof navigator !== "undefined" && navigator.storage && typeof navigator.storage.persist === "function") {
      try {
        const request = navigator.storage.persist();
        if (request && typeof request.then === "function") request.then(() => {
        }, () => {
        });
      } catch (ex) {
      }
    }
    openWith(window.indexedDB || window.webkitIndexedDB || window.mozIndexedDB || window.msIndexedDB, cb);
  }
  function openDb(cb) {
    if (db) return cb(null, db);
    if (opening) {
      pending.push(cb);
      return;
    }
    opening = true;
    pending.push(cb);
    if (persistent && typeof navigator !== "undefined" && navigator.storageBuckets && typeof navigator.storageBuckets.open === "function") {
      try {
        navigator.storageBuckets.open(DB_NAME, { persisted: true, durability: "strict" }).then((bucket) => {
          storageBucket = bucket;
          if (bucket && bucket.indexedDB) openWith(bucket.indexedDB, finishOpen);
          else openNormal(finishOpen);
        }, () => {
          openNormal(finishOpen);
        });
        return;
      } catch (ex) {
      }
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
      } catch (ex) {
        return cb(new VfsError("EIO", "/"));
      }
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
    req.onsuccess = () => {
      cb(null, req.result || null);
    };
    req.onerror = () => {
      cb(new VfsError("EIO", path));
    };
  }
  function put(store, path, value, cb) {
    const req = store.put(value, vfsNormalize(path));
    req.onsuccess = () => {
      cb(null);
    };
    req.onerror = () => {
      cb(new VfsError("EIO", path));
    };
  }
  function del(store, path, cb) {
    const req = store["delete"](vfsNormalize(path));
    req.onsuccess = () => {
      cb(null);
    };
    req.onerror = () => {
      cb(new VfsError("EIO", path));
    };
  }
  function allKeys(store, cb) {
    const keys = [];
    if (store.getAllKeys) {
      const req = store.getAllKeys();
      req.onsuccess = () => {
        cb(null, req.result || []);
      };
      req.onerror = () => {
        cb(new VfsError("EIO", "/"));
      };
      return;
    }
    const cursorReq = store.openCursor();
    cursorReq.onsuccess = (event) => {
      const cursor = event && event.target ? event.target.result : cursorReq.result;
      if (cursor) {
        keys.push(cursor.key);
        cursor["continue"]();
        return;
      }
      cb(null, keys);
    };
    cursorReq.onerror = () => {
      cb(new VfsError("EIO", "/"));
    };
  }
  function ensureRoot(cb) {
    withStore("readwrite", cb, (store) => {
      get(store, "/", (err, node) => {
        if (err) return cb(err);
        if (node && node.type === "dir") return cb(null);
        put(store, "/", { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() }, cb);
      });
    });
  }
  function listChildren(path, cb) {
    withStore("readonly", cb, (store) => {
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
  driver.init = (cb) => {
    ensureRoot(cb);
  };
  driver.stat = (path, cb) => {
    const p = vfsNormalize(path);
    withStore("readonly", cb, (store) => {
      get(store, p, (err, node) => {
        if (err) return cb(err);
        if (!node) return vfsFail("ENOENT", p, cb);
        cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
      });
    });
  };
  driver.readdir = (path, cb) => {
    const p = vfsNormalize(path);
    withStore("readonly", cb, (store) => {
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
    withStore("readonly", cb, (store) => {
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
    withStore("readwrite", cb, (store) => {
      get(store, vfsParent(p), (err, parent) => {
        if (err) return cb(err);
        if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
        get(store, p, (err2, existing) => {
          if (err2) return cb(err2);
          if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
          const now = vfsNow();
          put(store, p, { type: "file", kind: meta && meta.kind || existing && existing.kind || "file", data: vfsClone(data), meta: meta || existing && existing.meta || {}, created: existing && existing.created ? existing.created : now, modified: now }, cb);
        });
      });
    });
  };
  driver.mkdir = (path, cb) => {
    const p = vfsNormalize(path);
    if (p === "/") return ensureRoot(cb);
    withStore("readwrite", cb, (store) => {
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
    withStore("readwrite", cb, (store) => {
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
    omni.readFromChromeLegacyFS(fileName).then((result) => {
      try {
        cb(null, JSON.parse(String(result || "")));
      } catch (ex) {
        cb(null, { "/": { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() } });
      }
    }, () => {
      cb(null, { "/": { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() } });
    });
  }
  function writeState(state, cb) {
    if (!omni || !omni.webkitFs) return cb(new VfsError("ENOSYS", "/"));
    omni.writeToChromeLegacyFS(fileName, JSON.stringify(state)).then(() => {
      cb(null);
    }, () => {
      cb(new VfsError("EIO", "/"));
    });
  }
  function listChildren(state, path) {
    const names = [];
    const p = vfsNormalize(path);
    const prefix = p === "/" ? "/" : `${p}/`;
    let key;
    let rest;
    let name2;
    let slash;
    for (key in state) {
      if (!Object.prototype.hasOwnProperty.call(state, key)) continue;
      if (key.indexOf(prefix) !== 0) continue;
      rest = key.slice(prefix.length);
      if (!rest) continue;
      slash = rest.indexOf("/");
      name2 = slash === -1 ? rest : rest.slice(0, slash);
      if (name2 && !names.includes(name2)) names.push(name2);
    }
    return names;
  }
  const driver = new FSDriver();
  driver.readOnly = false;
  driver.init = (cb) => {
    if (!omni) return cb(new VfsError("ENOSYS", "/"));
    omni.init("WebKitFS", (err) => {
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
      state[p] = { type: "file", kind: meta && meta.kind || existing && existing.kind || "file", data: vfsClone(data), meta: meta || existing && existing.meta || {}, created: existing && existing.created ? existing.created : now, modified: now };
      writeState(state, cb);
    });
  };
  driver.mkdir = (path, cb) => {
    readState((err, state) => {
      const p = vfsNormalize(path);
      if (err) return cb(err);
      if (p === "/") {
        if (!state["/"]) state["/"] = { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() };
        return writeState(state, cb);
      }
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
  normalize(path) {
    return vfsNormalize(path);
  }
  _emit(path, type) {
    const p = this.normalize(path);
    const list = this.watchers[p];
    const evt = { type: type || "change", path: p };
    let i;
    if (!list) return;
    for (i = 0; i < list.length; i++) {
      try {
        list[i](evt);
      } catch (ex) {
      }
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
    if (!fn) {
      delete this.watchers[p];
      return;
    }
    for (i = 0; i < list.length; i++) if (list[i] !== fn) next.push(list[i]);
    if (next.length) this.watchers[p] = next;
    else delete this.watchers[p];
  }
  init(api, cb) {
    const self = this;
    let callback = typeof cb === "function" ? cb : () => {
    };
    if (typeof api === "function") {
      callback = api;
      api = "WebKitFS";
    }
    if (!api) api = "WebKitFS";
    if (this.apis.includes(api)) {
      vfsDefer(callback)(null);
      return typeof Promise !== "undefined" ? Promise.resolve() : { then(ok) {
        if (ok) ok();
        return this;
      }, "catch": function() {
        return this;
      } };
    }
    function run(resolve, reject) {
      switch (api) {
        case "WebKitFS":
          if (!window.webkitRequestFileSystem) {
            self.apis.push(api);
            reject("webkitRequestFileSystem not supported here.");
            return;
          }
          window.webkitRequestFileSystem(window.PERSISTENT, self.webkitSize, (fs) => {
            self.webkitFs = fs;
            self.apis.push(api);
            resolve(fs);
          }, (err) => {
            reject(err);
          });
          return;
        default:
          self.apis.push(api);
          resolve(null);
          return;
      }
    }
    if (typeof Promise !== "undefined") {
      const promise = new Promise((resolve, reject) => {
        run(resolve, reject);
      });
      promise.then((v) => {
        callback(null, v);
      }, (e) => {
        callback(e);
      });
      return promise;
    }
    run((v) => {
      vfsDefer(callback)(null, v);
    }, (e) => {
      vfsDefer(callback)(e);
    });
    return { then() {
      return this;
    }, "catch": function() {
      return this;
    } };
  }
  writeToChromeLegacyFS(fileName, textData) {
    const self = this;
    return new Promise((resolve, reject) => {
      if (!self.webkitFs) return reject("webkitRequestFileSystem not initialized.");
      self.webkitFs.root.getFile(fileName, { create: true }, (fileEntry) => {
        fileEntry.createWriter((fileWriter) => {
          fileWriter.onwriteend = () => {
            resolve(`Saved via Chrome Legacy FS to${fileEntry.toURL()}`);
          };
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
      self.webkitFs.root.getFile(fileName, { create: false }, (fileEntry) => {
        fileEntry.file((file) => {
          const reader = new FileReader();
          reader.onloadend = function() {
            resolve(this.result);
          };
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
      navigator.storage.getDirectory().then((root) => root.getFileHandle(fileName, { create: true })).then((fileHandle) => {
        let currentWritable;
        return fileHandle.createWritable().then((writable) => {
          currentWritable = writable;
          return writable.write(content);
        }).then(() => currentWritable.close());
      }).then(() => {
        resolve("Data veilig opgeslagen in OPFS sandbox!");
      })["catch"]((error) => {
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
    const callback = typeof cb === "function" ? cb : () => {
    };
    if (!driver || typeof driver.init !== "function") return vfsDefer(callback)(new VfsError("EINVAL", p));
    driver.init(vfsDefer((err) => {
      if (!err) self.mounts[p] = { driver };
      callback(err || null);
    }));
  }
  bind(source, target, cb) {
    const callback = typeof cb === "function" ? cb : () => {
    };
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
    this._withResolved(p, cb, (resolved) => {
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
        for (i = 0; i < out.length; i++) if (out[i] === name) {
          found = true;
          break;
        }
        if (!found) out.push(name);
      }
      cb(null, out);
    }
    if (resolved.err) return merge(resolved.err, []);
    resolved.driver.readdir(resolved.path, vfsDefer(merge));
  }
  read(path, cb) {
    this._withResolved(path, cb, (resolved) => {
      resolved.driver.read(resolved.path, vfsDefer(cb));
    });
  }
  write(path, data, meta, cb) {
    const self = this;
    const p = this.normalize(path);
    const callback = typeof cb === "function" ? cb : typeof meta === "function" ? meta : () => {
    };
    const m = typeof meta === "function" ? {} : meta || {};
    this._withResolved(p, callback, (resolved) => {
      resolved.driver.write(resolved.path, data, m, vfsDefer((err, res) => {
        if (!err) self._notify(p, "write");
        callback(err, res);
      }));
    });
  }
  mkdir(path, cb) {
    const self = this;
    const p = this.normalize(path);
    const callback = typeof cb === "function" ? cb : () => {
    };
    this._withResolved(p, callback, (resolved) => {
      resolved.driver.mkdir(resolved.path, vfsDefer((err, res) => {
        if (!err) self._notify(p, "mkdir");
        callback(err, res);
      }));
    });
  }
  remove(path, cb) {
    const self = this;
    const p = this.normalize(path);
    const callback = typeof cb === "function" ? cb : () => {
    };
    if (this._isMountPoint(p)) return vfsDefer(callback)(new VfsError("EBUSY", p));
    if (this._hasMountedChild(p)) return vfsDefer(callback)(new VfsError("EBUSY", p));
    this._withResolved(p, callback, (resolved) => {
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
    const callback = typeof cb === "function" ? cb : () => {
    };
    if (this._isMountPoint(src) || this._isMountPoint(dest)) return vfsDefer(callback)(new VfsError("EBUSY", this._isMountPoint(src) ? src : dest));
    const rs = this.resolve(src);
    const rd = this.resolve(dest);
    if (rs.err) return vfsDefer(callback)(rs.err);
    if (rd.err) return vfsDefer(callback)(rd.err);
    if (rs.driver === rd.driver && typeof rs.driver.rename === "function") {
      return rs.driver.rename(rs.path, rd.path, vfsDefer((err, res) => {
        if (!err) {
          self._notify(src, "rename");
          self._notify(dest, "rename");
        }
        callback(err, res);
      }));
    }
    this.copy(src, dest, (err) => {
      if (err) return callback(err);
      self.rm(src, (err2) => {
        if (err2) return callback(err2);
        self._notify(src, "rename");
        self._notify(dest, "rename");
        callback(null);
      });
    });
  }
  exists(path, cb) {
    const callback = typeof cb === "function" ? cb : () => {
    };
    this.stat(path, (err) => {
      if (!err) return callback(null, true);
      if (err && err.code === "ENOENT") return callback(null, false);
      callback(err);
    });
  }
  mkdirp(path, cb) {
    const self = this;
    const p = this.normalize(path);
    const callback = typeof cb === "function" ? cb : () => {
    };
    if (p === "/") return vfsDefer(callback)(null);
    this.stat(p, (err, info) => {
      if (!err) return info && info.type === "dir" ? callback(null) : callback(new VfsError("ENOTDIR", p));
      if (err.code !== "ENOENT") return callback(err);
      self.mkdirp(vfsParent(p), (err2) => {
        if (err2) return callback(err2);
        self.mkdir(p, (err3) => {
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
    const callback = typeof cb === "function" ? cb : () => {
    };
    this.stat(source, (err, info) => {
      if (err) return callback(err);
      if (!info) return callback(new VfsError("ENOENT", source));
      if (info.type === "dir") {
        self.mkdir(target, (err2) => {
          if (err2 && err2.code !== "EEXIST") return callback(err2);
          self.readdir(source, (err3, names) => {
            let i = 0;
            if (err3) return callback(err3);
            function next() {
              if (i >= names.length) return callback(null);
              const name = names[i++];
              self.copy(vfsJoin(source, name), vfsJoin(target, name), (err4) => {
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
    const callback = typeof cb === "function" ? cb : () => {
    };
    this.stat(p, (err, info) => {
      if (err) return callback(err);
      if (!info || info.type !== "dir") return self.remove(p, callback);
      self.readdir(p, (err2, names) => {
        let i = 0;
        if (err2) return callback(err2);
        function next() {
          if (i >= names.length) return self.remove(p, callback);
          const name = names[i++];
          self.rm(vfsJoin(p, name), (err3) => {
            if (err3) return callback(err3);
            next();
          });
        }
        next();
      });
    });
  }
}
const isBlink = "chrome" in window;
const isIE = typeof window !== "undefined" && typeof document !== "undefined" && !!window.MSInputMethodContext && document.documentMode === 11;
const transitionEndEvent = "transition" in document.documentElement.style ? "transitionend" : "webkitTransition" in document.documentElement.style ? "webkitTransitionEnd" : "transitionend";
const capabilities = {
  supportsTransitions: true,
  supportsTransform: true,
  supportsPointer: typeof window !== "undefined" && "PointerEvent" in window && !("MSPointerEvent" in window)
};
(() => {
  const style = document.createElement("div").style;
  capabilities.supportsTransitions = "transition" in style || "WebkitTransition" in style || "MozTransition" in style || "OTransition" in style || "msTransition" in style;
  capabilities.supportsTransform = "transform" in style || "webkitTransform" in style || "msTransform" in style || "mozTransform" in style || "OTransform" in style;
})();
class Helpers {
  /**
   * @param {string} className
   * @param {boolean} [force]
   * @param {TransitionEndCallback} [onTransitionEnd]
   * @param {(this:Dialog,enabled:boolean)=>void} [onEnd]
   * @param {(this:Dialog,enabled:boolean)=>void} [onToggled]
   * @param {number} [timeout] Safety net: a property whose transition keeps being restarted never fires transitionend, so without this the animation can hang with `animating` still on the element.
   */
  toggleClassAnimated(className, force, onTransitionEnd, onEnd, onToggled, timeout) {
    const self = this;
    let enabled = false;
    this.animate(() => {
      enabled = Helpers.setClass(self.target, className, force);
      if (onToggled) onToggled.call(self, enabled);
    }, onTransitionEnd, () => {
      if (onEnd) onEnd.call(self, enabled);
    }, timeout);
  }
}
Helpers.loadScript = (url, callback) => {
  const script = document.createElement("script");
  script.src = url;
  script.onload = callback;
  document.head.appendChild(script);
};
Helpers.cancelDomEvent = (event) => {
  try {
    if (typeof event.preventDefault === "function") event.preventDefault();
    if (typeof event.stopPropagation === "function") event.stopPropagation();
    event.returnValue = false;
    event.cancelBubble = true;
    return false;
  } catch (ex) {
    console.warn("Failed co tancel dom evemnt.txt", ex);
  }
  return false;
};
Helpers.getFaviconUrl = (url) => `https://${Helpers.getDomain(url)}/favicon.ico`;
Helpers.getDomain = (url) => {
  const regged = url.replace(/^[a-z]+:\/\/+/i, "").split("/")[0];
  return regged && regged.split("?")[0];
};
Helpers.getSiteName = (url) => {
  const domain = Helpers.getDomain(url);
  const parts = domain && domain.split(".");
  const name = parts && (parts.length >= 2 ? parts[parts.length - 2] : parts[0]);
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : null;
};
Helpers.isElement = (object) => object && "nodeType" in object || false;
Helpers.getWindowChromeHeight = (window2) => window2.outerHeight - Helpers.getViewportHeight();
Helpers.translateElement = (element, x, y) => {
  Helpers.transformElement(element, { x, y });
};
Helpers.transformElement = (element, t) => {
  let transform = "";
  if (t.x && t.y) transform += `translate(${Helpers.toPixels(t.x)},${Helpers.toPixels(t.y)})`;
  else if (t.x && t.y && t.z) transform += `translate(${Helpers.toPixels(t.x)},${Helpers.toPixels(t.y)},${Helpers.toPixels(t.z)})`;
  else if (t.x) transform += `translateX(${Helpers.toPixels(t.x)})`;
  else if (t.y) transform += `translateY(${Helpers.toPixels(t.y)})`;
  else if (t.z) transform += `translateZ(${Helpers.toPixels(t.z)})`;
  if (t.skewX) transform += ` skewX(${Helpers.toDegrees(t.skewX)})`;
  if (t.scaleX === 1) t.scaleX = void 0;
  if (t.scaleY === 1) t.scaleY = void 0;
  if (t.scaleX && t.scaleY) transform += `scale(${t.scaleX},${t.scaleY})`;
  else if (t.scaleX) transform += `scaleX(${t.scaleX})`;
  else if (t.scaleY) transform += `scaleY(${t.scaleY})`;
  if (t.rotate) transform += `rotate(${Helpers.toDegrees(t.rotate)})`;
  if (t.rotateX) transform += `rotateX(${Helpers.toDegrees(t.rotateX)})`;
  if (t.rotateY) transform += `rotateY(${Helpers.toDegrees(t.rotateY)})`;
  if (t.rotateZ) transform += `rotateZ(${Helpers.toDegrees(t.rotateZ)})`;
  if ("msTransform" in element.style) element.style.msTransform = transform;
  else element.style.transform = transform;
};
Helpers.insetElement = (element, top, left, right, bottom) => {
  if ("inset" in element.style)
    if (typeof left === "undefined") element.style.inset = Helpers.toPixels(top);
    else element.style.inset = `${Helpers.toPixels(top)} ${Helpers.toPixels(right || 0)} ${Helpers.toPixels(bottom || 0)} ${Helpers.toPixels(left)}`;
  else {
    if (typeof left === "undefined") left = top, right = top, bottom = top;
    element.style.top = Helpers.toPixels(top);
    element.style.left = Helpers.toPixels(left);
    if (typeof right !== "undefined") element.style.right = Helpers.toPixels(right);
    if (typeof bottom !== "undefined") element.style.bottom = Helpers.toPixels(bottom);
  }
};
Helpers.setClass = (element, className, enabled) => {
  const re = new RegExp(`(^|\\s)${className}(\\s|$)`);
  if (typeof enabled === "undefined") enabled = !element.className.includes(className);
  if (enabled && !re.test(element.className)) element.className = `${element.className} ${className}`.replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
  if (!enabled) element.className = element.className.replace(re, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
  return element.className.includes(className);
};
Helpers.getRect = (element, index) => index && element.getClientRects()[index] || element.getBoundingClientRect();
Helpers.getOverlay = () => document.getElementById("overlay");
Helpers.stringifyWindowOpenProperties = (properties) => JSON.stringify(properties).replace(/true/g, "yes").replace(/false/g, "no").replace(/:/g, "=").replace(/[}{"]/g, "");
Helpers.getViewBoxPosition = () => ({
  x: window.screenLeft,
  y: window.screenTop
});
Helpers.getViewportHeight = () => {
  const rect = WindowManager._windowRect;
  if (rect && rect.height) return rect.height;
  return window.innerHeight || document.documentElement && document.documentElement.clientHeight || document.body && document.body.clientHeight || 0;
};
Helpers.getViewportWidth = () => {
  const rect = WindowManager._windowRect;
  if (rect && rect.width) return rect.width;
  return window.innerWidth || document.documentElement && document.documentElement.clientWidth || document.body && document.body.clientWidth || 0;
};
Helpers.toPixels = /** @type {number} */
(value) => `${Math.round(value || 0)}px`;
Helpers.toDegrees = /** @type {number} */
(value) => `${Math.round(value)}deg`;
Helpers.pixelsToCentimeters = (pixels) => pixels * 2.54 / 96 * (window.devicePixelRatio || 1);
Helpers.fromPixels = (text) => {
  if (text !== null) try {
    return typeof text === "number" ? text : parseInt(text.replace("px", ""));
  } catch (ex) {
    console.warn("Failed to parse pixels:", ex);
  }
  return 0;
};
Helpers.flipElement = (element, onToggled, thisArg) => {
  const first = element.getBoundingClientRect();
  const previousTransition = element.style.transition;
  element.style.transition = "none";
  if (onToggled) onToggled.call(thisArg || element);
  const last = element.getBoundingClientRect();
  const dx = first.left - last.left;
  const dy = first.top - last.top;
  const scaleX = last.width ? first.width / last.width : 1;
  const scaleY = last.height ? first.height / last.height : 1;
  element.style.transformOrigin = "top left";
  element.style.translate = `${Helpers.toPixels(dx)} ${Helpers.toPixels(dy)}`;
  element.style.scale = `${scaleX} ${scaleY}`;
  void element.offsetWidth;
  element.style.transition = previousTransition;
  element.classList.add("animating", "flipping");
  element._flipFrame = window.requestAnimationFrame(() => {
    element._flipFrame = 0;
    element.style.translate = "0px 0px";
    element.style.scale = "1";
  });
};
Helpers.clearFlip = (element) => {
  if (element._flipFrame) window.cancelAnimationFrame(element._flipFrame), element._flipFrame = 0;
  element.style.translate = "";
  element.style.scale = "";
  element.style.transformOrigin = "";
  element.classList.remove("flipping");
};
Helpers.animateElement = (element, onToggled, onTransitionEnd, onEnd, thisArg, timeout, flip) => {
  const boundContext = thisArg || element;
  let state = null;
  const callEnd = (cancelled) => {
    if (!state || !state.active) return;
    state.active = false;
    if (state.timer) clearTimeout(state.timer);
    if (state.frame) window.cancelAnimationFrame(state.frame);
    if (state.handler) element.removeEventListener(transitionEndEvent, state.handler, false);
    if (element._animationState === state) element._animationState = null;
    element.classList.remove("animating", "animating-inset", "animating-transform");
    if (flip) Helpers.clearFlip(element);
    if (!cancelled && onEnd) onEnd.call(boundContext);
  };
  const previous = element._animationState;
  if (previous && previous.cancel) previous.cancel();
  state = element._animationState = { timer: 0, frame: 0, handler: null, active: true, flip: !!flip, cancel() {
    callEnd(true);
  } };
  if (!flags.useAnimations) {
    if (onToggled) onToggled.call(boundContext);
    return callEnd();
  }
  state.timer = timeout && setTimeout(callEnd, timeout) || 0;
  if (capabilities.supportsTransitions) {
    if (flip)
      Helpers.flipElement(element, onToggled, boundContext);
    else element.classList.add("animating");
    const animationHandler = (event) => {
      if (onTransitionEnd) {
        if (typeof onTransitionEnd === "string") {
          if (event.propertyName !== onTransitionEnd) return;
        } else if (!onTransitionEnd(event.propertyName)) return;
      }
      element.removeEventListener(transitionEndEvent, animationHandler, false);
      clearTimeout(state.timer);
      callEnd();
    };
    state.handler = animationHandler;
    element.addEventListener(transitionEndEvent, animationHandler, false);
  }
  if (!flip || !capabilities.supportsTransitions) {
    state.frame = window.requestAnimationFrame(() => {
      state.frame = 0;
      if (onToggled) onToggled.call(boundContext);
    });
  }
};
Helpers.formatCamelCase = (text) => {
  if (!text) return "";
  const result = text.replace(/([A-Z])/g, " $1");
  return result.charAt(0).toUpperCase() + result.slice(1);
};
class Transformable {
  constructor(target) {
    this.target = target;
    this._transform = {};
    this._perspective = 100;
  }
  get perspective() {
    return this._perspective;
  }
  set perspective(value) {
    const parent = this.target.parentElement;
    if (parent) parent.style.perspective = Helpers.toPixels(this._perspective = value);
  }
  applyTransform() {
    Helpers.transformElement(this.target, this._transform);
  }
  /** @param {boolean} [animate] */
  update(animate) {
    if (animate) Helpers.animateElement(this.target, this.applyTransform, "transform", void 0, this, 1e3);
    else this.applyTransform();
  }
  /** @param {number} x @param {number} y @param {boolean} [animate] */
  move(x, y, animate) {
    this._transform.x = x;
    this._transform.y = y;
    this.update(animate);
  }
  /** @param {number} [x] @param {number} [y] @param {boolean} [update] @param {boolean} [animate] */
  scale(x, y, update, animate) {
    this._transform.scaleX = x || 1;
    this._transform.scaleY = y || 1;
    if (update) this.update(animate);
  }
  /** @param {number} x @param {number} [y] @param {number} [z] @param {boolean} [animate] */
  rotate(x, y, z, animate) {
    if (y === void 0 && z === void 0) this._transform.rotate = x;
    else this._transform.rotateX = x, this._transform.rotateY = y, this._transform.rotateZ = z;
    this.update(animate);
  }
}
class UIBuilder {
  constructor(container, clearChildren) {
    this.container = container;
    this.UI = UI;
    if (clearChildren) {
      while (container.firstChild) container.removeChild(container.firstChild);
    }
  }
  /** @param {string} text */
  addHeader(text) {
    this.container.appendChild(Helpers.createHeader(text));
    return this;
  }
  /** @typedef {{ icon: string }} LVUIFileItem */
  /** @typedef {{ value: string, label: string }} LVUISelectOption */
  /** @typedef {({ label: string} & ({state: boolean, onInput: (enabled: boolean) => void} | {onClick: () => void} | LVUIFileItem | {options: LVUISelectOption[], value: string, onInput: (value: string) => void} | {fileInput: true, accept?: string, onFiles: (files: FileList | null) => void} | {value: string, type?: string, onInput: (value: string | number) => void, live?: boolean, placeholder?: string})) | undefined} UIItem */
  /** @typedef {Array<UIItem>} IOItemList */
  /** @param {IOItemList} items */
  addList(items) {
    this.container.appendChild(Helpers.createList(items));
    return this;
  }
  /**
   * @param {{label: string, element: HTMLElement}[]} items
   * @param {HTMLElement} container
   */
  addNavList(items, container) {
    return this.addList(items.map((item) => ({
      label: item.label,
      onClick() {
        container.replaceChildren(item.element);
      }
    })));
  }
  /** @param {{ name: string, icon: string, appId?: string, onFileClick?: Function, onFileDoubleClick?: Function }[]} files */
  addFileView(files, onFileClick, onFileDoubleClick, layout) {
    const builder = this.addList(files.map((file) => ({
      label: file.label || file.displayName || file.name,
      layoutName: file.layoutName || file.fileName || file.name,
      icon: file.icon,
      iconPixelated: !!(file.iconPixelated || file.pixelated || file.pixelatedIcon || file.isPixelated || file.meta && (file.meta.iconPixelated || file.meta.pixelated)),
      file,
      onFileClick: file.onFileClick || onFileClick,
      onFileDoubleClick: file.onFileDoubleClick || onFileDoubleClick
    })));
    const folder = closestFolderContent(this.container);
    if (folder) {
      Helpers.installFolderSelector(folder);
      Helpers.prepareFileDropTarget(folder);
      if (layout && layout.folder) Helpers.installFolderLayout(folder, layout.folder, layout.icons || {});
      else Helpers.clearFolderLayout(folder);
    }
    return builder;
  }
  /** @param {Notification} n */
  addNotificationView(n) {
    const h = document.createElement("h1");
    const p = document.createElement("p");
    this.container.appendChild(h);
    this.container.appendChild(p);
    return this;
  }
}
class GraphicsAPIBridge {
  constructor() {
    this.ready = false;
    this.canvasReady = false;
    this.screenshotReady = false;
    this.Graphics = null;
    this.GraphicsBase = null;
    this.Graphics2D = null;
    this.Graphics3D = null;
    this.CanvasMaker = null;
    this.ScreenShooter = null;
    this._readyCallbacks = [];
    this._canvasCallbacks = [];
    this._screenshotCallbacks = [];
  }
  /** @param {(api: GraphicsAPI)=>void} cb */
  whenReady(cb) {
    if (typeof cb !== "function") return;
    if (this.ready) cb(this);
    else this._readyCallbacks.push(cb);
  }
  /** @param {(api: GraphicsAPI)=>void} cb */
  whenCanvasReady(cb) {
    if (typeof cb !== "function") return;
    if (this.canvasReady) cb(this);
    else this._canvasCallbacks.push(cb);
  }
  _resolve() {
    if (this.ready) return;
    this.ready = true;
    const callbacks = this._readyCallbacks;
    this._readyCallbacks = [];
    for (let i = 0; i < callbacks.length; i++) {
      const callback = callbacks[i];
      if (callback) callback(this);
    }
  }
  _resolveCanvas() {
    if (this.canvasReady) return;
    this.canvasReady = true;
    const callbacks = this._canvasCallbacks;
    this._canvasCallbacks = [];
    for (let i = 0; i < callbacks.length; i++) {
      const callback = callbacks[i];
      if (callback) callback(this);
    }
  }
  /** @param {(api: GraphicsAPI)=>void} cb */
  whenScreenshotReady(cb) {
    if (typeof cb !== "function") return;
    if (this.screenshotReady) cb(this);
    else this._screenshotCallbacks.push(cb);
  }
  _resolveScreenshot() {
    if (this.screenshotReady) return;
    this.screenshotReady = true;
    const callbacks = this._screenshotCallbacks;
    this._screenshotCallbacks = [];
    for (let i = 0; i < callbacks.length; i++) {
      const callback = callbacks[i];
      if (callback) callback(this);
    }
  }
}
class VulpOS {
  constructor(flags2) {
    this.wm = new WindowManager();
    this.fs = new OmniFS();
    this.am = window.appManager;
    this.flags = flags2;
    this.Helpers = Helpers;
    this.UIBuilder = UIBuilder;
    this.ContextMenu = typeof ContextMenu !== "undefined" ? ContextMenu : null;
    this.ui = /** @type {VulpOS["ui"]} */
    {};
    this.graphics = new GraphicsAPIBridge();
    this._layoutReady = false;
    this._layoutQueue = [];
    this._layoutWatchers = {};
    this._configMounted = false;
    this._installLayoutHooks();
    this._mountConfig();
    this._initFileSystem();
  }
  /**
   * Convenience for apps: request the shared graphics API, optionally with a
   * callback that runs as soon as the deferred graphics bundle is ready.
   * @param {(api: GraphicsAPI)=>void} [cb]
   */
  createContextMenu(doc = document) {
    let el = null;
    try {
      el = doc.getElementById("context-menu");
    } catch (ex) {
      el = null;
    }
    if (!el) {
      el = doc.createElement("div");
      el.className = "context-menu";
      el.id = "context-menu";
      if (doc.body) doc.body.appendChild(el);
    }
    return {
      element: el,
      open(x, y) {
        el.style.left = `${typeof x === "number" ? x : 0}px`;
        el.style.top = `${typeof y === "number" ? y : 0}px`;
        el.classList.add("open");
      },
      close() {
        el.classList.remove("open");
      },
      setItems(items) {
        if (typeof UIBuilder === "function") new UIBuilder(el, true).addList(items);
      }
    };
  }
  requestGraphics(cb) {
    if (typeof cb === "function") this.graphics.whenReady(cb);
    return this.graphics;
  }
  _initFileSystem() {
    const self = this;
    const fs = this.fs;
    if (!fs) return;
    let rootDriver = null;
    try {
      if (window.indexedDB) rootDriver = createIndexedDBDriver("VulpOS_RootFS", "nodes", { persistent: true });
    } catch (ex) {
      rootDriver = null;
    }
    if (!rootDriver) {
      try {
        if (window.localStorage) rootDriver = createLocalStorageDriver("rootvfs:");
      } catch (ex2) {
        rootDriver = null;
      }
    }
    if (!rootDriver) rootDriver = createMemoryDriver();
    fs.mount("/", rootDriver, () => {
      fs.mkdirp("/apps", () => {
        fs.mount("/apps", createAppFS(() => self.am && self.am.apps || window.appManager && window.appManager.apps || {}), () => {
          fs.mkdirp("/home/Desktop", () => {
            fs.bind("/apps", "/home/Desktop/Applications", () => {
              if (typeof window !== "undefined" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
                window.desktopManager.populateDesktopShortcuts();
            });
          });
        });
      });
      fs.mkdirp("/home", () => {
        let driver = null;
        try {
          if (window.indexedDB) driver = createIndexedDBDriver("VulpOS_FS", "nodes");
        } catch (ex) {
          driver = null;
        }
        if (!driver) {
          try {
            if (window.localStorage) driver = createLocalStorageDriver("vfs:");
          } catch (ex2) {
            driver = null;
          }
        }
        if (!driver && window.webkitRequestFileSystem) driver = createWebKitFSDriver(fs, "vfs.json");
        if (!driver) driver = createMemoryDriver();
        fs.mount("/home", driver, () => {
          fs.mkdirp("/home/Desktop", () => {
            fs.bind("/apps", "/home/Desktop/Applications", () => {
              if (typeof window !== "undefined" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
                window.desktopManager.populateDesktopShortcuts();
            });
          });
        });
      });
    });
  }
  _whenLayoutReady(cb) {
    if (this._layoutReady) return cb();
    this._layoutQueue.push(cb);
  }
  _markLayoutReady() {
    const queue = this._layoutQueue;
    this._layoutQueue = [];
    this._layoutReady = true;
    for (let i = 0; i < queue.length; i++) queue[i]();
  }
  _normalizeFolderPath(folder) {
    let path = String(folder || "/");
    if (this.fs && typeof this.fs.normalize === "function") path = this.fs.normalize(path);
    return path || "/";
  }
  _layoutPath(folder) {
    return `/config/layouts/${encodeURIComponent(this._normalizeFolderPath(folder))}.json`;
  }
  _normalizeIcons(value) {
    const icons = {};
    if (!value || typeof value !== "object") return icons;
    let key;
    let entry;
    for (key in value) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
      entry = value[key];
      if (!entry || typeof entry !== "object") continue;
      if (typeof entry.x !== "number" || typeof entry.y !== "number") continue;
      if (!isFinite(entry.x) || !isFinite(entry.y)) continue;
      icons[String(key)] = { x: entry.x, y: entry.y };
    }
    return icons;
  }
  _parseLayoutData(data) {
    let doc = data;
    if (typeof doc === "string") {
      try {
        doc = JSON.parse(doc);
      } catch (ex) {
        return {};
      }
    }
    if (!doc || typeof doc !== "object") return {};
    if (doc.version !== 1) return {};
    if (!doc.icons || typeof doc.icons !== "object") return {};
    return this._normalizeIcons(doc.icons);
  }
  _readLayoutNow(folder, cb) {
    const self = this;
    if (!this.fs) return cb(null, {});
    this.fs.read(this._layoutPath(folder), (err, data) => {
      if (err) return cb(null, {});
      cb(null, self._parseLayoutData(data));
    });
  }
  _writeLayoutNow(folder, icons, cb) {
    const self = this;
    const fs = this.fs;
    const callback = typeof cb === "function" ? cb : () => {
    };
    if (!fs) return callback(new VfsError("ENOSYS", "/config"));
    const sanitized = this._normalizeIcons(icons);
    const path = this._layoutPath(folder);
    fs.mkdirp("/config/layouts", (dirErr) => {
      if (dirErr) return callback(dirErr);
      fs.write(path, { version: 1, icons: sanitized }, { kind: "config" }, (writeErr) => {
        if (writeErr) return callback(writeErr);
        self._notifyLayout(folder, sanitized);
        callback(null);
      });
    });
  }
  _mountConfig(cb) {
    const self = this;
    const done = typeof cb === "function" ? cb : () => {
    };
    if (this._configMounted) {
      setTimeout(() => {
        done(null);
      }, 0);
      return;
    }
    this._configMounted = true;
    function mountReady(err) {
      if (err) {
        self._markLayoutReady();
        done(err);
        return;
      }
      self._migrateDesktopLayout(() => {
        self._markLayoutReady();
        done(null);
      });
    }
    if (!this.fs) {
      self._markLayoutReady();
      done(new VfsError("ENOSYS", "/config"));
      return;
    }
    let driver = null;
    try {
      driver = createIndexedDBDriver("vulpos-config", "nodes", { persistent: true });
    } catch (ex) {
      driver = null;
    }
    if (!driver) driver = createMemoryDriver();
    this.fs.mount("/config", driver, (err) => {
      if (!err) return mountReady(null);
      try {
        self.fs.mount("/config", createMemoryDriver(), (err2) => {
          mountReady(err2 || null);
        });
      } catch (ex2) {
        mountReady(err || new VfsError("EIO", "/config"));
      }
    });
  }
  mountConfig(cb) {
    this._mountConfig(cb);
  }
  _migrateDesktopLayout(cb) {
    const self = this;
    const fs = this.fs;
    if (!fs) return cb();
    fs.read("/config/desktop.json", (readErr, data) => {
      if (readErr) return cb();
      const oldIcons = self._parseLayoutData(data);
      let attempt = 0;
      function convert() {
        fs.readdir("/home/Desktop", (dirErr, names) => {
          if (dirErr && attempt < 100) {
            attempt++;
            setTimeout(convert, 20);
            return;
          }
          if (dirErr) return cb();
          const listing = names || [];
          const converted = {};
          let key;
          let match;
          let i;
          for (key in oldIcons) {
            if (!Object.prototype.hasOwnProperty.call(oldIcons, key)) continue;
            match = null;
            for (i = 0; i < listing.length; i++) {
              if (listing[i] === key || listing[i] === `${key}.app`) {
                match = listing[i];
                break;
              }
            }
            if (!match) continue;
            converted[match] = oldIcons[key];
          }
          self._readLayoutNow("/home/Desktop", (layoutErr, currentIcons) => {
            const merged = self._normalizeIcons(currentIcons);
            for (key in converted) {
              if (!Object.prototype.hasOwnProperty.call(converted, key)) continue;
              if (!merged[key]) merged[key] = converted[key];
            }
            self._writeLayoutNow("/home/Desktop", merged, (writeErr) => {
              if (writeErr) return cb();
              fs.remove("/config/desktop.json", () => {
                cb();
              });
            });
          });
        });
      }
      convert();
    });
  }
  _notifyLayout(folder, icons) {
    const key = this._normalizeFolderPath(folder);
    const list = this._layoutWatchers[key];
    if (!list || !list.length) return;
    const copy = list.slice();
    for (let i = 0; i < copy.length; i++) {
      try {
        copy[i](this._normalizeIcons(icons));
      } catch (ex) {
      }
    }
  }
  watchLayout(folder, fn) {
    const self = this;
    const key = this._normalizeFolderPath(folder);
    if (typeof fn !== "function") return () => {
    };
    if (!this._layoutWatchers[key]) this._layoutWatchers[key] = [];
    this._layoutWatchers[key].push(fn);
    return () => {
      const list = self._layoutWatchers[key];
      if (!list) return;
      const next = [];
      for (let i = 0; i < list.length; i++) if (list[i] !== fn) next.push(list[i]);
      if (next.length) self._layoutWatchers[key] = next;
      else delete self._layoutWatchers[key];
    };
  }
  loadLayout(folder, cb) {
    const self = this;
    const callback = typeof cb === "function" ? cb : () => {
    };
    this._whenLayoutReady(() => {
      self._readLayoutNow(folder, (err, icons) => {
        callback(null, icons || {});
      });
    });
  }
  saveLayout(folder, icons, cb) {
    const self = this;
    const callback = typeof cb === "function" ? cb : () => {
    };
    this._whenLayoutReady(() => {
      self._writeLayoutNow(folder, icons, (err) => {
        callback(err || null);
      });
    });
  }
  loadIconLayout(cb) {
    this.loadLayout("/home/Desktop", cb);
  }
  saveIconLayout(icons, cb) {
    this.saveLayout("/home/Desktop", icons, cb);
  }
  _isConfigPath(path) {
    const p = this.fs && typeof this.fs.normalize === "function" ? this.fs.normalize(path) : String(path || "/");
    return p === "/config" || p.indexOf("/config/") === 0;
  }
  _layoutParent(path) {
    const p = this._normalizeFolderPath(path);
    if (p === "/") return "/";
    return p.slice(0, p.lastIndexOf("/")) || "/";
  }
  _layoutBase(path) {
    const p = this._normalizeFolderPath(path);
    return p === "/" ? "" : p.slice(p.lastIndexOf("/") + 1);
  }
  _listLayoutFolders(cb) {
    const self = this;
    const fs = this.fs;
    if (!fs) return cb([]);
    fs.readdir("/config/layouts", (err, names) => {
      const list = [];
      if (err || !names) return cb(list);
      for (let i = 0; i < names.length; i++) {
        const name = String(names[i]);
        if (name.length <= 5 || name.slice(-5).toLowerCase() !== ".json") continue;
        let decoded;
        try {
          decoded = decodeURIComponent(name.slice(0, -5));
        } catch (ex) {
          continue;
        }
        if (!decoded) continue;
        list.push({ name, folder: self._normalizeFolderPath(decoded) });
      }
      cb(list);
    });
  }
  _mapLayoutFolder(oldPath, newPath, folder) {
    const oldP = this._normalizeFolderPath(oldPath);
    const newP = this._normalizeFolderPath(newPath);
    if (folder === oldP) return newP;
    if (oldP === "/") return newP === "/" ? folder : newP + folder;
    if (folder.indexOf(`${oldP}/`) !== 0) return null;
    return newP === "/" ? folder.slice(oldP.length) : newP + folder.slice(oldP.length);
  }
  _syncFolderLayoutMove(oldPath, newPath, cb) {
    const self = this;
    const fs = this.fs;
    const oldP = this._normalizeFolderPath(oldPath);
    const newP = this._normalizeFolderPath(newPath);
    if (oldP === newP || !fs) return cb();
    this._whenLayoutReady(() => {
      self._listLayoutFolders((entries) => {
        const pairs = [];
        let i;
        let target;
        for (i = 0; i < entries.length; i++) {
          target = self._mapLayoutFolder(oldP, newP, entries[i].folder);
          if (target !== null) pairs.push({ from: entries[i].folder, to: target });
        }
        let index = 0;
        function next() {
          if (index >= pairs.length) return cb();
          const pair = pairs[index++];
          fs.read(self._layoutPath(pair.from), (err, data) => {
            if (err) return next();
            const icons = self._parseLayoutData(data);
            self._writeLayoutNow(pair.to, icons, (writeErr) => {
              if (writeErr) return next();
              fs.remove(self._layoutPath(pair.from), () => {
                self._notifyLayout(pair.from, {});
                next();
              });
            });
          });
        }
        next();
      });
    });
  }
  _syncFolderLayoutCopy(srcPath, destPath, cb) {
    const self = this;
    const fs = this.fs;
    const srcP = this._normalizeFolderPath(srcPath);
    const destP = this._normalizeFolderPath(destPath);
    if (srcP === destP || !fs) return cb();
    this._whenLayoutReady(() => {
      self._listLayoutFolders((entries) => {
        const pairs = [];
        let i;
        let target;
        for (i = 0; i < entries.length; i++) {
          target = self._mapLayoutFolder(srcP, destP, entries[i].folder);
          if (target !== null) pairs.push({ from: entries[i].folder, to: target });
        }
        let index = 0;
        function next() {
          if (index >= pairs.length) return cb();
          const pair = pairs[index++];
          fs.read(self._layoutPath(pair.from), (err, data) => {
            if (err) return next();
            self._writeLayoutNow(pair.to, self._parseLayoutData(data), () => {
              next();
            });
          });
        }
        next();
      });
    });
  }
  _syncFolderLayoutDelete(path, cb) {
    const self = this;
    const fs = this.fs;
    const target = this._normalizeFolderPath(path);
    if (!fs) return cb();
    this._whenLayoutReady(() => {
      self._listLayoutFolders((entries) => {
        const matches = [];
        let i;
        let folder;
        for (i = 0; i < entries.length; i++) {
          folder = entries[i].folder;
          if (folder === target || folder.indexOf(`${target}/`) === 0) matches.push(folder);
        }
        let index = 0;
        function next() {
          if (index >= matches.length) return cb();
          const folder2 = matches[index++];
          fs.remove(self._layoutPath(folder2), () => {
            self._notifyLayout(folder2, {});
            next();
          });
        }
        next();
      });
    });
  }
  _syncEntryRename(oldPath, newPath, cb) {
    const self = this;
    const fs = this.fs;
    const oldP = this._normalizeFolderPath(oldPath);
    const newP = this._normalizeFolderPath(newPath);
    if (oldP === newP || !fs) return cb();
    const oldParent = this._layoutParent(oldP);
    const newParent = this._layoutParent(newP);
    const oldName = this._layoutBase(oldP);
    const newName = this._layoutBase(newP);
    if (!oldName || !newName) return cb();
    this._whenLayoutReady(() => {
      function readIfExists(folder, done) {
        fs.read(self._layoutPath(folder), (err, data) => {
          if (err) return done(false, {});
          done(true, self._parseLayoutData(data));
        });
      }
      readIfExists(oldParent, (exists, oldIcons) => {
        if (!exists || !oldIcons[oldName]) return cb();
        const position = oldIcons[oldName];
        if (oldParent === newParent) {
          delete oldIcons[oldName];
          oldIcons[newName] = position;
          self._writeLayoutNow(oldParent, oldIcons, () => {
            cb();
          });
          return;
        }
        delete oldIcons[oldName];
        self._writeLayoutNow(oldParent, oldIcons, () => {
          readIfExists(newParent, (destExists, destIcons) => {
            destIcons[newName] = position;
            self._writeLayoutNow(newParent, destIcons, () => {
              cb();
            });
          });
        });
      });
    });
  }
  _installLayoutHooks() {
    const self = this;
    const fs = this.fs;
    if (!fs || fs._layoutHooksInstalled) return;
    fs._layoutHooksInstalled = true;
    let depth = 0;
    function noopCb(cb) {
      return typeof cb === "function" ? cb : () => {
      };
    }
    function statInfo(path, cb) {
      if (typeof fs.stat !== "function") return cb(null);
      fs.stat(path, (err, info) => {
        cb(err ? null : info);
      });
    }
    const origRename = fs.rename;
    if (typeof origRename === "function") fs.rename = (oldPath, newPath, cb) => {
      const callback = noopCb(cb);
      if (depth > 0 || self._isConfigPath(oldPath) || self._isConfigPath(newPath)) {
        return origRename.call(fs, oldPath, newPath, callback);
      }
      const oldP = self._normalizeFolderPath(oldPath);
      const newP = self._normalizeFolderPath(newPath);
      statInfo(oldPath, (info) => {
        const isDir = !!(info && info.type === "dir");
        depth++;
        origRename.call(fs, oldPath, newPath, (err, res) => {
          depth--;
          if (err) return callback(err, res);
          function doneEntry() {
            self._syncEntryRename(oldP, newP, () => {
              callback(null, res);
            });
          }
          if (isDir) self._syncFolderLayoutMove(oldP, newP, doneEntry);
          else doneEntry();
        });
      });
    };
    const origCopy = fs.copy;
    if (typeof origCopy === "function") fs.copy = (src, dest, cb) => {
      const callback = noopCb(cb);
      if (depth > 0 || self._isConfigPath(src) || self._isConfigPath(dest)) {
        return origCopy.call(fs, src, dest, callback);
      }
      const srcP = self._normalizeFolderPath(src);
      const destP = self._normalizeFolderPath(dest);
      statInfo(src, (info) => {
        const isDir = !!(info && info.type === "dir");
        depth++;
        origCopy.call(fs, src, dest, (err, res) => {
          depth--;
          if (err) return callback(err, res);
          if (!isDir) return callback(null, res);
          self._syncFolderLayoutCopy(srcP, destP, () => {
            callback(null, res);
          });
        });
      });
    };
    const origRemove = fs.remove;
    if (typeof origRemove === "function") fs.remove = (path, cb) => {
      const callback = noopCb(cb);
      if (depth > 0 || self._isConfigPath(path)) return origRemove.call(fs, path, callback);
      const p = self._normalizeFolderPath(path);
      statInfo(path, (info) => {
        const isDir = !!(info && info.type === "dir");
        depth++;
        origRemove.call(fs, path, (err, res) => {
          depth--;
          if (err) return callback(err, res);
          if (!isDir) return callback(null, res);
          self._syncFolderLayoutDelete(p, () => {
            callback(null, res);
          });
        });
      });
    };
    const origRm = fs.rm;
    if (typeof origRm === "function") fs.rm = (path, cb) => {
      const callback = noopCb(cb);
      if (depth > 0 || self._isConfigPath(path)) return origRm.call(fs, path, callback);
      const p = self._normalizeFolderPath(path);
      statInfo(path, (info) => {
        const isDir = !!(info && info.type === "dir");
        depth++;
        origRm.call(fs, path, (err, res) => {
          depth--;
          if (err) return callback(err, res);
          if (!isDir) return callback(null, res);
          self._syncFolderLayoutDelete(p, () => {
            callback(null, res);
          });
        });
      });
    };
  }
  /** @param {HTMLElement | string | null} element */
  to(element) {
    if (typeof element === "string") element = document.getElementById(element);
    if (!element) throw new Error("Unable to find elementby ID");
    return new UIBuilder(element);
  }
  /** @param {"section"} [type] */
  newTag(type) {
    return new UIBuilder(document.createElement(type || "section"));
  }
  /** @param {string | File | URL | {appId?: string, name?: string, path?: string}} path */
  open(path) {
    if (path && typeof path === "object" && typeof path.appId === "string") {
      return !!this.openAppById(path.appId);
    }
    if (typeof path === "string" && path.indexOf("app:") === 0) {
      return !!this.openAppById(path.substring(4));
    }
    if (typeof path === "string" && this.fs && path.charAt(0) === "/") {
      let ok = false;
      this.openFile(path, void 0, (err) => {
        ok = !err;
      });
      return ok;
    }
    const extension = Helpers.getFileExtension(path);
    const appId = appManager.getAppForFileType(extension);
    if (!appId) return false;
    const app = appManager.getApp(appId);
    if (!app) return false;
    const dialog = this.wm.openApp(app);
    if (!dialog) return false;
    if (!dialog._pendingFiles) dialog._pendingFiles = [];
    dialog._pendingFiles.push({
      file: path,
      path: typeof path === "string" ? path : path && path.name ? path.name : String(path)
    });
    VulpOS.deliverPendingFiles(dialog);
    return true;
  }
  /** @param {string} path @param {any} [args] @param {VfsCallback<any>} [cb] */
  openFile(path, args, cb) {
    const self = this;
    const callback = typeof cb === "function" ? cb : () => {
    };
    const p = String(path || "");
    const wm = this.wm || window.windowManager;
    const am = this.am || window.appManager;
    if (!p) return callback(new VfsError("EINVAL", p));
    if (!this.fs) return callback(new VfsError("ENOSYS", p));
    this.fs.stat(p, (err, info) => {
      if (err) return callback(err);
      if (!info) return callback(new VfsError("ENOENT", p));
      function openAppObject(app2) {
        let dialog2;
        if (!app2) return callback(new VfsError("ENOENT", p));
        dialog2 = wm.openApp(app2);
        if (!dialog2) return callback(new VfsError("ENOENT", p));
        if (!dialog2._pendingFiles) dialog2._pendingFiles = [];
        dialog2._pendingFiles.push({ file: p, path: p, args });
        VulpOS.deliverPendingFiles(dialog2);
        callback(null, dialog2);
      }
      if (info.type === "dir") {
        const filesApp = am && typeof am.getApp === "function" ? am.getApp("files") : null;
        var dialog;
        if (!filesApp) return callback(new VfsError("ENOHANDLER", p));
        dialog = wm.openApp(filesApp);
        if (!dialog) return callback(new VfsError("ENOENT", p));
        if (!dialog._pendingFiles) dialog._pendingFiles = [];
        dialog._pendingFiles.push({ file: p, path: p, args });
        VulpOS.deliverPendingFiles(dialog);
        return callback(null, dialog);
      }
      if (info.kind === "app" || /\.app$/i.test(p)) {
        return self.fs.read(p, (readErr, app2) => {
          if (readErr) return callback(readErr);
          openAppObject(app2);
        });
      }
      let ext = "";
      if (typeof Helpers !== "undefined" && Helpers.getFileExtension) ext = Helpers.getFileExtension(p);
      const appId = am && typeof am.getAppForFileType === "function" ? am.getAppForFileType(ext) : null;
      const app = appId && am && typeof am.getApp === "function" ? am.getApp(appId) : null;
      var dialog;
      if (!app) return callback(new VfsError("ENOHANDLER", p));
      dialog = wm.openApp(app);
      if (!dialog) return callback(new VfsError("ENOENT", p));
      if (!dialog._pendingFiles) dialog._pendingFiles = [];
      dialog._pendingFiles.push({ file: p, path: p, args });
      VulpOS.deliverPendingFiles(dialog);
      callback(null, dialog);
    });
  }
  /** @param {string} appId */
  openAppById(appId) {
    if (!appId || typeof appManager === "undefined") return null;
    const app = appManager.getApp(appId);
    if (!app) return null;
    const wm = this.wm || window.windowManager;
    if (!wm) return null;
    return wm.openApp(app);
  }
  /** @typedef {{title: string, description: string}} Notification */
  /** @param {Notification} notification */
  pushNotification(notification) {
    const bubble = this.newTag().addNotificationView(notification).container;
  }
}
VulpOS.deliverPendingFiles = (dialog) => {
  if (!dialog.fileOpenHandler || !dialog._pendingFiles || !dialog._pendingFiles.length) return;
  const pending = dialog._pendingFiles.splice(0, dialog._pendingFiles.length);
  pending.forEach((item) => {
    try {
      dialog.fileOpenHandler(item.file, item.path);
    } catch (ex) {
      console.warn("File open handler failed:", ex);
    }
  });
};
let fileItemCounter = 0;
Helpers.dragOrigin = `lvos-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
function closestFolderContent(element) {
  while (element && element.nodeType === 1) {
    const html = (
      /** @type {HTMLElement} */
      element
    );
    if (html.classList && html.classList.contains("folder-content")) return html;
    element = element.parentNode;
  }
  return null;
}
Helpers.selectFileItem = (element, scope) => {
  const root = scope || closestFolderContent(element) || document;
  const selected = root.querySelectorAll(".file-item.selected");
  for (let i = 0; i < selected.length; i++) {
    const selectedItem = selected[i];
    if (selectedItem && selectedItem !== element) selectedItem.classList.remove("selected");
  }
  if (element) element.classList.add("selected");
};
Helpers.selectFileItemsInRect = (rect, additive, scope) => {
  const items = (scope || document).querySelectorAll(".file-item");
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item) continue;
    const itemRect = item.getBoundingClientRect();
    const hit = !(itemRect.right < rect.left || itemRect.left > rect.right || itemRect.bottom < rect.top || itemRect.top > rect.bottom);
    if (hit) item.classList.add("selected");
    else if (!additive) item.classList.remove("selected");
  }
};
Helpers.installFolderSelector = (folder) => {
  if (!folder || folder.getAttribute("data-file-selector") === "installed") return;
  folder.setAttribute("data-file-selector", "installed");
  const doc = folder.ownerDocument;
  const selector = (
    /** @type {HTMLElement} */
    folder.querySelector(".selector") || doc.createElement("div")
  );
  const pointer = !!capabilities.supportsPointer;
  const downEvent = pointer ? "pointerdown" : "mousedown";
  const moveEvent = pointer ? "pointermove" : "mousemove";
  const upEvent = pointer ? "pointerup" : "mouseup";
  let startX = 0;
  let startY = 0;
  let additive = false;
  let dragging = false;
  const localPoint = (ev) => {
    const mouse = (
      /** @type {MouseEvent} */
      ev
    );
    const rect = folder.getBoundingClientRect();
    return { x: mouse.clientX - rect.left, y: mouse.clientY - rect.top };
  };
  const onMove = (ev) => {
    if (!dragging) return;
    const mouse = (
      /** @type {MouseEvent} */
      ev
    );
    const rect = folder.getBoundingClientRect();
    const fromX = startX - rect.left;
    const fromY = startY - rect.top;
    const toX = mouse.clientX - rect.left;
    const toY = mouse.clientY - rect.top;
    Helpers.translateElement(selector, Math.min(fromX, toX), Math.min(fromY, toY));
    selector.style.width = Helpers.toPixels(Math.abs(toX - fromX));
    selector.style.height = Helpers.toPixels(Math.abs(toY - fromY));
    Helpers.selectFileItemsInRect(selector.getBoundingClientRect(), additive, folder);
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    doc.removeEventListener(moveEvent, onMove, false);
    doc.removeEventListener(upEvent, onUp, false);
    const dragged = parseFloat(selector.style.width) > 3 || parseFloat(selector.style.height) > 3;
    if (!dragged) Helpers.selectFileItem(null, folder);
    if (selector.parentNode) selector.parentNode.removeChild(selector);
  };
  selector.className = "selector";
  selector.style.left = "0";
  selector.style.top = "0";
  folder.addEventListener(
    downEvent,
    /** @param {Event} ev */
    (ev) => {
      const mouse = (
        /** @type {MouseEvent} */
        ev
      );
      if (mouse.button !== void 0 && mouse.button !== 0) return;
      additive = !!(mouse.shiftKey || mouse.ctrlKey || mouse.metaKey);
      if (!additive) Helpers.selectFileItem(null, folder);
      startX = mouse.clientX;
      startY = mouse.clientY;
      const point = localPoint(mouse);
      Helpers.translateElement(selector, point.x, point.y);
      selector.style.width = "0px";
      selector.style.height = "0px";
      if (selector.parentNode !== folder) folder.appendChild(selector);
      dragging = true;
      doc.addEventListener(moveEvent, onMove, false);
      doc.addEventListener(upEvent, onUp, false);
    },
    false
  );
};
function dockFileElement(element) {
  element.classList.remove("placed");
  element.style.position = "";
  element.style.left = "";
  element.style.top = "";
  element.style.margin = "";
}
function fileNameFromSource(source) {
  const clean = String(source || "").split(/[?#]/, 1)[0];
  let name = clean.substring(clean.lastIndexOf("/") + 1);
  try {
    name = decodeURIComponent(name);
  } catch (ex) {
  }
  return name || "file";
}
function createFileElement(payload) {
  return Helpers.createList([{ label: payload.name, icon: payload.icon, iconPixelated: !!(payload && (payload.iconPixelated || payload.pixelated || payload.file && payload.file.iconPixelated || payload.meta && payload.meta.iconPixelated)) }]).firstChild;
}
function findDropSource(payload, ev, folder) {
  const doc = folder && folder.ownerDocument || ev && ev.target && ev.target.ownerDocument || document;
  let source = payload.id && doc.getElementById(payload.id);
  if (!source && payload.id) source = document.getElementById(payload.id);
  return source || createFileElement(payload);
}
function placeFileElement(element, folder, clientX, clientY) {
  const rect = folder.getBoundingClientRect();
  dockFileElement(element);
  if (element.parentNode) element.parentNode.removeChild(element);
  folder.appendChild(element);
  const position = Helpers.clampIconPosition(folder, clientX - rect.left - (element.offsetWidth || 80) / 2, clientY - rect.top - (element.offsetHeight || 88) / 2);
  element.style.position = "absolute";
  element.style.left = Helpers.toPixels(position.x);
  element.style.top = Helpers.toPixels(position.y);
  element.style.margin = "0";
  element.classList.add("placed");
  Helpers.saveDroppedIconPosition(folder, element, position.x, position.y);
  Helpers.selectFileItem(element);
}
function defaultFileDoubleClick(file) {
  console.log(file);
  if (file && typeof file === "object" && typeof file.appId === "string" && typeof os !== "undefined" && os && typeof os.openAppById === "function") {
    os.openAppById(file.appId);
    return;
  }
  if (typeof file === "string" && file.indexOf("app:") === 0 && typeof os !== "undefined" && os && typeof os.openAppById === "function") {
    os.openAppById(file.substring(4));
    return;
  }
  if (typeof os !== "undefined" && os && typeof os.open === "function") os.open(file);
}
Helpers.addDesktopFile = (file, clientX, clientY, onFileClick, onFileDoubleClick, folder = document.getElementById("desktop-folder")) => {
  if (!folder || !file) return null;
  const list = Helpers.createList([{
    label: typeof file === "string" ? fileNameFromSource(file) : file.name || "file",
    icon: "Assets/icon-192.png",
    onFileClick,
    onFileDoubleClick: onFileDoubleClick || defaultFileDoubleClick
  }]);
  const element = list.firstChild;
  if (!element) return null;
  element.lvFile = file;
  placeFileElement(element, folder, clientX, clientY);
  return element;
};
Helpers.getDesktopFile = (element) => element ? element.lvFile : null;
Helpers.getFileExtension = (value) => {
  let name = "";
  if (typeof value === "string") name = value;
  else if (value && typeof value === "object") {
    if (typeof File !== "undefined" && value instanceof File) name = value.name;
    else if (typeof value.pathname === "string") name = value.pathname;
    else if (typeof value.href === "string") name = value.href;
    else if (typeof value.name === "string") name = value.name;
  }
  if (!name) return "";
  name = name.split(/[?#]/, 1)[0].replace(/\\/g, "/");
  name = name.substring(name.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return "";
  return name.substring(dot + 1).toLowerCase();
};
Helpers.isImageUrl = (value) => {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^data:image\//i.test(trimmed)) return true;
  return ["jpg", "jpeg", "png", "webp", "gif"].includes(Helpers.getFileExtension(trimmed));
};
Helpers.getImageUrlFromDrop = (ev) => {
  const dt = ev && ev.dataTransfer;
  if (!dt || isRealFileDrag(ev) || hasFilePayload(ev)) return null;
  function read(type) {
    try {
      return dt.getData(type) || "";
    } catch (ex) {
      return "";
    }
  }
  function firstLine(value) {
    const line = String(value || "").split(/\r?\n/, 1)[0];
    return line ? line.trim() : "";
  }
  const direct = [
    read("text/x-moz-url"),
    read("URL"),
    read("text/uri-list"),
    read("text/plain"),
    read("Text")
  ];
  for (let i = 0; i < direct.length; i++) {
    const candidate = firstLine(direct[i]);
    if (candidate && Helpers.isImageUrl(candidate)) return candidate;
  }
  const html = read("text/html");
  if (!html) return null;
  const match = html.match(/<img\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/i) || html.match(/<img\b[^>]*\bsrc\s*=\s*([^\s>]+)/i);
  let source = match ? match[2] || match[1] || "" : "";
  if (!source) return null;
  source = source.replace(/&amp;/gi, "&").trim();
  return Helpers.isImageUrl(source) ? source : null;
};
Helpers.closestFolderContent = closestFolderContent;
function hasFilePayload(ev) {
  const types = ev.dataTransfer && ev.dataTransfer.types;
  if (!types) return false;
  try {
    return Array.prototype.indexOf.call(types, "application/x-lvos-file") !== -1;
  } catch (ex) {
    return false;
  }
}
function isRealFileDrag(ev) {
  const types = ev.dataTransfer && ev.dataTransfer.types;
  if (!types) return false;
  for (let i = 0; i < types.length; i++)
    if (String(types[i]).toLowerCase() === "files") return true;
  return false;
}
Helpers.hasLvosFilePayload = hasFilePayload;
Helpers.isRealFileDrag = isRealFileDrag;
Helpers.logDroppedData = (ev, label) => {
  try {
    const dt = ev && ev.dataTransfer;
    console.log("[drop debug]", label || "unknown drop", {
      types: dt && dt.types ? Array.prototype.slice.call(dt.types) : null,
      files: dt && dt.files ? Array.prototype.map.call(dt.files, (f) => ({
        name: f.name,
        type: f.type,
        size: f.size
      })) : null,
      items: dt && dt.items ? Array.prototype.map.call(dt.items, (it) => ({
        kind: it.kind,
        type: it.type
      })) : null
    });
    if (dt && dt.types) {
      for (let i = 0; i < dt.types.length; i++) {
        const t = dt.types[i];
        try {
          console.log(`[drop debug] getData(${t}):`, dt.getData(t));
        } catch (e) {
          console.log(`[drop debug] getData(${t}) failed:`, e);
        }
      }
    }
  } catch (e) {
    console.warn("[drop debug] failed:", e);
  }
};
window.addEventListener("dragover", (ev) => {
  if (!hasFilePayload(ev)) return;
  ev.preventDefault();
  if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
}, true);
function joinVfsPath(folder, name) {
  return `${folder === "/" ? "" : folder}/${name}`;
}
function uniqueDropPath(fs, folder, name, cb) {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let attempt = 1;
  function next() {
    const candidate = attempt === 1 ? name : `${base} (${attempt})${ext}`;
    const full = joinVfsPath(folder, candidate);
    fs.exists(full, (err, exists) => {
      if (err) return cb(err);
      if (!exists) return cb(null, candidate, full);
      attempt++;
      if (attempt > 999) return cb(new VfsError("EEXIST", full));
      next();
    });
  }
  next();
}
function finishDroppedFile(folder, destFolder, name, clientX, clientY) {
  const os2 = window.os;
  if (!os2) return;
  const rect = folder.getBoundingClientRect();
  const position = Helpers.clampIconPosition(folder, clientX - rect.left - 40, clientY - rect.top - 44);
  os2.loadLayout(destFolder, (err, icons) => {
    const next = Helpers.normalizeLayoutIcons(err ? {} : icons);
    next[name] = position;
    os2.saveLayout(destFolder, next, () => {
      if (destFolder === "/home/Desktop" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
        window.desktopManager.populateDesktopShortcuts();
    });
  });
}
function persistDroppedFile(payload, folder, ev) {
  const os2 = window.os;
  const fs = os2 && os2.fs;
  if (!fs || !payload || typeof payload.path !== "string" || payload.path.charAt(0) !== "/") return false;
  const destFolder = folder && folder._layoutFolder;
  if (!destFolder) return false;
  const source = fs.normalize(payload.path);
  const parent = source.slice(0, source.lastIndexOf("/")) || "/";
  const destNorm = fs.normalize(destFolder);
  const baseName = source.slice(source.lastIndexOf("/") + 1);
  if (!baseName) return false;
  if (parent === destNorm) {
    finishDroppedFile(folder, destNorm, baseName, ev.clientX, ev.clientY);
    return true;
  }
  fs.stat(source, (err, info) => {
    if (err || !info) return;
    const isApp = info.kind === "app" || /\.app$/i.test(baseName);
    if (isApp) {
      fs.read(source, (readErr, app) => {
        if (readErr || !app || typeof app !== "object") return;
        let appName = `${typeof app.id === "string" && app.id ? app.id : baseName.replace(/\.app$/i, "")}.app`;
        appName = appName.replace(/[\/\\]/g, "_");
        const existingFull = joinVfsPath(destNorm, appName);
        function writeShortcut(name, full) {
          const meta = {
            kind: "app",
            id: app.id || "",
            name: app.title || app.id || name,
            title: app.title || app.id || name,
            displayName: app.title || app.id || name,
            iconUrl: app.iconUrl || "",
            iconPixelated: !!app.iconPixelated
          };
          fs.mkdirp(destNorm, (mkErr) => {
            if (mkErr) return;
            fs.write(full, app, meta, (writeErr) => {
              if (writeErr) return;
              finishDroppedFile(folder, destNorm, name, ev.clientX, ev.clientY);
            });
          });
        }
        fs.exists(existingFull, (existsErr, exists) => {
          if (!existsErr && exists) {
            fs.read(existingFull, (oldErr, existingApp) => {
              if (!oldErr && existingApp && existingApp.id === app.id) {
                finishDroppedFile(folder, destNorm, appName, ev.clientX, ev.clientY);
                return;
              }
              uniqueDropPath(fs, destNorm, appName, (uniqueErr, uniqueName, uniqueFull) => {
                if (uniqueErr) return;
                writeShortcut(uniqueName, uniqueFull);
              });
            });
            return;
          }
          writeShortcut(appName, existingFull);
        });
      });
      return;
    }
    uniqueDropPath(fs, destNorm, baseName, (uniqueErr, uniqueName, uniqueFull) => {
      if (uniqueErr) return;
      fs.mkdirp(destNorm, (mkErr) => {
        if (mkErr) return;
        fs.copy(source, uniqueFull, (copyErr) => {
          if (copyErr) return;
          finishDroppedFile(folder, destNorm, uniqueName, ev.clientX, ev.clientY);
        });
      });
    });
  });
  return true;
}
window.addEventListener("drop", (ev) => {
  if (!hasFilePayload(ev)) return;
  const raw = ev.dataTransfer.getData("application/x-lvos-file");
  if (!raw) {
    Helpers.logDroppedData(ev, "window: no lvos payload");
    return;
  }
  ev.preventDefault();
  ev.stopPropagation();
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (ex) {
    Helpers.logDroppedData(ev, "window: bad json");
    return;
  }
  const folder = closestFolderContent(ev.target) || document.getElementById("desktop-folder") || document.body;
  const fromThisDocument = !payload.origin || payload.origin === Helpers.dragOrigin;
  let source = null;
  if (fromThisDocument && payload.id) {
    const doc = folder && folder.ownerDocument || document;
    source = doc.getElementById(payload.id) || document.getElementById(payload.id);
  }
  if (!source) {
    if (persistDroppedFile(payload, folder, ev)) return;
    source = findDropSource(payload, ev, folder);
  }
  let node = ev.target;
  let inList = false;
  while (node && node !== folder) {
    if (node.nodeName === "UL") {
      inList = true;
      break;
    }
    node = node.parentNode;
  }
  if (!inList) placeFileElement(source, folder, ev.clientX, ev.clientY);
  else {
    dockFileElement(source);
    (folder.querySelector("ul") || folder).appendChild(source);
    Helpers.selectFileItem(source);
  }
}, true);
Helpers.prepareFileDropTarget = (folder) => {
  if (!folder || folder._fileDropTargetReady) return;
  folder._fileDropTargetReady = true;
  folder.addEventListener("dragover", (ev) => {
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = isRealFileDrag(ev) ? "copy" : "move";
  }, false);
  folder.addEventListener("drop", (ev) => {
    if (!ev.dataTransfer) return;
    if (isRealFileDrag(ev)) {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof handleWallpaperDrop === "function") handleWallpaperDrop(ev, folder);
      else {
        const files = ev.dataTransfer.files;
        for (let i = 0; i < files.length; i++)
          Helpers.addDesktopFile(files[i], ev.clientX + i * 24, ev.clientY + i * 24, void 0, void 0, folder);
      }
      return;
    }
    const imageUrl = Helpers.getImageUrlFromDrop(ev);
    if (imageUrl) {
      ev.preventDefault();
      ev.stopPropagation();
      Helpers.addDesktopFile(imageUrl, ev.clientX, ev.clientY, void 0, void 0, folder);
      return;
    }
    const raw = ev.dataTransfer.getData("application/x-lvos-file");
    if (!raw) {
      Helpers.logDroppedData(ev, "folder: no lvos payload");
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch (ex) {
      Helpers.logDroppedData(ev, "folder: bad json");
      return;
    }
    const source = findDropSource(payload, ev, folder);
    let node = ev.target;
    let inList = false;
    while (node && node !== folder) {
      if (node.nodeName === "UL") {
        inList = true;
        break;
      }
      node = node.parentNode;
    }
    if (!inList) {
      placeFileElement(source, folder, ev.clientX, ev.clientY);
      return;
    }
    dockFileElement(source);
    (folder.querySelector("ul") || folder).appendChild(source);
    Helpers.selectFileItem(source);
  }, false);
};
Helpers.normalizeLayoutIcons = (icons) => {
  const out = {};
  if (!icons || typeof icons !== "object") return out;
  for (const key in icons) {
    if (!Object.prototype.hasOwnProperty.call(icons, key)) continue;
    const entry = icons[key];
    if (!entry || typeof entry !== "object") continue;
    if (typeof entry.x !== "number" || typeof entry.y !== "number") continue;
    if (!isFinite(entry.x) || !isFinite(entry.y)) continue;
    out[String(key)] = { x: entry.x, y: entry.y };
  }
  return out;
};
Helpers.hasScrollableAncestor = (folder) => {
  let node = folder ? folder.parentElement : null;
  while (node && node !== document.body && node !== document.documentElement) {
    try {
      const view = node.ownerDocument && node.ownerDocument.defaultView ? node.ownerDocument.defaultView : window;
      const style = view.getComputedStyle(node);
      const overflow = style.overflowY || style.overflow;
      if (overflow === "auto" || overflow === "scroll") return true;
    } catch (ex) {
    }
    node = node.parentElement;
  }
  return false;
};
Helpers.clampIconPosition = (folder, x, y) => {
  const itemW = 80;
  const itemH = 88;
  const pad = 8;
  const width = folder.clientWidth || (folder.getBoundingClientRect ? folder.getBoundingClientRect().width : 0) || 1024;
  const scrollable = Helpers.hasScrollableAncestor(folder);
  const maxX = Math.max(0, width - itemW - pad);
  let clampedX = Math.max(pad, Math.min(x, maxX + pad));
  clampedX = Math.max(0, Math.min(clampedX, Math.max(0, width - itemW)));
  let clampedY = Math.max(0, y);
  if (!scrollable) {
    const height = folder.clientHeight || (folder.getBoundingClientRect ? folder.getBoundingClientRect().height : 0) || (window.innerHeight || 768);
    clampedY = Math.min(clampedY, Math.max(0, height - itemH));
  }
  return { x: Math.round(clampedX), y: Math.round(clampedY) };
};
Helpers.clearFolderLayout = (folder) => {
  if (!folder) return;
  if (typeof folder._layoutUnwatch === "function") {
    try {
      folder._layoutUnwatch();
    } catch (ex) {
    }
  }
  folder._layoutUnwatch = null;
  folder._layoutFolder = null;
  folder._layoutIcons = null;
  const items = folder.querySelectorAll ? folder.querySelectorAll(".file-item") : [];
  for (let i = 0; i < items.length; i++) {
    if (!items[i]._layoutFolder) continue;
    items[i]._layoutFolder = null;
    items[i].style.position = "";
    items[i].style.left = "";
    items[i].style.top = "";
    items[i].style.margin = "";
  }
  if (folder.style) folder.style.minHeight = "";
};
Helpers.installFolderLayout = (folder, folderPath, icons) => {
  if (!folder || !folderPath) return;
  Helpers.clearFolderLayout(folder);
  folder._layoutFolder = folderPath;
  folder._layoutIcons = Helpers.normalizeLayoutIcons(icons);
  const os2 = window.os;
  if (os2 && typeof os2.watchLayout === "function") {
    folder._layoutUnwatch = os2.watchLayout(folderPath, (nextIcons) => {
      if (folder._layoutFolder !== folderPath) return;
      folder._layoutIcons = Helpers.normalizeLayoutIcons(nextIcons);
      Helpers.repositionFolderIcons(folder);
    });
  }
  const items = folder.querySelectorAll(".file-item");
  for (let i = 0; i < items.length; i++) {
    items[i]._layoutFolder = folderPath;
    if (!items[i]._layoutName) {
      const label = items[i].querySelector("label");
      items[i]._layoutName = label ? String(label.textContent || "") : "";
    }
  }
  Helpers.repositionFolderIcons(folder);
};
Helpers.repositionFolderIcons = (folder) => {
  if (!folder || !folder._layoutFolder) return;
  const nodes = folder.querySelectorAll(".file-item");
  const elements2 = [];
  let i;
  for (i = 0; i < nodes.length; i++) {
    if (!nodes[i] || !nodes[i]._layoutName) continue;
    if (nodes[i]._layoutFolder && nodes[i]._layoutFolder !== folder._layoutFolder) continue;
    elements2.push(nodes[i]);
  }
  const icons = Helpers.normalizeLayoutIcons(folder._layoutIcons);
  const itemW = 80;
  const itemH = 88;
  const cellW = 88;
  const cellH = 96;
  const pad = 8;
  const width = folder.clientWidth || (folder.getBoundingClientRect ? folder.getBoundingClientRect().width : 0) || 1024;
  const scrollable = Helpers.hasScrollableAncestor(folder);
  const height = folder.clientHeight || (folder.getBoundingClientRect ? folder.getBoundingClientRect().height : 0) || (window.innerHeight || 768);
  const maxX = Math.max(0, width - itemW);
  const maxY = scrollable ? Infinity : Math.max(0, height - itemH);
  const occupied = [];
  const pending = [];
  let maxBottom = 0;
  function overlaps(x, y) {
    for (let j = 0; j < occupied.length; j++) {
      const o = occupied[j];
      if (x < o.x + itemW && x + itemW > o.x && y < o.y + itemH && y + itemH > o.y) return true;
    }
    return false;
  }
  function place(element, x, y) {
    x = Math.max(0, Math.min(x, maxX));
    y = Math.max(0, y);
    if (!scrollable) y = Math.min(y, maxY);
    x = Math.round(x);
    y = Math.round(y);
    element.style.position = "absolute";
    element.style.left = Helpers.toPixels(x);
    element.style.top = Helpers.toPixels(y);
    element.style.margin = "0";
    occupied.push({ x, y });
    if (y + itemH > maxBottom) maxBottom = y + itemH;
  }
  for (i = 0; i < elements2.length; i++) {
    const icon = icons[elements2[i]._layoutName];
    if (icon) place(elements2[i], icon.x, icon.y);
    else pending.push(elements2[i]);
  }
  const maxCols = Math.max(1, Math.floor((width - pad) / cellW));
  const maxRows = scrollable ? 1e3 : Math.max(1, Math.floor((maxY - pad) / cellH) + 1);
  function findFree() {
    for (let row = 0; row < maxRows; row++) {
      for (let col = 0; col < maxCols; col++) {
        const x = pad + col * cellW;
        let y = pad + row * cellH;
        if (!scrollable && y > maxY) y = maxY;
        if (!overlaps(x, y)) return { x, y };
      }
    }
    return { x: pad, y: scrollable ? pad + maxRows * cellH : maxY };
  }
  for (i = 0; i < pending.length; i++) {
    const spot = findFree();
    place(pending[i], spot.x, spot.y);
  }
  if (scrollable) {
    const parentHeight = folder.parentElement ? folder.parentElement.clientHeight : 0;
    const minHeight = Math.max(maxBottom + pad, parentHeight);
    folder.style.minHeight = Helpers.toPixels(minHeight);
  }
};
Helpers.saveDroppedIconPosition = (folder, element, x, y) => {
  if (!folder || !folder._layoutFolder || !element || !element._layoutName) return;
  if (element._layoutFolder && element._layoutFolder !== folder._layoutFolder) return;
  element._layoutFolder = folder._layoutFolder;
  const icons = Helpers.normalizeLayoutIcons(folder._layoutIcons);
  icons[element._layoutName] = { x: Math.round(x), y: Math.round(y) };
  folder._layoutIcons = icons;
  const parentHeight = folder.parentElement ? folder.parentElement.clientHeight : 0;
  const needed = y + 88 + 8;
  const current = parseFloat(folder.style.minHeight) || 0;
  if (needed > current) folder.style.minHeight = Helpers.toPixels(Math.max(needed, parentHeight));
  const os2 = window.os;
  if (os2 && typeof os2.saveLayout === "function") os2.saveLayout(folder._layoutFolder, icons, () => {
  });
};
Helpers.prepareFileItem = (element, item) => {
  const downEvent = capabilities.supportsPointer ? "pointerdown" : "mousedown";
  element.id = `lv-file-${++fileItemCounter}`;
  element.draggable = true;
  if (item && item.file !== void 0) element.lvFile = item.file;
  element.addEventListener(downEvent, (ev) => {
    if (ev.button !== void 0 && ev.button !== 0) return;
    ev.stopPropagation();
    Helpers.selectFileItem(element);
  }, false);
  element.addEventListener("click", () => {
    if (item.onFileClick) item.onFileClick(element.lvFile || null, element);
  }, false);
  element.addEventListener("dblclick", () => {
    if (item.onFileDoubleClick) item.onFileDoubleClick(element.lvFile || null, element);
  }, false);
  element.addEventListener("dragstart", (ev) => {
    if (!ev.dataTransfer) return;
    const image = element.querySelector("img");
    if (image && typeof ev.dataTransfer.setDragImage === "function")
      ev.dataTransfer.setDragImage(image, image.offsetWidth / 2, image.offsetHeight / 2);
    ev.dataTransfer.effectAllowed = "move";
    const fileData = item.file;
    let filePath = "";
    if (typeof fileData === "string") filePath = fileData;
    else if (fileData && typeof fileData.path === "string") filePath = fileData.path;
    else if (fileData && typeof fileData.file === "string") filePath = fileData.file;
    const dragPayload = {
      id: element.id,
      name: item.label,
      icon: item.icon,
      origin: Helpers.dragOrigin
    };
    if (filePath) dragPayload.path = filePath;
    if (fileData && typeof fileData === "object" && typeof fileData.appId === "string") dragPayload.appId = fileData.appId;
    else if (element.getAttribute("data-app-id")) dragPayload.appId = element.getAttribute("data-app-id");
    ev.dataTransfer.setData("application/x-lvos-file", JSON.stringify(dragPayload));
    ev.dataTransfer.setData("text/plain", item.label);
    Helpers.selectFileItem(element);
    element.classList.add("dragging");
  }, false);
  element.addEventListener("dragend", () => {
    element.classList.remove("dragging");
  }, false);
};
Helpers.createList = (items) => {
  const list = document.createElement("ul");
  items.forEach((item) => {
    if (!item) return;
    const li = document.createElement("li");
    if ("state" in item) {
      var label = document.createElement("label");
      label.appendChild(document.createTextNode(item.label));
      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.checked = !!item.state;
      toggle.onchange = () => {
        item.onInput(toggle.checked);
      };
      label.appendChild(toggle);
      li.appendChild(label);
    } else if ("options" in item && "onInput" in item) {
      var label = document.createElement("label");
      label.appendChild(document.createTextNode(item.label));
      const select = document.createElement("select");
      (item.options || []).forEach((option) => {
        const optionElement = document.createElement("option");
        optionElement.value = option.value;
        optionElement.textContent = option.label;
        select.appendChild(optionElement);
      });
      select.value = item.value == null ? "" : String(item.value);
      select.onchange = () => {
        item.onInput(select.value);
      };
      label.appendChild(select);
      li.appendChild(label);
    } else if ("onClick" in item) {
      var button = document.createElement("button");
      button.onclick = () => {
        item.onClick();
      };
      button.textContent = item.label;
      li.appendChild(button);
    } else if ("value" in item && "onInput" in item) {
      var label = document.createElement("label");
      label.appendChild(document.createTextNode(item.label));
      const input = document.createElement("input");
      input.type = item.type || "text";
      const isNumeric = item.type === "number" || item.type === "range";
      if (isNumeric) {
        if (typeof item.min === "number") input.min = String(item.min);
        if (typeof item.max === "number") input.max = String(item.max);
        if (typeof item.step === "number") input.step = String(item.step);
      }
      input.value = item.value == null ? "" : String(item.value);
      if (item.placeholder) input.placeholder = item.placeholder;
      let valueLabel = null;
      if (item.type === "range") {
        valueLabel = document.createElement("span");
        valueLabel.className = "ui-range-value";
        valueLabel.textContent = input.value;
      }
      const emit = () => {
        const v = isNumeric ? Number(input.value) : input.value;
        if (valueLabel) valueLabel.textContent = String(input.value);
        item.onInput(v);
      };
      input.onchange = emit;
      if (item.type === "range" || item.live) input.oninput = emit;
      label.appendChild(input);
      if (valueLabel) label.appendChild(valueLabel);
      li.appendChild(label);
    } else if ("fileInput" in item && "onFiles" in item) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = item.label;
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      if (item.accept) fileInput.accept = item.accept;
      fileInput.hidden = true;
      fileInput.onchange = () => {
        item.onFiles(fileInput.files);
        fileInput.value = "";
      };
      button.onclick = () => {
        fileInput.click();
      };
      li.appendChild(button);
      li.appendChild(fileInput);
    } else if ("icon" in item) {
      const image = document.createElement("img");
      image.src = item.icon;
      image.draggable = false;
      const isPixelatedIcon = !!(item && (item.iconPixelated || item.pixelated || item.pixelatedIcon || item.isPixelated || item.file && typeof item.file === "object" && (item.file.iconPixelated || item.file.pixelated || item.file.pixelatedIcon || item.file.isPixelated || item.file.meta && (item.file.meta.iconPixelated || item.file.meta.pixelated))));
      if (isPixelatedIcon) {
        image.classList.add("pixelated", "icon-pixelated", "pixelated-icon");
        image.style.imageRendering = "pixelated";
      }
      var label = document.createElement("label");
      label.textContent = item.label;
      li.className = "file-item";
      li._layoutName = item.layoutName || item.label;
      if (item.file && item.file.appId) li.setAttribute("data-app-id", item.file.appId);
      li.appendChild(image);
      li.appendChild(label);
      Helpers.prepareFileItem(li, {
        label: item.label,
        icon: item.icon,
        file: item.file,
        onFileClick: item.onFileClick,
        onFileDoubleClick: item.onFileDoubleClick
      });
    }
    list.appendChild(li);
  });
  return list;
};
Helpers.createHeader = (text) => {
  const h = document.createElement("h2");
  h.appendChild(document.createTextNode(text));
  return h;
};
class Launchpad {
  constructor() {
    this.element = null;
    this.list = document.createElement("ul");
    this._isMobile = true;
    this.onAppLaunch = null;
    this.toggleButton = null;
  }
  /** @param {HTMLElement} element */
  init(element) {
    const closeButton = document.createElement("button");
    const self = this;
    closeButton.onclick = () => {
      self.close();
    };
    closeButton.textContent = "Close";
    element.appendChild(closeButton);
    element.appendChild(this.list);
    this.element = element;
    this.toggleButton = document.getElementById("start-button");
    this._syncToggle();
    const container = document.getElementById("main-frame");
    if (container) mobileFrameManager.init(container);
  }
  _syncToggle() {
    if (!this.toggleButton) return;
    const open = this.isOpen;
    this.toggleButton.classList.toggle("active", open);
    this.toggleButton.setAttribute("aria-expanded", String(open));
  }
  open() {
    if (!this.element) return;
    this.element.classList.add("open");
    this._syncToggle();
  }
  close() {
    if (!this.element) return;
    this.element.classList.remove("open");
    this._syncToggle();
  }
  toggle() {
    if (!this.element) return;
    if (this.isOpen) this.close();
    else this.open();
  }
  get isOpen() {
    return Boolean(this.element && this.element.classList.contains("open"));
  }
  /** @param {Application} app */
  _createMobileButton(app) {
    const title = app && app.title || "?";
    const openButton = document.createElement("button");
    openButton.appendChild(document.createTextNode(title.charAt(0).toUpperCase()));
    if (app && app.accentColor) openButton.style.background = app.accentColor;
    const iconUrl = app && app.iconUrl;
    if (iconUrl) {
      const icon = document.createElement("img");
      icon.onload = () => {
        openButton.textContent = "";
        openButton.appendChild(icon);
      };
      icon.src = iconUrl;
      icon.alt = `${app.title} Logo`;
      if (app && app.iconPixelated) {
        icon.classList.add("pixelated", "icon-pixelated", "pixelated-icon");
        icon.style.imageRendering = "pixelated";
      }
    }
    return openButton;
  }
  /** @param {Dialog | Application} app */
  addApp(app) {
    const appElement = document.createElement("li");
    let openButton;
    if ("createOpenButton" in app) {
      openButton = app.createOpenButton();
    } else {
      openButton = this._createMobileButton(app);
      openButton.onclick = () => {
        const os2 = window.os;
        if (os2 && typeof os2.openAppById === "function" && app && app.id) {
          os2.openAppById(app.id);
          if (launchpad) launchpad.close();
          return;
        }
        const wm = window.windowManager;
        if (wm && typeof wm.openApp === "function") {
          wm.openApp(app);
          if (launchpad) launchpad.close();
          return;
        }
        if (wm && typeof wm.launchApp === "function") {
          let dialog = app && app.multiple ? wm.spawnApp(app) : wm.windows && app && app.id ? wm.windows[app.id] : null;
          if (!dialog) dialog = wm.launchApp(app);
          if (dialog && typeof dialog.launch === "function") dialog.launch();
          if (launchpad) launchpad.close();
          return;
        }
        mobileFrameManager.open(app);
      };
      const appLabel = document.createElement("label");
      appLabel.textContent = app && app.title || "Unknown";
      appElement.appendChild(appLabel);
    }
    appElement.appendChild(openButton);
    this.list.appendChild(appElement);
  }
  get isMobile() {
    return this._isMobile;
  }
  set isMobile(value) {
    this._isMobile = value;
  }
}
class MobileFrameManager {
  constructor() {
    this._frames = {};
    this._activeId = null;
    this._container = null;
  }
  /** @param {HTMLElement} container */
  init(container) {
    this._container = container;
  }
  /** @param {Application} app */
  open(app) {
    if (!app.id || !app.src || !this._container) return;
    if (this._frames[app.id]) {
      this._showFrame(app.id);
      return;
    }
    const frame = document.createElement("iframe");
    frame.setAttribute("frameborder", "0");
    frame.src = app.src;
    this._frames[app.id] = frame;
    this._container.appendChild(frame);
    this._showFrame(app.id);
  }
  /** @param {string} id */
  _showFrame(id) {
    if (!this._container) return;
    const keys = Object.keys(this._frames);
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (key) {
        const frame = this._frames[key];
        if (frame) frame.style.display = key === id ? "block" : "none";
      }
    }
    this._activeId = id;
    this._container.classList.add("open");
  }
  hide() {
    if (!this._container) return;
    this._container.classList.remove("open");
  }
  goBack() {
    if (!this._activeId) return false;
    const frame = this._frames[this._activeId];
    if (frame && frame.contentWindow) {
      frame.contentWindow.history.back();
      return true;
    }
    return false;
  }
  getActiveFrame() {
    if (!this._activeId) return null;
    return this._frames[this._activeId] || null;
  }
  getActiveId() {
    return this._activeId;
  }
}
const mobileFrameManager = new MobileFrameManager();
window.mobileFrameManager = mobileFrameManager;
let canSave = true;
let hasLocalStorage = false;
const isLocal = location.protocol === "file:" || location.hostname === "localhost";
try {
  hasLocalStorage = typeof localStorage !== "undefined";
} catch (ex) {
  hasLocalStorage = false;
}
if (!hasLocalStorage) canSave = false;
function getSiteName(url) {
  const domain = Helpers.getDomain(url);
  if (!domain) return "";
  const parts = domain.split(".");
  const name = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  return name.charAt(0).toUpperCase() + name.slice(1);
}
function handleStorageException(exception) {
  console.error(exception);
  console.warn("A problem occurred, app state saving has been disabled for this session.");
  canSave = false;
}
class AppManager {
  constructor() {
    this._apps = {};
    this._wallpapers = {};
    this._wallpaper = null;
    this._fileTypes = {};
  }
  registerFileType(extension, appId) {
    const key = normalizeFileExtension(extension);
    if (key && appId) this._fileTypes[key] = appId;
  }
  getAppForFileType(extension) {
    const key = normalizeFileExtension(extension);
    return key ? this._fileTypes[key] || null : null;
  }
  get fileTypes() {
    return this._fileTypes;
  }
  /** @param {Application} app */
  addApp(app) {
    if (!app || typeof app !== "object") return;
    if (!app.id) app.id = app.title || "unknown";
    this._apps[app.id] = app;
    if (app.fileTypes instanceof Array) app.fileTypes.forEach(function(extension) {
      this.registerFileType(extension, app.id);
    }, this);
    if (app.wallpaper) {
      this._wallpapers[app.id] = app;
      if (!this._wallpaper) this._wallpaper = app;
    }
  }
  /**
  //  * @param {arguments: any[]}
   */
  addApps(...args) {
    for (let i = 0; i < args.length; i++)
      if (args[i] instanceof Array) args[i].forEach(this.addApp, this);
  }
  /** @param {string} id */
  getApp(id) {
    if (!id) return null;
    return this._apps[id] || null;
  }
  /** @param {string} id */
  removeApp(id) {
    if (!id) return;
    delete this._apps[id];
    this._fileTypes = {};
    this.forEachApp(function(app) {
      if (!(app.fileTypes instanceof Array)) return;
      app.fileTypes.forEach(function(extension) {
        this.registerFileType(extension, app.id);
      }, this);
    }, this);
  }
  /** @param {{[id:string]: Application}} map @param {(app: Application, id: string)=>void} callback */
  _forEach(map, callback) {
    if (typeof callback !== "function") return;
    for (const id in map)
      if (map.hasOwnProperty(id) && map[id]) callback(map[id], id);
  }
  /** @param {(app: Application, id: string)=>void} callback */
  forEachApp(callback) {
    this._forEach(this._apps, callback);
  }
  /** @param {(app: Application, id: string)=>void} callback */
  forEachWallpaper(callback) {
    this._forEach(this._wallpapers, callback);
  }
  get apps() {
    return this._apps;
  }
  /* --- Persistence (localStorage) --- */
  get installedApps() {
    if (!hasLocalStorage) return [];
    try {
      const string = localStorage.getItem("installedApps");
      if (string === null) return [];
      const apps = JSON.parse(string);
      return apps instanceof Array ? apps : [];
    } catch (exception) {
      if (exception instanceof Error) console.error(exception.message);
      return [];
    }
  }
  /** @param {Application} app */
  saveApp(app) {
    if (!canSave || !hasLocalStorage) return;
    if (!app || typeof app !== "object" || !app.id) return;
    try {
      const apps = this.installedApps;
      if (apps.some((existing) => existing.id === app.id)) return;
      apps.push(app);
      localStorage.setItem("installedApps", JSON.stringify(apps));
    } catch (exception) {
      handleStorageException(exception);
    }
  }
  loadApps() {
    if (!canSave || !hasLocalStorage) return;
    const self = this;
    try {
      this.installedApps.forEach((app) => {
        if (app && app.src) self.addApp(app);
      });
    } catch (exception) {
      handleStorageException(exception);
    }
  }
  /**
   * @param {string} url
   * @param {string} title
   * @param {string} id
   * @param {string} [iconUrl]
   * @param {boolean} [iconPixelated]
   */
  createApp(url, title, id, iconUrl, iconPixelated) {
    const app = {
      src: url,
      id: id || `custom.${Helpers.getDomain(url)}`,
      title: title || getSiteName(url)
    };
    if (iconUrl) app.iconUrl = iconUrl;
    if (iconPixelated) app.iconPixelated = !!iconPixelated;
    return app;
  }
  /** @param {string} id */
  setWallpaper(id) {
    const wallpaperFrame = document.getElementById("wallpaper-frame");
    if (!(wallpaperFrame instanceof HTMLIFrameElement)) return;
    const app = this.getApp(id);
    if (!app) return;
    wallpaperFrame.onerror = () => {
      if (app && app.distSrc) wallpaperFrame.src = app.distSrc;
    };
    wallpaperFrame.src = isLocal ? app.src : app.distSrc || app.src;
  }
  /**
   * @param {string} id
   * @param {HTMLIFrameElement} frame
   * @param {(url: string | null)=>void} [onLoad]
   */
  openAppInIFrame(id, frame, onLoad) {
    let timeout = -1;
    let src = null;
    frame.onload = () => {
      clearTimeout(timeout);
      if (onLoad) onLoad(src);
    };
    const application = this.getApp(id);
    if (!application) return;
    const baseUrls = [application.src, application.distSrc];
    if (!isLocal) baseUrls.reverse();
    const fallbackUrls = baseUrls.concat(application.altUrls);
    let index = 0;
    function tryNext() {
      const url = fallbackUrls[index++];
      if (index >= fallbackUrls.length || !frame || !url) return;
      frame.src = url;
      src = url;
      clearTimeout(timeout);
      timeout = setTimeout(tryNext, 3e3);
    }
    frame.addEventListener("error", tryNext);
    tryNext();
  }
  reloadWallpaper() {
    if (this._wallpaper) this.setWallpaper(this._wallpaper.id);
  }
}
function normalizeFileExtension(extension) {
  return String(extension || "").replace(/^\./, "").toLowerCase();
}
const appManager = new AppManager();
window.appManager = appManager;
function LVMessenger() {
}
LVMessenger.broadcast = (target, type, data, id) => {
  if (target && "JSON" in window) target.postMessage(JSON.stringify({ type, data, id }), "*");
};
LVMessenger.receive = (callback, destroyWhenType) => {
  const messageListener = function(ev) {
    try {
      const data = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
      if (data.type) switch (data.type) {
        default:
          callback(data.type, data.data, data.id);
          break;
        case "identify":
          console.log("Reveived an identity request", ev);
          const identity = { name: "LVOS" };
          if (ev.source instanceof Window && typeof ev.source.postMessage === "function")
            LVMessenger.broadcast(ev.source, "identity", identity);
          else console.warn("Couldn't send identity request!", ev);
          break;
      }
      if (data.type === destroyWhenType) this.window.removeEventListener("message", messageListener);
    } catch (ex) {
      console.warn("Error decoding data", ev.data, ex);
    }
  };
  window.addEventListener("message", messageListener, false);
  return messageListener;
};
function getParentWindow() {
  return window.parent && window.parent !== window ? window.parent : window.top;
}
LVMessenger.broadcastToParent = (type, message, id, callback) => {
  const target = getParentWindow();
  let response;
  try {
    if (target && typeof target.__LVMessengerReceive === "function")
      response = target.__LVMessengerReceive(type, message, id);
  } catch (ex) {
    console.warn("Direct parent bridge failed, falling back to postMessage.", ex);
    if (target) LVMessenger.broadcast(target, type, message, id);
  }
  if (callback) callback(response);
};
LVMessenger.get = (type, callback) => {
  LVMessenger.broadcastToParent(type, {}, void 0, callback);
};
LVMessenger.callParent = (type, message) => {
  const target = getParentWindow();
  if (!target || typeof target.__LVMessengerReceive !== "function") return false;
  return target.__LVMessengerReceive(type, message, window);
};
LVMessenger.registerFileOpenHandler = (callback) => {
  if (typeof callback !== "function") return false;
  return LVMessenger.callParent("register-file-handler", { callback }) === true;
};
LVMessenger.broadcastToChild = (type, iFrame, message) => {
  if (iFrame.contentWindow) LVMessenger.broadcast(iFrame.contentWindow, type, message);
};
LVMessenger.onHostBeingLVOS = (callback) => {
  try {
    LVMessenger.receive((type, data) => {
      if (type === "identity" && data.name === "LVOS") callback();
    }, "identity");
    LVMessenger.broadcastToParent("identify");
  } catch (ex) {
    console.warn("Failed to request host OS", ex);
  }
};
LVMessenger.registerThemeChangeHandler = () => {
  LVMessenger.receive((message, data) => {
    if (message === "theme")
      document.body.className = data.className;
  });
};
LVMessenger.getFrameForSource = (source) => {
  if (!source) return null;
  const wm = window.windowManager;
  if (wm) {
    const dialog = wm.windows && wm.windows[source];
    return dialog && dialog.frame || null;
  }
  const manager = window.mobileFrameManager;
  if (!manager) return null;
  const frames = manager._frames;
  if (frames && frames[source]) return frames[source];
  return typeof manager.getActiveFrame === "function" ? manager.getActiveFrame() : null;
};
LVMessenger.fullscreenFrame = (frame) => {
  if (!frame) return;
  LVMessenger.broadcastToChild("prepareToLaunchOverlay", frame);
  try {
    const url = new URL(frame.src, location.href);
    url.searchParams.set("fullscreen", "true");
    frame.src = url.href;
  } catch (ex) {
    if (!frame.src.includes("fullscreen=true"))
      frame.src += `${!frame.src.includes("?") ? "?" : "&"}fullscreen=true`;
  }
  const container = document.getElementById("main-frame");
  if (container) container.classList.add("fullscreen");
  try {
    if (typeof frame.requestFullscreen === "function") {
      const request = frame.requestFullscreen();
      if (request && typeof request["catch"] === "function") request["catch"](() => {
      });
    } else if (typeof frame.msRequestFullscreen === "function") frame.msRequestFullscreen();
  } catch (ex) {
  }
};
function getDialogForSource(source) {
  const wm = window.windowManager;
  if (!wm || !wm.windows || !source) return null;
  if (typeof source === "string") return wm.windows[source] || null;
  for (const id in wm.windows) {
    if (!wm.windows.hasOwnProperty(id)) continue;
    const candidate = wm.windows[id];
    if (candidate && candidate.frame && candidate.frame.contentWindow === source) return candidate;
  }
  return null;
}
function messageReceived(type, data, source) {
  const wm = window.windowManager;
  switch (type) {
    case "os":
      return window.os;
  }
  if (!source) return;
  const dialog = getDialogForSource(source);
  const frame = dialog ? dialog.frame : LVMessenger.getFrameForSource(typeof source === "string" ? source : void 0);
  if (dialog && type === "window-size" && data && typeof data === "object")
    dialog.resizeBody(data.width, data.height);
  switch (type) {
    case "register-file-handler":
      if (!dialog || !data || typeof data.callback !== "function") return false;
      dialog.fileOpenHandler = data.callback;
      if (typeof VulpOS !== "undefined" && VulpOS.deliverPendingFiles) VulpOS.deliverPendingFiles(dialog);
      return true;
    case "mount-directory":
      if (!wm || !dialog || !dialog.application || !data || !data.handle) return false;
      const appId = String(data.appId || "files").split("#")[0];
      if (appId !== "files" || String(dialog.application.id).split("#")[0] !== "files") return false;
      const mountApp = typeof appManager !== "undefined" && appManager.getApp(appId) || dialog.application;
      const mounted = wm.spawnApp(mountApp);
      if (!mounted) return false;
      mounted._mountedDirectory = data.handle;
      mounted.launch();
      return true;
    case "get-mounted-directory":
      if (dialog && dialog._mountedDirectory) return dialog._mountedDirectory;
      if (dialog && dialog._pendingFiles && dialog._pendingFiles.length) {
        const pending = dialog._pendingFiles[0];
        if (pending && typeof pending.path === "string" && pending.path) return pending.path;
      }
      return dialog && dialog._mountedDirectory || null;
    case "get-application-shortcuts":
      if (dialog && dialog._applicationShortcuts && dialog._applicationShortcuts.length) return dialog._applicationShortcuts;
      if (typeof window.desktopManager !== "undefined" && window.desktopManager && typeof window.desktopManager.getApplicationShortcutItems === "function")
        return window.desktopManager.getApplicationShortcutItems();
      if (typeof appManager !== "undefined" && appManager && typeof appManager.forEachApp === "function") {
        const list = [];
        appManager.forEachApp((app) => {
          if (!app || app.hidden) return;
          list.push({ name: app.title || app.id, icon: app.iconUrl || (typeof Helpers !== "undefined" && Helpers.getDomain ? `https://${Helpers.getDomain(app.distSrc || app.src || "")}/favicon.ico` : "") || "Assets/icon-192.png", iconPixelated: !!(app && app.iconPixelated), appId: app.id });
        });
        list.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
        return list;
      }
      return [];
    case "launchOverlay":
      if (dialog) {
        const overlay = Helpers.getOverlay();
        if (!overlay) break;
        overlay.ontransitionend = () => {
          if (!dialog) return;
          dialog.messageFrame("prepareToLaunchOverlay");
          if (dialog.frame) {
            const oriel = new URL(dialog.frame.src);
            oriel.searchParams.set("fullscreen", String(true));
            dialog.frame.src = oriel.href;
          }
          if (!overlay) return;
          overlay.ontransitionend = null;
          if (typeof overlay.requestFullscreen === "function") overlay.requestFullscreen()["catch"](() => {
          });
          if (dialog.body) overlay.appendChild(dialog.body);
          window.setTimeout(overlay.classList.add.bind(overlay.classList, "shown"), 500);
        };
        overlay.classList.toggle("open");
      } else if (frame) LVMessenger.fullscreenFrame(frame);
      break;
    case "readyToLaunchOverlay":
      if (dialog) {
        const overlay1 = Helpers.getOverlay();
        if (!overlay1) break;
        if (dialog.body) overlay1.appendChild(dialog.body);
        window.setTimeout(overlay1.classList.add.bind(overlay1.classList, "shown"), 500);
      } else if (frame) {
        const container = document.getElementById("main-frame");
        if (container) container.classList.add("fullscreen");
      }
      break;
    case "pip":
      if (dialog) dialog.moveElementIntoPipById(data.id, data.stylesheet);
      break;
    case "visualizers":
      if (dialog && wm) dialog.messageFrame("visualizers", wm.getVisualizerApps());
      break;
  }
}
LVMessenger.messageReceived = messageReceived;
window.__LVMessengerReceive = messageReceived;
window.__LVMessenger = window.__LVMessenger || {};
LVMessenger.receive(messageReceived);
class SettingsHandler {
  constructor() {
    this.storage = typeof localStorage !== "undefined" && localStorage || typeof ActiveXStorage !== "undefined" && new ActiveXStorage();
  }
  get(key) {
    if (!this.storage) return null;
    const value = this.storage.getItem(key);
    if (value == null) return null;
    try {
      return JSON.parse(value);
    } catch (ex) {
      return value;
    }
  }
  set(key, value) {
    if (this.storage) this.storage.setItem(key, value);
  }
  /** @param {{[key:string]: boolean}} flags */
  saveFlags(flags2) {
    const saved = {};
    for (const flagId in flags2) {
      if (!flags2.hasOwnProperty(flagId) || flagId.charAt(0) === "_") continue;
      saved[flagId] = flags2[flagId];
    }
    this.set("flags", JSON.stringify(saved));
  }
  /** @param {{[key:string]: boolean}} flags */
  restoreFlags(flags2) {
    const saved = this.get("flags");
    if (!saved || typeof saved !== "object") return;
    for (const flagId in saved) {
      if (!saved.hasOwnProperty(flagId)) continue;
      if (typeof flags2[flagId] === "boolean" && typeof saved[flagId] === "boolean") {
        flags2[flagId] = saved[flagId];
      }
    }
  }
  /** @param {{[key:string]: boolean}} flags */
  loadFlags(flags2) {
    const handler = this;
    handler.restoreFlags(flags2);
    const flagsElement = document.createElement("ul");
    for (const flagId in flags2) {
      if (!flags2.hasOwnProperty(flagId) || flagId.charAt(0) === "_") continue;
      const flag = flags2[flagId];
      switch (typeof flag) {
        case "boolean":
          const row = document.createElement("li");
          ((currentKey) => {
            const toggle = document.createElement("input");
            toggle.type = "checkbox";
            toggle.id = `flag-${flagId}`;
            toggle.checked = flag || false;
            toggle.onchange = () => {
              flags2[currentKey] = toggle.checked;
              handler.saveFlags(flags2);
            };
            const label = document.createElement("label");
            label.htmlFor = toggle.id;
            label.appendChild(document.createTextNode(Helpers.formatCamelCase(flagId)));
            row.appendChild(toggle);
            row.appendChild(label);
            flagsElement.appendChild(row);
          })(flagId);
          break;
      }
    }
    const settingsElement = document.getElementById("settings");
    if (settingsElement) settingsElement.appendChild(flagsElement);
  }
}
const settings = new SettingsHandler();
const THEMES = ["blur", "default-theme", "flippy", "glass", "gnome", "mac-os", "mica", "modern", "modern-blur", "windows", "windows-10", "windows-11", "windows-95"];
const BASE_THEMES = {
  "windows-95": "windows",
  "windows-10": "windows",
  "windows-11": "windows",
  "mac-os": "modern"
};
const DEFAULT_COLOR = "#ff8000";
const DEFAULT_ACCENT_COLOR = "#ff8000";
function applyStartButtonIcon(theme) {
  const startButton = document.getElementById("start-button");
  if (!startButton) return;
  if (theme === "windows-10") {
    const logoIcon = document.createElement("img");
    logoIcon.onload = () => {
      if (startButton) {
        startButton.innerText = "";
        startButton.appendChild(logoIcon);
      }
    };
    logoIcon.src = "Assets/Windows-10.svg";
  } else if (startButton.getElementsByTagName("img").length) {
    startButton.innerText = "Start";
  }
}
function setThemeOption(theme) {
  const previous = settings.get("theme");
  const blurWasOn = previous === "blur" || previous === "glass" || previous === "modern-blur";
  const previousBase = BASE_THEMES[previous];
  if (previous && previous !== theme) {
    if (THEMES.includes(previous)) DesktopManager.removeTheme(previous);
    if (previous === "glass") DesktopManager.removeTheme("blur");
    if (previous === "modern-blur") {
      DesktopManager.removeTheme("blur");
      DesktopManager.removeTheme("modern");
    }
    if (previousBase) DesktopManager.removeTheme(previousBase);
  }
  if (theme && THEMES.includes(theme)) {
    if (theme !== "modern-blur") setTheme(theme);
    if (theme === "glass") setTheme("blur");
    if (theme === "modern-blur") {
      setTheme("modern");
      setTheme("blur");
    }
    if (BASE_THEMES[theme]) setTheme(BASE_THEMES[theme]);
    applyStartButtonIcon(theme);
    settings.set("theme", theme);
  } else {
    DesktopManager.removeTheme("blur");
    DesktopManager.removeTheme("glass");
    settings.set("theme", "");
  }
  if (theme === "blur" || theme === "glass") DesktopManager.removeTheme("modern");
  else if (blurWasOn && theme !== "modern-blur") setTheme("modern");
  if (typeof windowManager !== "undefined" && typeof windowManager.broadcastTheme === "function")
    windowManager.broadcastTheme();
}
function toggleColorDebug(enabled) {
  document.body.classList.toggle("color-debug", enabled);
  settings.set("color-debug", enabled);
}
function toggleSquircles(enabled) {
  document.body.classList.toggle("squircles", enabled);
  settings.set("squircles", enabled);
}
function setBorderSize(size) {
  settings.set("borderSize", size);
  if (typeof windowManager !== "undefined" && windowManager.windows) {
    for (const index in windowManager.windows) if (windowManager.windows.hasOwnProperty(index)) windowManager.windows[index].borderSize = size;
  }
}
function hexToRGB(hex) {
  if (typeof hex === "undefined" || !hex) return;
  const bla = 0;
  return { r: bla >> 16 & 255, g: bla >> 8 & 255, b: bla & 255 };
}
function isColorDark(color) {
  if (typeof color === "undefined") return;
  const rgb = hexToRGB(color);
  if (!rgb) return false;
  return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b < 128;
}
function setColor(color) {
  if (typeof color !== "string" || !color) return;
  settings.set("color", color);
  if (elements.color) elements.color.value = color;
  const isWhite = isColorDark(color);
  if (!("windowManager" in window) || !windowManager || !windowManager.windows) return;
  for (const index in windowManager.windows) if (windowManager.windows.hasOwnProperty(index)) {
    const dialog = windowManager.windows[index];
    if (!dialog || !dialog.target) continue;
    const content = dialog.target.getElementsByTagName("content")[0];
    if (!(content instanceof HTMLElement)) continue;
    content.style.backgroundColor = color;
    content.style.color = isWhite ? "white" : "black";
  }
  if (window.metaThemeColor) window.metaThemeColor.setAttribute("content", color);
}
function resetColor() {
  settings.set("color", "");
  if (elements.color) elements.color.value = DEFAULT_COLOR;
  if ("windowManager" in window && windowManager && windowManager.windows) {
    for (const index in windowManager.windows) if (windowManager.windows.hasOwnProperty(index)) {
      const dialog = windowManager.windows[index];
      if (!dialog || !dialog.target) continue;
      const content = dialog.target.getElementsByTagName("content")[0];
      if (content instanceof HTMLElement) {
        content.style.backgroundColor = "";
        content.style.color = "";
      }
    }
  }
  if (window.metaThemeColor) window.metaThemeColor.setAttribute("content", DEFAULT_COLOR);
}
function setAccentColor(color) {
  if (typeof color !== "string" || !color) return;
  if (elements.accent) elements.accent.value = color;
  settings.set("accentColor", color);
  const isWhite = isColorDark(color);
  const metro = document.getElementById("metro");
  if (metro) {
    metro.style.backgroundColor = color;
    metro.style.color = isWhite ? "white" : "black";
  }
  const charms = document.getElementById("charms");
  if (charms) {
    charms.style.backgroundColor = color;
    charms.style.color = isWhite ? "white" : "black";
  }
}
function resetAccentColor() {
  settings.set("accentColor", "");
  if (elements.accent) elements.accent.value = DEFAULT_ACCENT_COLOR;
  ["metro", "charms"].forEach((id) => {
    const element = document.getElementById(id);
    if (!element) return;
    element.style.backgroundColor = "";
    element.style.color = "";
  });
}
function loadSettings() {
  loadThemeSetting();
  restoreWallpaperSetting();
  setColor(settings.get("color"));
  setAccentColor(settings.get("accentColor"));
}
function updateWallpaperImageButton() {
  if (!elements.wallpaperImageButton || !elements.wallpaperSelect) return;
  elements.wallpaperImageButton.hidden = elements.wallpaperSelect.value !== "image";
}
function getWallpaperOptions() {
  const options = [{ value: "", label: "None" }];
  if (typeof appManager !== "undefined" && appManager && typeof appManager.forEachWallpaper === "function") {
    appManager.forEachWallpaper((app, id) => {
      options.push({ value: `registered:${id}`, label: app.title || id });
    });
  }
  options.push({ value: "image", label: "Image\u2026" });
  return options;
}
function loadWallpaperOptions() {
  if (!elements.wallpaperSelect) return;
  const current = settings.get("wallpaper") || "";
  elements.wallpaperSelect.innerHTML = "";
  getWallpaperOptions().forEach((option) => {
    const optionElement = document.createElement("option");
    optionElement.value = option.value;
    optionElement.textContent = option.label;
    elements.wallpaperSelect.appendChild(optionElement);
  });
  elements.wallpaperSelect.value = current;
  updateWallpaperImageButton();
}
function restoreWallpaperSetting() {
  loadWallpaperOptions();
  const wallpaper = settings.get("wallpaper");
  if (typeof wallpaper !== "string" || !wallpaper) return;
  if (wallpaper === "image") return;
  if (wallpaper.indexOf("registered:") === 0 && window.desktopManager && typeof window.desktopManager.applyRegisteredWallpaper === "function") {
    window.desktopManager.applyRegisteredWallpaper(wallpaper.slice("registered:".length));
  }
}
function setWallpaperOption(value) {
  settings.set("wallpaper", value);
  updateWallpaperImageButton();
  if (value === "image") {
    if (typeof loadWallpaperFromCache === "function") loadWallpaperFromCache();
    return;
  }
  if (value.indexOf("registered:") === 0) {
    const id = value.slice("registered:".length);
    if (window.desktopManager && typeof window.desktopManager.applyRegisteredWallpaper === "function")
      window.desktopManager.applyRegisteredWallpaper(id);
    return;
  }
  if (window.desktopManager) {
    if (typeof window.desktopManager.restoreDefaultWallpaper === "function")
      window.desktopManager.restoreDefaultWallpaper();
    if (typeof window.desktopManager.clearWallpaperCache === "function")
      window.desktopManager.clearWallpaperCache();
  }
}
function applyWallpaperFile(files) {
  if (!files || !files.length) return;
  const file = files[0];
  if (typeof file.type !== "string" || !file.type.match(/^image\//)) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    if (!e.target) return;
    const dataUrl = e.target.result;
    if (typeof dataUrl !== "string" || !window.desktopManager) return;
    window.desktopManager.applyWallpaperImage(dataUrl, void 0, () => {
      console.warn("Failed to apply wallpaper image");
    });
    saveWallpaperToCache(file, dataUrl);
    settings.set("wallpaper", "image");
    notifySettingsChange();
  };
  reader.readAsDataURL(file);
}
function cacheWallpaperDataUrl(dataUrl) {
  try {
    const comma = dataUrl.indexOf(",");
    if (comma === -1) throw new Error("Invalid data URL");
    const mimeMatch = /^data:([^;,]+)/.exec(dataUrl);
    const mime = mimeMatch ? mimeMatch[1] : "image/png";
    const binary = atob(dataUrl.substring(comma + 1));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    if (typeof saveWallpaperToCache === "function")
      saveWallpaperToCache(new Blob([bytes], { type: mime }), dataUrl);
    else settings.set("wallpaperImage", dataUrl);
  } catch (ex) {
    settings.set("wallpaperImage", dataUrl);
  }
}
function applyWallpaperDataUrl(dataUrl) {
  if (typeof dataUrl !== "string" || !dataUrl) return;
  settings.set("wallpaper", "image");
  if (window.desktopManager && typeof window.desktopManager.applyWallpaperImage === "function") {
    window.desktopManager.applyWallpaperImage(dataUrl, void 0, () => {
      console.warn("Failed to apply wallpaper image");
    });
  }
  cacheWallpaperDataUrl(dataUrl);
  updateWallpaperImageButton();
}
function loadThemeSetting() {
  const theme = settings.get("theme");
  if (THEMES.includes(theme)) {
    for (let i = 0; i < THEMES.length; i++) document.body.classList.remove(THEMES[i]);
    for (const base in BASE_THEMES) {
      if (BASE_THEMES.hasOwnProperty(base)) document.body.classList.remove(BASE_THEMES[base]);
    }
    if (theme !== "modern-blur") setTheme(theme);
    if (theme === "glass") setTheme("blur");
    if (theme === "modern-blur") {
      setTheme("modern");
      setTheme("blur");
    }
    if (BASE_THEMES[theme]) setTheme(BASE_THEMES[theme]);
    if (theme === "blur" || theme === "glass") removeTheme("modern");
    applyStartButtonIcon(theme);
    if (elements.theme) elements.theme.value = theme;
  }
  const colorDebug = settings.get("color-debug");
  if (typeof colorDebug === "boolean") {
    document.body.classList.toggle("color-debug", colorDebug);
    if (elements.colorDebug) elements.colorDebug.checked = colorDebug;
  }
  const squircles = settings.get("squircles");
  if (typeof squircles === "boolean") {
    document.body.classList.toggle("squircles", squircles);
    if (elements.squircles) elements.squircles.checked = squircles;
  }
}
var elements = {
  color: null,
  accent: null,
  border: null,
  theme: null,
  colorDebug: null,
  squircles: null,
  installAppUrl: null,
  installAppButton: null,
  installAppProxiedButton: null,
  wallpaperSelect: null,
  wallpaperInput: null,
  wallpaperImageButton: null,
  resetColor: null,
  resetAccent: null
};
function installAppFromUrl(useProxy, url) {
  if (typeof url !== "string") url = elements.installAppUrl && elements.installAppUrl.value || "";
  url = String(url).trim();
  if (!url) return;
  if (typeof appManager !== "undefined") {
    let app;
    if (useProxy) {
      const proxyUrl = "https://browz.netlify.app/browz-set-cookie/";
      app = appManager.createApp(
        proxyUrl + url,
        getSiteName(url),
        `custom.${getDomain(url)}`,
        getFaviconUrl(url)
      );
    } else {
      app = appManager.createApp(url);
    }
    appManager.addApp(app);
    appManager.saveApp(app);
    if (elements.installAppUrl) elements.installAppUrl.value = "";
    return;
  }
  if (typeof windowManager !== "undefined") {
    if (useProxy && typeof windowManager.installAppProxied === "function") {
      windowManager.installAppProxied(url);
    } else if (typeof windowManager.installApp === "function") {
      windowManager.installApp(url);
    }
    if (elements.installAppUrl) elements.installAppUrl.value = "";
  }
}
function notifySettingsChange() {
  if (typeof windowManager === "undefined" || !windowManager || typeof windowManager.forEachWindow !== "function") return;
  const state = SettingsService.getState();
  windowManager.forEachWindow((dialog) => {
    if (!dialog || typeof dialog.messageFrame !== "function" || !dialog.application) return;
    if (String(dialog.application.id || "").split("#")[0] === "settings")
      dialog.messageFrame("settings-change", state);
  });
}
var SettingsService = {
  THEMES,
  /** @returns {{theme: string, colorDebug: boolean, squircles: boolean, color: string, accentColor: string, borderSize: number, wallpaper: string, wallpaperOptions: {value: string, label: string}[]}} */
  getState() {
    const color = settings.get("color");
    const accentColor = settings.get("accentColor");
    const borderSize = Number(settings.get("borderSize"));
    return {
      theme: settings.get("theme") || "",
      colorDebug: settings.get("color-debug") === true,
      squircles: settings.get("squircles") === true,
      color: typeof color === "string" && color ? color : DEFAULT_COLOR,
      accentColor: typeof accentColor === "string" && accentColor ? accentColor : DEFAULT_ACCENT_COLOR,
      borderSize: isFinite(borderSize) ? borderSize : 0,
      wallpaper: settings.get("wallpaper") || "",
      wallpaperOptions: getWallpaperOptions()
    };
  },
  getWallpaperOptions,
  /** @param {string} theme */
  setTheme(theme) {
    setThemeOption(String(theme || ""));
    const className = document.body.className;
    if (typeof windowManager !== "undefined" && windowManager && typeof windowManager.forEachWindow === "function") {
      windowManager.forEachWindow((dialog) => {
        if (dialog && typeof dialog.messageFrame === "function")
          dialog.messageFrame("theme", { className });
      });
    }
    notifySettingsChange();
  },
  /** @param {boolean} enabled */
  toggleColorDebug(enabled) {
    toggleColorDebug(!!enabled);
    notifySettingsChange();
  },
  /** @param {boolean} enabled */
  toggleSquircles(enabled) {
    toggleSquircles(!!enabled);
    notifySettingsChange();
  },
  /** @param {string} color */
  setColor(color) {
    setColor(color);
    notifySettingsChange();
  },
  resetColor() {
    resetColor();
    notifySettingsChange();
  },
  /** @param {string} color */
  setAccentColor(color) {
    setAccentColor(color);
    notifySettingsChange();
  },
  resetAccentColor() {
    resetAccentColor();
    notifySettingsChange();
  },
  /** @param {number | string} size */
  setBorderSize(size) {
    setBorderSize(Number(size) || 0);
    notifySettingsChange();
  },
  /** @param {string} value */
  setWallpaper(value) {
    setWallpaperOption(String(value || ""));
    notifySettingsChange();
  },
  /** @param {string} dataUrl */
  applyWallpaperDataUrl(dataUrl) {
    applyWallpaperDataUrl(dataUrl);
    notifySettingsChange();
  },
  /** @param {string} url @param {boolean} [useProxy] */
  installApp(url, useProxy) {
    installAppFromUrl(!!useProxy, url);
  }
};
if (typeof VulpOS !== "undefined") VulpOS.prototype.settings = SettingsService;
if (window.os) window.os.settings = SettingsService;
function loadElements() {
  if (typeof flags !== "undefined") settings.loadFlags(flags);
  if (typeof flags === "undefined" || !flags.bootAnimation) {
    const logo = document.getElementById("overlay");
    if (logo) logo.style.display = "none";
  }
  elements.color = document.getElementById("color");
  elements.accent = document.getElementById("accent");
  elements.border = document.getElementById("border");
  elements.theme = document.getElementById("theme");
  elements.colorDebug = document.getElementById("color-debug");
  elements.squircles = document.getElementById("squircles");
  elements.noBlurFullscreen = document.getElementById("no-blur-fullscreen");
  elements.installAppUrl = document.getElementById("install-app-url");
  elements.installAppButton = document.getElementById("install-app-button");
  elements.installAppProxiedButton = document.getElementById("install-app-proxied-button");
  elements.wallpaperSelect = document.getElementById("wallpaper-select");
  elements.wallpaperInput = document.getElementById("wallpaper-input");
  elements.wallpaperImageButton = document.getElementById("wallpaper-image-button");
  elements.resetColor = document.getElementById("resetcolor");
  elements.resetAccent = document.getElementById("resetaccent");
  const applist = document.getElementById("applist");
  const charmsButton = typeof UI !== "undefined" && UI.mountSettingsButton ? UI.mountSettingsButton(applist) : applist ? applist.appendChild(document.createElement("button")) : document.createElement("button");
  if (charmsButton && !charmsButton.textContent) charmsButton.textContent = "Settings";
  if (charmsButton) charmsButton.onclick = () => {
    DesktopManager.toggleCharms();
  };
  if (elements.border) elements.border.oninput = elements.border.onchange = function() {
    SettingsService.setBorderSize(this.value);
  };
  if (elements.accent) elements.accent.oninput = elements.accent.onchange = function() {
    SettingsService.setAccentColor(this.value);
  };
  if (elements.color) elements.color.oninput = elements.color.onchange = function() {
    SettingsService.setColor(this.value);
  };
  if (elements.theme) elements.theme.onchange = function() {
    SettingsService.setTheme(this.value);
  };
  if (elements.colorDebug) elements.colorDebug.onchange = function() {
    SettingsService.toggleColorDebug(this.checked);
  };
  if (elements.squircles) elements.squircles.onchange = function() {
    SettingsService.toggleSquircles(this.checked);
  };
  if (elements.resetColor) elements.resetColor.onclick = () => {
    SettingsService.resetColor();
  };
  if (elements.resetAccent) elements.resetAccent.onclick = () => {
    SettingsService.resetAccentColor();
  };
  if (elements.installAppButton) elements.installAppButton.onclick = () => {
    installAppFromUrl(false);
  };
  if (elements.installAppProxiedButton) elements.installAppProxiedButton.onclick = () => {
    installAppFromUrl(true);
  };
  if (elements.wallpaperSelect) elements.wallpaperSelect.onchange = function() {
    SettingsService.setWallpaper(this.value);
  };
  if (elements.wallpaperInput) elements.wallpaperInput.onchange = function() {
    applyWallpaperFile(this.files);
  };
  if (elements.wallpaperImageButton) elements.wallpaperImageButton.onclick = () => {
    if (elements.wallpaperInput) elements.wallpaperInput.click();
  };
  if (elements.installAppUrl && elements.installAppUrl.form) {
    elements.installAppUrl.form.addEventListener("submit", (event) => {
      event.preventDefault();
      installAppFromUrl(false);
    }, false);
  }
}
addEventListener("load", () => {
  loadElements();
  loadSettings();
}, false);
function downloadObject(object, fileName) {
  const uri = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(object))}`;
  const a = document.createElement("a");
  a.setAttribute("href", uri);
  a.setAttribute("download", fileName || "\xF6bject.json");
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
function downloadSettings() {
  downloadObject(localStorage);
}
let dockAppList = document.getElementById("dockapplist");
function findAppById(id) {
  for (let i = 0; i < applications.length; i++) if (applications[i] && applications[i].id === id) return applications[i];
  return null;
}
function dockDialog(dialog, pinned) {
  if (!dockAppList) dockAppList = document.getElementById("dockapplist");
  if (!dockAppList || !dialog) return;
  if (dialog._taskbarButton && dialog._taskbarButton.parentNode === dockAppList) {
    if (pinned) dialog._pinnedTaskbar = true;
    return;
  }
  const btn = dialog.createOpenButton();
  dialog._taskbarButton = btn;
  if (pinned) dialog._pinnedTaskbar = true;
  dockAppList.appendChild(btn);
}
function undockDialog(dialog) {
  if (!dockAppList) dockAppList = document.getElementById("dockapplist");
  if (!dialog || dialog._pinnedTaskbar) return;
  if (dialog._taskbarButton && dialog._taskbarButton.parentNode) {
    dialog._taskbarButton.parentNode.removeChild(dialog._taskbarButton);
  }
  dialog._taskbarButton = null;
}
if (typeof Dialog !== "undefined") {
  const _originalDialogLaunch = Dialog.prototype.launch;
  Dialog.prototype.launch = function(...args) {
    const result = _originalDialogLaunch.apply(this, args);
    dockDialog(this);
    return result;
  };
  const _originalDialogToggleOpen = Dialog.prototype.toggleOpen;
  Dialog.prototype.toggleOpen = function(forceOpen, kill) {
    const result = _originalDialogToggleOpen.apply(this, arguments);
    if (forceOpen) dockDialog(this);
    else undockDialog(this);
    return result;
  };
}
function provisionedApp(title, id, src, extra) {
  return Object.assign({ title, id, src }, extra);
}
var applications = [
  provisionedApp("Settings App", "settings", "./Applications/Settings/settings.html"),
  provisionedApp("Extensions", "extensions", "./Applications/Extensions/extensions.html"),
  provisionedApp("Paint", "paint", "./Applications/Paint/paint.html"),
  provisionedApp("Files", "files", "./Applications/Files/explorer.html"),
  provisionedApp("Photos", "photos", "./Applications/Photos/photos.html", { fileTypes: ["jpg", "jpeg", "png", "webp", "gif"] }),
  provisionedApp("Frosted Colors", "colors", "Applications/FrostedColours/index.html", { distSrc: "https://iemand005.github.io/FrostedColours", wallpaper: true }),
  provisionedApp("Calculator", "calculator", "./Applications/Calculator/calculator.html", { minWidth: 180, minHeight: 40 }),
  provisionedApp("Color Tool", "colortool", "./Applications/ColorTool/colors.html", { minWidth: 180, minHeight: 240 }),
  provisionedApp("Example", "0", "./example.html"),
  provisionedApp("Camera", "camera", "./Applications/Camera/index.html", { permissions: ["camera", "microphone"] }),
  provisionedApp("Video", "video", "./Applications/Video/index.html", { hidden: true }),
  provisionedApp("Cover Flow", "coverflow", "./Applications/Coverflow/Coverflow.html"),
  provisionedApp("Music", "music", "./Applications/Music/index.html"),
  provisionedApp("Citates", "citates", "./Applications/Citaten/index.html", { hidden: true }),
  provisionedApp("Clock", "clock", "./Applications/Clock/index.html", { hidden: true }),
  provisionedApp("Verlet", "verlet", "./Applications/Verlet/index.html", { hidden: true }),
  provisionedApp("Recorder", "recorder", "./Applications/Recorder/index.html", { hidden: true }),
  provisionedApp("Error", "error", "./Applications/Error/error.html", { hidden: true }),
  provisionedApp("Cube", "cube", "./Applications/Cube/cube.html", { hidden: true }),
  provisionedApp("Geode", "geode", "https://geode.tepartive.net", { hidden: true }),
  provisionedApp("Level", "level", "./Applications/Level/level.html", { hidden: true }),
  provisionedApp("Browser", "browser", "./Applications/Browser/index.html"),
  provisionedApp("MPTool", "mptool", "./Applications/MPTool/index.html", { hidden: true }),
  provisionedApp("Autostereograms", "stereograms", "./Applications/StereogramMaker/index.html", { hidden: true }),
  provisionedApp("Metronome", "cyanide.metronome", "./Applications/Cyanide/metronome/index.html", { hidden: true }),
  provisionedApp("Rainboy", "cyanide.rainboy", "./Applications/Cyanide/rainboy/index.html", { hidden: true }),
  provisionedApp("OPC", "opc", "https://bypass-online.netlify.app/", { iconUrl: "https://iemand005.github.io/OPC/files/apps/me.flexan.terminal/terminal.png", accentColor: "rgb(37, 104, 245)" }),
  provisionedApp("daedalOS", "daedal", "https://dustinbrett.com/"),
  provisionedApp("Fenix Engine Demo", "fenix.web", "https://iemand005.github.io/FenixWeb/"),
  provisionedApp("ShaderSaver", "fenix.web", "https://shadersaver.pages.dev"),
  provisionedApp("FoxCraft", "fenix.foxcraft", "https://iemand005.github.io/FenixWeb/FoxCraft/index.html"),
  provisionedApp("Cake", "fenix.cake", "https://iemand005.github.io/FenixWeb/Cake/index.html", { audioVisualizer: true }),
  provisionedApp("My Web Archive", "foxyz.archive", "https://iemand005.github.io/Archive-2023/index.html"),
  provisionedApp("Tappy", "foxyz.tappy", "./Applications/Tappy/tappy.html", { hidden: true }),
  provisionedApp("AIOne", "foxyz.aione", "./Applications/AIOneWeb/index.html", { hidden: true }),
  provisionedApp("WebGPUFluidSim", "foxyz.webgpufluidsim", "./Applications/WebGPUFluidSim/index.html", { moveEvents: true }),
  provisionedApp("Fur:Trash", "foxyz.fur:trash", "https://open.spotify.com/embed/artist/1jp7cmyHDn5nuP3MMSwm1m?utm_source=generator&si=86b6cf864e0048c3", { iconUrl: "https://image-cdn-fa.spotifycdn.com/image/ab6761610000f1788c05c5ac8638f68f84053a57" }),
  provisionedApp("Cavetown", "foxyz.cavetown", "https://open.spotify.com/embed/artist/2hR4h1Cao2ueuI7Cx9c7V8?utm_source=generator&theme=0&si=714602d32e764d47", { iconUrl: "https://image-cdn-fa.spotifycdn.com/image/ab6761610000f17845ec07bbcf1fed2a4747e780" }),
  provisionedApp("Awolnation", "foxyz.awolnation", "https://open.spotify.com/embed/artist/4njdEjTnLfcGImKZu1iSrz", { iconUrl: "https://image-cdn-fa.spotifycdn.com/image/ab6761610000f1786f867ab32f1860e9fc0a7aef" }),
  provisionedApp("Yonkagor", "foxyz.yonka", "https://open.spotify.com/embed/artist/2M1EOE4J6tnaLCfMhE3eFq?utm_source=generator&si=49848b088d564beb", { iconUrl: "https://image-cdn-fa.spotifycdn.com/image/ab6761610000f1784b65d45e0dd9278e7520f880" }),
  provisionedApp("Papa Roach", "foxyz.papa-roach", "https://open.spotify.com/embed/artist/4RddZ3iHvSpGV4dvATac9X", { iconUrl: "https://image-cdn-fa.spotifycdn.com/image/ab6761610000f178d3757f63ec317d0309a8115a" }),
  provisionedApp("Monaco", "monaco", "./Applications/Monaco/monaco.html", { iconUrl: "https://code.visualstudio.com/favicon.ico", fileTypes: ["json", "js", "html", "css", "txt"] }),
  provisionedApp("Furzona Lite", "furzona", "https://iemand005.github.io/FurzonaWeb", { iconUrl: "https://iemand005.github.io/FurzonaWeb/Logo.png" }),
  provisionedApp("The Useless Web", "theuselessweb", "https://theuselessweb.com/"),
  provisionedApp("Windows 95", "win95", "https://98.js.org/"),
  provisionedApp("Pinball Space Cadet", "pinball", "https://98.js.org/programs/pinball/space-cadet.html", { iconUrl: "https://98.js.org/images/icons/pinball-32x32.png", iconPixelated: true }),
  provisionedApp("Internet Exporer", "ie", "https://98.js.org/programs/explorer/index.html?address=https%3A%2F%2Fwww.google.com", { iconUrl: "https://98.js.org/images/icons/html-32x32.png", iconPixelated: true }),
  provisionedApp("Solitaire", "solitaire", "https://98.js.org/programs/js-solitaire/index.html", { iconUrl: "https://98.js.org/images/icons/solitaire-32x32.png", iconPixelated: true }),
  provisionedApp("Pipes", "pipes", "https://98.js.org/programs/pipes/index.html#%7B%22hideUI%22%3Atrue%7D", { iconUrl: "https://98.js.org/images/icons/solitaire-32x32.png", iconPixelated: true, screensaver: true }),
  provisionedApp("Cavetown - Big Strong Man", "cavetown.bigstrongmen", "https://www.youtube.com/embed/uKn0BtAAEyw?si=s3Pz0PzIpQDCxizU"),
  provisionedApp("Gamepad Input Recorder", "inputrecorder", "https://iemand005.github.io/GamepadRecorder/"),
  provisionedApp("LVOS Mobile", "mobile", "./mobile.html", { distSrc: "https://iemand005.github.io/LVOS/mobile.html" }),
  provisionedApp("LVOS", "lvos", "index.html", { distSrc: "https://iemand005.github.io/LVOS/", altUrls: ["https://iemand005.github.io/LVOS-dist/", "https://vulpos.pages.dev/", "https://localhost:5000/index.html", "https://localhost:5001/index.html", "https://lvos.neocities.org"] }),
  provisionedApp("Speak", "speak", "Applications/Speak/speak.html"),
  provisionedApp("Tepartive.NET", "tepartive", "https://tepartive.net/"),
  provisionedApp("ColourTool", "color-tool", "Applications/ColorTool/colors.html"),
  provisionedApp("AIOne", "aione-web", "https://aione-web.pages.dev/"),
  provisionedApp("Google", "google", "https://www.google.com/webhp?igu=1", { iconUrl: "https://www.google.com/favicon.ico" }),
  provisionedApp("Wikipedia", "wikipedia", "https://wikipedia.org/", { iconUrl: "https://wikipedia.org/static/images/icons/wikipedia.png" }),
  provisionedApp("Conway", "conway", "./Games/Conway/index.html", { classes: ["rounded-corners"] }),
  provisionedApp("Velocities", "velocities", "./Applications/Velocities/index.html", { moveEvents: true }),
  provisionedApp("Minesweeper", "minesweeper", "./Games/Minesweeper/index.html", { resizable: false, scroll: false }),
  provisionedApp("Chess", "chess", "./Games/Chess/index.html", { hidden: true }),
  provisionedApp("Tetris", "tetris", "./Games/Tetris/tetris.html", { hidden: true }),
  provisionedApp("Sudoku", "sudoku", "./Games/Sudoku/sudoku.html", { hidden: true }),
  provisionedApp("Clicker", "clicker", "./Games/ChoccyClicker/clicker.html", { hidden: true }),
  provisionedApp("FAT", "mountain", "https://iemand005.github.io/MountainWeb/"),
  provisionedApp("Planet Life", "planetlife", "https://www.planetlife.space/static/game/index.html"),
  provisionedApp("Horizon Background", "horizon-bg", "https://iemand005.github.io/HorizonBackground/", { wallpaper: true })
];
function getWindows() {
  return windowManager.windows;
}
if (typeof windowManager !== "undefined" && "Window" in window)
  Object.defineProperty(Window.prototype, "windows", { get: getWindows });
function dockApp(dialog) {
  dockDialog(dialog, true);
}
function initApps() {
  if (!dockAppList) dockAppList = document.getElementById("dockapplist");
  if (typeof windowManager !== "undefined") {
    windowManager.injectApplications(applications);
    windowManager.loadInstalledApps();
    windowManager.loadState();
    if (dockAppList) {
      ["browser", "console", "music"].forEach((id) => {
        let app = findAppById(id);
        if (!app && typeof appManager !== "undefined" && appManager.getApp) app = appManager.getApp(id);
        if (!app && id === "console") {
          const consoleElement = document.getElementById("console");
          if (consoleElement && windowManager.createAppFromElement) app = windowManager.createAppFromElement(consoleElement);
        }
        if (!app) return;
        if (!windowManager.windows[id]) windowManager.launchApp(app);
        const dialog = windowManager.windows[id];
        if (dialog) {
          dialog._pinnedTaskbar = true;
          dockDialog(dialog, true);
        }
      });
    }
  }
  finishAppInstall();
}
function finishAppInstall() {
  if (typeof appManager !== "undefined") {
    appManager.addApps(applications);
    appManager.loadApps();
  }
  if (typeof restoreWallpaperSetting === "function") restoreWallpaperSetting();
}
finishAppInstall();
window.addEventListener("load", function(e) {
  const homeButton = document.getElementById("home-button");
  const backButton = document.getElementById("back-button");
  const goBack = () => {
    mobileFrameManager.goBack();
  };
  if (homeButton) homeButton.onclick = () => {
    mobileFrameManager.hide();
  };
  if (backButton) backButton.onclick = goBack;
  if (launchpad) launchpad.isMobile = true;
  window.history.pushState(null, "", window.location.href);
  window.addEventListener("popstate", (event) => {
    window.history.pushState(null, "", window.location.href);
    goBack();
  });
  const blurGradient = document.createElement("div");
  blurGradient.className = "blur-gradient";
  blurGradient.classList.add("horizontal");
  const layers = 30;
  const blur = 0.2;
  const reverse = true;
  const blurLayers = [];
  for (let i = 0; i < layers; i++) {
    const element = document.createElement("div");
    const progress = ((layers - i) / layers) ** 0.5;
    const start = reverse ? 100 - progress * 100 : 0;
    const end = reverse ? 100 : progress * 100;
    element.style.setProperty("--blur", `${blur * i}px`);
    element.style.setProperty("--start", `${start}%`);
    element.style.setProperty("--end", `${end}%`);
    blurGradient.appendChild(element);
    blurLayers.push(element);
  }
  this.document.body.appendChild(blurGradient);
  const springBoard = document.querySelector(".spring-board");
  const rotation = document.querySelector("#rotation");
  if (!(springBoard instanceof HTMLElement)) return;
  const setProgress = (value, max) => {
    const degrees = value;
    const scale = 1 + degrees / 150;
    const blurScale = degrees / 30;
    blurLayers.forEach((element, i) => {
      element.style.setProperty("--blur", `${blur * i * blurScale}px`);
    });
    springBoard.style.transform = `perspective(5000px) rotateY(${degrees}deg) scaleX(${scale})`;
    const maskProgress = 1 - degrees / (max / 1.7);
    const opacity = Math.min(1, (maskProgress + 0.5) * 3);
    springBoard.style.setProperty("--mask", `linear-gradient(to right, rgb(0 0 0 / ${opacity}), rgb(0 0 0 / ${maskProgress}))`);
  };
  if (!(rotation instanceof HTMLInputElement)) return;
  rotation.addEventListener("input", () => {
    setProgress(Number(rotation.value), Number(rotation.max));
  });
  setProgress(0, Number(rotation.max));
  LVMessenger.onHostBeingLVOS(() => {
    document.body.classList.add("transparent");
  });
}, false);
