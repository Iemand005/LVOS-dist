"use strict";
function forEachIndexed(callbackfn, thisArg) {
  if (typeof callbackfn !== "function") throw new TypeError(callbackfn + " is not a function");
  var length = this == null || typeof this.length !== "number" ? 0 : this.length >>> 0;
  for (var i = 0; i < length; ++i) callbackfn.call(thisArg, this[i], i, this);
}
if (!Object.prototype.hasOwnProperty("forEach")) Object.defineProperty(Object.prototype, "forEach", {
  value: forEachIndexed,
  writable: true,
  configurable: true
});
function Vector(x, y) {
  if (typeof x != "number") x = 0, y = 0;
  else if (typeof y != "number") y = x;
  this.x = x;
  this.y = y;
}
Vector.prototype.add = function(vector) {
  return this.x += vector.x, this.y += vector.y, this;
};
Vector.prototype.sub = function(vector) {
  return this.x -= vector.x, this.y -= vector.y, this;
};
Vector.prototype.mul = function(vector) {
  return this.x *= vector.x, this.y *= vector.y, this;
};
Vector.prototype.div = function(vector) {
  return this.x /= vector.x, this.y /= vector.y, this;
};
Vector.prototype.sum = function(vector) {
  return new Vector(this.x + vector.x, this.y + vector.y);
};
Vector.prototype.difference = function(vector) {
  return new Vector(this.x - vector.x, this.y - vector.y);
};
Vector.prototype.product = function(vector) {
  return new Vector(this.x * vector.x, this.y * vector.y);
};
Vector.prototype.quotient = function(vector) {
  return new Vector(this.x / vector.x, this.y / vector.y);
};
Vector.prototype.set = function(vector) {
  return this.x = vector.x, this.y = vector.y, this;
};
Vector.prototype.clone = function() {
  return new Vector(this.x, this.y);
};
"use strict";
function LVMessenger() {
}
LVMessenger.broadcast = function(target, type, data, id) {
  if (target && "JSON" in window) target.postMessage(JSON.stringify({ type, data, id }), "*");
};
LVMessenger.receive = function(callback, destroyWhenType) {
  var messageListener = function(ev) {
    try {
      var data = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
      if (data.type) switch (data.type) {
        default:
          callback(data.type, data.data, data.id);
          break;
        case "identify":
          console.log("Reveived an identity request", ev);
          var identity = { name: "LVOS" };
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
LVMessenger.broadcastToParent = function(type, message, id, callback) {
  var target = getParentWindow();
  var response;
  try {
    if (target && typeof target.__LVMessengerReceive === "function")
      response = target.__LVMessengerReceive(type, message, id);
  } catch (ex) {
    console.warn("Direct parent bridge failed, falling back to postMessage.", ex);
    if (target) LVMessenger.broadcast(target, type, message, id);
  }
  if (callback) callback(response);
};
LVMessenger.get = function(type, callback) {
  LVMessenger.broadcastToParent(type, {}, void 0, callback);
};
LVMessenger.callParent = function(type, message) {
  var target = getParentWindow();
  if (!target || typeof target.__LVMessengerReceive !== "function") return false;
  return target.__LVMessengerReceive(type, message, window);
};
LVMessenger.registerFileOpenHandler = function(callback) {
  if (typeof callback !== "function") return false;
  return LVMessenger.callParent("register-file-handler", { callback }) === true;
};
LVMessenger.broadcastToChild = function(type, iFrame, message) {
  if (iFrame.contentWindow) LVMessenger.broadcast(iFrame.contentWindow, type, message);
};
LVMessenger.onHostBeingLVOS = function(callback) {
  try {
    LVMessenger.receive(function(type, data) {
      if (type === "identity" && data.name === "LVOS") callback();
    }, "identity");
    LVMessenger.broadcastToParent("identify");
  } catch (ex) {
    console.warn("Failed to request host OS", ex);
  }
};
LVMessenger.registerThemeChangeHandler = function() {
  LVMessenger.receive(function(message, data) {
    if (message === "theme")
      document.body.className = data.className;
  });
};
LVMessenger.getFrameForSource = function(source) {
  if (!source) return null;
  var wm = window.windowManager;
  if (wm) {
    var dialog = wm.windows && wm.windows[source];
    return dialog && dialog.frame || null;
  }
  var manager = window.mobileFrameManager;
  if (!manager) return null;
  var frames = manager._frames;
  if (frames && frames[source]) return frames[source];
  return typeof manager.getActiveFrame === "function" ? manager.getActiveFrame() : null;
};
LVMessenger.fullscreenFrame = function(frame) {
  if (!frame) return;
  LVMessenger.broadcastToChild("prepareToLaunchOverlay", frame);
  try {
    var url = new URL(frame.src, location.href);
    url.searchParams.set("fullscreen", "true");
    frame.src = url.href;
  } catch (ex) {
    if (frame.src.indexOf("fullscreen=true") === -1)
      frame.src += (frame.src.indexOf("?") === -1 ? "?" : "&") + "fullscreen=true";
  }
  var container = document.getElementById("main-frame");
  if (container) container.classList.add("fullscreen");
  try {
    if (typeof frame.requestFullscreen === "function") {
      var request = frame.requestFullscreen();
      if (request && typeof request["catch"] === "function") request["catch"](function() {
      });
    } else if (typeof frame.msRequestFullscreen === "function") frame.msRequestFullscreen();
  } catch (ex) {
  }
};
function getDialogForSource(source) {
  var wm = window.windowManager;
  if (!wm || !wm.windows || !source) return null;
  if (typeof source === "string") return wm.windows[source] || null;
  for (var id in wm.windows) {
    if (!wm.windows.hasOwnProperty(id)) continue;
    var candidate = wm.windows[id];
    if (candidate && candidate.frame && candidate.frame.contentWindow === source) return candidate;
  }
  return null;
}
function messageReceived(type, data, source) {
  var wm = window.windowManager;
  switch (type) {
    case "os":
      return window.os;
  }
  if (!source) return;
  var dialog = getDialogForSource(source);
  var frame = dialog ? dialog.frame : LVMessenger.getFrameForSource(typeof source === "string" ? source : void 0);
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
      var appId = String(data.appId || "files").split("#")[0];
      if (appId !== "files" || String(dialog.application.id).split("#")[0] !== "files") return false;
      var mountApp = typeof appManager !== "undefined" && appManager.getApp(appId) || dialog.application;
      var mounted = wm.spawnApp(mountApp);
      if (!mounted) return false;
      mounted._mountedDirectory = data.handle;
      mounted.launch();
      return true;
    case "get-mounted-directory":
      if (dialog && dialog._mountedDirectory) return dialog._mountedDirectory;
      if (dialog && dialog._pendingFiles && dialog._pendingFiles.length) {
        var pending = dialog._pendingFiles[0];
        if (pending && typeof pending.path === "string" && pending.path) return pending.path;
      }
      return dialog && dialog._mountedDirectory || null;
    case "get-application-shortcuts":
      if (dialog && dialog._applicationShortcuts && dialog._applicationShortcuts.length) return dialog._applicationShortcuts;
      if (typeof window.desktopManager !== "undefined" && window.desktopManager && typeof window.desktopManager.getApplicationShortcutItems === "function")
        return window.desktopManager.getApplicationShortcutItems();
      if (typeof appManager !== "undefined" && appManager && typeof appManager.forEachApp === "function") {
        var list = [];
        appManager.forEachApp(function(app) {
          if (!app || app.hidden) return;
          list.push({ name: app.title || app.id, icon: app.iconUrl || (typeof Helpers !== "undefined" && Helpers.getDomain ? "https://" + Helpers.getDomain(app.distSrc || app.src || "") + "/favicon.ico" : "") || "Assets/icon-192.png", iconPixelated: !!(app && app.iconPixelated), appId: app.id });
        });
        list.sort(function(a, b) {
          return String(a.name || "").localeCompare(String(b.name || ""));
        });
        return list;
      }
      return [];
    case "launchOverlay":
      if (dialog) {
        var overlay = Helpers.getOverlay();
        if (!overlay) break;
        overlay.ontransitionend = function() {
          if (!dialog) return;
          dialog.messageFrame("prepareToLaunchOverlay");
          if (dialog.frame) {
            var oriel = new URL(dialog.frame.src);
            oriel.searchParams.set("fullscreen", String(true));
            dialog.frame.src = oriel.href;
          }
          if (!overlay) return;
          overlay.ontransitionend = null;
          if (typeof overlay.requestFullscreen === "function") overlay.requestFullscreen()["catch"](function() {
          });
          if (dialog.body) overlay.appendChild(dialog.body);
          window.setTimeout(overlay.classList.add.bind(overlay.classList, "shown"), 500);
        };
        overlay.classList.toggle("open");
      } else if (frame) LVMessenger.fullscreenFrame(frame);
      break;
    case "readyToLaunchOverlay":
      if (dialog) {
        var overlay1 = Helpers.getOverlay();
        if (!overlay1) break;
        if (dialog.body) overlay1.appendChild(dialog.body);
        window.setTimeout(overlay1.classList.add.bind(overlay1.classList, "shown"), 500);
      } else if (frame) {
        var container = document.getElementById("main-frame");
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
function probeAllStorage() {
  return {
    OPFS: !!navigator.storage && typeof navigator.storage.getDirectory === "function",
    CacheAPI: "caches" in window,
    IndexedDB: !!window.indexedDB,
    ChromeFileSystem: "webkitRequestFileSystem" in window,
    LocalStorage: "localStorage" in window,
    WebSQL: "openDatabase" in window,
    GoogleGears: typeof window.GearsFactory !== "undefined",
    FlashBridge: (function() {
      try {
        return !!new ActiveXObject("ShockwaveFlash.ShockwaveFlash");
      } catch (e) {
        return !!navigator.plugins && !!navigator.plugins["Shockwave Flash"];
      }
    })(),
    IE_userData: (function() {
      try {
        return !!document.createElement("div").addBehavior;
      } catch (e) {
        return false;
      }
    })(),
    ActiveX_FSO: (function() {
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
  this.message = code + (path ? ": " + path : "");
}
function FSDriver() {
  this.readOnly = false;
}
FSDriver.prototype.init = function(cb) {
  cb(null);
};
FSDriver.prototype.stat = function(path, cb) {
  cb(new VfsError("ENOSYS", path));
};
FSDriver.prototype.readdir = function(path, cb) {
  cb(new VfsError("ENOSYS", path));
};
FSDriver.prototype.read = function(path, cb) {
  cb(new VfsError("ENOSYS", path));
};
FSDriver.prototype.write = function(path, data, meta, cb) {
  cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path));
};
FSDriver.prototype.mkdir = function(path, cb) {
  cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path));
};
FSDriver.prototype.remove = function(path, cb) {
  cb(new VfsError(this.readOnly ? "EROFS" : "ENOSYS", path));
};
FSDriver.prototype.rename = null;
function vfsDefer(cb) {
  return function(err, res) {
    setTimeout(function() {
      cb(err, res);
    }, 0);
  };
}
function vfsNow() {
  return Date.now ? Date.now() : +/* @__PURE__ */ new Date();
}
function vfsBasename(path) {
  var p = String(path || "/");
  if (p === "/") return "";
  return p.slice(p.lastIndexOf("/") + 1);
}
function vfsParent(path) {
  var p = String(path || "/");
  return p.slice(0, p.lastIndexOf("/")) || "/";
}
function vfsNormalize(path) {
  var out = [];
  var parts = String(path || "/").split("/");
  var i, part;
  for (i = 0; i < parts.length; i++) {
    part = parts[i];
    if (part === "..") out.pop();
    else if (part !== "" && part !== ".") out.push(part);
  }
  return "/" + out.join("/");
}
function vfsJoin(base, name) {
  return vfsNormalize((base === "/" ? "" : base) + "/" + name);
}
function vfsFileInfo(type, kind, size, meta, created, modified) {
  var now = vfsNow();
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
    var arr = [];
    var i;
    for (i = 0; i < value.length; i++) arr.push(vfsClone(value[i]));
    return arr;
  }
  if (typeof value === "object") {
    var copy = {};
    var key;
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
  var root = { type: "dir", created: vfsNow(), modified: vfsNow(), meta: {}, children: {} };
  function getNode(path) {
    var p = vfsNormalize(path);
    var parts = p === "/" ? [] : p.slice(1).split("/");
    var node = root;
    var i;
    for (i = 0; i < parts.length; i++) {
      if (!node || node.type !== "dir" || !node.children || !Object.prototype.hasOwnProperty.call(node.children, parts[i])) return null;
      node = node.children[parts[i]];
    }
    return node;
  }
  function getParent(path) {
    var p = vfsNormalize(path);
    if (p === "/") return { parent: null, name: "" };
    var name = vfsBasename(p);
    return { parent: getNode(vfsParent(p)), name, path: p };
  }
  var driver = new FSDriver();
  driver.readOnly = false;
  driver.init = function(cb) {
    cb(null);
  };
  driver.stat = function(path, cb) {
    var node = getNode(path);
    if (!node) return vfsFail("ENOENT", path, cb);
    cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
  };
  driver.readdir = function(path, cb) {
    var node = getNode(path);
    if (!node) return vfsFail("ENOENT", path, cb);
    if (node.type !== "dir") return vfsFail("ENOTDIR", path, cb);
    var names = [];
    var key;
    for (key in node.children) if (Object.prototype.hasOwnProperty.call(node.children, key)) names.push(key);
    cb(null, names);
  };
  driver.read = function(path, cb) {
    var node = getNode(path);
    if (!node) return vfsFail("ENOENT", path, cb);
    if (node.type === "dir") return vfsFail("EISDIR", path, cb);
    cb(null, vfsClone(node.data));
  };
  driver.write = function(path, data, meta, cb) {
    var p = vfsNormalize(path);
    var info = getParent(p);
    if (!info.parent || info.parent.type !== "dir") return vfsFail("ENOENT", p, cb);
    var existing = info.parent.children[info.name];
    if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
    var now = vfsNow();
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
  driver.mkdir = function(path, cb) {
    var p = vfsNormalize(path);
    if (p === "/") return cb(null);
    var info = getParent(p);
    if (!info.parent || info.parent.type !== "dir") return vfsFail("ENOENT", p, cb);
    var existing = info.parent.children[info.name];
    if (existing) return vfsFail("EEXIST", p, cb);
    var now = vfsNow();
    info.parent.children[info.name] = { type: "dir", kind: "dir", meta: {}, created: now, modified: now, children: {} };
    info.parent.modified = now;
    cb(null);
  };
  driver.remove = function(path, cb) {
    var p = vfsNormalize(path);
    if (p === "/") return vfsFail("EPERM", p, cb);
    var info = getParent(p);
    if (!info.parent || info.parent.type !== "dir" || !Object.prototype.hasOwnProperty.call(info.parent.children, info.name))
      return vfsFail("ENOENT", p, cb);
    var node = info.parent.children[info.name];
    if (node.type === "dir") {
      var key;
      for (key in node.children) if (Object.prototype.hasOwnProperty.call(node.children, key)) return vfsFail("ENOTEMPTY", p, cb);
    }
    delete info.parent.children[info.name];
    info.parent.modified = vfsNow();
    cb(null);
  };
  driver.rename = function(oldPath, newPath, cb) {
    var oldP = vfsNormalize(oldPath);
    var newP = vfsNormalize(newPath);
    var src = getParent(oldP);
    var dest = getParent(newP);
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
  var SUFFIX = ".app";
  function appFileName(app) {
    var id = app && (app.id || app.title) ? String(app.id || app.title) : "app";
    return id + SUFFIX;
  }
  function find(path) {
    var apps = typeof getApps === "function" ? getApps() : {};
    var key, app;
    for (key in apps) {
      if (!Object.prototype.hasOwnProperty.call(apps, key)) continue;
      app = apps[key];
      if (app && "/" + appFileName(app) === path) return app;
    }
    return null;
  }
  function readOnly(path, cb) {
    vfsFail("EROFS", path, cb);
  }
  var driver = new FSDriver();
  driver.readOnly = true;
  driver.init = function(cb) {
    cb(null);
  };
  driver.stat = function(path, cb) {
    var p = vfsNormalize(path);
    if (p === "/") return cb(null, vfsFileInfo("dir", "dir", 0, {}));
    var app = find(p);
    if (!app) return vfsFail("ENOENT", p, cb);
    cb(null, vfsFileInfo("file", "app", vfsSize(app), { id: app.id, name: app.title || app.id, title: app.title || app.id, displayName: app.title || app.id, iconUrl: app.iconUrl || "", iconPixelated: !!app.iconPixelated }));
  };
  driver.readdir = function(path, cb) {
    var p = vfsNormalize(path);
    if (p !== "/") return vfsFail(find(p) ? "ENOTDIR" : "ENOENT", p, cb);
    var apps = typeof getApps === "function" ? getApps() : {};
    var names = [];
    var key, app;
    for (key in apps) {
      if (!Object.prototype.hasOwnProperty.call(apps, key)) continue;
      app = apps[key];
      if (app) names.push(appFileName(app));
    }
    cb(null, names);
  };
  driver.read = function(path, cb) {
    var p = vfsNormalize(path);
    var app = find(p);
    if (!app) return vfsFail("ENOENT", p, cb);
    cb(null, app);
  };
  driver.write = function(path, data, meta, cb) {
    readOnly(path, cb);
  };
  driver.mkdir = function(path, cb) {
    readOnly(path, cb);
  };
  driver.remove = function(path, cb) {
    readOnly(path, cb);
  };
  driver.rename = null;
  return driver;
}
function createLocalStorageDriver(prefix) {
  var base = String(prefix || "vfs:");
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
    var store = storage();
    if (!store) return null;
    var raw = store.getItem(key(path));
    if (raw === null || typeof raw === "undefined") return null;
    try {
      return JSON.parse(raw);
    } catch (ex) {
      return null;
    }
  }
  function save(path, node, cb) {
    var store = storage();
    if (!store) return vfsFail("ENOSPC", path, cb);
    try {
      store.setItem(key(path), JSON.stringify(node));
    } catch (ex) {
      return vfsFail("ENOSPC", path, cb);
    }
    cb(null);
  }
  function ensureRoot(cb) {
    var root = load("/");
    if (root && root.type === "dir") return cb(null);
    save("/", { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() }, cb);
  }
  function listChildren(path) {
    var store = storage();
    var names = [];
    var p = vfsNormalize(path);
    var prefixKey = base + (p === "/" ? "/" : p + "/");
    var i, k, rest, name, slash;
    if (!store) return names;
    for (i = 0; i < store.length; i++) {
      k = store.key(i);
      if (!k || k.indexOf(prefixKey) !== 0) continue;
      rest = k.slice(prefixKey.length);
      if (!rest) continue;
      slash = rest.indexOf("/");
      name = slash === -1 ? rest : rest.slice(0, slash);
      if (name && names.indexOf(name) === -1) names.push(name);
    }
    return names;
  }
  var driver = new FSDriver();
  driver.readOnly = false;
  driver.init = function(cb) {
    ensureRoot(cb);
  };
  driver.stat = function(path, cb) {
    var p = vfsNormalize(path);
    var node = load(p);
    if (!node) return vfsFail("ENOENT", p, cb);
    cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
  };
  driver.readdir = function(path, cb) {
    var p = vfsNormalize(path);
    var node = load(p);
    if (!node) return vfsFail("ENOENT", p, cb);
    if (node.type !== "dir") return vfsFail("ENOTDIR", p, cb);
    cb(null, listChildren(p));
  };
  driver.read = function(path, cb) {
    var p = vfsNormalize(path);
    var node = load(p);
    if (!node) return vfsFail("ENOENT", p, cb);
    if (node.type === "dir") return vfsFail("EISDIR", p, cb);
    cb(null, vfsClone(node.data));
  };
  driver.write = function(path, data, meta, cb) {
    var p = vfsNormalize(path);
    var parent = load(vfsParent(p));
    if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
    var existing = load(p);
    if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
    var now = vfsNow();
    save(p, { type: "file", kind: meta && meta.kind || existing && existing.kind || "file", data: vfsClone(data), meta: meta || existing && existing.meta || {}, created: existing && existing.created ? existing.created : now, modified: now }, cb);
  };
  driver.mkdir = function(path, cb) {
    var p = vfsNormalize(path);
    if (p === "/") return ensureRoot(cb);
    var parent = load(vfsParent(p));
    if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
    if (load(p)) return vfsFail("EEXIST", p, cb);
    var now = vfsNow();
    save(p, { type: "dir", kind: "dir", meta: {}, created: now, modified: now }, cb);
  };
  driver.remove = function(path, cb) {
    var p = vfsNormalize(path);
    if (p === "/") return vfsFail("EPERM", p, cb);
    var node = load(p);
    var store = storage();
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
  var db = null;
  var storageBucket = null;
  var opening = false;
  var pending = [];
  var activeTransactions = [];
  var DB_NAME = String(dbName || "VulpOS_FS");
  var STORE_NAME = String(storeName || "nodes");
  var persistent = !!(options && options.persistent);
  function finishOpen(err) {
    opening = false;
    var callbacks = pending;
    pending = [];
    var i;
    for (i = 0; i < callbacks.length; i++) callbacks[i](err || null, err ? void 0 : db);
  }
  function openWith(factory, cb) {
    var idb = factory || window.indexedDB || window.webkitIndexedDB || window.mozIndexedDB || window.msIndexedDB;
    if (!idb) return cb(new VfsError("ENOSYS", "/"));
    var req;
    try {
      req = idb.open(DB_NAME, 1);
    } catch (ex) {
      return cb(new VfsError("ENOSYS", "/"));
    }
    req.onupgradeneeded = function(event2) {
      var database = req.result || event2 && event2.target && event2.target.result;
      if (database && !database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME);
    };
    req.onsuccess = function() {
      db = req.result;
      cb(null, db);
    };
    req.onerror = function() {
      cb(new VfsError("EIO", "/"));
    };
  }
  function openNormal(cb) {
    if (typeof navigator !== "undefined" && navigator.storage && typeof navigator.storage.persist === "function") {
      try {
        var request = navigator.storage.persist();
        if (request && typeof request.then === "function") request.then(function() {
        }, function() {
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
        navigator.storageBuckets.open(DB_NAME, { persisted: true, durability: "strict" }).then(function(bucket) {
          storageBucket = bucket;
          if (bucket && bucket.indexedDB) openWith(bucket.indexedDB, finishOpen);
          else openNormal(finishOpen);
        }, function() {
          openNormal(finishOpen);
        });
        return;
      } catch (ex) {
      }
    }
    openNormal(finishOpen);
  }
  function withStore(mode, cb, fn) {
    openDb(function(err, database) {
      if (err) return cb(err);
      var tx, store;
      try {
        tx = database.transaction([STORE_NAME], mode);
        store = tx.objectStore(STORE_NAME);
      } catch (ex) {
        return cb(new VfsError("EIO", "/"));
      }
      activeTransactions.push(tx);
      function release() {
        var index = activeTransactions.indexOf(tx);
        if (index !== -1) activeTransactions.splice(index, 1);
      }
      tx.oncomplete = release;
      tx.onabort = release;
      fn(store, tx);
    });
  }
  function get(store, path, cb) {
    var req = store.get(vfsNormalize(path));
    req.onsuccess = function() {
      cb(null, req.result || null);
    };
    req.onerror = function() {
      cb(new VfsError("EIO", path));
    };
  }
  function put(store, path, value, cb) {
    var req = store.put(value, vfsNormalize(path));
    req.onsuccess = function() {
      cb(null);
    };
    req.onerror = function() {
      cb(new VfsError("EIO", path));
    };
  }
  function del(store, path, cb) {
    var req = store["delete"](vfsNormalize(path));
    req.onsuccess = function() {
      cb(null);
    };
    req.onerror = function() {
      cb(new VfsError("EIO", path));
    };
  }
  function allKeys(store, cb) {
    var keys = [];
    if (store.getAllKeys) {
      var req = store.getAllKeys();
      req.onsuccess = function() {
        cb(null, req.result || []);
      };
      req.onerror = function() {
        cb(new VfsError("EIO", "/"));
      };
      return;
    }
    var cursorReq = store.openCursor();
    cursorReq.onsuccess = function(event2) {
      var cursor = event2 && event2.target ? event2.target.result : cursorReq.result;
      if (cursor) {
        keys.push(cursor.key);
        cursor["continue"]();
        return;
      }
      cb(null, keys);
    };
    cursorReq.onerror = function() {
      cb(new VfsError("EIO", "/"));
    };
  }
  function ensureRoot(cb) {
    withStore("readwrite", cb, function(store) {
      get(store, "/", function(err, node) {
        if (err) return cb(err);
        if (node && node.type === "dir") return cb(null);
        put(store, "/", { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() }, cb);
      });
    });
  }
  function listChildren(path, cb) {
    withStore("readonly", cb, function(store) {
      allKeys(store, function(err, keys) {
        if (err) return cb(err);
        var names = [];
        var p = vfsNormalize(path);
        var prefix = p === "/" ? "/" : p + "/";
        var i, k, rest, name, slash;
        for (i = 0; i < keys.length; i++) {
          k = String(keys[i]);
          if (k.indexOf(prefix) !== 0) continue;
          rest = k.slice(prefix.length);
          if (!rest) continue;
          slash = rest.indexOf("/");
          name = slash === -1 ? rest : rest.slice(0, slash);
          if (name && names.indexOf(name) === -1) names.push(name);
        }
        cb(null, names);
      });
    });
  }
  var driver = new FSDriver();
  driver.readOnly = false;
  driver.init = function(cb) {
    ensureRoot(cb);
  };
  driver.stat = function(path, cb) {
    var p = vfsNormalize(path);
    withStore("readonly", cb, function(store) {
      get(store, p, function(err, node) {
        if (err) return cb(err);
        if (!node) return vfsFail("ENOENT", p, cb);
        cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
      });
    });
  };
  driver.readdir = function(path, cb) {
    var p = vfsNormalize(path);
    withStore("readonly", cb, function(store) {
      get(store, p, function(err, node) {
        if (err) return cb(err);
        if (!node) return vfsFail("ENOENT", p, cb);
        if (node.type !== "dir") return vfsFail("ENOTDIR", p, cb);
        listChildren(p, cb);
      });
    });
  };
  driver.read = function(path, cb) {
    var p = vfsNormalize(path);
    withStore("readonly", cb, function(store) {
      get(store, p, function(err, node) {
        if (err) return cb(err);
        if (!node) return vfsFail("ENOENT", p, cb);
        if (node.type === "dir") return vfsFail("EISDIR", p, cb);
        cb(null, vfsClone(node.data));
      });
    });
  };
  driver.write = function(path, data, meta, cb) {
    var p = vfsNormalize(path);
    withStore("readwrite", cb, function(store) {
      get(store, vfsParent(p), function(err, parent) {
        if (err) return cb(err);
        if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
        get(store, p, function(err2, existing) {
          if (err2) return cb(err2);
          if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
          var now = vfsNow();
          put(store, p, { type: "file", kind: meta && meta.kind || existing && existing.kind || "file", data: vfsClone(data), meta: meta || existing && existing.meta || {}, created: existing && existing.created ? existing.created : now, modified: now }, cb);
        });
      });
    });
  };
  driver.mkdir = function(path, cb) {
    var p = vfsNormalize(path);
    if (p === "/") return ensureRoot(cb);
    withStore("readwrite", cb, function(store) {
      get(store, vfsParent(p), function(err, parent) {
        if (err) return cb(err);
        if (!parent || parent.type !== "dir") return vfsFail("ENOENT", p, cb);
        get(store, p, function(err2, existing) {
          if (err2) return cb(err2);
          if (existing) return vfsFail("EEXIST", p, cb);
          var now = vfsNow();
          put(store, p, { type: "dir", kind: "dir", meta: {}, created: now, modified: now }, cb);
        });
      });
    });
  };
  driver.remove = function(path, cb) {
    var p = vfsNormalize(path);
    if (p === "/") return vfsFail("EPERM", p, cb);
    withStore("readwrite", cb, function(store) {
      get(store, p, function(err, node) {
        if (err) return cb(err);
        if (!node) return vfsFail("ENOENT", p, cb);
        if (node.type !== "dir") return del(store, p, cb);
        allKeys(store, function(err2, keys) {
          if (err2) return cb(err2);
          var prefix = p === "/" ? "/" : p + "/";
          var i, key;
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
  var fileName = String(name || "vfs.json");
  function readState(cb) {
    if (!omni || !omni.webkitFs) return cb(new VfsError("ENOSYS", "/"));
    omni.readFromChromeLegacyFS(fileName).then(function(result) {
      try {
        cb(null, JSON.parse(String(result || "")));
      } catch (ex) {
        cb(null, { "/": { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() } });
      }
    }, function() {
      cb(null, { "/": { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() } });
    });
  }
  function writeState(state, cb) {
    if (!omni || !omni.webkitFs) return cb(new VfsError("ENOSYS", "/"));
    omni.writeToChromeLegacyFS(fileName, JSON.stringify(state)).then(function() {
      cb(null);
    }, function() {
      cb(new VfsError("EIO", "/"));
    });
  }
  function listChildren(state, path) {
    var names = [];
    var p = vfsNormalize(path);
    var prefix = p === "/" ? "/" : p + "/";
    var key, rest, name2, slash;
    for (key in state) {
      if (!Object.prototype.hasOwnProperty.call(state, key)) continue;
      if (key.indexOf(prefix) !== 0) continue;
      rest = key.slice(prefix.length);
      if (!rest) continue;
      slash = rest.indexOf("/");
      name2 = slash === -1 ? rest : rest.slice(0, slash);
      if (name2 && names.indexOf(name2) === -1) names.push(name2);
    }
    return names;
  }
  var driver = new FSDriver();
  driver.readOnly = false;
  driver.init = function(cb) {
    if (!omni) return cb(new VfsError("ENOSYS", "/"));
    omni.init("WebKitFS", function(err) {
      if (err) return cb(err);
      readState(function(err2, state) {
        if (err2) return cb(err2);
        if (!state["/"]) state["/"] = { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() };
        writeState(state, cb);
      });
    });
  };
  driver.stat = function(path, cb) {
    readState(function(err, state) {
      var p = vfsNormalize(path);
      var node = state[p];
      if (err) return cb(err);
      if (!node) return vfsFail("ENOENT", p, cb);
      cb(null, vfsFileInfo(node.type, node.kind, node.type === "dir" ? 0 : vfsSize(node.data), node.meta, node.created, node.modified));
    });
  };
  driver.readdir = function(path, cb) {
    readState(function(err, state) {
      var p = vfsNormalize(path);
      var node = state[p];
      if (err) return cb(err);
      if (!node) return vfsFail("ENOENT", p, cb);
      if (node.type !== "dir") return vfsFail("ENOTDIR", p, cb);
      cb(null, listChildren(state, p));
    });
  };
  driver.read = function(path, cb) {
    readState(function(err, state) {
      var p = vfsNormalize(path);
      var node = state[p];
      if (err) return cb(err);
      if (!node) return vfsFail("ENOENT", p, cb);
      if (node.type === "dir") return vfsFail("EISDIR", p, cb);
      cb(null, vfsClone(node.data));
    });
  };
  driver.write = function(path, data, meta, cb) {
    readState(function(err, state) {
      var p = vfsNormalize(path);
      if (err) return cb(err);
      if (!state[vfsParent(p)] || state[vfsParent(p)].type !== "dir") return vfsFail("ENOENT", p, cb);
      var existing = state[p];
      if (existing && existing.type === "dir") return vfsFail("EISDIR", p, cb);
      var now = vfsNow();
      state[p] = { type: "file", kind: meta && meta.kind || existing && existing.kind || "file", data: vfsClone(data), meta: meta || existing && existing.meta || {}, created: existing && existing.created ? existing.created : now, modified: now };
      writeState(state, cb);
    });
  };
  driver.mkdir = function(path, cb) {
    readState(function(err, state) {
      var p = vfsNormalize(path);
      if (err) return cb(err);
      if (p === "/") {
        if (!state["/"]) state["/"] = { type: "dir", kind: "dir", meta: {}, created: vfsNow(), modified: vfsNow() };
        return writeState(state, cb);
      }
      if (!state[vfsParent(p)] || state[vfsParent(p)].type !== "dir") return vfsFail("ENOENT", p, cb);
      if (state[p]) return vfsFail("EEXIST", p, cb);
      var now = vfsNow();
      state[p] = { type: "dir", kind: "dir", meta: {}, created: now, modified: now };
      writeState(state, cb);
    });
  };
  driver.remove = function(path, cb) {
    readState(function(err, state) {
      var p = vfsNormalize(path);
      if (err) return cb(err);
      if (p === "/") return vfsFail("EPERM", p, cb);
      var node = state[p];
      if (!node) return vfsFail("ENOENT", p, cb);
      if (node.type === "dir" && listChildren(state, p).length) return vfsFail("ENOTEMPTY", p, cb);
      delete state[p];
      writeState(state, cb);
    });
  };
  driver.rename = null;
  return driver;
}
function OmniFS() {
  this.webkitSize = 5 * 1024 * 1024;
  this.webkitFs = null;
  this.apis = [];
  this.mounts = {};
  this.watchers = {};
}
OmniFS.prototype.normalize = function(path) {
  return vfsNormalize(path);
};
OmniFS.prototype._emit = function(path, type) {
  var p = this.normalize(path);
  var list = this.watchers[p];
  var evt = { type: type || "change", path: p };
  var i;
  if (!list) return;
  for (i = 0; i < list.length; i++) {
    try {
      list[i](evt);
    } catch (ex) {
    }
  }
};
OmniFS.prototype._notify = function(path, type) {
  this._emit(path, type);
};
OmniFS.prototype.watch = function(path, fn) {
  var p = this.normalize(path);
  if (typeof fn !== "function") return;
  if (!this.watchers[p]) this.watchers[p] = [];
  this.watchers[p].push(fn);
};
OmniFS.prototype.unwatch = function(path, fn) {
  var p = this.normalize(path);
  var list = this.watchers[p];
  var next = [];
  var i;
  if (!list) return;
  if (!fn) {
    delete this.watchers[p];
    return;
  }
  for (i = 0; i < list.length; i++) if (list[i] !== fn) next.push(list[i]);
  if (next.length) this.watchers[p] = next;
  else delete this.watchers[p];
};
OmniFS.prototype.init = function(api, cb) {
  var self2 = this;
  var callback = typeof cb === "function" ? cb : function() {
  };
  if (typeof api === "function") {
    callback = api;
    api = "WebKitFS";
  }
  if (!api) api = "WebKitFS";
  if (this.apis.indexOf(api) !== -1) {
    vfsDefer(callback)(null);
    return typeof Promise !== "undefined" ? Promise.resolve() : { then: function(ok) {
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
          self2.apis.push(api);
          reject("webkitRequestFileSystem not supported here.");
          return;
        }
        window.webkitRequestFileSystem(window.PERSISTENT, self2.webkitSize, function(fs) {
          self2.webkitFs = fs;
          self2.apis.push(api);
          resolve(fs);
        }, function(err) {
          reject(err);
        });
        return;
      default:
        self2.apis.push(api);
        resolve(null);
        return;
    }
  }
  if (typeof Promise !== "undefined") {
    var promise = new Promise(function(resolve, reject) {
      run(resolve, reject);
    });
    promise.then(function(v2) {
      callback(null, v2);
    }, function(e) {
      callback(e);
    });
    return promise;
  }
  run(function(v2) {
    vfsDefer(callback)(null, v2);
  }, function(e) {
    vfsDefer(callback)(e);
  });
  return { then: function() {
    return this;
  }, "catch": function() {
    return this;
  } };
};
OmniFS.prototype.writeToChromeLegacyFS = function(fileName, textData) {
  var self2 = this;
  return new Promise(function(resolve, reject) {
    if (!self2.webkitFs) return reject("webkitRequestFileSystem not initialized.");
    self2.webkitFs.root.getFile(fileName, { create: true }, function(fileEntry) {
      fileEntry.createWriter(function(fileWriter) {
        fileWriter.onwriteend = function() {
          resolve("Saved via Chrome Legacy FS to" + fileEntry.toURL());
        };
        fileWriter.onerror = reject;
        var blob = new Blob([textData], { type: "text/plain" });
        fileWriter.write(blob);
      }, reject);
    }, reject);
  });
};
OmniFS.prototype.readFromChromeLegacyFS = function(fileName) {
  var self2 = this;
  return new Promise(function(resolve, reject) {
    if (!self2.webkitFs) return reject("webkitRequestFileSystem not initialized.");
    self2.webkitFs.root.getFile(fileName, { create: false }, function(fileEntry) {
      fileEntry.file(function(file) {
        var reader = new FileReader();
        reader.onloadend = function() {
          resolve(this.result);
        };
        reader.onerror = reject;
        reader.readAsText(file);
      }, reject);
    }, reject);
  });
};
OmniFS.prototype.prototypewriteToOPFS = function(fileName, content) {
  return new Promise(function(resolve, reject) {
    if (!navigator.storage || typeof navigator.storage.getDirectory !== "function") {
      return reject(new Error("OPFS wordt niet ondersteund door deze browser."));
    }
    navigator.storage.getDirectory().then(function(root) {
      return root.getFileHandle(fileName, { create: true });
    }).then(function(fileHandle) {
      var currentWritable;
      return fileHandle.createWritable().then(function(writable) {
        currentWritable = writable;
        return writable.write(content);
      }).then(function() {
        return currentWritable.close();
      });
    }).then(function() {
      resolve("Data veilig opgeslagen in OPFS sandbox!");
    })["catch"](function(error) {
      reject(error);
    });
  });
};
OmniFS.prototype.resolve = function(path) {
  var p = this.normalize(path);
  var hops, at, mount, rest;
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
};
OmniFS.prototype.mount = function(point, driver, cb) {
  var self2 = this;
  var p = this.normalize(point);
  var callback = typeof cb === "function" ? cb : function() {
  };
  if (!driver || typeof driver.init !== "function") return vfsDefer(callback)(new VfsError("EINVAL", p));
  driver.init(vfsDefer(function(err) {
    if (!err) self2.mounts[p] = { driver };
    callback(err || null);
  }));
};
OmniFS.prototype.bind = function(source, target, cb) {
  var callback = typeof cb === "function" ? cb : function() {
  };
  this.mounts[this.normalize(target)] = { source: this.normalize(source) };
  vfsDefer(callback)(null);
};
OmniFS.prototype._withResolved = function(path, cb, fn) {
  var resolved = this.resolve(path);
  if (resolved.err) return vfsDefer(cb)(resolved.err);
  fn(resolved);
};
OmniFS.prototype.stat = function(path, cb) {
  var self2 = this;
  var p = this.normalize(path);
  this._withResolved(p, cb, function(resolved) {
    resolved.driver.stat(resolved.path, vfsDefer(function(err, info) {
      if (!err) return cb(null, info);
      if (err.code === "ENOENT" && self2._isMountPoint(p)) return cb(null, vfsFileInfo("dir", "dir", 0, {}));
      cb(err);
    }));
  });
};
OmniFS.prototype._isMountPoint = function(path) {
  var p = this.normalize(path);
  var point;
  for (point in this.mounts) {
    if (!Object.prototype.hasOwnProperty.call(this.mounts, point)) continue;
    if (point === p) return true;
  }
  return false;
};
OmniFS.prototype._hasMountedChild = function(path) {
  var p = this.normalize(path);
  var point;
  for (point in this.mounts) {
    if (!Object.prototype.hasOwnProperty.call(this.mounts, point)) continue;
    if (point !== "/" && vfsParent(point) === p) return true;
  }
  return false;
};
OmniFS.prototype.readdir = function(path, cb) {
  var self2 = this;
  var p = this.normalize(path);
  var resolved = this.resolve(p);
  function merge(err, names) {
    var out = err ? [] : names.slice();
    var point, name, i, found;
    if (err && !(err.code === "ENOENT" && self2._hasMountedChild(p))) return cb(err);
    for (point in self2.mounts) {
      if (!Object.prototype.hasOwnProperty.call(self2.mounts, point)) continue;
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
};
OmniFS.prototype.read = function(path, cb) {
  this._withResolved(path, cb, function(resolved) {
    resolved.driver.read(resolved.path, vfsDefer(cb));
  });
};
OmniFS.prototype.write = function(path, data, meta, cb) {
  var self2 = this;
  var p = this.normalize(path);
  var callback = typeof cb === "function" ? cb : typeof meta === "function" ? meta : function() {
  };
  var m = typeof meta === "function" ? {} : meta || {};
  this._withResolved(p, callback, function(resolved) {
    resolved.driver.write(resolved.path, data, m, vfsDefer(function(err, res) {
      if (!err) self2._notify(p, "write");
      callback(err, res);
    }));
  });
};
OmniFS.prototype.mkdir = function(path, cb) {
  var self2 = this;
  var p = this.normalize(path);
  var callback = typeof cb === "function" ? cb : function() {
  };
  this._withResolved(p, callback, function(resolved) {
    resolved.driver.mkdir(resolved.path, vfsDefer(function(err, res) {
      if (!err) self2._notify(p, "mkdir");
      callback(err, res);
    }));
  });
};
OmniFS.prototype.remove = function(path, cb) {
  var self2 = this;
  var p = this.normalize(path);
  var callback = typeof cb === "function" ? cb : function() {
  };
  if (this._isMountPoint(p)) return vfsDefer(callback)(new VfsError("EBUSY", p));
  if (this._hasMountedChild(p)) return vfsDefer(callback)(new VfsError("EBUSY", p));
  this._withResolved(p, callback, function(resolved) {
    resolved.driver.remove(resolved.path, vfsDefer(function(err, res) {
      if (!err) self2._notify(p, "remove");
      callback(err, res);
    }));
  });
};
OmniFS.prototype.rename = function(oldPath, newPath, cb) {
  var self2 = this;
  var src = this.normalize(oldPath);
  var dest = this.normalize(newPath);
  var callback = typeof cb === "function" ? cb : function() {
  };
  if (this._isMountPoint(src) || this._isMountPoint(dest)) return vfsDefer(callback)(new VfsError("EBUSY", this._isMountPoint(src) ? src : dest));
  var rs = this.resolve(src);
  var rd = this.resolve(dest);
  if (rs.err) return vfsDefer(callback)(rs.err);
  if (rd.err) return vfsDefer(callback)(rd.err);
  if (rs.driver === rd.driver && typeof rs.driver.rename === "function") {
    return rs.driver.rename(rs.path, rd.path, vfsDefer(function(err, res) {
      if (!err) {
        self2._notify(src, "rename");
        self2._notify(dest, "rename");
      }
      callback(err, res);
    }));
  }
  this.copy(src, dest, function(err) {
    if (err) return callback(err);
    self2.rm(src, function(err2) {
      if (err2) return callback(err2);
      self2._notify(src, "rename");
      self2._notify(dest, "rename");
      callback(null);
    });
  });
};
OmniFS.prototype.exists = function(path, cb) {
  var callback = typeof cb === "function" ? cb : function() {
  };
  this.stat(path, function(err) {
    if (!err) return callback(null, true);
    if (err && err.code === "ENOENT") return callback(null, false);
    callback(err);
  });
};
OmniFS.prototype.mkdirp = function(path, cb) {
  var self2 = this;
  var p = this.normalize(path);
  var callback = typeof cb === "function" ? cb : function() {
  };
  if (p === "/") return vfsDefer(callback)(null);
  this.stat(p, function(err, info) {
    if (!err) return info && info.type === "dir" ? callback(null) : callback(new VfsError("ENOTDIR", p));
    if (err.code !== "ENOENT") return callback(err);
    self2.mkdirp(vfsParent(p), function(err2) {
      if (err2) return callback(err2);
      self2.mkdir(p, function(err3) {
        if (!err3 || err3.code === "EEXIST") return callback(null);
        callback(err3);
      });
    });
  });
};
OmniFS.prototype.copy = function(src, dest, cb) {
  var self2 = this;
  var source = this.normalize(src);
  var target = this.normalize(dest);
  var callback = typeof cb === "function" ? cb : function() {
  };
  this.stat(source, function(err, info) {
    if (err) return callback(err);
    if (!info) return callback(new VfsError("ENOENT", source));
    if (info.type === "dir") {
      self2.mkdir(target, function(err2) {
        if (err2 && err2.code !== "EEXIST") return callback(err2);
        self2.readdir(source, function(err3, names) {
          var i = 0;
          if (err3) return callback(err3);
          function next() {
            if (i >= names.length) return callback(null);
            var name = names[i++];
            self2.copy(vfsJoin(source, name), vfsJoin(target, name), function(err4) {
              if (err4) return callback(err4);
              next();
            });
          }
          next();
        });
      });
      return;
    }
    self2.read(source, function(err2, data) {
      if (err2) return callback(err2);
      self2.write(target, data, info.meta || {}, callback);
    });
  });
};
OmniFS.prototype.move = function(src, dest, cb) {
  this.rename(src, dest, cb);
};
OmniFS.prototype.rm = function(path, cb) {
  var self2 = this;
  var p = this.normalize(path);
  var callback = typeof cb === "function" ? cb : function() {
  };
  this.stat(p, function(err, info) {
    if (err) return callback(err);
    if (!info || info.type !== "dir") return self2.remove(p, callback);
    self2.readdir(p, function(err2, names) {
      var i = 0;
      if (err2) return callback(err2);
      function next() {
        if (i >= names.length) return self2.remove(p, callback);
        var name = names[i++];
        self2.rm(vfsJoin(p, name), function(err3) {
          if (err3) return callback(err3);
          next();
        });
      }
      next();
    });
  });
};
var isBlink = "chrome" in window;
var isIE = typeof window !== "undefined" && typeof document !== "undefined" && !!window.MSInputMethodContext && document.documentMode === 11;
var transitionEndEvent = "transition" in document.documentElement.style ? "transitionend" : "webkitTransition" in document.documentElement.style ? "webkitTransitionEnd" : "transitionend";
var capabilities = {
  supportsTransitions: true,
  supportsTransform: true,
  supportsPointer: typeof window !== "undefined" && "PointerEvent" in window && !("MSPointerEvent" in window)
};
(function() {
  var style = document.createElement("div").style;
  capabilities.supportsTransitions = "transition" in style || "WebkitTransition" in style || "MozTransition" in style || "OTransition" in style || "msTransition" in style;
  capabilities.supportsTransform = "transform" in style || "webkitTransform" in style || "msTransform" in style || "mozTransform" in style || "OTransform" in style;
})();
function VfsError(code, path) {
  this.code = code;
  this.path = path;
  this.message = code + (path ? ": " + path : "");
}
var fileItemCounter = 0;
function Helpers() {
}
Helpers.loadScript = function(url, callback) {
  var script = document.createElement("script");
  script.src = url;
  script.onload = callback;
  document.head.appendChild(script);
};
Helpers.cancelDomEvent = function(event2) {
  try {
    if (typeof event2.preventDefault === "function") event2.preventDefault();
    if (typeof event2.stopPropagation === "function") event2.stopPropagation();
    event2.returnValue = false;
    event2.cancelBubble = true;
    return false;
  } catch (ex) {
    console.warn("Failed co tancel dom evemnt.txt", ex);
  }
  return false;
};
Helpers.getFaviconUrl = function(url) {
  return "https://" + Helpers.getDomain(url) + "/favicon.ico";
};
Helpers.getDomain = function(url) {
  var regged = url.replace(/^[a-z]+:\/\/+/i, "").split("/")[0];
  return regged && regged.split("?")[0];
};
Helpers.getSiteName = function(url) {
  var domain = Helpers.getDomain(url), parts = domain && domain.split(".");
  var name = parts && (parts.length >= 2 ? parts[parts.length - 2] : parts[0]);
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : null;
};
Helpers.fetchHtmlString = function(url) {
  return fetch(url).then(function(res) {
    return res.text();
  });
};
Helpers.fetchAppHtml = function(url) {
  return Helpers.fetchHtmlString(url).then(function(html) {
    var parser = new DOMParser();
    var doc = parser.parseFromString(html, "text/html");
    var container = document.createElement("div");
    var head = doc.head || doc;
    if (head && head.querySelectorAll) {
      var styleNodes = head.querySelectorAll("style, link[rel='stylesheet']");
      for (var i = 0; i < styleNodes.length; i++) container.appendChild(styleNodes[i].cloneNode(true));
    }
    var tmp = document.createElement("div");
    if (doc && doc.body) tmp.innerHTML = doc.body.innerHTML;
    else tmp.innerHTML = html;
    while (tmp.firstChild) container.appendChild(tmp.firstChild);
    if (doc && doc.querySelectorAll) {
      var scriptNodes = doc.querySelectorAll("script");
      for (var s = 0; s < scriptNodes.length; s++) {
        var oldScript = scriptNodes[s];
        var newScript = document.createElement("script");
        if (oldScript.src) newScript.src = oldScript.src;
        else newScript.textContent = oldScript.textContent;
        container.appendChild(newScript);
      }
    }
    return container;
  });
};
Helpers.isElement = function(object) {
  return object && "nodeType" in object || false;
};
Helpers.getWindowChromeHeight = function(window2) {
  return window2.outerHeight - Helpers.getViewportHeight();
};
Helpers.translateElement = function(element, x, y) {
  Helpers.transformElement(element, { x, y });
};
Helpers.transformElement = function(element, t) {
  var transform = "";
  if (t.x && t.y) transform += "translate(" + Helpers.toPixels(t.x) + "," + Helpers.toPixels(t.y) + ")";
  else if (t.x && t.y && t.z) transform += "translate(" + Helpers.toPixels(t.x) + "," + Helpers.toPixels(t.y) + "," + Helpers.toPixels(t.z) + ")";
  else if (t.x) transform += "translateX(" + Helpers.toPixels(t.x) + ")";
  else if (t.y) transform += "translateY(" + Helpers.toPixels(t.y) + ")";
  else if (t.z) transform += "translateZ(" + Helpers.toPixels(t.z) + ")";
  if (t.skewX) transform += " skewX(" + Helpers.toDegrees(t.skewX) + ")";
  if (t.scaleX === 1) t.scaleX = void 0;
  if (t.scaleY === 1) t.scaleY = void 0;
  if (t.scaleX && t.scaleY) transform += "scale(" + t.scaleX + "," + t.scaleY + ")";
  else if (t.scaleX) transform += "scaleX(" + t.scaleX + ")";
  else if (t.scaleY) transform += "scaleY(" + t.scaleY + ")";
  if (t.rotate) transform += "rotate(" + Helpers.toDegrees(t.rotate) + ")";
  if (t.rotateX) transform += "rotateX(" + Helpers.toDegrees(t.rotateX) + ")";
  if (t.rotateY) transform += "rotateY(" + Helpers.toDegrees(t.rotateY) + ")";
  if (t.rotateZ) transform += "rotateZ(" + Helpers.toDegrees(t.rotateZ) + ")";
  if ("msTransform" in element.style) element.style.msTransform = transform;
  else element.style.transform = transform;
};
Helpers.insetElement = function(element, top, left, right, bottom) {
  if ("inset" in element.style)
    if (typeof left === "undefined") element.style.inset = Helpers.toPixels(top);
    else element.style.inset = Helpers.toPixels(top) + " " + Helpers.toPixels(right || 0) + " " + Helpers.toPixels(bottom || 0) + " " + Helpers.toPixels(left);
  else {
    if (typeof left === "undefined") left = top, right = top, bottom = top;
    element.style.top = Helpers.toPixels(top);
    element.style.left = Helpers.toPixels(left);
    if (typeof right !== "undefined") element.style.right = Helpers.toPixels(right);
    if (typeof bottom !== "undefined") element.style.bottom = Helpers.toPixels(bottom);
  }
};
Helpers.setClass = function(element, className, enabled) {
  var re = new RegExp("(^|\\s)" + className + "(\\s|$)");
  if (typeof enabled === "undefined") enabled = element.className.indexOf(className) === -1;
  if (enabled && !re.test(element.className)) element.className = (element.className + " " + className).replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
  if (!enabled) element.className = element.className.replace(re, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
  return element.className.indexOf(className) !== -1;
};
Helpers.getRect = function(element, index) {
  return index && element.getClientRects()[index] || element.getBoundingClientRect();
};
Helpers.getOverlay = function() {
  return document.getElementById("overlay");
};
Helpers.stringifyWindowOpenProperties = function(properties) {
  return JSON.stringify(properties).replace(/true/g, "yes").replace(/false/g, "no").replace(/:/g, "=").replace(/[}{"]/g, "");
};
Helpers.getViewBoxPosition = function() {
  return { x: window.screenLeft, y: window.screenTop };
};
Helpers.getViewportHeight = function() {
  var rect = WindowManager._windowRect;
  if (rect && rect.height) return rect.height;
  return window.innerHeight || document.documentElement && document.documentElement.clientHeight || document.body && document.body.clientHeight || 0;
};
Helpers.getViewportWidth = function() {
  var rect = WindowManager._windowRect;
  if (rect && rect.width) return rect.width;
  return window.innerWidth || document.documentElement && document.documentElement.clientWidth || document.body && document.body.clientWidth || 0;
};
Helpers.toPixels = function(value) {
  return Math.round(value || 0) + "px";
};
Helpers.toDegrees = function(value) {
  return Math.round(value) + "deg";
};
Helpers.pixelsToCentimeters = function(pixels) {
  return pixels * 2.54 / 96 * (window.devicePixelRatio || 1);
};
Helpers.fromPixels = function(text) {
  if (text !== null) try {
    return typeof text === "number" ? text : parseInt(text.replace("px", ""));
  } catch (ex) {
    console.warn("Failed to parse pixels:", ex);
  }
  return 0;
};
Helpers.flipElement = function(element, onToggled, thisArg) {
  var first = element.getBoundingClientRect();
  var previousTransition = element.style.transition;
  element.style.transition = "none";
  if (onToggled) onToggled.call(thisArg || element);
  var last = element.getBoundingClientRect();
  var dx = first.left - last.left;
  var dy = first.top - last.top;
  var scaleX = last.width ? first.width / last.width : 1;
  var scaleY = last.height ? first.height / last.height : 1;
  element.style.transformOrigin = "top left";
  element.style.translate = Helpers.toPixels(dx) + " " + Helpers.toPixels(dy);
  element.style.scale = scaleX + " " + scaleY;
  void element.offsetWidth;
  element.style.transition = previousTransition;
  element.classList.add("animating", "flipping");
  element._flipFrame = window.requestAnimationFrame(function() {
    element._flipFrame = 0;
    element.style.translate = "0px 0px";
    element.style.scale = "1";
  });
};
Helpers.clearFlip = function(element) {
  if (element._flipFrame) window.cancelAnimationFrame(element._flipFrame), element._flipFrame = 0;
  element.style.translate = "";
  element.style.scale = "";
  element.style.transformOrigin = "";
  element.classList.remove("flipping");
};
Helpers.animateElement = function(element, onToggled, onTransitionEnd, onEnd, thisArg, timeout, flip) {
  var boundContext = thisArg || element;
  var state = null;
  var callEnd = function(cancelled) {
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
  var previous = element._animationState;
  if (previous && previous.cancel) previous.cancel();
  state = element._animationState = { timer: 0, frame: 0, handler: null, active: true, flip: !!flip, cancel: function() {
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
    var animationHandler = function(event2) {
      if (onTransitionEnd) {
        if (typeof onTransitionEnd === "string") {
          if (event2.propertyName !== onTransitionEnd) return;
        } else if (!onTransitionEnd(event2.propertyName)) return;
      }
      element.removeEventListener(transitionEndEvent, animationHandler, false);
      clearTimeout(state.timer);
      callEnd();
    };
    state.handler = animationHandler;
    element.addEventListener(transitionEndEvent, animationHandler, false);
  }
  if (!flip || !capabilities.supportsTransitions) {
    state.frame = window.requestAnimationFrame(function() {
      state.frame = 0;
      if (onToggled) onToggled.call(boundContext);
    });
  }
};
Helpers.prototype.toggleClassAnimated = function(className, force, onTransitionEnd, onEnd, onToggled, timeout) {
  var self2 = this;
  var enabled = false;
  this.animate(function() {
    enabled = Helpers.setClass(self2.target, className, force);
    if (onToggled) onToggled.call(self2, enabled);
  }, onTransitionEnd, function() {
    if (onEnd) onEnd.call(self2, enabled);
  }, timeout);
};
Helpers.formatCamelCase = function(text) {
  if (!text) return "";
  var result = text.replace(/([A-Z])/g, " $1");
  return result.charAt(0).toUpperCase() + result.slice(1);
};
Helpers.dragOrigin = "lvos-" + Date.now() + "-" + Math.floor(Math.random() * 1e9);
Helpers.closestFolderContent = function(element) {
  while (element && element.nodeType === 1) {
    var html = (
      /** @type {HTMLElement} */
      element
    );
    if (html.classList && html.classList.contains("folder-content")) return html;
    element = element.parentNode;
  }
  return null;
};
Helpers.selectFileItem = function(element, scope) {
  var root = scope || Helpers.closestFolderContent(element) || document;
  var selected = root.querySelectorAll(".file-item.selected");
  for (var i = 0; i < selected.length; i++) {
    var selectedItem = selected[i];
    if (selectedItem && selectedItem !== element) selectedItem.classList.remove("selected");
  }
  if (element) element.classList.add("selected");
};
Helpers.selectFileItemsInRect = function(rect, additive, scope) {
  var items = (scope || document).querySelectorAll(".file-item");
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    if (!item) continue;
    var itemRect = item.getBoundingClientRect();
    var hit = !(itemRect.right < rect.left || itemRect.left > rect.right || itemRect.bottom < rect.top || itemRect.top > rect.bottom);
    if (hit) item.classList.add("selected");
    else if (!additive) item.classList.remove("selected");
  }
};
Helpers.installFolderSelector = function(folder) {
  if (!folder || folder.getAttribute("data-file-selector") === "installed") return;
  folder.setAttribute("data-file-selector", "installed");
  var doc = folder.ownerDocument;
  var selector = (
    /** @type {HTMLElement} */
    folder.querySelector(".selector") || doc.createElement("div")
  );
  var pointer = !!capabilities.supportsPointer;
  var downEvent = pointer ? "pointerdown" : "mousedown";
  var moveEvent = pointer ? "pointermove" : "mousemove";
  var upEvent = pointer ? "pointerup" : "mouseup";
  var startX = 0;
  var startY = 0;
  var additive = false;
  var dragging = false;
  var localPoint = function(ev) {
    var mouse = (
      /** @type {MouseEvent} */
      ev
    );
    var rect = folder.getBoundingClientRect();
    return { x: mouse.clientX - rect.left, y: mouse.clientY - rect.top };
  };
  var onMove = function(ev) {
    if (!dragging) return;
    var mouse = (
      /** @type {MouseEvent} */
      ev
    );
    var rect = folder.getBoundingClientRect();
    var fromX = startX - rect.left;
    var fromY = startY - rect.top;
    var toX = mouse.clientX - rect.left;
    var toY = mouse.clientY - rect.top;
    Helpers.translateElement(selector, Math.min(fromX, toX), Math.min(fromY, toY));
    selector.style.width = Helpers.toPixels(Math.abs(toX - fromX));
    selector.style.height = Helpers.toPixels(Math.abs(toY - fromY));
    Helpers.selectFileItemsInRect(selector.getBoundingClientRect(), additive, folder);
  };
  var onUp = function() {
    if (!dragging) return;
    dragging = false;
    doc.removeEventListener(moveEvent, onMove, false);
    doc.removeEventListener(upEvent, onUp, false);
    var dragged = parseFloat(selector.style.width) > 3 || parseFloat(selector.style.height) > 3;
    if (!dragged) Helpers.selectFileItem(null, folder);
    if (selector.parentNode) selector.parentNode.removeChild(selector);
  };
  selector.className = "selector";
  selector.style.left = "0";
  selector.style.top = "0";
  folder.addEventListener(
    downEvent,
    /** @param {Event} ev */
    function(ev) {
      var mouse = (
        /** @type {MouseEvent} */
        ev
      );
      if (mouse.button !== void 0 && mouse.button !== 0) return;
      additive = !!(mouse.shiftKey || mouse.ctrlKey || mouse.metaKey);
      if (!additive) Helpers.selectFileItem(null, folder);
      startX = mouse.clientX;
      startY = mouse.clientY;
      var point = localPoint(mouse);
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
Helpers.addDesktopFile = function(file, clientX, clientY, onFileClick, onFileDoubleClick, folder) {
  folder = folder || document.getElementById("desktop-folder");
  if (!folder || !file) return null;
  var list = Helpers.createList([{
    label: typeof file === "string" ? fileNameFromSource(file) : file.name || "file",
    icon: "Assets/icon-192.png",
    onFileClick,
    onFileDoubleClick: onFileDoubleClick || defaultFileDoubleClick
  }]);
  var element = list.firstChild;
  if (!element) return null;
  element.lvFile = file;
  placeFileElement(element, folder, clientX, clientY);
  return element;
};
Helpers.getDesktopFile = function(element) {
  return element ? element.lvFile : null;
};
Helpers.getFileExtension = function(value) {
  var name = "";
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
  var dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return "";
  return name.substring(dot + 1).toLowerCase();
};
Helpers.isImageUrl = function(value) {
  if (typeof value !== "string") return false;
  var trimmed = value.trim();
  if (!trimmed) return false;
  if (/^data:image\//i.test(trimmed)) return true;
  return ["jpg", "jpeg", "png", "webp", "gif"].indexOf(Helpers.getFileExtension(trimmed)) !== -1;
};
Helpers.getImageUrlFromDrop = function(ev) {
  var dt = ev && ev.dataTransfer;
  if (!dt || isRealFileDrag(ev) || hasFilePayload(ev)) return null;
  function read(type) {
    try {
      return dt.getData(type) || "";
    } catch (ex) {
      return "";
    }
  }
  function firstLine(value) {
    var line = String(value || "").split(/\r?\n/, 1)[0];
    return line ? line.trim() : "";
  }
  var direct = [
    read("text/x-moz-url"),
    read("URL"),
    read("text/uri-list"),
    read("text/plain"),
    read("Text")
  ];
  for (var i = 0; i < direct.length; i++) {
    var candidate = firstLine(direct[i]);
    if (candidate && Helpers.isImageUrl(candidate)) return candidate;
  }
  var html = read("text/html");
  if (!html) return null;
  var match = html.match(/<img\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/i) || html.match(/<img\b[^>]*\bsrc\s*=\s*([^\s>]+)/i);
  var source = match ? match[2] || match[1] || "" : "";
  if (!source) return null;
  source = source.replace(/&amp;/gi, "&").trim();
  return Helpers.isImageUrl(source) ? source : null;
};
function hasFilePayload(ev) {
  var types = ev.dataTransfer && ev.dataTransfer.types;
  if (!types) return false;
  try {
    return Array.prototype.indexOf.call(types, "application/x-lvos-file") !== -1;
  } catch (ex) {
    return false;
  }
}
function isRealFileDrag(ev) {
  var types = ev.dataTransfer && ev.dataTransfer.types;
  if (!types) return false;
  for (var i = 0; i < types.length; i++)
    if (String(types[i]).toLowerCase() === "files") return true;
  return false;
}
Helpers.hasLvosFilePayload = hasFilePayload;
Helpers.isRealFileDrag = isRealFileDrag;
Helpers.logDroppedData = function(ev, label) {
  try {
    var dt = ev && ev.dataTransfer;
    console.log("[drop debug]", label || "unknown drop", {
      types: dt && dt.types ? Array.prototype.slice.call(dt.types) : null,
      files: dt && dt.files ? Array.prototype.map.call(dt.files, function(f) {
        return { name: f.name, type: f.type, size: f.size };
      }) : null,
      items: dt && dt.items ? Array.prototype.map.call(dt.items, function(it) {
        return { kind: it.kind, type: it.type };
      }) : null
    });
    if (dt && dt.types) {
      for (var i = 0; i < dt.types.length; i++) {
        var t = dt.types[i];
        try {
          console.log("[drop debug] getData(" + t + "):", dt.getData(t));
        } catch (e) {
          console.log("[drop debug] getData(" + t + ") failed:", e);
        }
      }
    }
  } catch (e) {
    console.warn("[drop debug] failed:", e);
  }
};
function Transformable(target) {
  this.target = target;
  this._transform = {};
  this._perspective = 100;
}
Object.defineProperty(Transformable.prototype, "perspective", {
  get: function() {
    return this._perspective;
  },
  set: function(value) {
    var parent = this.target.parentElement;
    if (parent) parent.style.perspective = Helpers.toPixels(this._perspective = value);
  }
});
Transformable.prototype.applyTransform = function() {
  Helpers.transformElement(this.target, this._transform);
};
Transformable.prototype.update = function(animate) {
  if (animate) Helpers.animateElement(this.target, this.applyTransform, "transform", void 0, this, 1e3);
  else this.applyTransform();
};
Transformable.prototype.move = function(x, y, animate) {
  this._transform.x = x;
  this._transform.y = y;
  this.update(animate);
};
Transformable.prototype.scale = function(x, y, update, animate) {
  this._transform.scaleX = x || 1;
  this._transform.scaleY = y || 1;
  if (update) this.update(animate);
};
Transformable.prototype.rotate = function(x, y, z, animate) {
  if (y === void 0 && z === void 0) this._transform.rotate = x;
  else this._transform.rotateX = x, this._transform.rotateY = y, this._transform.rotateZ = z;
  this.update(animate);
};
function UIBuilder(container, clearChildren) {
  this.container = container;
  this.UI = UI;
  if (clearChildren) {
    while (container.firstChild) container.removeChild(container.firstChild);
  }
}
UIBuilder.prototype.addHeader = function(text) {
  this.container.appendChild(Helpers.createHeader(text));
  return this;
};
UIBuilder.prototype.addList = function(items) {
  this.container.appendChild(Helpers.createList(items));
  return this;
};
UIBuilder.prototype.addNavList = function(items, container) {
  return this.addList(items.map(function(item) {
    return { label: item.label, onClick: function() {
      container.replaceChildren(item.element);
    } };
  }));
};
UIBuilder.prototype.addFileView = function(files, onFileClick, onFileDoubleClick, layout) {
  var builder = this.addList(files.map(function(file) {
    return {
      label: file.label || file.displayName || file.name,
      layoutName: file.layoutName || file.fileName || file.name,
      icon: file.icon,
      iconPixelated: !!(file.iconPixelated || file.pixelated || file.pixelatedIcon || file.isPixelated || file.meta && (file.meta.iconPixelated || file.meta.pixelated)),
      file,
      onFileClick: file.onFileClick || onFileClick,
      onFileDoubleClick: file.onFileDoubleClick || onFileDoubleClick
    };
  }));
  var folder = Helpers.closestFolderContent(this.container);
  if (folder) {
    Helpers.installFolderSelector(folder);
    Helpers.prepareFileDropTarget(folder);
    if (layout && layout.folder) Helpers.installFolderLayout(folder, layout.folder, layout.icons || {});
    else Helpers.clearFolderLayout(folder);
  }
  return builder;
};
UIBuilder.prototype.addNotificationView = function(n) {
  var h = document.createElement("h1");
  var p = document.createElement("p");
  this.container.appendChild(h);
  this.container.appendChild(p);
  return this;
};
function GraphicsAPIBridge() {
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
GraphicsAPIBridge.prototype.whenReady = function(cb) {
  if (typeof cb !== "function") return;
  if (this.ready) cb(this);
  else this._readyCallbacks.push(cb);
};
GraphicsAPIBridge.prototype.whenCanvasReady = function(cb) {
  if (typeof cb !== "function") return;
  if (this.canvasReady) cb(this);
  else this._canvasCallbacks.push(cb);
};
GraphicsAPIBridge.prototype._resolve = function() {
  if (this.ready) return;
  this.ready = true;
  var callbacks = this._readyCallbacks;
  this._readyCallbacks = [];
  for (var i = 0; i < callbacks.length; i++) {
    var callback = callbacks[i];
    if (callback) callback(this);
  }
};
GraphicsAPIBridge.prototype._resolveCanvas = function() {
  if (this.canvasReady) return;
  this.canvasReady = true;
  var callbacks = this._canvasCallbacks;
  this._canvasCallbacks = [];
  for (var i = 0; i < callbacks.length; i++) {
    var callback = callbacks[i];
    if (callback) callback(this);
  }
};
GraphicsAPIBridge.prototype.whenScreenshotReady = function(cb) {
  if (typeof cb !== "function") return;
  if (this.screenshotReady) cb(this);
  else this._screenshotCallbacks.push(cb);
};
GraphicsAPIBridge.prototype._resolveScreenshot = function() {
  if (this.screenshotReady) return;
  this.screenshotReady = true;
  var callbacks = this._screenshotCallbacks;
  this._screenshotCallbacks = [];
  for (var i = 0; i < callbacks.length; i++) {
    var callback = callbacks[i];
    if (callback) callback(this);
  }
};
function VulpOS(flags2) {
  this.wm = new WindowManager();
  this.fs = "OmniFS" in window && window.OmniFS ? new OmniFS() : null;
  this.am = window.appManager;
  this.flags = flags2;
  this.Helpers = Helpers;
  this.UIBuilder = UIBuilder;
  this.ContextMenu = typeof window !== "undefined" && window.ContextMenu ? window.ContextMenu : null;
  this.ui = /** @type {VulpOS["ui"]} */
  {};
  this.graphics = new GraphicsAPIBridge();
  this._audioVisualizerData = null;
  this._audioVisualizerListeners = [];
  Object.defineProperty(this, "audioVisualizerData", {
    get: function() {
      return this._audioVisualizerData;
    },
    set: function(value) {
      this._audioVisualizerData = value;
      this._notifyAudioVisualizerListeners(value);
    }
  });
  var self2 = this;
  this.audioVisualizer = {
    get data() {
      return self2._audioVisualizerData;
    },
    register: function(cb) {
      return self2.registerAudioVisualizer(cb);
    },
    unregister: function(cb) {
      self2.unregisterAudioVisualizer(cb);
    },
    push: function(data) {
      self2.pushAudioVisualizerData(data);
    }
  };
  this._layoutReady = false;
  this._layoutQueue = [];
  this._layoutWatchers = {};
  this._configMounted = false;
  this._installLayoutHooks();
  this._mountConfig();
  this._initFileSystem();
}
VulpOS.prototype.createContextMenu = function(doc) {
  doc = doc || document;
  var el = null;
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
    open: function(x, y) {
      el.style.left = (typeof x === "number" ? x : 0) + "px";
      el.style.top = (typeof y === "number" ? y : 0) + "px";
      el.classList.add("open");
    },
    close: function() {
      el.classList.remove("open");
    },
    setItems: function(items) {
      if (typeof UIBuilder === "function") new UIBuilder(el, true).addList(items);
    }
  };
};
VulpOS.prototype.requestGraphics = function(cb) {
  if (typeof cb === "function") this.graphics.whenReady(cb);
  return this.graphics;
};
VulpOS.prototype.pushAudioVisualizerData = function(data) {
  this.audioVisualizerData = data;
};
VulpOS.prototype.registerAudioVisualizer = function(callback) {
  if (typeof callback !== "function") return function() {
  };
  this._audioVisualizerListeners.push(callback);
  if (this._audioVisualizerData) {
    try {
      callback(this._audioVisualizerData);
    } catch (ex) {
      console.warn("Audio visualizer listener failed:", ex);
    }
  }
  var self2 = this;
  return function() {
    self2.unregisterAudioVisualizer(callback);
  };
};
VulpOS.prototype.unregisterAudioVisualizer = function(callback) {
  this._audioVisualizerListeners = this._audioVisualizerListeners.filter(function(cb) {
    return cb !== callback;
  });
};
VulpOS.prototype.onAudioVisualizerData = VulpOS.prototype.registerAudioVisualizer;
VulpOS.prototype.addEventListener = function(type, listener, options) {
  window.addEventListener(type, listener, options);
};
VulpOS.prototype.removeEventListener = function(type, listener, options) {
  window.removeEventListener(type, listener, options);
};
VulpOS.prototype.wallpaper = {
  addEventListener: function(type, listener, options) {
    window.addEventListener(type, listener, options);
  },
  removeEventListener: function(type, listener, options) {
    window.removeEventListener(type, listener, options);
  }
};
VulpOS.prototype._notifyAudioVisualizerListeners = function(data) {
  var listeners = this._audioVisualizerListeners.slice();
  for (var i = 0; i < listeners.length; i++) {
    try {
      listeners[i](data);
    } catch (ex) {
      console.warn("Audio visualizer listener failed:", ex);
    }
  }
};
VulpOS.prototype._initFileSystem = function() {
  var self2 = this;
  var fs = this.fs;
  if (!fs) return;
  var rootDriver = null;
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
  fs.mount("/", rootDriver, function() {
    fs.mkdirp("/apps", function() {
      fs.mount("/apps", createAppFS(function() {
        return self2.am && self2.am.apps || window.appManager && window.appManager.apps || {};
      }), function() {
        fs.mkdirp("/home/Desktop", function() {
          fs.bind("/apps", "/home/Desktop/Applications", function() {
            if (typeof window !== "undefined" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
              window.desktopManager.populateDesktopShortcuts();
          });
        });
      });
    });
    fs.mkdirp("/home", function() {
      var driver = null;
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
      fs.mount("/home", driver, function() {
        fs.mkdirp("/home/Desktop", function() {
          fs.bind("/apps", "/home/Desktop/Applications", function() {
            if (typeof window !== "undefined" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
              window.desktopManager.populateDesktopShortcuts();
          });
        });
      });
    });
  });
};
VulpOS.prototype._whenLayoutReady = function(cb) {
  if (this._layoutReady) return cb();
  this._layoutQueue.push(cb);
};
VulpOS.prototype._markLayoutReady = function() {
  var queue = this._layoutQueue;
  this._layoutQueue = [];
  this._layoutReady = true;
  for (var i = 0; i < queue.length; i++) queue[i]();
};
VulpOS.prototype._normalizeFolderPath = function(folder) {
  var path = String(folder || "/");
  if (this.fs && typeof this.fs.normalize === "function") path = this.fs.normalize(path);
  return path || "/";
};
VulpOS.prototype._layoutPath = function(folder) {
  return "/config/layouts/" + encodeURIComponent(this._normalizeFolderPath(folder)) + ".json";
};
VulpOS.prototype._normalizeIcons = function(value) {
  var icons = {};
  if (!value || typeof value !== "object") return icons;
  var key, entry;
  for (key in value) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
    entry = value[key];
    if (!entry || typeof entry !== "object") continue;
    if (typeof entry.x !== "number" || typeof entry.y !== "number") continue;
    if (!isFinite(entry.x) || !isFinite(entry.y)) continue;
    icons[String(key)] = { x: entry.x, y: entry.y };
  }
  return icons;
};
VulpOS.prototype._parseLayoutData = function(data) {
  var doc = data;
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
};
VulpOS.prototype._readLayoutNow = function(folder, cb) {
  var self2 = this;
  if (!this.fs) return cb(null, {});
  this.fs.read(this._layoutPath(folder), function(err, data) {
    if (err) return cb(null, {});
    cb(null, self2._parseLayoutData(data));
  });
};
VulpOS.prototype._writeLayoutNow = function(folder, icons, cb) {
  var self2 = this;
  var fs = this.fs;
  var callback = typeof cb === "function" ? cb : function() {
  };
  if (!fs) return callback(new VfsError("ENOSYS", "/config"));
  var sanitized = this._normalizeIcons(icons);
  var path = this._layoutPath(folder);
  fs.mkdirp("/config/layouts", function(dirErr) {
    if (dirErr) return callback(dirErr);
    fs.write(path, { version: 1, icons: sanitized }, { kind: "config" }, function(writeErr) {
      if (writeErr) return callback(writeErr);
      self2._notifyLayout(folder, sanitized);
      callback(null);
    });
  });
};
VulpOS.prototype._mountConfig = function(cb) {
  var self2 = this;
  var done = typeof cb === "function" ? cb : function() {
  };
  if (this._configMounted) {
    setTimeout(function() {
      done(null);
    }, 0);
    return;
  }
  this._configMounted = true;
  function mountReady(err) {
    if (err) {
      self2._markLayoutReady();
      done(err);
      return;
    }
    self2._migrateDesktopLayout(function() {
      self2._markLayoutReady();
      done(null);
    });
  }
  if (!this.fs) {
    self2._markLayoutReady();
    done(new VfsError("ENOSYS", "/config"));
    return;
  }
  var driver = null;
  try {
    driver = createIndexedDBDriver("vulpos-config", "nodes", { persistent: true });
  } catch (ex) {
    driver = null;
  }
  if (!driver) driver = createMemoryDriver();
  this.fs.mount("/config", driver, function(err) {
    if (!err) return mountReady(null);
    try {
      self2.fs.mount("/config", createMemoryDriver(), function(err2) {
        mountReady(err2 || null);
      });
    } catch (ex2) {
      mountReady(err || new VfsError("EIO", "/config"));
    }
  });
};
VulpOS.prototype.mountConfig = function(cb) {
  this._mountConfig(cb);
};
VulpOS.prototype._migrateDesktopLayout = function(cb) {
  var self2 = this;
  var fs = this.fs;
  if (!fs) return cb();
  fs.read("/config/desktop.json", function(readErr, data) {
    if (readErr) return cb();
    var oldIcons = self2._parseLayoutData(data);
    var attempt = 0;
    function convert() {
      fs.readdir("/home/Desktop", function(dirErr, names) {
        if (dirErr && attempt < 100) {
          attempt++;
          setTimeout(convert, 20);
          return;
        }
        if (dirErr) return cb();
        var listing = names || [];
        var converted = {};
        var key, match, i;
        for (key in oldIcons) {
          if (!Object.prototype.hasOwnProperty.call(oldIcons, key)) continue;
          match = null;
          for (i = 0; i < listing.length; i++) {
            if (listing[i] === key || listing[i] === key + ".app") {
              match = listing[i];
              break;
            }
          }
          if (!match) continue;
          converted[match] = oldIcons[key];
        }
        self2._readLayoutNow("/home/Desktop", function(layoutErr, currentIcons) {
          var merged = self2._normalizeIcons(currentIcons);
          for (key in converted) {
            if (!Object.prototype.hasOwnProperty.call(converted, key)) continue;
            if (!merged[key]) merged[key] = converted[key];
          }
          self2._writeLayoutNow("/home/Desktop", merged, function(writeErr) {
            if (writeErr) return cb();
            fs.remove("/config/desktop.json", function() {
              cb();
            });
          });
        });
      });
    }
    convert();
  });
};
VulpOS.prototype._notifyLayout = function(folder, icons) {
  var key = this._normalizeFolderPath(folder);
  var list = this._layoutWatchers[key];
  if (!list || !list.length) return;
  var copy = list.slice();
  for (var i = 0; i < copy.length; i++) {
    try {
      copy[i](this._normalizeIcons(icons));
    } catch (ex) {
    }
  }
};
VulpOS.prototype.watchLayout = function(folder, fn) {
  var self2 = this;
  var key = this._normalizeFolderPath(folder);
  if (typeof fn !== "function") return function() {
  };
  if (!this._layoutWatchers[key]) this._layoutWatchers[key] = [];
  this._layoutWatchers[key].push(fn);
  return function() {
    var list = self2._layoutWatchers[key];
    if (!list) return;
    var next = [];
    for (var i = 0; i < list.length; i++) if (list[i] !== fn) next.push(list[i]);
    if (next.length) self2._layoutWatchers[key] = next;
    else delete self2._layoutWatchers[key];
  };
};
VulpOS.prototype.loadLayout = function(folder, cb) {
  var self2 = this;
  var callback = typeof cb === "function" ? cb : function() {
  };
  this._whenLayoutReady(function() {
    self2._readLayoutNow(folder, function(err, icons) {
      callback(null, icons || {});
    });
  });
};
VulpOS.prototype.saveLayout = function(folder, icons, cb) {
  var self2 = this;
  var callback = typeof cb === "function" ? cb : function() {
  };
  this._whenLayoutReady(function() {
    self2._writeLayoutNow(folder, icons, function(err) {
      callback(err || null);
    });
  });
};
VulpOS.prototype.loadIconLayout = function(cb) {
  this.loadLayout("/home/Desktop", cb);
};
VulpOS.prototype.saveIconLayout = function(icons, cb) {
  this.saveLayout("/home/Desktop", icons, cb);
};
VulpOS.prototype._isConfigPath = function(path) {
  var p = this.fs && typeof this.fs.normalize === "function" ? this.fs.normalize(path) : String(path || "/");
  return p === "/config" || p.indexOf("/config/") === 0;
};
VulpOS.prototype._layoutParent = function(path) {
  var p = this._normalizeFolderPath(path);
  if (p === "/") return "/";
  return p.slice(0, p.lastIndexOf("/")) || "/";
};
VulpOS.prototype._layoutBase = function(path) {
  var p = this._normalizeFolderPath(path);
  return p === "/" ? "" : p.slice(p.lastIndexOf("/") + 1);
};
VulpOS.prototype._listLayoutFolders = function(cb) {
  var self2 = this;
  var fs = this.fs;
  if (!fs) return cb([]);
  fs.readdir("/config/layouts", function(err, names) {
    var list = [];
    if (err || !names) return cb(list);
    for (var i = 0; i < names.length; i++) {
      var name = String(names[i]);
      if (name.length <= 5 || name.slice(-5).toLowerCase() !== ".json") continue;
      var decoded;
      try {
        decoded = decodeURIComponent(name.slice(0, -5));
      } catch (ex) {
        continue;
      }
      if (!decoded) continue;
      list.push({ name, folder: self2._normalizeFolderPath(decoded) });
    }
    cb(list);
  });
};
VulpOS.prototype._mapLayoutFolder = function(oldPath, newPath, folder) {
  var oldP = this._normalizeFolderPath(oldPath);
  var newP = this._normalizeFolderPath(newPath);
  if (folder === oldP) return newP;
  if (oldP === "/") return newP === "/" ? folder : newP + folder;
  if (folder.indexOf(oldP + "/") !== 0) return null;
  return newP === "/" ? folder.slice(oldP.length) : newP + folder.slice(oldP.length);
};
VulpOS.prototype._syncFolderLayoutMove = function(oldPath, newPath, cb) {
  var self2 = this;
  var fs = this.fs;
  var oldP = this._normalizeFolderPath(oldPath);
  var newP = this._normalizeFolderPath(newPath);
  if (oldP === newP || !fs) return cb();
  this._whenLayoutReady(function() {
    self2._listLayoutFolders(function(entries) {
      var pairs = [];
      var i, target;
      for (i = 0; i < entries.length; i++) {
        target = self2._mapLayoutFolder(oldP, newP, entries[i].folder);
        if (target !== null) pairs.push({ from: entries[i].folder, to: target });
      }
      var index = 0;
      function next() {
        if (index >= pairs.length) return cb();
        var pair = pairs[index++];
        fs.read(self2._layoutPath(pair.from), function(err, data) {
          if (err) return next();
          var icons = self2._parseLayoutData(data);
          self2._writeLayoutNow(pair.to, icons, function(writeErr) {
            if (writeErr) return next();
            fs.remove(self2._layoutPath(pair.from), function() {
              self2._notifyLayout(pair.from, {});
              next();
            });
          });
        });
      }
      next();
    });
  });
};
VulpOS.prototype._syncFolderLayoutCopy = function(srcPath, destPath, cb) {
  var self2 = this;
  var fs = this.fs;
  var srcP = this._normalizeFolderPath(srcPath);
  var destP = this._normalizeFolderPath(destPath);
  if (srcP === destP || !fs) return cb();
  this._whenLayoutReady(function() {
    self2._listLayoutFolders(function(entries) {
      var pairs = [];
      var i, target;
      for (i = 0; i < entries.length; i++) {
        target = self2._mapLayoutFolder(srcP, destP, entries[i].folder);
        if (target !== null) pairs.push({ from: entries[i].folder, to: target });
      }
      var index = 0;
      function next() {
        if (index >= pairs.length) return cb();
        var pair = pairs[index++];
        fs.read(self2._layoutPath(pair.from), function(err, data) {
          if (err) return next();
          self2._writeLayoutNow(pair.to, self2._parseLayoutData(data), function() {
            next();
          });
        });
      }
      next();
    });
  });
};
VulpOS.prototype._syncFolderLayoutDelete = function(path, cb) {
  var self2 = this;
  var fs = this.fs;
  var target = this._normalizeFolderPath(path);
  if (!fs) return cb();
  this._whenLayoutReady(function() {
    self2._listLayoutFolders(function(entries) {
      var matches = [];
      var i, folder;
      for (i = 0; i < entries.length; i++) {
        folder = entries[i].folder;
        if (folder === target || folder.indexOf(target + "/") === 0) matches.push(folder);
      }
      var index = 0;
      function next() {
        if (index >= matches.length) return cb();
        var folder2 = matches[index++];
        fs.remove(self2._layoutPath(folder2), function() {
          self2._notifyLayout(folder2, {});
          next();
        });
      }
      next();
    });
  });
};
VulpOS.prototype._syncEntryRename = function(oldPath, newPath, cb) {
  var self2 = this;
  var fs = this.fs;
  var oldP = this._normalizeFolderPath(oldPath);
  var newP = this._normalizeFolderPath(newPath);
  if (oldP === newP || !fs) return cb();
  var oldParent = this._layoutParent(oldP);
  var newParent = this._layoutParent(newP);
  var oldName = this._layoutBase(oldP);
  var newName = this._layoutBase(newP);
  if (!oldName || !newName) return cb();
  this._whenLayoutReady(function() {
    function readIfExists(folder, done) {
      fs.read(self2._layoutPath(folder), function(err, data) {
        if (err) return done(false, {});
        done(true, self2._parseLayoutData(data));
      });
    }
    readIfExists(oldParent, function(exists, oldIcons) {
      if (!exists || !oldIcons[oldName]) return cb();
      var position = oldIcons[oldName];
      if (oldParent === newParent) {
        delete oldIcons[oldName];
        oldIcons[newName] = position;
        self2._writeLayoutNow(oldParent, oldIcons, function() {
          cb();
        });
        return;
      }
      delete oldIcons[oldName];
      self2._writeLayoutNow(oldParent, oldIcons, function() {
        readIfExists(newParent, function(destExists, destIcons) {
          destIcons[newName] = position;
          self2._writeLayoutNow(newParent, destIcons, function() {
            cb();
          });
        });
      });
    });
  });
};
VulpOS.prototype._installLayoutHooks = function() {
  var self2 = this;
  var fs = this.fs;
  if (!fs || fs._layoutHooksInstalled) return;
  fs._layoutHooksInstalled = true;
  var depth = 0;
  function noopCb(cb) {
    return typeof cb === "function" ? cb : function() {
    };
  }
  function statInfo(path, cb) {
    if (typeof fs.stat !== "function") return cb(null);
    fs.stat(path, function(err, info) {
      cb(err ? null : info);
    });
  }
  var origRename = fs.rename;
  if (typeof origRename === "function") fs.rename = function(oldPath, newPath, cb) {
    var callback = noopCb(cb);
    if (depth > 0 || self2._isConfigPath(oldPath) || self2._isConfigPath(newPath)) {
      return origRename.call(fs, oldPath, newPath, callback);
    }
    var oldP = self2._normalizeFolderPath(oldPath);
    var newP = self2._normalizeFolderPath(newPath);
    statInfo(oldPath, function(info) {
      var isDir = !!(info && info.type === "dir");
      depth++;
      origRename.call(fs, oldPath, newPath, function(err, res) {
        depth--;
        if (err) return callback(err, res);
        function doneEntry() {
          self2._syncEntryRename(oldP, newP, function() {
            callback(null, res);
          });
        }
        if (isDir) self2._syncFolderLayoutMove(oldP, newP, doneEntry);
        else doneEntry();
      });
    });
  };
  var origCopy = fs.copy;
  if (typeof origCopy === "function") fs.copy = function(src, dest, cb) {
    var callback = noopCb(cb);
    if (depth > 0 || self2._isConfigPath(src) || self2._isConfigPath(dest)) {
      return origCopy.call(fs, src, dest, callback);
    }
    var srcP = self2._normalizeFolderPath(src);
    var destP = self2._normalizeFolderPath(dest);
    statInfo(src, function(info) {
      var isDir = !!(info && info.type === "dir");
      depth++;
      origCopy.call(fs, src, dest, function(err, res) {
        depth--;
        if (err) return callback(err, res);
        if (!isDir) return callback(null, res);
        self2._syncFolderLayoutCopy(srcP, destP, function() {
          callback(null, res);
        });
      });
    });
  };
  var origRemove = fs.remove;
  if (typeof origRemove === "function") fs.remove = function(path, cb) {
    var callback = noopCb(cb);
    if (depth > 0 || self2._isConfigPath(path)) return origRemove.call(fs, path, callback);
    var p = self2._normalizeFolderPath(path);
    statInfo(path, function(info) {
      var isDir = !!(info && info.type === "dir");
      depth++;
      origRemove.call(fs, path, function(err, res) {
        depth--;
        if (err) return callback(err, res);
        if (!isDir) return callback(null, res);
        self2._syncFolderLayoutDelete(p, function() {
          callback(null, res);
        });
      });
    });
  };
  var origRm = fs.rm;
  if (typeof origRm === "function") fs.rm = function(path, cb) {
    var callback = noopCb(cb);
    if (depth > 0 || self2._isConfigPath(path)) return origRm.call(fs, path, callback);
    var p = self2._normalizeFolderPath(path);
    statInfo(path, function(info) {
      var isDir = !!(info && info.type === "dir");
      depth++;
      origRm.call(fs, path, function(err, res) {
        depth--;
        if (err) return callback(err, res);
        if (!isDir) return callback(null, res);
        self2._syncFolderLayoutDelete(p, function() {
          callback(null, res);
        });
      });
    });
  };
};
VulpOS.prototype.to = function(element) {
  if (typeof element === "string") element = document.getElementById(element);
  if (!element) throw new Error("Unable to find elementby ID");
  return new UIBuilder(element);
};
VulpOS.prototype.newTag = function(type) {
  return new UIBuilder(document.createElement(type || "section"));
};
VulpOS.prototype.open = function(path) {
  if (path && typeof path === "object" && typeof path.appId === "string") {
    return !!this.openAppById(path.appId);
  }
  if (typeof path === "string" && path.indexOf("app:") === 0) {
    return !!this.openAppById(path.substring(4));
  }
  if (typeof path === "string" && this.fs && path.charAt(0) === "/") {
    var ok = false;
    this.openFile(path, void 0, function(err) {
      ok = !err;
    });
    return ok;
  }
  var extension = Helpers.getFileExtension(path);
  var appId = appManager.getAppForFileType(extension);
  if (!appId) return false;
  var app = appManager.getApp(appId);
  if (!app) return false;
  var dialog = this.wm.openApp(app);
  if (!dialog) return false;
  if (!dialog._pendingFiles) dialog._pendingFiles = [];
  dialog._pendingFiles.push({
    file: path,
    path: typeof path === "string" ? path : path && path.name ? path.name : String(path)
  });
  VulpOS.deliverPendingFiles(dialog);
  return true;
};
VulpOS.prototype.openFile = function(path, args, cb) {
  var self2 = this;
  var callback = typeof cb === "function" ? cb : function() {
  };
  var p = String(path || "");
  var wm = this.wm || window.windowManager;
  var am = this.am || window.appManager;
  if (!p) return callback(new VfsError("EINVAL", p));
  if (!this.fs) return callback(new VfsError("ENOSYS", p));
  this.fs.stat(p, function(err, info) {
    if (err) return callback(err);
    if (!info) return callback(new VfsError("ENOENT", p));
    function openAppObject(app2) {
      var dialog2;
      if (!app2) return callback(new VfsError("ENOENT", p));
      dialog2 = wm.openApp(app2);
      if (!dialog2) return callback(new VfsError("ENOENT", p));
      if (!dialog2._pendingFiles) dialog2._pendingFiles = [];
      dialog2._pendingFiles.push({ file: p, path: p, args });
      VulpOS.deliverPendingFiles(dialog2);
      callback(null, dialog2);
    }
    if (info.type === "dir") {
      var filesApp = am && typeof am.getApp === "function" ? am.getApp("files") : null;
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
      return self2.fs.read(p, function(readErr, app2) {
        if (readErr) return callback(readErr);
        openAppObject(app2);
      });
    }
    var ext = "";
    if (typeof Helpers !== "undefined" && Helpers.getFileExtension) ext = Helpers.getFileExtension(p);
    var appId = am && typeof am.getAppForFileType === "function" ? am.getAppForFileType(ext) : null;
    var app = appId && am && typeof am.getApp === "function" ? am.getApp(appId) : null;
    var dialog;
    if (!app) return callback(new VfsError("ENOHANDLER", p));
    dialog = wm.openApp(app);
    if (!dialog) return callback(new VfsError("ENOENT", p));
    if (!dialog._pendingFiles) dialog._pendingFiles = [];
    dialog._pendingFiles.push({ file: p, path: p, args });
    VulpOS.deliverPendingFiles(dialog);
    callback(null, dialog);
  });
};
VulpOS.prototype.openAppById = function(appId) {
  if (!appId || typeof appManager === "undefined") return null;
  var app = appManager.getApp(appId);
  if (!app) return null;
  var wm = this.wm || window.windowManager;
  if (!wm) return null;
  return wm.openApp(app);
};
VulpOS.deliverPendingFiles = function(dialog) {
  if (!dialog.fileOpenHandler || !dialog._pendingFiles || !dialog._pendingFiles.length) return;
  var pending = dialog._pendingFiles.splice(0, dialog._pendingFiles.length);
  pending.forEach(function(item) {
    try {
      dialog.fileOpenHandler(item.file, item.path);
    } catch (ex) {
      console.warn("File open handler failed:", ex);
    }
  });
};
VulpOS.prototype.pushNotification = function(notification) {
  var bubble = this.newTag().addNotificationView(notification).container;
};
function dockFileElement(element) {
  element.classList.remove("placed");
  element.style.position = "";
  element.style.left = "";
  element.style.top = "";
  element.style.margin = "";
}
function fileNameFromSource(source) {
  var clean = String(source || "").split(/[?#]/, 1)[0];
  var name = clean.substring(clean.lastIndexOf("/") + 1);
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
  var doc = folder && folder.ownerDocument || ev && ev.target && ev.target.ownerDocument || document;
  var source = payload.id && doc.getElementById(payload.id);
  if (!source && payload.id) source = document.getElementById(payload.id);
  return source || createFileElement(payload);
}
function placeFileElement(element, folder, clientX, clientY) {
  var rect = folder.getBoundingClientRect();
  dockFileElement(element);
  if (element.parentNode) element.parentNode.removeChild(element);
  folder.appendChild(element);
  var position = Helpers.clampIconPosition(folder, clientX - rect.left - (element.offsetWidth || 80) / 2, clientY - rect.top - (element.offsetHeight || 88) / 2);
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
window.addEventListener("dragover", function(ev) {
  if (!hasFilePayload(ev)) return;
  ev.preventDefault();
  if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
}, true);
function joinVfsPath(folder, name) {
  return (folder === "/" ? "" : folder) + "/" + name;
}
function uniqueDropPath(fs, folder, name, cb) {
  var dot = name.lastIndexOf(".");
  var base = dot > 0 ? name.slice(0, dot) : name;
  var ext = dot > 0 ? name.slice(dot) : "";
  var attempt = 1;
  function next() {
    var candidate = attempt === 1 ? name : base + " (" + attempt + ")" + ext;
    var full = joinVfsPath(folder, candidate);
    fs.exists(full, function(err, exists) {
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
  var os2 = window.os;
  if (!os2) return;
  var rect = folder.getBoundingClientRect();
  var position = Helpers.clampIconPosition(folder, clientX - rect.left - 40, clientY - rect.top - 44);
  os2.loadLayout(destFolder, function(err, icons) {
    var next = Helpers.normalizeLayoutIcons(err ? {} : icons);
    next[name] = position;
    os2.saveLayout(destFolder, next, function() {
      if (destFolder === "/home/Desktop" && window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
        window.desktopManager.populateDesktopShortcuts();
    });
  });
}
function persistDroppedFile(payload, folder, ev) {
  var os2 = window.os;
  var fs = os2 && os2.fs;
  if (!fs || !payload || typeof payload.path !== "string" || payload.path.charAt(0) !== "/") return false;
  var destFolder = folder && folder._layoutFolder;
  if (!destFolder) return false;
  var source = fs.normalize(payload.path);
  var parent = source.slice(0, source.lastIndexOf("/")) || "/";
  var destNorm = fs.normalize(destFolder);
  var baseName = source.slice(source.lastIndexOf("/") + 1);
  if (!baseName) return false;
  if (parent === destNorm) {
    finishDroppedFile(folder, destNorm, baseName, ev.clientX, ev.clientY);
    return true;
  }
  fs.stat(source, function(err, info) {
    if (err || !info) return;
    var isApp = info.kind === "app" || /\.app$/i.test(baseName);
    if (isApp) {
      fs.read(source, function(readErr, app) {
        if (readErr || !app || typeof app !== "object") return;
        var appName = (typeof app.id === "string" && app.id ? app.id : baseName.replace(/\.app$/i, "")) + ".app";
        appName = appName.replace(/[\/\\]/g, "_");
        var existingFull = joinVfsPath(destNorm, appName);
        function writeShortcut(name, full) {
          var meta = {
            kind: "app",
            id: app.id || "",
            name: app.title || app.id || name,
            title: app.title || app.id || name,
            displayName: app.title || app.id || name,
            iconUrl: app.iconUrl || "",
            iconPixelated: !!app.iconPixelated
          };
          fs.mkdirp(destNorm, function(mkErr) {
            if (mkErr) return;
            fs.write(full, app, meta, function(writeErr) {
              if (writeErr) return;
              finishDroppedFile(folder, destNorm, name, ev.clientX, ev.clientY);
            });
          });
        }
        fs.exists(existingFull, function(existsErr, exists) {
          if (!existsErr && exists) {
            fs.read(existingFull, function(oldErr, existingApp) {
              if (!oldErr && existingApp && existingApp.id === app.id) {
                finishDroppedFile(folder, destNorm, appName, ev.clientX, ev.clientY);
                return;
              }
              uniqueDropPath(fs, destNorm, appName, function(uniqueErr, uniqueName, uniqueFull) {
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
    uniqueDropPath(fs, destNorm, baseName, function(uniqueErr, uniqueName, uniqueFull) {
      if (uniqueErr) return;
      fs.mkdirp(destNorm, function(mkErr) {
        if (mkErr) return;
        fs.copy(source, uniqueFull, function(copyErr) {
          if (copyErr) return;
          finishDroppedFile(folder, destNorm, uniqueName, ev.clientX, ev.clientY);
        });
      });
    });
  });
  return true;
}
window.addEventListener("drop", function(ev) {
  if (!hasFilePayload(ev)) return;
  var raw = ev.dataTransfer.getData("application/x-lvos-file");
  if (!raw) {
    Helpers.logDroppedData(ev, "window: no lvos payload");
    return;
  }
  ev.preventDefault();
  ev.stopPropagation();
  var payload;
  try {
    payload = JSON.parse(raw);
  } catch (ex) {
    Helpers.logDroppedData(ev, "window: bad json");
    return;
  }
  var folder = Helpers.closestFolderContent(ev.target) || document.getElementById("desktop-folder") || document.body;
  var fromThisDocument = !payload.origin || payload.origin === Helpers.dragOrigin;
  var source = null;
  if (fromThisDocument && payload.id) {
    var doc = folder && folder.ownerDocument || document;
    source = doc.getElementById(payload.id) || document.getElementById(payload.id);
  }
  if (!source) {
    if (persistDroppedFile(payload, folder, ev)) return;
    source = findDropSource(payload, ev, folder);
  }
  var node = ev.target;
  var inList = false;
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
Helpers.prepareFileDropTarget = function(folder) {
  if (!folder || folder._fileDropTargetReady) return;
  folder._fileDropTargetReady = true;
  folder.addEventListener("dragover", function(ev) {
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = isRealFileDrag(ev) ? "copy" : "move";
  }, false);
  folder.addEventListener("drop", function(ev) {
    if (!ev.dataTransfer) return;
    if (isRealFileDrag(ev)) {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof handleWallpaperDrop === "function") handleWallpaperDrop(ev, folder);
      else {
        var files = ev.dataTransfer.files;
        for (var i = 0; i < files.length; i++)
          Helpers.addDesktopFile(files[i], ev.clientX + i * 24, ev.clientY + i * 24, void 0, void 0, folder);
      }
      return;
    }
    var imageUrl = Helpers.getImageUrlFromDrop(ev);
    if (imageUrl) {
      ev.preventDefault();
      ev.stopPropagation();
      Helpers.addDesktopFile(imageUrl, ev.clientX, ev.clientY, void 0, void 0, folder);
      return;
    }
    var raw = ev.dataTransfer.getData("application/x-lvos-file");
    if (!raw) {
      Helpers.logDroppedData(ev, "folder: no lvos payload");
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    var payload;
    try {
      payload = JSON.parse(raw);
    } catch (ex) {
      Helpers.logDroppedData(ev, "folder: bad json");
      return;
    }
    var source = findDropSource(payload, ev, folder);
    var node = ev.target;
    var inList = false;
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
Helpers.normalizeLayoutIcons = function(icons) {
  var out = {};
  if (!icons || typeof icons !== "object") return out;
  for (var key in icons) {
    if (!Object.prototype.hasOwnProperty.call(icons, key)) continue;
    var entry = icons[key];
    if (!entry || typeof entry !== "object") continue;
    if (typeof entry.x !== "number" || typeof entry.y !== "number") continue;
    if (!isFinite(entry.x) || !isFinite(entry.y)) continue;
    out[String(key)] = { x: entry.x, y: entry.y };
  }
  return out;
};
Helpers.hasScrollableAncestor = function(folder) {
  var node = folder ? folder.parentElement : null;
  while (node && node !== document.body && node !== document.documentElement) {
    try {
      var view = node.ownerDocument && node.ownerDocument.defaultView ? node.ownerDocument.defaultView : window;
      var style = view.getComputedStyle(node);
      var overflow = style.overflowY || style.overflow;
      if (overflow === "auto" || overflow === "scroll") return true;
    } catch (ex) {
    }
    node = node.parentElement;
  }
  return false;
};
Helpers.clampIconPosition = function(folder, x, y) {
  var itemW = 80, itemH = 88, pad = 8;
  var width = folder.clientWidth || (folder.getBoundingClientRect ? folder.getBoundingClientRect().width : 0) || 1024;
  var scrollable = Helpers.hasScrollableAncestor(folder);
  var maxX = Math.max(0, width - itemW - pad);
  var clampedX = Math.max(pad, Math.min(x, maxX + pad));
  clampedX = Math.max(0, Math.min(clampedX, Math.max(0, width - itemW)));
  var clampedY = Math.max(0, y);
  if (!scrollable) {
    var height = folder.clientHeight || (folder.getBoundingClientRect ? folder.getBoundingClientRect().height : 0) || (window.innerHeight || 768);
    clampedY = Math.min(clampedY, Math.max(0, height - itemH));
  }
  return { x: Math.round(clampedX), y: Math.round(clampedY) };
};
Helpers.clearFolderLayout = function(folder) {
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
  var items = folder.querySelectorAll ? folder.querySelectorAll(".file-item") : [];
  for (var i = 0; i < items.length; i++) {
    if (!items[i]._layoutFolder) continue;
    items[i]._layoutFolder = null;
    items[i].style.position = "";
    items[i].style.left = "";
    items[i].style.top = "";
    items[i].style.margin = "";
  }
  if (folder.style) folder.style.minHeight = "";
};
Helpers.installFolderLayout = function(folder, folderPath, icons) {
  if (!folder || !folderPath) return;
  Helpers.clearFolderLayout(folder);
  folder._layoutFolder = folderPath;
  folder._layoutIcons = Helpers.normalizeLayoutIcons(icons);
  var os2 = window.os;
  if (os2 && typeof os2.watchLayout === "function") {
    folder._layoutUnwatch = os2.watchLayout(folderPath, function(nextIcons) {
      if (folder._layoutFolder !== folderPath) return;
      folder._layoutIcons = Helpers.normalizeLayoutIcons(nextIcons);
      Helpers.repositionFolderIcons(folder);
    });
  }
  var items = folder.querySelectorAll(".file-item");
  for (var i = 0; i < items.length; i++) {
    items[i]._layoutFolder = folderPath;
    if (!items[i]._layoutName) {
      var label = items[i].querySelector("label");
      items[i]._layoutName = label ? String(label.textContent || "") : "";
    }
  }
  Helpers.repositionFolderIcons(folder);
};
Helpers.repositionFolderIcons = function(folder) {
  if (!folder || !folder._layoutFolder) return;
  var nodes = folder.querySelectorAll(".file-item");
  var elements2 = [];
  var i;
  for (i = 0; i < nodes.length; i++) {
    if (!nodes[i] || !nodes[i]._layoutName) continue;
    if (nodes[i]._layoutFolder && nodes[i]._layoutFolder !== folder._layoutFolder) continue;
    elements2.push(nodes[i]);
  }
  var icons = Helpers.normalizeLayoutIcons(folder._layoutIcons);
  var itemW = 80, itemH = 88, cellW = 88, cellH = 96, pad = 8;
  var width = folder.clientWidth || (folder.getBoundingClientRect ? folder.getBoundingClientRect().width : 0) || 1024;
  var scrollable = Helpers.hasScrollableAncestor(folder);
  var height = folder.clientHeight || (folder.getBoundingClientRect ? folder.getBoundingClientRect().height : 0) || (window.innerHeight || 768);
  var maxX = Math.max(0, width - itemW);
  var maxY = scrollable ? Infinity : Math.max(0, height - itemH);
  var occupied = [];
  var pending = [];
  var maxBottom = 0;
  function overlaps(x, y) {
    for (var j = 0; j < occupied.length; j++) {
      var o = occupied[j];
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
    var icon = icons[elements2[i]._layoutName];
    if (icon) place(elements2[i], icon.x, icon.y);
    else pending.push(elements2[i]);
  }
  var maxCols = Math.max(1, Math.floor((width - pad) / cellW));
  var maxRows = scrollable ? 1e3 : Math.max(1, Math.floor((maxY - pad) / cellH) + 1);
  function findFree() {
    for (var row = 0; row < maxRows; row++) {
      for (var col = 0; col < maxCols; col++) {
        var x = pad + col * cellW;
        var y = pad + row * cellH;
        if (!scrollable && y > maxY) y = maxY;
        if (!overlaps(x, y)) return { x, y };
      }
    }
    return { x: pad, y: scrollable ? pad + maxRows * cellH : maxY };
  }
  for (i = 0; i < pending.length; i++) {
    var spot = findFree();
    place(pending[i], spot.x, spot.y);
  }
  if (scrollable) {
    var parentHeight = folder.parentElement ? folder.parentElement.clientHeight : 0;
    var minHeight = Math.max(maxBottom + pad, parentHeight);
    folder.style.minHeight = Helpers.toPixels(minHeight);
  }
};
Helpers.saveDroppedIconPosition = function(folder, element, x, y) {
  if (!folder || !folder._layoutFolder || !element || !element._layoutName) return;
  if (element._layoutFolder && element._layoutFolder !== folder._layoutFolder) return;
  element._layoutFolder = folder._layoutFolder;
  var icons = Helpers.normalizeLayoutIcons(folder._layoutIcons);
  icons[element._layoutName] = { x: Math.round(x), y: Math.round(y) };
  folder._layoutIcons = icons;
  var parentHeight = folder.parentElement ? folder.parentElement.clientHeight : 0;
  var needed = y + 88 + 8;
  var current = parseFloat(folder.style.minHeight) || 0;
  if (needed > current) folder.style.minHeight = Helpers.toPixels(Math.max(needed, parentHeight));
  var os2 = window.os;
  if (os2 && typeof os2.saveLayout === "function") os2.saveLayout(folder._layoutFolder, icons, function() {
  });
};
Helpers.prepareFileItem = function(element, item) {
  var downEvent = capabilities.supportsPointer ? "pointerdown" : "mousedown";
  element.id = "lv-file-" + ++fileItemCounter;
  element.draggable = true;
  if (item && item.file !== void 0) element.lvFile = item.file;
  element.addEventListener(downEvent, function(ev) {
    if (ev.button !== void 0 && ev.button !== 0) return;
    ev.stopPropagation();
    Helpers.selectFileItem(element);
  }, false);
  element.addEventListener("click", function() {
    if (item.onFileClick) item.onFileClick(element.lvFile || null, element);
  }, false);
  element.addEventListener("dblclick", function() {
    if (item.onFileDoubleClick) item.onFileDoubleClick(element.lvFile || null, element);
  }, false);
  element.addEventListener("dragstart", function(ev) {
    if (!ev.dataTransfer) return;
    var image = element.querySelector("img");
    if (image && typeof ev.dataTransfer.setDragImage === "function")
      ev.dataTransfer.setDragImage(image, image.offsetWidth / 2, image.offsetHeight / 2);
    ev.dataTransfer.effectAllowed = "move";
    var fileData = item.file;
    var filePath = "";
    if (typeof fileData === "string") filePath = fileData;
    else if (fileData && typeof fileData.path === "string") filePath = fileData.path;
    else if (fileData && typeof fileData.file === "string") filePath = fileData.file;
    var dragPayload = {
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
  element.addEventListener("dragend", function() {
    element.classList.remove("dragging");
  }, false);
};
Helpers.createList = function(items) {
  var list = document.createElement("ul");
  items.forEach(function(item) {
    if (!item) return;
    var li = document.createElement("li");
    if ("state" in item) {
      var label = document.createElement("label");
      label.appendChild(document.createTextNode(item.label));
      var toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.checked = !!item.state;
      toggle.onchange = function() {
        item.onInput(toggle.checked);
      };
      label.appendChild(toggle);
      li.appendChild(label);
    } else if ("options" in item && "onInput" in item) {
      var label = document.createElement("label");
      label.appendChild(document.createTextNode(item.label));
      var select = document.createElement("select");
      (item.options || []).forEach(function(option) {
        var optionElement = document.createElement("option");
        optionElement.value = option.value;
        optionElement.textContent = option.label;
        select.appendChild(optionElement);
      });
      select.value = item.value == null ? "" : String(item.value);
      select.onchange = function() {
        item.onInput(select.value);
      };
      label.appendChild(select);
      li.appendChild(label);
    } else if ("onClick" in item) {
      var button = document.createElement("button");
      button.onclick = function() {
        item.onClick();
      };
      button.textContent = item.label;
      li.appendChild(button);
    } else if ("value" in item && "onInput" in item) {
      var label = document.createElement("label");
      label.appendChild(document.createTextNode(item.label));
      var input2 = document.createElement("input");
      try {
        input2.type = item.type || "text";
      } catch (ex) {
        console.warn("Couldn't craeate an input file dof this type because it rpolly doens't exist in this rbwoser: ", ex);
      }
      var isNumeric = item.type === "number" || item.type === "range";
      if (isNumeric) {
        if (typeof item.min === "number") input2.min = String(item.min);
        if (typeof item.max === "number") input2.max = String(item.max);
        if (typeof item.step === "number") input2.step = String(item.step);
      }
      input2.value = item.value == null ? "" : String(item.value);
      if (item.placeholder) input2.placeholder = item.placeholder;
      var valueLabel = null;
      if (item.type === "range") {
        valueLabel = document.createElement("span");
        valueLabel.className = "ui-range-value";
        valueLabel.textContent = input2.value;
      }
      var emit = function() {
        var v2 = isNumeric ? Number(input2.value) : input2.value;
        if (valueLabel) valueLabel.textContent = String(input2.value);
        item.onInput(v2);
      };
      input2.onchange = emit;
      if (item.type === "range" || item.live) input2.oninput = emit;
      label.appendChild(input2);
      if (valueLabel) label.appendChild(valueLabel);
      li.appendChild(label);
    } else if ("fileInput" in item && "onFiles" in item) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = item.label;
      var fileInput = document.createElement("input");
      fileInput.type = "file";
      if (item.accept) fileInput.accept = item.accept;
      fileInput.hidden = true;
      fileInput.onchange = function() {
        item.onFiles(fileInput.files);
        fileInput.value = "";
      };
      button.onclick = function() {
        fileInput.click();
      };
      li.appendChild(button);
      li.appendChild(fileInput);
    } else if ("icon" in item) {
      var image = document.createElement("img");
      image.src = item.icon;
      image.draggable = false;
      var isPixelatedIcon = !!(item && (item.iconPixelated || item.pixelated || item.pixelatedIcon || item.isPixelated || item.file && typeof item.file === "object" && (item.file.iconPixelated || item.file.pixelated || item.file.pixelatedIcon || item.file.isPixelated || item.file.meta && (item.file.meta.iconPixelated || item.file.meta.pixelated))));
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
Helpers.createHeader = function(text) {
  var h = document.createElement("h2");
  h.appendChild(document.createTextNode(text));
  return h;
};
function Launchpad() {
  this.element = null;
  this.list = document.createElement("ul");
  this._isMobile = true;
  this.onAppLaunch = null;
  this.toggleButton = null;
}
function MobileFrameManager() {
  this._frames = {};
  this._activeId = null;
  this._container = null;
}
MobileFrameManager.prototype.init = function(container) {
  this._container = container;
};
MobileFrameManager.prototype.open = function(app) {
  if (!app.id || !app.src || !this._container) return;
  if (this._frames[app.id]) {
    this._showFrame(app.id);
    return;
  }
  var frame = document.createElement("iframe");
  frame.setAttribute("frameborder", "0");
  frame.src = app.src;
  this._frames[app.id] = frame;
  this._container.appendChild(frame);
  this._showFrame(app.id);
};
MobileFrameManager.prototype._showFrame = function(id) {
  if (!this._container) return;
  var keys = Object.keys(this._frames);
  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    if (key) {
      var frame = this._frames[key];
      if (frame) frame.style.display = key === id ? "block" : "none";
    }
  }
  this._activeId = id;
  this._container.classList.add("open");
};
MobileFrameManager.prototype.hide = function() {
  if (!this._container) return;
  this._container.classList.remove("open");
};
MobileFrameManager.prototype.goBack = function() {
  if (!this._activeId) return false;
  var frame = this._frames[this._activeId];
  if (frame && frame.contentWindow) {
    frame.contentWindow.history.back();
    return true;
  }
  return false;
};
MobileFrameManager.prototype.getActiveFrame = function() {
  if (!this._activeId) return null;
  return this._frames[this._activeId] || null;
};
MobileFrameManager.prototype.getActiveId = function() {
  return this._activeId;
};
var mobileFrameManager = new MobileFrameManager();
window.mobileFrameManager = mobileFrameManager;
Launchpad.prototype.init = function(element) {
  var closeButton = document.createElement("button");
  var self2 = this;
  closeButton.onclick = function() {
    self2.close();
  };
  closeButton.textContent = "Close";
  element.appendChild(closeButton);
  element.appendChild(this.list);
  this.element = element;
  this.toggleButton = document.getElementById("start-button");
  this._syncToggle();
  var container = document.getElementById("main-frame");
  if (container) mobileFrameManager.init(container);
};
Launchpad.prototype._syncToggle = function() {
  if (!this.toggleButton) return;
  var open = this.isOpen;
  this.toggleButton.classList.toggle("active", open);
  this.toggleButton.setAttribute("aria-expanded", String(open));
};
Launchpad.prototype.open = function() {
  if (!this.element) return;
  this.element.classList.add("open");
  this._syncToggle();
};
Launchpad.prototype.close = function() {
  if (!this.element) return;
  this.element.classList.remove("open");
  this._syncToggle();
};
Launchpad.prototype.toggle = function() {
  if (!this.element) return;
  if (this.isOpen) this.close();
  else this.open();
};
Object.defineProperty(Launchpad.prototype, "isOpen", {
  get: function() {
    return Boolean(this.element && this.element.classList.contains("open"));
  }
});
Launchpad.prototype._createMobileButton = function(app) {
  var title = app && app.title || "?";
  var openButton = document.createElement("button");
  openButton.appendChild(document.createTextNode(title.charAt(0).toUpperCase()));
  if (app && app.accentColor) openButton.style.background = app.accentColor;
  var iconUrl = app && app.iconUrl;
  if (iconUrl) {
    var icon = document.createElement("img");
    icon.onload = function() {
      openButton.textContent = "";
      openButton.appendChild(icon);
    };
    icon.src = iconUrl;
    icon.alt = app.title + " Logo";
    if (app && app.iconPixelated) {
      icon.classList.add("pixelated", "icon-pixelated", "pixelated-icon");
      icon.style.imageRendering = "pixelated";
    }
  }
  return openButton;
};
Launchpad.prototype.addApp = function(app) {
  var appElement = document.createElement("li");
  var openButton;
  if ("createOpenButton" in app) {
    openButton = app.createOpenButton();
  } else {
    openButton = this._createMobileButton(app);
    openButton.onclick = function() {
      var os2 = window.os;
      if (os2 && typeof os2.openAppById === "function" && app && app.id) {
        os2.openAppById(app.id);
        if (launchpad) launchpad.close();
        return;
      }
      var wm = window.windowManager;
      if (wm && typeof wm.openApp === "function") {
        wm.openApp(app);
        if (launchpad) launchpad.close();
        return;
      }
      if (wm && typeof wm.launchApp === "function") {
        var dialog = app && app.multiple ? wm.spawnApp(app) : wm.windows && app && app.id ? wm.windows[app.id] : null;
        if (!dialog) dialog = wm.launchApp(app);
        if (dialog && typeof dialog.launch === "function") dialog.launch();
        if (launchpad) launchpad.close();
        return;
      }
      mobileFrameManager.open(app);
    };
    var appLabel = document.createElement("label");
    appLabel.textContent = app && app.title || "Unknown";
    appElement.appendChild(appLabel);
  }
  appElement.appendChild(openButton);
  this.list.appendChild(appElement);
};
Object.defineProperty(Launchpad.prototype, "isMobile", {
  get: function() {
    return this._isMobile;
  },
  set: function(value) {
    this._isMobile = value;
  }
});
var canSave = true;
var hasLocalStorage = false;
var isLocal = location.protocol === "file:" || location.hostname === "localhost";
try {
  hasLocalStorage = typeof localStorage !== "undefined";
} catch (ex) {
  hasLocalStorage = false;
}
if (!hasLocalStorage) canSave = false;
function getSiteName(url) {
  var domain = Helpers.getDomain(url);
  if (!domain) return "";
  var parts = domain.split(".");
  var name = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  return name.charAt(0).toUpperCase() + name.slice(1);
}
function handleStorageException(exception) {
  console.error(exception);
  console.warn("A problem occurred, app state saving has been disabled for this session.");
  canSave = false;
}
function AppManager() {
  this._apps = {};
  this._wallpapers = {};
  this._wallpaper = null;
  this._fileTypes = {};
}
function normalizeFileExtension(extension) {
  return String(extension || "").replace(/^\./, "").toLowerCase();
}
AppManager.prototype.registerFileType = function(extension, appId) {
  var key = normalizeFileExtension(extension);
  if (key && appId) this._fileTypes[key] = appId;
};
AppManager.prototype.getAppForFileType = function(extension) {
  var key = normalizeFileExtension(extension);
  return key ? this._fileTypes[key] || null : null;
};
Object.defineProperty(AppManager.prototype, "fileTypes", {
  get: function() {
    return this._fileTypes;
  }
});
AppManager.prototype.addApp = function(app) {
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
};
AppManager.prototype.addApps = function() {
  for (var i = 0; i < arguments.length; i++)
    if (arguments[i] instanceof Array) arguments[i].forEach(this.addApp, this);
};
AppManager.prototype.getApp = function(id) {
  if (!id) return null;
  return this._apps[id] || null;
};
AppManager.prototype.fetchAppHtml = function(app) {
  var url = app && (app.distSrc || app.src);
  if (!url || typeof Helpers === "undefined" || typeof Helpers.fetchAppHtml !== "function") return Promise.resolve(null);
  return Helpers.fetchAppHtml(url);
};
AppManager.prototype.removeApp = function(id) {
  if (!id) return;
  delete this._apps[id];
  this._fileTypes = {};
  this.forEachApp(function(app) {
    if (!(app.fileTypes instanceof Array)) return;
    app.fileTypes.forEach(function(extension) {
      this.registerFileType(extension, app.id);
    }, this);
  }, this);
};
AppManager.prototype._forEach = function(map, callback) {
  if (typeof callback !== "function") return;
  for (var id in map)
    if (map.hasOwnProperty(id) && map[id]) callback(map[id], id);
};
AppManager.prototype.forEachApp = function(callback) {
  this._forEach(this._apps, callback);
};
AppManager.prototype.forEachWallpaper = function(callback) {
  this._forEach(this._wallpapers, callback);
};
Object.defineProperties(AppManager.prototype, {
  apps: {
    get: function() {
      return this._apps;
    }
  },
  installedApps: {
    get: function() {
      if (!hasLocalStorage) return [];
      try {
        var string = localStorage.getItem("installedApps");
        if (string === null) return [];
        var apps = JSON.parse(string);
        return apps instanceof Array ? apps : [];
      } catch (exception) {
        if (exception instanceof Error) console.error(exception.message);
        return [];
      }
    }
  }
});
AppManager.prototype.saveApp = function(app) {
  if (!canSave || !hasLocalStorage) return;
  if (!app || typeof app !== "object" || !app.id) return;
  try {
    var apps = this.installedApps;
    if (apps.some(function(existing) {
      return existing.id === app.id;
    })) return;
    apps.push(app);
    localStorage.setItem("installedApps", JSON.stringify(apps));
  } catch (exception) {
    handleStorageException(exception);
  }
};
AppManager.prototype.loadApps = function() {
  if (!canSave || !hasLocalStorage) return;
  var self2 = this;
  try {
    this.installedApps.forEach(function(app) {
      if (app && app.src) self2.addApp(app);
    });
  } catch (exception) {
    handleStorageException(exception);
  }
};
AppManager.prototype.createApp = function(url, title, id, iconUrl, iconPixelated) {
  var app = {
    src: url,
    id: id || "custom." + Helpers.getDomain(url),
    title: title || getSiteName(url)
  };
  if (iconUrl) app.iconUrl = iconUrl;
  if (iconPixelated) app.iconPixelated = !!iconPixelated;
  return app;
};
AppManager.prototype.setWallpaper = function(id) {
  var wallpaper2 = document.getElementById("wallpaper");
  var wallpaperFrame = wallpaper2 && wallpaper2.querySelector ? wallpaper2.querySelector("iframe") : null;
  if (!(wallpaperFrame instanceof HTMLIFrameElement)) wallpaperFrame = document.getElementById("wallpaper-frame");
  if (!(wallpaperFrame instanceof HTMLIFrameElement)) return;
  var app = this.getApp(id);
  if (!app) return;
  wallpaperFrame.onerror = function() {
    if (app && app.distSrc) wallpaperFrame.src = app.distSrc;
  };
  wallpaperFrame.classList.remove("wallpaper-loaded");
  wallpaperFrame.src = isLocal ? app.src : app.distSrc || app.src;
};
AppManager.prototype.openAppInIFrame = function(id, frame, onLoad2) {
  var timeout = -1;
  var src = null;
  frame.onload = function() {
    clearTimeout(timeout);
    if (onLoad2) onLoad2(src);
  };
  var application = this.getApp(id);
  if (!application) return;
  var baseUrls = [application.src, application.distSrc];
  if (!isLocal) baseUrls.reverse();
  var fallbackUrls = baseUrls.concat(application.altUrls);
  var index = 0;
  function tryNext() {
    var url = fallbackUrls[index++];
    if (index >= fallbackUrls.length || !frame || !url) return;
    frame.src = url;
    src = url;
    clearTimeout(timeout);
    timeout = setTimeout(tryNext, 3e3);
  }
  frame.addEventListener("error", tryNext);
  tryNext();
};
AppManager.prototype.reloadWallpaper = function() {
  if (this._wallpaper) this.setWallpaper(this._wallpaper.id);
};
var appManager = new AppManager();
window.appManager = appManager;
"use strict";
var useTransform = true, useScale = false;
var isLocal = location.protocol === "file:" || location.hostname === "localhost";
var allowUpdateRateLimit = false;
var defaultWindowWidth = 640;
var defaultWindowHeight = 480;
var capabilities = {
  supportsTransitions: true,
  supportsTransform: true,
  supportsPointer: typeof window !== "undefined" && "PointerEvent" in window && !("MSPointerEvent" in window)
};
(function() {
  var style = document.createElement("div").style;
  capabilities.supportsTransitions = "transition" in style || "WebkitTransition" in style || "MozTransition" in style || "OTransition" in style || "msTransition" in style;
  capabilities.supportsTransform = "transform" in style || "webkitTransform" in style || "msTransform" in style || "mozTransform" in style || "OTransform" in style;
})();
if (!capabilities.supportsTransform) useTransform = false;
if (document.documentMode && document.documentMode < 9) allowUpdateRateLimit = false;
if (document.documentMode && document.documentMode < 8) useScale = true;
var flags = (function() {
  var _noBlurFullscreen = true;
  var _useTransform = useTransform;
  var _useScale = useScale;
  var _compositorResize = true;
  var _useViewTransitionMaximize = true;
  var _preserveMaximizeAspect = false;
  var _exposeAndDesktops = true;
  var _enableExtensions = true;
  function setCompositorResize(value) {
    document.body.classList.toggle("compositor-animations", !!value);
    if (value) _useViewTransitionMaximize = false;
    _compositorResize = value;
  }
  return {
    /** @type {boolean} */
    aeroSnap: true,
    /** @type {boolean} */
    updateRateLimit: allowUpdateRateLimit,
    /** @type {boolean} */
    useDragOverlay: true,
    /** @type {boolean} */
    broadcastWindowMoves: !document.documentMode,
    /** @type {boolean} */
    useAnimations: true,
    /** @type {boolean} */
    ieDropCompatibleMode: false,
    /** @type {boolean} */
    bootAnimation: true,
    /** @type {boolean} */
    verboseLogs: false,
    /** @type {boolean} */
    loadDialogs: false,
    /** @type {boolean} */
    desktopButtons: true,
    /** @type {boolean} */
    unsandboxedWallpapers: false,
    get noBlurFullscreen() {
      return _noBlurFullscreen || false;
    },
    set noBlurFullscreen(value) {
      _noBlurFullscreen = !!value;
      updateFullscreenBlurState();
    },
    get useTransform() {
      return _useTransform || false;
    },
    set useTransform(value) {
      _useTransform = value;
      windowManager.forEachWindow(function(dialog) {
        dialog.useTransform = value;
      });
    },
    get useScale() {
      return _useScale || false;
    },
    set useScale(value) {
      _useScale = value;
      windowManager.forEachWindow(function(dialog) {
        dialog.useScale = value;
      });
    },
    get compositorResize() {
      return _compositorResize || false;
    },
    set compositorResize(value) {
      setCompositorResize(value);
    },
    get useViewTransitionMaximize() {
      return _useViewTransitionMaximize || false;
    },
    set useViewTransitionMaximize(value) {
      if (value) setCompositorResize(false);
      _useViewTransitionMaximize = value;
    },
    get preserveMaximizeAspect() {
      return _preserveMaximizeAspect || false;
    },
    set preserveMaximizeAspect(value) {
      document.body.classList.toggle("preserve-aspect", !!value);
      _preserveMaximizeAspect = value;
    },
    get exposeAndDesktops() {
      return _exposeAndDesktops || false;
    },
    set exposeAndDesktops(value) {
      _exposeAndDesktops = value;
      if (window.desktopManager && typeof window.desktopManager.setExpos\u00E9Enabled === "function")
        window.desktopManager.setExpos\u00E9Enabled(value);
    },
    get enableExtensions() {
      return _enableExtensions || false;
    },
    set enableExtensions(value) {
      _enableExtensions = value;
      window.windowManager.extensions.forEach(function(ext) {
        window.windowManager.toggleExtensionEnabled(ext, value);
      });
    }
  };
})();
function WindowManager() {
  this._windows = {};
  this._windowStates = null;
  this._extensionStates = null;
  this._extensionLoadHookAdded = false;
  this._isWindowUpdatesEnabled = false;
  this.isDragging = false;
  this.dragAction = new DragAction();
  this.snapFullThreshold = 30;
  this.snapSideThreshold = 30;
  this.heightSnapReleaseThreshold = 10;
  this.snapGapWidth = 0.5;
  this.snapInsertGaps = true;
  this._snapZone = "";
  this.pointerPosition = { x: 0, y: 0 };
  this._heightSnapReleased = false;
  this.activeDialog = null;
  this.topZ = 100;
  this.loaded = false;
  this.canSave = true;
  this._suspendSave = 0;
  try {
    var hasLocalStorage2 = typeof localStorage !== "undefined";
    if (!hasLocalStorage2) this.canSave = false;
  } catch (ex) {
    console.warn("Local storage access denied.", ex);
  }
  this.ticking = false;
  this._pendingDragEvent = null;
  this.flipped = false;
  this.focusedDialog = null;
  this.synchronizing = false;
  this.channel = "BroadcastChannel" in window && new BroadcastChannel("lvos") || null;
  if (this.channel) this.channel.onmessage = function(ev) {
    var data = ev.data;
    if (typeof data === "string") try {
      data = JSON.parse(data);
    } catch (ex) {
      return console.warn(ex);
    }
    if (!data || typeof data !== "object" || typeof data.type !== "string") return;
    windowManager.handleBroadcast(data.type, data.data, data.id);
  };
  var self2 = this;
  this.resizeHandler = function() {
    WindowManager.updateWindowRect();
    self2.forEachWindow(function(window2) {
      window2.update();
    });
  };
  this.windowDragEvent = function(event2) {
    try {
      if (event2 && !event2.which && !event2.button && event2.buttons === 0 && self2.isDragging)
        return self2.disableDialogDrag();
      Helpers.cancelDomEvent(event2);
      var isTouch = "pointerType" in event2 && event2.pointerType === "touch";
      self2.setPointerPosition(event2.clientX, event2.clientY);
      if (flags.updateRateLimit) {
        self2._pendingDragEvent = event2;
        if (self2.ticking) return;
        self2.ticking = true;
        window.requestAnimationFrame(function() {
          var pending = self2._pendingDragEvent;
          self2._pendingDragEvent = null;
          self2.ticking = false;
          if (!pending) return;
          var touch = "pointerType" in pending && pending.pointerType === "touch";
          windowManager.handleWindowDrag(pending.clientX, pending.clientY, touch);
        });
      } else windowManager.handleWindowDrag(event2.clientX, event2.clientY, isTouch);
    } catch (ex) {
      console.warn(ex);
    }
  };
  this.snapGroups = /* @__PURE__ */ new Map();
  this.extensions = [];
}
Object.defineProperties(WindowManager.prototype, {
  windows: {
    get: function() {
      return this._windows;
    }
  },
  windowStates: {
    get: function() {
      if (!this._windowStates) this._loadStates();
      return this._windowStates;
    }
  }
});
WindowManager.prototype._loadStates = function() {
  try {
    var wState = localStorage.getItem("windowState");
    if (wState !== null) this._windowStates = JSON.parse(wState);
    var exState = localStorage.getItem("extensionState");
    if (exState !== null) this._extensionStates = JSON.parse(exState);
  } catch (ex) {
    console.warn(ex);
  }
};
Object.defineProperties(WindowManager.prototype, {
  extensionStates: {
    get: function() {
      if (!this._extensionStates) this._loadStates();
      return this._extensionStates;
    }
  },
  state: {
    get: function() {
      var state = {};
      windowManager.forEachWindow(function(window2, id) {
        state[id] = window2.getState();
      });
      return state;
    }
  },
  isWindowUpdatesEnabled: {
    get: function() {
      return this._isWindowUpdatesEnabled;
    },
    set: function(value) {
      if (value) window.addEventListener("resize", this.resizeHandler, false);
      else window.removeEventListener("resize", this.resizeHandler, false);
      this._isWindowUpdatesEnabled = value;
    }
  }
});
WindowManager.prototype.setTopZ = function(topZ) {
  this.topZ = topZ;
};
WindowManager.prototype.saveState = function() {
  if (!this.loaded || this._suspendSave || window.top !== window.self) return;
  if (!this.canSave || !("localStorage" in window)) return;
  try {
    var state = Object.assign({}, this.windowStates, this.state);
    this._windowStates = state;
    localStorage.setItem("windowState", JSON.stringify(state));
  } catch (exception) {
    handleStorageException(exception);
  }
};
WindowManager.prototype.loadState = function(dialog) {
  if (!this.canSave || !("localStorage" in window)) return;
  try {
    this._suspendSave++;
    try {
      var windowStates = this.windowStates;
      this.loaded = true;
      if (!windowStates) return;
      if (dialog && dialog.id) {
        var state = windowStates[dialog.id];
        if (state) dialog.loadState(state);
        this.updateTopZ(dialog.z);
      } else {
        for (var id in windowStates) if (windowStates.hasOwnProperty(id)) try {
          var d = this.windows[id], state = windowStates[id];
          if (state) {
            if (d) d.loadState(state);
            else if (state.open) {
              var app = appManager.getApp(id);
              if (app) {
                var d2 = windowManager.launchApp(app);
                if (d2) d2.loadState(state);
              }
            }
          }
        } catch (ex) {
          console.warn(ex);
        }
        this.updateTopZ();
      }
    } finally {
      this._suspendSave--;
    }
  } catch (exception) {
    handleStorageException(exception);
  }
};
WindowManager.prototype.saveExtensionStates = function() {
  if (!this.canSave || !("localStorage" in window)) return;
  try {
    var states = this.extensionStates || {};
    this.extensions.forEach(function(ext) {
      states[ext.id] = ext.enabled === true;
    });
    this._extensionStates = states;
    localStorage.setItem("extensionState", JSON.stringify(states));
  } catch (exception) {
    handleStorageException(exception);
  }
};
WindowManager.prototype.restoreExtensionStates = function() {
  var states = this.extensionStates;
  if (!states) return;
  var self2 = this;
  this.extensions.forEach(function(ext) {
    if (states && typeof states[ext.id] === "boolean") self2.toggleExtensionEnabled(ext, states[ext.id]);
  });
};
WindowManager.prototype.forEachWindow = function(callback, thisArg) {
  var context = thisArg || this;
  for (var id in this.windows) if (this.windows.hasOwnProperty(id)) {
    var dialog = this.windows[id];
    if (dialog && callback.call(
      /** @type {T} */
      context,
      dialog,
      id
    )) break;
  }
};
WindowManager.prototype.synchronizeStates = function() {
  this.forEachWindow(function(dialog) {
    dialog.reportState();
  });
};
WindowManager.prototype.createAppFromElement = function(element) {
  return { id: element.id, exists: true };
};
WindowManager.prototype.loadApp = function(application) {
  try {
    appManager.addApp(application);
    if (flags.desktopButtons) addLaunchButton(createLaunchButton(application));
    if (flags.loadDialogs)
      return this.launchApp(application);
  } catch (ex) {
    console.warn("App load failed", ex);
    return null;
  }
};
WindowManager.prototype.launchApp = function(application) {
  try {
    return this._windows[application.id] = new Dialog(application);
  } catch (ex) {
    console.warn("App launch failed", ex);
    return null;
  }
};
WindowManager.prototype.openApp = function(application) {
  var multiple = application.multiple;
  var existing = !multiple && this.windows[application.id];
  var dialog = multiple ? this.spawnApp(application) : existing || this.launchApp(application);
  if (!dialog) return null;
  if (!multiple && !existing) this.loadState(dialog);
  if (dialog.isOpen && dialog._stateOpen !== false) {
    dialog.activate();
    dialog.setZ();
  } else dialog.launch();
  return dialog;
};
WindowManager.prototype.spawnApp = function(application) {
  if (!application || !application.id) return null;
  var id = application.id, n = 1;
  while (this._windows[id]) id = application.id + "#" + ++n;
  return this.launchApp(Object.assign({}, application, { id }));
};
WindowManager.prototype.installApp = function(url, title, id, iconUrl, iconPixelated) {
  var application = { src: url, id: id || "custom." + Helpers.getDomain(url), title: title || Helpers.getSiteName(url) || "unkle" };
  if (iconUrl) application.iconUrl = iconUrl;
  if (iconPixelated) application.iconPixelated = !!iconPixelated;
  this.loadApp(application);
  if (!this.windows[application.id]) this.launchApp(application);
  this.saveInstalledApp(application);
};
Object.defineProperty(WindowManager.prototype, "installedApps", {
  get: function() {
    if (typeof localStorage === "undefined") return [];
    try {
      var string = localStorage.getItem("installedApps");
      if (!string) return [];
      var apps = JSON.parse(string);
      return apps instanceof Array ? apps : [];
    } catch (ex) {
      console.warn(ex);
      return [];
    }
  }
});
WindowManager.prototype.saveInstalledApp = function(application) {
  if (!this.canSave || typeof localStorage === "undefined") return;
  try {
    var apps = this.installedApps;
    if (apps.some(function(app) {
      return app.id === application.id;
    })) return;
    apps.push(application);
    localStorage.setItem("installedApps", JSON.stringify(apps));
  } catch (exception) {
    handleStorageException(exception);
  }
};
WindowManager.prototype.loadInstalledApps = function() {
  if (!this.canSave || typeof localStorage === "undefined") return;
  try {
    this.installedApps.forEach(function(app) {
      if (app && app.src) this.loadApp(app);
    }, this);
  } catch (exception) {
    handleStorageException(exception);
  }
};
WindowManager.prototype.installAppProxied = function(url, proxyUrl) {
  this.installApp((proxyUrl || (proxyUrl = "https://browz.netlify.app/browz-set-cookie/")) + url, Helpers.getSiteName(url) || "unkle", "custom." + Helpers.getDomain(url), Helpers.getFaviconUrl(url));
};
WindowManager.prototype.dropApplication = function(application, x, y, offset, state) {
  var dialog;
  if (application.multiple) dialog = this.spawnApp(application);
  else {
    if (!this.windows[application.id]) this.loadApp(application);
    if (!this.windows[application.id]) this.launchApp(application);
    dialog = this.windows[application.id];
  }
  if (!dialog) return null;
  dialog.target.classList.remove("animating");
  dialog.loadState(state || { x: dialog.x, y: dialog.y });
  dialog.launch();
  dialog.setZ();
  if (typeof x === "number" && typeof y === "number")
    dialog.moveCenterTo(x - (offset ? offset.x : 0), y - (offset ? offset.y : 0), false);
  if (flags.aeroSnap) {
    var section = this.getSnapContainer(dialog);
    var snapZone = this.getSnapZone(x, y, section);
    if (snapZone) this.snapDialog(dialog, snapZone);
  }
  void dialog.target.offsetLeft;
  return dialog;
};
WindowManager.prototype.toggleDragging = function(enabled) {
  ClickOffset.toggleDragEventHandler(enabled, this.windowDragEvent, "grabbing");
  this.isDragging = enabled;
};
WindowManager.prototype.getVisualizerApps = function() {
  var apps = [];
  this.forEachWindow(function(dialog) {
    if (dialog.application.audioVisualizer) apps.push(dialog.application);
  });
  return apps;
};
WindowManager.prototype.injectApplications = function() {
  for (var i = 0; i < arguments.length; i++)
    arguments[i].forEach(windowManager.loadApp, windowManager);
  windowManager.loadState();
};
WindowManager.windowRectInset = { top: 0, left: -100, right: -100, bottom: -100 };
WindowManager._windowRect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
WindowManager.updateWindowRect = function() {
  var rect = WindowManager._windowRect;
  rect.width = window.innerWidth || document.documentElement && document.documentElement.clientWidth || document.body && document.body.clientWidth || 0;
  rect.height = window.innerHeight || document.documentElement && document.documentElement.clientHeight || document.body && document.body.clientHeight || 0;
  var inset = WindowManager.windowRectInset;
  rect.top = inset.top !== null ? inset.top : -Infinity;
  rect.left = inset.left !== null ? inset.left : -Infinity;
  rect.right = inset.right !== null ? rect.width - inset.right : Infinity;
  rect.bottom = inset.bottom !== null ? rect.height - inset.bottom : Infinity;
};
Object.defineProperty(WindowManager, "windowRect", {
  get: function() {
    return WindowManager._windowRect;
  }
});
WindowManager.prototype.focusDialog = function(dialog) {
  if (this.focusedDialog !== null && this.focusedDialog.target)
    this.focusedDialog.target.removeAttribute("focus");
  dialog.target.setAttribute("focus", String(true));
  this.focusedDialog = dialog;
};
WindowManager.prototype.initializeDialogs = function() {
  var self2 = this;
  var stop = function() {
    self2.disableDialogDrag();
  };
  var event2 = capabilities.supportsPointer ? "pointerup" : "mouseup";
  if (typeof document !== "undefined") document.addEventListener(event2, stop, false);
  if (typeof window !== "undefined") window.addEventListener(event2, stop, false);
  if (typeof window !== "undefined") window.addEventListener(event2, stop, true);
  if (capabilities.supportsPointer && typeof document !== "undefined")
    document.addEventListener("pointercancel", stop, false);
  if (capabilities.supportsPointer && typeof window !== "undefined")
    window.addEventListener("pointercancel", stop, false);
  if (capabilities.supportsPointer && typeof window !== "undefined")
    window.addEventListener("pointercancel", stop, true);
  if (!capabilities.supportsPointer && typeof document !== "undefined")
    document.addEventListener("mouseup", stop, false);
  if (!capabilities.supportsPointer && typeof window !== "undefined")
    window.addEventListener("mouseup", stop, false);
  this.dragAction.set(0);
  if (typeof document !== "undefined") {
    var dialogs = document.getElementsByClassName("window");
    for (var i = 0; i < dialogs.length; i++) {
      var element = dialogs[i];
      if (Helpers.isElement(element))
        self2.loadApp(self2.createAppFromElement(element));
    }
  }
  this.loadState();
};
WindowManager.prototype.windowActivationEvent = function(event2, dialog, id) {
  try {
    var node = event2 && (event2.target || event2.srcElement);
    var isInteractive = false;
    while (node && Helpers.isElement(node) && node.nodeType === 1) {
      var tn = (node.tagName || "").toLowerCase();
      if (tn === "input" || tn === "textarea" || tn === "select" || tn === "button" || tn === "a" || tn === "label" || tn === "output") {
        isInteractive = true;
        break;
      }
      if (node.hasAttribute && node.hasAttribute("contenteditable")) {
        isInteractive = true;
        break;
      }
      node = node.parentElement;
    }
    if (isInteractive) {
      try {
        dialog.focus();
      } catch (ex) {
        console.warn(ex);
      }
      return dialog;
    }
  } catch (ex) {
    console.warn(ex);
  }
  Helpers.cancelDomEvent(event2);
  if (window.desktopManager && window.desktopManager.isExpos\u00E9) {
    var root = document.querySelector("main");
    if (root) {
      var section = dialog.target.closest("#window-section, .window-section"), origin = -1;
      if (section) for (var i = 0; i < window.desktopManager.desktops.length; i++) {
        var d = window.desktopManager.desktops[i];
        if (d && d.target === section) {
          origin = i;
          break;
        }
      }
      dialog._exposeOrigin = origin >= 0 ? { index: origin, x: dialog.x, y: dialog.y } : null;
      dialog.detachToRootKeepingVisual(root);
    }
  } else dialog.clearExpos\u00E9Visual();
  if (capabilities.supportsPointer && event2 && "pointerId" in event2 && event2.target instanceof HTMLElement && typeof event2.target.setPointerCapture === "function") try {
    var captureTarget = event2.target;
    captureTarget.setPointerCapture(event2.pointerId);
    var stopDrag = function() {
      captureTarget.removeEventListener("pointerup", stopDrag, false);
      captureTarget.removeEventListener("pointercancel", stopDrag, false);
      captureTarget.removeEventListener("lostpointercapture", stopDrag, false);
      windowManager.disableDialogDrag();
    };
    window.addEventListener("pointerup", stopDrag, false);
    window.addEventListener("pointercancel", stopDrag, false);
    window.addEventListener("lostpointercapture", stopDrag, false);
  } catch (ex) {
    console.warn(ex);
  }
  else {
    var stopDrag = function() {
      window.removeEventListener("mouseup", stopDrag, false);
      windowManager.disableDialogDrag();
    };
    window.addEventListener("mouseup", stopDrag, false);
  }
  this.activeDialog = dialog;
  this.isTouchDrag = event2 && "pointerType" in event2 && event2.pointerType === "touch";
  this.enableDialogDrag();
  this.dragAction.set(id || 0);
  dialog.setClickOffset(event2.clientX, event2.clientY);
  dialog.stopAnimating();
  dialog.activate();
  this._snapZone = "";
  this._heightSnapReleased = false;
  if (this.isTouchDrag && this.hasExtensionHook("onWindowDragStart"))
    this.notifyExtensions("onWindowDragStart", dialog, this.dragAction.direction, true);
  return dialog;
};
WindowManager.prototype.handleWindowDrag = function(newX, newY, isTouch) {
  if (!this.isDragging) return;
  var dialog = this.activeDialog;
  if (!dialog || !dialog.clickOffset) return;
  if (dialog.maximized) {
    if (!flags.aeroSnap) return;
    var snapSection = this.getSnapContainer(dialog);
    var area = this.snapArea(snapSection);
    dialog.remapClickOffset(0, 0, area.width, area.height);
    dialog.maximized = false;
  } else if (dialog.snapped) {
    var frame = dialog._snapFrame;
    if (frame) dialog.remapClickOffset(frame.x, frame.y, frame.width, frame.height);
    this.unsnapDialog(dialog);
  }
  var difference = { x: newX - dialog.clickOffset.clickPosition.x, y: newY - dialog.clickOffset.clickPosition.y };
  if (dialog.heightSnapped) {
    var gestureDirection = this.dragAction.direction;
    if (gestureDirection === 0) {
      if (difference.y > this.heightSnapReleaseThreshold) dialog.toggleHeightSnapped(false);
    } else if (gestureDirection && this.isVerticalResizeDirection(gestureDirection))
      this.leaveHeightSnappedByResize(dialog);
  }
  var dragScale = typeof dialog._exposeVisualScale === "number" && dialog._exposeVisualScale > 0 ? dialog._exposeVisualScale : 1;
  if (typeof dialog._exposeVisualScale === "number" && !dialog._exposeGrab && dialog.clickOffset && dialog.content) {
    var grabRect = dialog.content.getBoundingClientRect();
    if (grabRect.width) dialog._exposeGrab = {
      x: (dialog.clickOffset.clickPosition.x - grabRect.left) / dragScale,
      y: (dialog.clickOffset.clickPosition.y - grabRect.top) / dragScale
    };
  }
  this.dragAction.execute(dialog, dialog.clickOffset, dragScale === 1 ? difference : { x: difference.x / dragScale, y: difference.y / dragScale });
  this.setPointerPosition(newX, newY);
  var snap = !(window.desktopManager && window.desktopManager.isExpos\u00E9);
  if (snap) {
    var snapZone = this.getGestureSnapZone(dialog, this.dragAction.direction, newX, newY);
    var previousSnapZone = this._snapZone;
    if (snapZone !== previousSnapZone) {
      this._snapZone = snapZone;
      if (this.hasExtensionHook("onWindowSnapZoneChange"))
        this.notifyExtensions("onWindowSnapZoneChange", dialog, snapZone, previousSnapZone, !!isTouch, this.dragAction.direction);
    }
    if (this.hasExtensionHook("onWindowDragMove"))
      this.notifyExtensions("onWindowDragMove", dialog, { x: newX, y: newY, isTouch: !!isTouch, direction: this.dragAction.direction, snapZone: this._snapZone, previousSnapZone });
  } else this.updateExpos\u00E9DragScale(dialog, newX, newY);
  if (dialog.moveEvents && dialog.exchangeDialogMoveEvent) dialog.exchangeDialogMoveEvent(difference);
};
WindowManager.prototype.updateExpos\u00E9DragScale = function(dialog, x, y) {
  var desktopManager = window.desktopManager;
  if (!desktopManager || typeof dialog._exposeVisualScale !== "number" || !dialog.target || !dialog.content) return;
  var content = dialog.content;
  var grab = dialog._exposeGrab;
  if (!grab) return;
  var index = desktopManager.getDesktopIndexAt(x, y);
  var k = 1;
  if (index >= 0) {
    var desktop = desktopManager.desktops[index];
    if (!desktop) return;
    var desktopTarget = desktop.target;
    var area = desktopTarget.getBoundingClientRect();
    if (area.width && desktopTarget.offsetWidth) k = area.width / desktopTarget.offsetWidth;
  }
  if (!k) k = 1;
  var current = dialog._exposeContentScale || 1;
  if (Math.abs(k - current) >= 2e-3) {
    dialog._exposeContentScale = k;
    dialog._exposeVisualScale = k;
    content.style.transition = "scale 280ms cubic-bezier(0.44, 0.41, 0, 1)";
    content.style.scale = String(k);
    if (dialog._exposeScaleTimer) clearTimeout(dialog._exposeScaleTimer);
    dialog._exposeScaleTimer = setTimeout(function() {
      dialog._exposeScaleTimer = 0;
      content.style.transition = "";
    }, 300);
  }
  var rendered = content.getBoundingClientRect();
  var targetRect = dialog.target.getBoundingClientRect();
  if (!rendered.width || !targetRect.width) return;
  var renderedScale = dialog._exposeVisualWidth ? rendered.width / dialog._exposeVisualWidth : k;
  if (!renderedScale) return;
  content.style.transform = "translate(" + Helpers.toPixels((x - grab.x * renderedScale - targetRect.left) / renderedScale) + "," + Helpers.toPixels((y - grab.y * renderedScale - targetRect.top) / renderedScale) + ")";
};
WindowManager.prototype.getSnapZone = function(x, y, section) {
  var area = section || this.getSnapContainer();
  var rect = area ? area.getBoundingClientRect() : null;
  var left = rect ? rect.left : 0;
  var top = rect ? rect.top : 0;
  var right = rect ? rect.right : left + this.snapArea(area).width;
  var nearLeft = x <= left + this.snapSideThreshold;
  var nearRight = x >= right - this.snapSideThreshold;
  if (nearLeft && nearRight) return x - left <= right - x ? "left" : "right";
  if (nearLeft) return "left";
  if (nearRight) return "right";
  if (y <= top + this.snapFullThreshold) return "maximize";
  return "";
};
WindowManager.prototype.isVerticalResizeDirection = function(direction) {
  return direction === 1 || direction === 3 || direction === 5 || direction === 6 || direction === 7 || direction === 8;
};
WindowManager.prototype.leaveHeightSnappedByResize = function(dialog) {
  var drawnHeight = this.snapArea(this.getSnapContainer(dialog)).height;
  Helpers.setClass(dialog.target, "height-snapped", false);
  dialog._endSnapTransition();
  this._heightSnapReleased = true;
  dialog._y = 0;
  dialog._height = drawnHeight;
  dialog.updatePosition();
  dialog.updateHeight();
  dialog.clickOffset.height = dialog.height, dialog.clickOffset.startX = dialog.x, dialog.clickOffset.startY = dialog.y;
};
WindowManager.prototype.getGestureSnapZone = function(dialog, direction, x, y) {
  if (!flags.aeroSnap || dialog.heightSnapped || this._heightSnapReleased) return "";
  var section = this.getSnapContainer(dialog);
  if (direction === 1 || direction === 3) {
    var bounds = WindowManager.windowRect;
    var threshold = this.snapFullThreshold;
    var atEdge = direction === 1 ? dialog.y <= bounds.top + threshold : dialog.y + dialog.height >= this.snapArea(section).height - threshold;
    return atEdge ? "height" : "";
  }
  return direction === 0 ? this.getSnapZone(x, y, section) : "";
};
WindowManager.prototype.getSnapContainer = function(dialog) {
  var target = dialog && dialog.target;
  var section = target && target.closest && /** @type {HTMLElement | null} */
  target.closest("#window-section, .window-section");
  return section || document.getElementById("window-section");
};
WindowManager.prototype.getSnapGroup = function(section) {
  var group = this.snapGroups.get(section);
  if (!group) this.snapGroups.set(section, group = { windows: [] });
  return group;
};
WindowManager.prototype.snapArea = function(section) {
  var area = section || this.getSnapContainer();
  return area ? { width: area.clientWidth, height: area.clientWidth } : { width: Helpers.getViewportWidth(), height: Helpers.getViewportHeight() };
};
WindowManager.prototype.setPointerPosition = function(x, y) {
  this.pointerPosition.x = x, this.pointerPosition.y = y;
};
WindowManager.prototype.snapDialog = function(dialog, zone) {
  if (zone === "height" || zone === "maximize") this.unsnapDialog(dialog);
  if (zone === "height") return dialog.toggleHeightSnapped(true);
  if (zone === "maximize") return dialog.maximize();
  if (zone === "left" || zone === "right") this.tileDialog(dialog, zone);
};
WindowManager.prototype.tileDialog = function(dialog, side) {
  var section = this.getSnapContainer(dialog);
  if (!section) return;
  var group = this.getSnapGroup(section);
  var windows = (
    /** @type {WindowTile[]} */
    group.windows
  );
  var index = this.findSnapTile(dialog.id, section);
  var tile = index === -1 ? { id: dialog.id, width: 0.5 } : windows[index];
  if (!tile) return;
  if (index !== -1) windows.splice(index, 1);
  if (side === "left") windows.unshift(tile);
  else windows.push(tile);
  if (this.snapInsertGaps) this.fitSnapGaps(section, windows, side);
  this.reflowSnapGroup(section);
  dialog.toggleSnapped(true);
};
WindowManager.prototype.fitSnapGaps = function(section, tiles, side) {
  for (var i = tiles.length - 1; i >= 0; i--) {
    var tile = tiles[i];
    if (tile && tile.gap) tiles.splice(i, 1);
  }
  if (tiles.length !== 1) return;
  var firstTile = tiles[0];
  if (!firstTile || !firstTile.id) return;
  var dialog = this.windows[firstTile.id];
  if (!side && dialog && dialog.target) {
    var rect = dialog.target.getBoundingClientRect();
    var origin = section.getBoundingClientRect();
    side = rect.left - origin.left <= origin.width / 2 ? "left" : "right";
  }
  tiles.splice(side === "right" ? 0 : 1, 0, { gap: true, width: this.snapGapWidth });
};
WindowManager.prototype.findSnapTile = function(id, section) {
  return this.getSnapGroup(section).windows.findIndex(function(dialog) {
    return dialog.id === id;
  });
};
WindowManager.prototype.unsnapDialog = function(dialog) {
  var section = this.getSnapContainer(dialog);
  if (!section) return;
  var group = this.getSnapGroup(section);
  var windows = (
    /** @type {WindowTile[]} */
    group.windows
  );
  var index = this.findSnapTile(dialog.id, section);
  if (index === -1) return;
  var survivorSide;
  if (windows.length === 2 && this.snapInsertGaps) {
    if (index === 0) survivorSide = "right";
    else if (index === 1) survivorSide = "left";
  }
  windows.splice(index, 1);
  dialog.toggleSnapped(false);
  if (this.snapInsertGaps) this.fitSnapGaps(section, windows, survivorSide);
  this.reflowSnapGroup(section);
};
WindowManager.prototype.getSnapSpacer = function(section) {
  var group = this.getSnapGroup(section);
  return group.spacer || (group.spacer = document.createElement("div"), group.spacer.className = "snap-spacer", group.spacer);
};
WindowManager.prototype.reflowSnapGroup = function(section) {
  var group = this.getSnapGroup(section);
  var tiles = (
    /** @type {WindowTile[]} */
    group.windows
  );
  for (var s = tiles.length - 1; s >= 0; s--) {
    var stale = tiles[s];
    if (!stale || stale.gap) continue;
    var staleWindow = stale.id ? this.windows[stale.id] : null;
    if (!staleWindow || !staleWindow.target || !staleWindow.target.parentNode || this.getSnapContainer(staleWindow) !== section) tiles.splice(s, 1);
  }
  var members = {};
  tiles.forEach(function(tile2) {
    if (tile2.id) members[tile2.id] = true;
  });
  for (var id in this.windows) if (this.windows.hasOwnProperty(id)) {
    var dialog = this.windows[id];
    if (!dialog || !dialog.target || members[id]) continue;
    if (this.getSnapContainer(dialog) !== section) continue;
    dialog.target.style.removeProperty("flex");
    dialog.target.style.removeProperty("order");
  }
  var area = this.snapArea(section);
  var remaining = 1;
  var offset = 0;
  var usedSpacer = null;
  for (var k = 0; k < tiles.length; k++) {
    var tile = tiles[k];
    if (!tile) continue;
    var isLast = k === tiles.length - 1;
    var width = !this.snapInsertGaps && isLast ? remaining : tile.width || 0.5;
    remaining -= width;
    var member = tile.id ? this.windows[tile.id] : null;
    var element = tile.gap ? this.getSnapSpacer(section) : member && member.target;
    if (!element) continue;
    if (element.parentNode !== section) section.appendChild(element);
    element.style.order = String(k);
    element.style.flex = width + " 1 0%";
    if (tile.gap) usedSpacer = element;
    if (member && !tile.gap) member._snapFrame = { x: offset * area.width, y: 0, width: width * area.width, height: area.height };
    offset += width;
  }
  var spacer = (
    /** @type {HTMLElement | null} */
    group.spacer
  );
  if (spacer && usedSpacer !== spacer) {
    spacer.style.removeProperty("order");
    spacer.style.removeProperty("flex");
    if (spacer.parentNode) spacer.parentNode.removeChild(spacer);
  }
};
WindowManager.prototype.disableDialogDrag = function() {
  if (this.activeDialog) this.activeDialog._ctrlDrag = false;
  if (!this.isDragging) return;
  if (this._pendingDragEvent && this.activeDialog) {
    var pending = this._pendingDragEvent;
    this._pendingDragEvent = null;
    this.ticking = false;
    try {
      var pendingTouch = "pointerType" in pending && pending.pointerType === "touch";
      this.handleWindowDrag(pending.clientX, pending.clientY, pendingTouch);
    } catch (ex) {
      console.warn(ex);
    }
  }
  var dragDirection = this.dragAction.direction;
  var activeDialog = this.activeDialog;
  this.dragAction.set();
  this.toggleDragging(false);
  try {
    this.saveState();
  } catch (ex) {
    console.warn(ex);
  }
  if (!activeDialog) return;
  try {
    if (this.isTouchDrag) activeDialog.setDragScale(1);
    var snap = !(window.desktopManager && window.desktopManager.isExpos\u00E9);
    if (snap) {
      var snapZone = this.getGestureSnapZone(activeDialog, dragDirection, this.pointerPosition.x, this.pointerPosition.y);
      if (snapZone) this.snapDialog(activeDialog, snapZone);
      if (this.hasExtensionHook("onWindowDragEnd"))
        this.notifyExtensions("onWindowDragEnd", activeDialog, {
          snapZone,
          direction: dragDirection,
          isTouch: !!this.isTouchDrag,
          releasedInSnapZone: !!snapZone,
          snapped: !!snapZone && !!(activeDialog.snapped || activeDialog.maximized || activeDialog.heightSnapped)
        });
      this._snapZone = "";
      this.isTouchDrag = false;
    } else {
      var desktopIndex = window.desktopManager.getDesktopIndexAt(this.pointerPosition.x, this.pointerPosition.y);
      if (desktopIndex >= 0) activeDialog.dropIntoDesktop(desktopIndex);
      else activeDialog.flyBackToExpos\u00E9Origin();
      this.isTouchDrag = false;
    }
    if (!activeDialog.moveEvents) return;
    activeDialog.exchangeDialogMouseUpEvent();
  } catch (ex) {
    console.warn(ex);
  }
};
WindowManager.prototype.enableDialogDrag = function() {
  this.toggleDragging(true);
};
WindowManager.prototype.updateTopZ = function(newZ) {
  if (typeof newZ === "number")
    this.topZ = Math.max(this.topZ, newZ + 1);
  else this.forEachWindow(function(dialog) {
    if (dialog.z >= this.topZ) this.setTopZ(dialog.z + 1);
  });
};
WindowManager.prototype.getWindowById = function(id) {
  return id && this.windows[id] || null;
};
WindowManager.prototype.broadcast = function(type, data, id) {
  if (this.channel) LVMessenger.broadcast(this.channel, type, data, id);
};
WindowManager.prototype.broadcastTheme = function() {
  if (document.hasFocus()) this.broadcast("theme", { className: document.body.className });
};
WindowManager.prototype.handleBroadcast = function(type, data, id) {
  if (type === "theme" && Helpers.isElement(data))
    return this.forEachWindow(function(dialog2) {
      dialog2.messageFrame("theme", { className: document.body.className = data.className });
    });
  if (type !== "dialog-state")
    return LVMessenger.messageReceived(type, data, id);
  if (!data || !id) return;
  var dialog = this.getWindowById(id);
  if (!dialog) {
    var app = appManager.getApp(id);
    if (!app) return;
    this.loadApp(app);
    dialog = this.getWindowById(id);
  }
  if (!dialog) return;
  this.synchronizing = false;
  try {
    dialog.loadState(data);
  } finally {
  }
};
WindowManager.prototype.getWindowOwningElement = function(el) {
  var found = null;
  this.forEachWindow(function(dialog) {
    return dialog.body === el && !!(found = dialog);
  });
  return found;
};
WindowManager.prototype.registerExtension = function(extension) {
  if (!extension || typeof extension !== "object") return null;
  if (typeof extension.enabled !== "boolean") extension.enabled = true;
  var states = this.extensionStates;
  if (extension.id && states && typeof states[extension.id] === "boolean")
    extension.enabled = states[extension.id];
  if (extension.id) {
    var existing = this.getExtension(extension.id);
    if (existing) {
      this.syncExtensionStylesheet(existing, false);
      this.extensions.splice(this.extensions.indexOf(existing), 1);
    }
  }
  this.extensions.push(extension);
  if (!this._extensionLoadHookAdded) {
    var self2 = this;
    window.addEventListener("load", function() {
      self2.restoreExtensionStates();
    }, false);
    this._extensionLoadHookAdded = true;
    if (document.readyState === "complete") this.restoreExtensionStates();
  }
  this.syncExtensionStylesheet(extension);
  if (extension.enabled) this.notifyExtension(extension, "onEnable");
  if (extension.flags) Object.defineProperties(flags, extension.flags);
  this.saveExtensionStates();
  return extension;
};
WindowManager.prototype.getExtension = function(id) {
  return this.extensions.find(function(ext) {
    return ext.id === id;
  }) || null;
};
WindowManager.prototype.toggleExtensionEnabled = function(ext, enabled) {
  if (!ext || typeof ext !== "object") return false;
  if (typeof enabled === "undefined") enabled = !ext.enabled;
  if (ext.enabled === enabled) return enabled;
  ext.enabled = enabled;
  this.syncExtensionStylesheet(ext);
  this.notifyExtension(ext, enabled ? "onEnable" : "onDisable");
  this.saveExtensionStates();
  return enabled;
};
WindowManager.prototype.syncExtensionStylesheet = function(ext, enabled) {
  if (!ext || typeof ext !== "object") return;
  var href = ext.stylesheet || ext.styleSheet || ext.css;
  if (!href || typeof href !== "string") return;
  var id = "lvos-extension-style-" + (ext.id || href).replace(/[^a-z0-9_-]+/gi, "-");
  var active = typeof enabled === "boolean" ? enabled : ext.enabled === true;
  var existing = document.getElementById(id);
  if (active) {
    if (existing) {
      if (existing.getAttribute("href") !== href) existing.setAttribute("href", href);
      return;
    }
    var link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.type = "text/css";
    link.href = href;
    link.setAttribute("data-extension-id", ext.id || "");
    (document.head || document.documentElement).appendChild(link);
    return;
  }
  if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
};
WindowManager.prototype.notifyExtension = function(ext, hook) {
  var callback = (
    /** @type {Function | undefined} */
    ext && ext[hook]
  );
  if (typeof callback !== "function") return;
  try {
    return callback.apply(ext, Array.prototype.slice.call(arguments, 2));
  } catch (ex) {
    console.warn("Extension '" + (ext.id || "unknown") + "' failed on " + hook + ":", ex);
  }
};
WindowManager.prototype.notifyExtensions = function(hook) {
  var args = Array.prototype.slice.call(arguments, 1);
  for (var i = 0; i < this.extensions.length; i++) {
    var ext = this.extensions[i];
    if (ext && ext.enabled) this.notifyExtension.apply(this, [ext, hook].concat(args));
  }
};
WindowManager.prototype.hasExtensionHook = function(hook) {
  for (var i = 0; i < this.extensions.length; i++) {
    var ext = this.extensions[i];
    if (ext && ext.enabled && typeof ext[hook] === "function") return true;
  }
  return false;
};
function ClickOffset() {
  this.clickPosition = { x: 0, y: 0 };
  this.height = 0;
  this.width = 0;
  this.startY = 0;
  this.startX = 0;
  this.start = 0;
  this.last = 0;
  this.position = new Vector();
  this.lastPosition = new Vector();
  this.difference = new Vector();
  this.dragHandler = null;
}
ClickOffset._overlay = document.createElement("div");
ClickOffset._overlay.className = "drag-overlay";
ClickOffset._overlay.style.display = "block";
ClickOffset.disableOverlay = function(ev) {
  if (ev && (ev.buttons || ev.which || ev.button || window.windowManager && window.windowManager.isDragging)) return;
  var o = ClickOffset._overlay;
  if (o.remove) o.remove();
  else if (o.parentNode) o.parentNode.removeChild(o);
};
["mousemove", "mouseup", "mouseout"].forEach(function(t) {
  window.addEventListener(t, ClickOffset.disableOverlay, false);
});
ClickOffset.prototype.reset = function() {
  this.start = this.last = Date.now();
  this.position.x = 0, this.position.y = 0;
  return this;
};
ClickOffset.prototype.update = function(x, y) {
  this.last = Date.now();
  this.position.x = x, this.position.y = y;
  var lastPosition = this.position.clone();
  this.difference = this.lastPosition.clone().sub(this.position);
  this.lastPosition = lastPosition;
  return this;
};
ClickOffset.prototype.clear = function() {
  this.clickPosition.x = 0;
  this.clickPosition.y = 0;
};
ClickOffset.prototype.init = function(x, y, width, height, startX, startY) {
  this.reset();
  this.clickPosition.x = x;
  this.clickPosition.y = y;
  if (typeof width === "number" && typeof height === "number" && typeof startX === "number" && typeof startY === "number")
    this.width = width, this.height = height, this.startX = startX, this.startY = startY;
  return this;
};
ClickOffset.toggleDragEventHandler = function(enable, handler, cursor) {
  if (enable) document.addEventListener("pointermove", handler, false);
  else document.removeEventListener("pointermove", handler, false);
  if (!flags.useDragOverlay || !this._overlay)
    return windowManager.forEachWindow(function(dialog) {
      dialog.togglePointerEvents(!enable);
    });
  this._overlay.style.cursor = cursor || "";
  if (enable) document.body.appendChild(this._overlay);
  else this.disableOverlay();
};
ClickOffset.prototype.toggleDragEventHandler = function(enable, cursor) {
  if (this.dragHandler) ClickOffset.toggleDragEventHandler(enable, this.dragHandler, cursor);
};
function handleStorageException(exception) {
  localStorage.windowState = null;
  windowManager.canSave = false;
  console.warn(exception);
}
function getDialogTemplate() {
  var template = document.querySelector("template") || document.getElementById("window-template");
  if (!template) return null;
  if (template instanceof HTMLTemplateElement) return template.content.children[0] || null;
  var legacy = (
    /** @type {{ children?: HTMLCollection, childNodes: NodeListOf<ChildNode> }} */
    template
  );
  return legacy.children ? legacy.children[0] || null : (
    /** @type {Element} */
    legacy.childNodes[1]
  );
}
function createLaunchButton(application) {
  var openButton = document.createElement("button");
  openButton.appendChild(document.createTextNode(application.title || "?"));
  openButton.onclick = function() {
    windowManager.openApp(application);
  };
  return openButton;
}
var appList;
function addLaunchButton(button) {
  if (!appList) appList = document.getElementById("applist");
  if (appList) appList.appendChild(button);
}
var windowButtons = { eject: 0, full: 1, close: 2 };
function getTaskbarHeight() {
  if (typeof window === "undefined" || !window.getComputedStyle || !document.body) return 0;
  var height = parseFloat(window.getComputedStyle(document.body).getPropertyValue("--taskbar-height"));
  return isNaN(height) ? 0 : height;
}
function Dialog(application) {
  this._x = 0;
  this._y = 0;
  this._z = 0;
  this._width = Math.max(1, Math.min(defaultWindowWidth, window.innerWidth - 40));
  this._height = Math.max(1, Math.min(defaultWindowHeight, window.innerHeight - 40));
  this._isMinWidth = false;
  this._isMinHeight = false;
  this._popupWindow = null;
  this._src = null;
  this._loaded = false;
  this.velocityTracking = false;
  this.velocityX = 0;
  this.velocityY = 0;
  this._minWidth = application.minWidth || 169;
  this._minHeight = application.minHeight || 30;
  this._maxWidth = 2e3;
  this._maxHeight = 1e3;
  this._minAspectRatio = 0;
  this._maxAspectRatio = Infinity;
  this._aspectRatio = 0;
  this._aspectRatioEnabled = false;
  this._constrainAspectRatioInner = false;
  this._constrainAspectRatioLine = false;
  this._useTransform = useTransform;
  this._useScale = useScale;
  this._skew = 0;
  this._rotation = 0;
  this._contentTransform = null;
  this._maximizing = false;
  this._maximizePending = null;
  this.maximizeAnimations = 0;
  this.fixed = false;
  this.moveEvents = false;
  this.scroll = false;
  this._stateOpen = false;
  this._killing = false;
  this._animationProps = { _fsTimeout: 0, _fsRaf: null, _fsToken: null, _fsTokenAtStart: null };
  this.application = application;
  this._id = application.id || application.title || "";
  this._title = application.title;
  this.buttons = [];
  this.clickOffset = new ClickOffset();
  this._popupPositionInterval = 0;
  this._ctrlDrag = false;
  this.dragging = false;
  this._appIcon = null;
  var target;
  if (application.exists) {
    var element = this._id && document.getElementById(this._id);
    if (!element) throw new Error("Couldn't find a window in DOM with ID: " + this._id + ". Cannot create a dialog off oof existing DOM without one existing. (exists = true on application someone said).");
    target = element;
  } else {
    var template = getDialogTemplate();
    if (!template) throw new Error("Can't find dialog template!");
    target = /** @type {HTMLElement} */
    template.cloneNode(true);
  }
  this.target = target;
  this._transform = new Transformable(this.target);
  this.setWidth(this._width);
  this.setHeight(this._height);
  var self2 = this;
  this.activationHandler = function(ev, id) {
    var target2 = ev && ev.target;
    if (!ev) {
      var event2 = window.event;
      if (event2) target2 = event2.srcElement, ev = /** @type {MouseEvent} */
      event2;
      if (!ev) return;
    }
    self2._ctrlDrag = !!(ev && ev.ctrlKey);
    if (self2._ctrlDrag) return ev.stopImmediatePropagation();
    if (target2 instanceof HTMLElement && target2.classList.contains("touch") && (!("pointerType" in ev) || ev.pointerType !== "touch"))
      return false;
    windowManager.windowActivationEvent(ev, self2, id);
    return true;
  };
  if (application.exists) {
    var doc = this.frame && this.frame.contentDocument;
    if (doc && doc.readyState !== "complete" && application.src) this.openUrl(application.src);
  } else if (application.src) this.openUrl(application.src);
  this.attachWindowTarget();
  if (application.classes && typeof application.classes === "object")
    application.classes.forEach(function(clazz) {
      target.classList.add(clazz);
    }, this);
  if (application.title) this.setTitle(application.title);
  this.fixed = application.fixed || false;
  this.scroll = application.scroll || false;
  if (!Array.isArray(application.permissions)) application.permissions = [];
  if (application.permissions.indexOf("fullscreen") === -1) application.permissions.push("fullscreen");
  this.setPermissions(application.permissions);
  this.moveEvents = application.moveEvents || false;
  this.setIcon(this.getMiniIconUrl(), function() {
    self2.setIcon(self2.getIconUrl());
  });
  this.toggleButton(windowButtons.close, true);
  this.toggleButton(windowButtons.full, true);
  if (this.verifyEjectCapability()) this.toggleButton(windowButtons.eject, true);
  this.exchangeDialogMouseUpEvent = this.messageFrame.bind(this, "mouseUp", { difference: new Vector() });
  this.exchangeDialogMoveEvent = function(difference) {
    this.messageFrame("windowMove", self2.clickOffset.update(difference.x, difference.y));
  };
  var buttons = target.getElementsByTagName("button");
  if (this.resizable) this._createSizers();
  target.onselectstart = function(event2) {
    if (!self2._ctrlDrag) Helpers.cancelDomEvent(event2);
  };
  var body = this.body;
  if (body) body.onload = function() {
    try {
      self2.verifyEjectCapability();
    } catch (exception) {
      console.warn(exception);
      if (buttons[0]) buttons[0].style.display = "none";
    }
  };
  var header = this.titleBar;
  if (header) {
    header.onselectstart = function() {
      return false;
    };
    target.ondblclick = function(event2) {
      if (!header) return;
      var rect = Helpers.getRect(header);
      if (!rect || event2.clientX < rect.left || event2.clientX > rect.right || event2.clientY < rect.top || event2.clientY > rect.bottom) return;
      var node = event2.target instanceof HTMLElement ? event2.target : null;
      var sizer = node && node.closest ? (
        /** @type {HTMLElement | null} */
        node.closest(".sizer-1, .sizer-2, .sizer-3, .sizer-4, .sizer-5, .sizer-6, .sizer-7, .sizer-8")
      ) : null;
      if (sizer && sizer.parentElement === target) {
        if (sizer.classList.contains("sizer-1") || sizer.classList.contains("sizer-5") || sizer.classList.contains("sizer-6")) {
          if (self2.maximized) self2.toggleMaximizeButton();
          else {
            if (self2.snapped) windowManager.unsnapDialog(self2);
            self2.toggleHeightSnapped();
          }
        }
        return;
      }
      while (node && node !== header) {
        if (node.nodeName && node.nodeName.toLowerCase() === "button") return;
        node = node.parentElement;
      }
      self2.toggleMaximizeButton();
    };
  }
  if (capabilities.supportsPointer) target.onpointerdown = this.activationHandler;
  else target.onmousedown = this.activationHandler;
  var ejectButton = buttons[windowButtons.eject];
  if (ejectButton) ejectButton.onclick = this.eject.bind(this);
  var closeButton = buttons[windowButtons.close];
  if (closeButton) closeButton.onclick = this.close.bind(this);
  var fullscreenButton = buttons[windowButtons.full];
  if (fullscreenButton) {
    this._maximizeButton = fullscreenButton;
    fullscreenButton.onclick = function() {
      self2.toggleMaximizeButton();
    };
  }
  windowManager._suspendSave++;
  try {
    this.toggleOpen(false);
  } finally {
    windowManager._suspendSave--;
  }
  this.updateMaximizeButton();
  target.ondragstart = function(event2) {
    if (!(event2.ctrlKey || self2._ctrlDrag) || !event2.dataTransfer || !self2.application)
      return event2.preventDefault();
    var dragState = { state: self2.getState(), app: self2.application };
    var rect = Helpers.getRect(self2.target);
    dragState.offset = {
      x: event2.clientX - (rect.left + rect.width / 2),
      y: event2.clientY - (rect.top + rect.height / 2)
    };
    var data = JSON.stringify(dragState);
    var transfer = event2.dataTransfer;
    var useFallback = flags.ieDropCompatibleMode;
    if (!useFallback) {
      try {
        transfer.setData("application/json", data);
        transfer.setData("text/plain", self2.src || self2.title || self2.id);
        if (self2.src) transfer.setData("text/uri-list", self2.src);
        transfer.setData("text/html", data);
      } catch (ex) {
        console.warn(ex);
        useFallback = true;
      }
    }
    if (useFallback) {
      transfer.setData("Text", data);
      transfer.setData("URL", self2.src || "https://example.com");
    }
    transfer.effectAllowed = "copyMove";
    self2.target.classList.add("hidden");
  };
  target.ondragend = function() {
    self2._ctrlDrag = false;
  };
  if (this.id) windowManager.windows[this.id] = this;
  this.updateUseTransform(this.useTransform);
  this.updateScale(this.useScale);
  this.update();
  this.moveCenterTo(Helpers.getViewportWidth() / 2, Helpers.getViewportHeight() / 2);
  if (this.frame) this.frame.addEventListener("load", function() {
    self2._loaded = true;
  }, false);
  this.originalBody = this.body;
  if (!this.scroll && this.originalBody) this.originalBody.style.overflow = "hidden";
  windowManager.notifyExtensions("onWindowLaunch", this);
}
;
Dialog.prototype.getElementByTagOrClassName = function(name, parent) {
  var target = parent || this.target;
  var element = target.getElementsByTagName(name)[0] || target.getElementsByClassName && target.getElementsByClassName(name)[0] || null;
  return Helpers.isElement(element) ? element : null;
};
Dialog.prototype.setParentElement = function(element) {
  var target = this.target;
  if (target.parentNode === element) {
    this.attachWindowTarget();
    return;
  }
  if (typeof element.moveBefore === "function" && target.isConnected) try {
    element.moveBefore(target, null);
    this.attachWindowTarget();
    return;
  } catch (ex) {
    console.warn("Not eligible for a move (e.g. a shadow root): use the compatible path.", ex);
  }
  element.appendChild(target);
  this.attachWindowTarget();
};
Dialog.prototype.moveToDesktop = function(i) {
  if (this.snapped && window.windowManager) windowManager.unsnapDialog(this);
  var desktop = window.desktopManager && window.desktopManager.desktops[i];
  if (desktop) desktop.insertWindow(this);
};
Dialog.prototype.detachToRootKeepingVisual = function(root) {
  var target = this.target;
  var before = target.getBoundingClientRect();
  this.setParentElement(root);
  var after = target.getBoundingClientRect();
  if (!before.width || !after.width) return;
  var scale = before.width / after.width;
  var content = this.content;
  if (!content || !scale) return;
  content.style.transformOrigin = "0 0";
  content.style.scale = String(scale);
  var measured = content.getBoundingClientRect();
  Helpers.translateElement(content, (before.left - measured.left) / scale, (before.top - measured.top) / scale);
  this._exposeVisualScale = scale;
  this._exposeContentScale = scale;
  this._exposeVisualWidth = after.width;
};
Dialog.prototype.clearExpos\u00E9Visual = function() {
  this._exposeOrigin = null;
  if (typeof this._exposeVisualScale !== "number") return;
  var content = this.content;
  if (content) {
    content.style.transform = "";
    content.style.transformOrigin = "";
    content.style.scale = "";
    content.style.transition = "";
  }
  if (this._exposeScaleTimer) {
    clearTimeout(this._exposeScaleTimer);
    this._exposeScaleTimer = 0;
  }
  this._exposeVisualScale = void 0;
  this._exposeVisualWidth = void 0;
  this._exposeContentScale = void 0;
  this._exposeGrab = null;
};
Dialog.prototype.dropIntoDesktop = function(i) {
  var visualLeft = null, visualTop = null, unscaledWidth = this._exposeVisualWidth;
  if (this.content) {
    var rendered = this.content.getBoundingClientRect();
    if (rendered.width) visualLeft = rendered.left, visualTop = rendered.top;
  }
  this.moveToDesktop(i);
  this.clearExpos\u00E9Visual();
  if (visualLeft === null || visualTop === null || !this.target || !unscaledWidth) return;
  var placed = this.target.getBoundingClientRect();
  if (!placed.width) return;
  var desktopScale = placed.width / unscaledWidth;
  if (!desktopScale) return;
  this.move(this.x + (visualLeft - placed.left) / desktopScale, this.y + (visualTop - placed.top) / desktopScale);
};
Dialog.prototype.flyBackToExpos\u00E9Origin = function() {
  var origin = this._exposeOrigin;
  this.clearExpos\u00E9Visual();
  if (!origin || !window.desktopManager) return;
  var desktop = window.desktopManager.desktops[origin.index];
  if (!desktop) return;
  desktop.insertWindow(this);
  this.move(origin.x, origin.y, false);
  this.animate(this.updatePosition);
};
Dialog.prototype._createSizers = function(createTouchSizers) {
  var self2 = this;
  var target = this.target;
  if (typeof createTouchSizers === "undefined") createTouchSizers = capabilities.supportsPointer;
  var createSizer = function(id) {
    var sizerId = "sizer-" + id;
    var sizer = self2.getElementByTagOrClassName(sizerId);
    if (!sizer || !Helpers.isElement(sizer)) sizer = document.createElement("div");
    sizer.draggable = false;
    sizer.setAttribute("unselectable", "on");
    sizer.id = id.toString();
    sizer.classList.add(sizerId);
    var pointerDown = function(ev) {
      if (!self2.activationHandler || !self2.activationHandler(ev, id)) return;
      windowManager.dragAction.set(id);
      if (windowManager.isTouchDrag && windowManager.hasExtensionHook("onWindowResizeDragStart"))
        windowManager.notifyExtensions("onWindowResizeDragStart", self2, id, true);
      Helpers.cancelDomEvent(ev);
    };
    var pointerUp = function() {
      windowManager.disableDialogDrag();
    };
    if (capabilities.supportsPointer) sizer.onpointerdown = pointerDown, sizer.onpointerup = pointerUp, sizer.onpointercancel = pointerUp;
    else sizer.onmousedown = pointerDown;
    target.appendChild(sizer);
    if (createTouchSizers) {
      var touchSizerId = "touch-sizer-" + id;
      var touchSizer = self2.getElementByTagOrClassName(touchSizerId);
      if (!touchSizer || !Helpers.isElement(touchSizer)) touchSizer = document.createElement("div");
      touchSizer.draggable = false;
      touchSizer.id = "touch-" + id;
      touchSizer.classList.add(touchSizerId);
      touchSizer.classList.add("touch");
      if (capabilities.supportsPointer)
        touchSizer.onpointerdown = pointerDown, touchSizer.onpointerup = pointerUp, touchSizer.onpointercancel = pointerUp;
      target.appendChild(touchSizer);
    }
  };
  for (var i = 0; i < 8; i++) createSizer.call(this, i + 1);
};
Dialog.prototype.reportState = function() {
  this.messageFrame("window-size", {});
  this.messageFrame("theme", { className: document.body.className });
  windowManager.broadcastTheme();
};
Dialog.prototype.toggleOpen = function(forceOpen, kill) {
  var self2 = this;
  var wasOpen = this._stateOpen;
  this._stateOpen = forceOpen || false;
  this.toggleClassAnimated("open", forceOpen, function(a) {
    return a === "opacity";
  }, function(opened) {
    if (opened) {
      self2.reportState();
      windowManager.notifyExtensions("onWindowOpen", self2);
    } else windowManager.notifyExtensions("onWindowClose", self2);
  }, function(opening) {
    self2._stateOpen = opening;
    if (opening) self2.activate();
  });
  windowManager.saveState();
  self2.reportState();
  if (wasOpen !== this._stateOpen) this.broadcastState({ open: this._stateOpen === true });
};
Dialog.prototype.getOrCreateFrame = function(create) {
  var frame = this.frame;
  if (frame || create === false) return frame;
  var body = this.body;
  if (!body) return null;
  try {
    var frameEl = document.createElement("iframe");
    body.appendChild(frameEl);
    return frameEl;
  } catch (ex) {
    console.warn(ex);
  }
  return null;
};
Object.defineProperties(Dialog.prototype, {
  isOpen: {
    get: function() {
      return Boolean(this.target.classList.contains("open"));
    },
    set: function(open) {
      this.toggleOpen(open);
    }
  },
  frame: {
    get: function() {
      return this.target.getElementsByTagName("iframe")[0] || null;
    }
  },
  resizable: {
    get: function() {
      return this.application.resizable !== false;
    },
    set: function(v2) {
      if (v2) this._createSizers();
    }
  },
  src: {
    get: function() {
      return this._src || this.application.src;
    },
    set: function(value) {
      this.openUrl(value);
    }
  },
  body: {
    get: function() {
      var content = this.content;
      if (!content) return null;
      return this.getElementByTagOrClassName("article", content);
    }
  },
  titleBar: {
    get: function() {
      return this.getElementByTagOrClassName("header");
    }
  },
  x: {
    get: function() {
      return this._x * Helpers.getViewportWidth();
    },
    // TODO: derive from cached WindowManager.windowRect/work-area bounds
    set: function(x) {
      if (typeof x === "number") this.move(x, this.y);
    }
  },
  y: {
    get: function() {
      return this._y * Helpers.getViewportHeight();
    },
    set: function(y) {
      if (typeof y === "number") this.move(this.x, y);
    }
  },
  z: {
    get: function() {
      return this._z;
    },
    set: function(z) {
      this.setZ(z);
    }
  },
  width: {
    get: function() {
      return this._width;
    },
    set: function(width) {
      this.setWidth(width);
    }
  },
  height: {
    get: function() {
      return this._height;
    },
    set: function(height) {
      this.setHeight(height);
    }
  },
  minWidth: {
    get: function() {
      return this._minWidth;
    },
    set: function(width) {
      this.setMinSize(width, this.minHeight);
    }
  },
  minHeight: {
    get: function() {
      return this._minHeight;
    },
    set: function(height) {
      this.setMinSize(this.minWidth, height);
    }
  },
  maxWidth: {
    get: function() {
      return this._maxWidth;
    },
    set: function(width) {
      this.setMaxSize(width, this.maxHeight);
    }
  },
  maxHeight: {
    get: function() {
      return this._maxHeight;
    },
    set: function(height) {
      this.setMaxSize(this.maxWidth, height);
    }
  },
  position: {
    get: function() {
      return new Vector(this.x, this.y);
    },
    set: function(position) {
      if (position instanceof Vector) this.move(position.x, position.y);
    }
  },
  size: {
    get: function() {
      return new Vector(this.width, this.height);
    },
    set: function(size) {
      if (typeof size.x !== "number" || typeof size.y !== "number") return;
      this.resize(size.x, size.y);
    }
  },
  aspectRatio: {
    get: function() {
      return this.width / this.height;
    },
    set: function(aspect) {
      this.width = this.height * aspect;
    }
  },
  aspectRatioConstraint: {
    get: function() {
      return this._aspectRatio;
    },
    set: function(aspect) {
      this._aspectRatio = typeof aspect === "number" && aspect > 0 ? aspect : 0;
    }
  },
  constrainAspectRatio: {
    get: function() {
      return this._aspectRatioEnabled;
    },
    set: function(enabled) {
      if (!this._aspectRatio) this._aspectRatio = this.aspectRatio;
      this._aspectRatioEnabled = !!enabled;
    }
  },
  constrainAspectRatioInner: {
    get: function() {
      return this._constrainAspectRatioInner;
    },
    set: function(enabled) {
      this._constrainAspectRatioInner = !!enabled;
    }
  },
  constrainAspectRatioLine: {
    get: function() {
      return this._constrainAspectRatioLine;
    },
    set: function(enabled) {
      this._constrainAspectRatioLine = !!enabled;
    }
  },
  minAspectRatio: {
    get: function() {
      return this._minAspectRatio;
    },
    set: function(aspect) {
      this.width = this.height * aspect;
    }
  },
  maxAspectRatio: {
    get: function() {
      return this._maxAspectRatio;
    },
    set: function(aspect) {
      this.width = this.height * aspect;
    }
  },
  top: {
    get: function() {
      return this.y;
    },
    set: function(top) {
      var bounds = WindowManager.windowRect;
      var bottom = this.bottomFromTop;
      if (bounds.bottom !== Infinity && bottom >= bounds.bottom - 0.5) bottom = bounds.bottom;
      if (top < bounds.top) top = bounds.top;
      var height = Math.max(Math.min(bottom - top, this.maxHeight), this.minHeight);
      top = bottom - height;
      this._height = height;
      this._y = top / Helpers.getViewportHeight();
      if (this.useTransform) {
        this.target.style.height = Helpers.toPixels(height);
        this.updateTransform();
      } else this.setInset(top, this.left, this.right, Helpers.getViewportHeight() - bottom);
      this._isMinHeight = height === this.minHeight;
    }
  },
  left: {
    get: function() {
      return this.x;
    },
    set: function(left) {
      var bounds = WindowManager.windowRect;
      var right = this.rightFromLeft;
      if (bounds.right !== Infinity && right >= bounds.right - 0.5) right = bounds.right;
      if (left < bounds.left) left = bounds.left;
      var width = Math.max(Math.min(right - left, this.maxWidth), this.minWidth);
      left = right - width;
      this._width = width;
      this._x = left / Helpers.getViewportWidth();
      if (this.useTransform) {
        this.target.style.width = Helpers.toPixels(width);
        this.updateTransform();
      } else this.setInset(this.top, left, Helpers.getViewportWidth() - right, this.bottom);
      this._isMinWidth = width === this.minWidth;
    }
  },
  rightFromLeft: {
    get: function() {
      return this.x + this.width;
    },
    set: function(right) {
      this.width = right - this.x;
    }
  },
  right: {
    get: function() {
      var rfl = this.rightFromLeft;
      return typeof rfl === "number" && rfl === rfl ? Helpers.getViewportWidth() - rfl : 0;
    },
    set: function(right) {
      if (typeof right === "number") {
        var bounds = WindowManager.windowRect;
        if (right > bounds.right) right = bounds.right;
        if (right < bounds.left) right = bounds.left;
        this.width = Helpers.getViewportWidth() - right - this.x;
      }
    }
  },
  bottomFromTop: {
    get: function() {
      return this.y + this.height;
    },
    set: function(bottom) {
      this.height = bottom - this.y;
    }
  },
  bottom: {
    get: function() {
      var bft = this.bottomFromTop;
      return typeof bft === "number" && bft === bft ? Helpers.getViewportHeight() - bft : 0;
    },
    set: function(bottom) {
      if (typeof bottom === "number") {
        var bounds = WindowManager.windowRect;
        if (bottom > bounds.bottom) bottom = bounds.bottom;
        if (bottom < bounds.top) bottom = bounds.top;
        this.height = Helpers.getViewportHeight() - bottom - this.y;
      }
    }
  },
  inset: {
    get: function() {
      return (this.bottom + this.right + this.left + this.top) / 4;
    },
    set: function(inset) {
      this.bottom = this.right = this.left = this.top = inset;
    }
  },
  isMinWidth: { get: function() {
    return this._isMinWidth;
  } },
  isMinHeight: { get: function() {
    return this._isMinHeight;
  } },
  useTransform: {
    get: function() {
      return this._useTransform;
    },
    set: function(value) {
      this.updateUseTransform(value);
    }
  },
  useScale: {
    get: function() {
      return this._useScale;
    },
    set: function(value) {
      this.updateScale(value);
    }
  },
  title: {
    get: function() {
      if (this._title) return this._title;
      if (this.application.title) return this.application.title;
      var titleElement = this.getTitleElement();
      return titleElement && titleElement.innerHTML ? titleElement.innerHTML : this.id;
    },
    set: function(title) {
      this.setTitle(title);
    }
  },
  maximized: { get: function() {
    return this.target.classList.contains("maximized");
  }, set: function(enable) {
    this.toggleMaximized(enable);
  } },
  snapped: { get: function() {
    return this.target.classList.contains("snapped");
  }, set: function(enable) {
    this.toggleSnapped(enable);
  } },
  heightSnapped: { get: function() {
    return this.target.classList.contains("height-snapped");
  }, set: function(enable) {
    this.toggleHeightSnapped(enable);
  } },
  windowTarget: {
    get: function() {
      var target = this.target;
      return target && "dialog" in target ? (
        /** @type {WindowElement} */
        target
      ) : null;
    }
  }
});
Dialog.prototype.attachWindowTarget = function() {
  var target = this.windowTarget;
  if (!target) return;
  target.dialog = this;
  target.setViewTransitionName(this.id);
};
Dialog.prototype.setTitle = function(title) {
  this._title = title;
  var titleElement = this.getTitleElement();
  if (titleElement) titleElement.innerHTML = title;
};
Object.defineProperties(Dialog.prototype, {
  id: {
    get: function() {
      return this._id || this.target.id || "unk";
    },
    set: function(id) {
      this._id = id;
      windowManager.windows[id] = this;
      this.target.setAttribute("id", id);
      this.attachWindowTarget();
    }
  },
  content: { get: function() {
    return this.getElementByTagOrClassName("content");
  } },
  contentTransform: {
    get: (
      /** @type {()=>Transformable | null} */
      function() {
        if (this._contentTransform) return this._contentTransform;
        var content = this.content;
        if (!content) return null;
        return this._contentTransform = new Transformable(content);
      }
    )
  },
  transform: { get: function() {
    return this._transform;
  } },
  borderSize: {
    set: function(value) {
      if (!this.content) return;
      this.content.style.padding = Helpers.toPixels(value);
      this.content.style.border = Helpers.toPixels(value);
      this.content.style.borderRadius = Helpers.toPixels(value);
    },
    get: function() {
      return this.content && Helpers.fromPixels(this.content.style.padding);
    }
  },
  killable: { get: function() {
    return true;
  } },
  popup: { get: function() {
    return this._popupWindow;
  } },
  skew: { set: function(skew) {
    this.setSkew(skew);
  } },
  scaleY: { set: function(scaleY) {
    this.setScaleY(scaleY);
  } },
  rotation: { set: function(rotation) {
    this.setRotation(rotation);
  } },
  icon: { get: function() {
    return this._appIcon;
  } },
  iconUrl: { get: function() {
    return this.getIconUrl();
  } },
  opacity: {
    set: function(opacity) {
      this.target.style.opacity = String(opacity);
    },
    get: function() {
      return this.target.style.opacity !== "" ? Number(this.target.style.opacity) : 1;
    }
  },
  permissions: {
    set: function(perms) {
      this.setPermissions(perms);
    },
    get: function() {
      var frame = this.frame;
      if (!frame) return [];
      var allowance = frame.getAttribute("allow");
      return allowance ? allowance.split(";").map(function(perm) {
        return perm.trim();
      }) : [];
    }
  }
});
Dialog.prototype.setPermissions = function(perms) {
  var frame = this.frame;
  if (!frame) return;
  frame.setAttribute("allow", perms.join(";"));
};
Dialog.prototype.getIconUrl = function() {
  return this.application.iconUrl || this.application.src && Helpers.getFaviconUrl(this.application.src) || null;
};
Dialog.prototype.getMiniIconUrl = function() {
  return this.application.src ? Helpers.getFaviconUrl(this.application.src) : null;
};
Dialog.prototype.setIcon = function(iconUrl, onError) {
  if (!iconUrl) return onError && onError();
  var header = this.titleBar;
  if (!header) return;
  this._appIcon = header.getElementsByTagName("img")[0] || null;
  if (!this._appIcon) return;
  var self2 = this;
  this._appIcon.onload = function() {
    if (self2._appIcon) self2._appIcon.classList.add("loaded");
  };
  this._appIcon.onerror = function(e) {
    if (self2._appIcon) self2._appIcon.classList.remove("loaded");
    console.warn(e);
    if (onError) onError();
  };
  if (this.application && this.application.iconPixelated) {
    this._appIcon.classList.add("pixelated", "icon-pixelated", "pixelated-icon");
    this._appIcon.style.imageRendering = "pixelated";
  } else {
    this._appIcon.classList.remove("pixelated", "icon-pixelated", "pixelated-icon");
    this._appIcon.style.imageRendering = "";
  }
  this._appIcon.src = iconUrl;
};
Dialog.prototype.setSkew = function(skew) {
  this._skew = skew;
  this.updateTransform();
  this.transform;
};
Dialog.prototype.setScale = function(scaleX, scaleY, update, noAnimation) {
  var content = this.content;
  if (!content || this.maximized || this._maximizing) return;
  content.style.transformOrigin = "center";
  if (this.contentTransform) this.contentTransform.scale(scaleX, scaleY, update !== false, !noAnimation);
};
Dialog.prototype.setDragScale = function(scale) {
  var next = scale || 1;
  this.transform.scale(next, next, false);
  var content = this.content;
  if (!content || this.maximized || this._maximizing) return;
  content.style.transformOrigin = "center";
  content.style.scale = next === 1 ? "" : next + " " + next;
};
Dialog.prototype.setScaleX = function(scaleX) {
  this.transform.scale(scaleX, this.transform._transform.scaleY);
};
Dialog.prototype.setScaleY = function(scaleY) {
  this.transform.scale(this.transform._transform.scaleX, scaleY);
};
Dialog.prototype.setRotation = function(rotation) {
  this._rotation = rotation;
  this.updateTransform();
};
Dialog.prototype.focus = function() {
  windowManager.focusDialog(this);
};
Dialog.prototype.activate = function() {
  this.focus();
  this.setZ();
  this.messageFrame("open");
};
Dialog.prototype.getTitleElement = function() {
  return this.getElementByTagOrClassName("h1");
};
Dialog.prototype.open = function() {
  return this.toggleOpen(true);
};
Dialog.prototype.close = function() {
  return this.toggleOpen(false);
};
Dialog.prototype.getRect = function(ofBody, index) {
  return Helpers.getRect(ofBody && this.body || this.target, index);
};
Dialog.prototype.getButton = function(index) {
  return this.titleBar && this.titleBar.getElementsByTagName("button")[index];
};
Dialog.prototype.createOpenButton = function() {
  var openButton = document.createElement("button");
  this.buttons.unshift(openButton);
  openButton.appendChild(document.createTextNode(this.title || "?"));
  var self2 = this;
  openButton.onclick = function() {
    windowManager.openApp(self2.application);
  };
  return openButton;
};
Dialog.prototype.setClickOffset = function(x, y) {
  var rect = this.getRect();
  return this.clickOffset.init(x, y, this.width || rect.width, this.height || rect.height, this.x, this.y);
};
Dialog.prototype.remapClickOffset = function(frameX, frameY, frameWidth, frameHeight) {
  var offset = this.clickOffset;
  if (!offset || frameWidth <= 0 || frameHeight <= 0) return;
  offset.clickPosition.x = this.x + (offset.clickPosition.x - frameX) * (this.width / frameWidth);
  offset.clickPosition.y = this.y + (offset.clickPosition.y - frameY) * (this.height / frameHeight);
};
Dialog.prototype.verifyEjectCapability = function() {
  return Boolean(this.application.src);
};
Object.defineProperty(Dialog.prototype, "href", { get: function() {
  return this.application.src || null;
} });
Dialog.prototype.togglePointerEvents = function(enable) {
  var target = this.target;
  if (enable === null) enable = target.style.pointerEvents === "none";
  if (enable) while (target.classList.contains("dragging")) target.className = target.className.replace("dragging", "");
  else if (!target.classList.contains("dragging")) target.className = target.className + " dragging";
  this.dragging = !enable;
  var events = enable ? "auto" : "none";
  target.style.pointerEvents = events;
  if (this.originalBody) this.originalBody.style.pointerEvents = events;
  var frame = this.frame;
  if (frame) frame.style.pointerEvents = events;
  return events;
};
Dialog.prototype.toggleButton = function(buttonId, enable) {
  var button = this.getButton(buttonId);
  if (typeof enable === "undefined") enable = button.disabled;
  return button.disabled = !enable;
};
Dialog.prototype.stopAnimating = function() {
  if (!this._snappingOut) this.target.classList.remove("animating");
  else if (this.target._animationState !== this._snappingOutState)
    this._snappingOut = false, this._snappingOutState = null;
};
Dialog.prototype.animate = function(onToggled, onTransitionEnd, onEnd, timeout, flip) {
  Helpers.animateElement(this.target, onToggled, onTransitionEnd, onEnd, this, timeout, flip);
};
Dialog.prototype.toggleClassAnimated = function(className, force, onTransitionEnd, onEnd, onToggled, timeout) {
  var self2 = this;
  var enabled = false;
  this.animate(function() {
    enabled = Helpers.setClass(self2.target, className, force);
    if (onToggled) onToggled.call(self2, enabled);
  }, onTransitionEnd, function() {
    if (onEnd) onEnd.call(self2, enabled);
  }, timeout);
};
Dialog.prototype._endSnapTransition = function() {
  this._snappingOut = false, this._snappingOutState = null;
};
Dialog.prototype._toggleSnap = function(className, enable, useFlip, onTransitionEnd, onEnable) {
  var target = this.target;
  if (enable === null || typeof enable === "undefined") enable = !target.classList.contains(className);
  if (target.classList.contains(className) === enable) return;
  this.updateMaximizeButton(enable || this.maximized || className === "snapped" && this.heightSnapped || className === "height-snapped" && this.snapped);
  if (enable && onEnable) onEnable.call(this);
  this._snappingOut = !enable;
  this._snappingOutState = null;
  var self2 = this;
  var onEnd = function() {
    self2._endSnapTransition();
  };
  if (useFlip) this.animate(function() {
    Helpers.setClass(self2.target, className, enable);
  }, onTransitionEnd, onEnd, 1e3, true);
  else this.toggleClassAnimated(className, enable, onTransitionEnd, onEnd, void 0, 1e3);
  this._snappingOutState = target._animationState || null;
};
Dialog.prototype.toggleSnapped = function(enable) {
  this._toggleSnap("snapped", enable, true, function(name) {
    return name === "translate" || name === "scale";
  });
};
Dialog.prototype.toggleHeightSnapped = function(enable) {
  this._toggleSnap("height-snapped", enable, false, function(name) {
    return name === "height" || name === "transform";
  }, function() {
    this.move(this.x, 0);
  });
};
Dialog.prototype.toggleMaximizeButton = function() {
  var snapped = this.snapped || this.heightSnapped;
  if (this.snapped) windowManager.unsnapDialog(this);
  if (this.heightSnapped) this.toggleHeightSnapped(false);
  if (!snapped) this.toggleMaximized();
};
Dialog.prototype.updateMaximizeButton = function(restored) {
  var button = this._maximizeButton;
  if (!button) return;
  if (typeof restored !== "boolean") restored = this.maximized || this.snapped || this.heightSnapped;
  button.classList.toggle("restored", restored);
  if (restored) button.setAttribute("aria-label", "Restore");
  else button.removeAttribute("aria-label");
};
Dialog.prototype.toggleMaximized = function(enable) {
  if (typeof enable !== "boolean") enable = !this.maximized;
  if (this.maximized === enable || this._maximizePending === enable) return;
  this._maximizePending = enable;
  if (enable && this.snapped && windowManager) windowManager.unsnapDialog(this);
  if (enable && this.heightSnapped) this.toggleHeightSnapped(false);
  this.updateMaximizeButton(enable || this.snapped || this.heightSnapped);
  var self2 = this;
  var target = this.target;
  var content = this.content;
  var fsTimeout = 0;
  this.setZ();
  this.broadcastState({ maximized: enable === true });
  this.maximizeAnimations++;
  if (flags.useViewTransitionMaximize && this.windowTarget)
    return this.windowTarget.toggleMaximizedVT(enable, function() {
      self2._maximizePending = null;
      updateFullscreenBlurState();
    });
  if (capabilities.supportsTransitions) {
    if (!flags.compositorResize) this.toggleClassAnimated("maximized", enable, function(name) {
      return name === "transform" || name === "width";
    }, void 0, function(isMaximized) {
      if (this.useTransform && this.target) this.toggleMinSizeConstraints(isMaximized);
      this.maximizeAnimations--;
      updateFullscreenBlurState();
    });
    else this.toggleClassAnimated("scaled-max", enable, "transform", function(enabled) {
      if (fsTimeout) clearTimeout(fsTimeout);
      this._maximizing = enabled;
      this._maximizePending = null;
      target.classList.toggle("maximized", enabled);
      updateFullscreenBlurState();
      target.style.pointerEvents = "";
      if (this.transform) this.transform.scale(1, 1, void 0, true);
      this.updateTransform();
      if (!content) {
        this.maximizeAnimations--;
        return;
      }
      Helpers.transformElement(content, { x: 0, y: 0, scaleX: 1, scaleY: 1 });
      content.style.width = "";
      content.style.height = "";
      if (!enabled) content.style.transformOrigin = "center";
      this.maximizeAnimations--;
    }, function(enabled) {
      this._maximizing = enabled;
      var startWidth = this.width, startHeight = this.height;
      var windowSection = document.getElementById("window-section");
      var height = (windowSection ? windowSection.clientHeight : window.innerHeight) - getTaskbarHeight();
      var scaleX = window.innerWidth / startWidth, scaleY = height / startHeight;
      target.style.transformOrigin = "top left";
      target.style.pointerEvents = "none";
      if (content) {
        content.style.scale = "";
        content.style.transformOrigin = "";
        content.style.transition = "";
      }
      if (!enabled) {
        scaleX = 1 / scaleX;
        scaleY = 1 / scaleY;
      }
      if (this.transform) this.transform.scale(scaleX, scaleY, false);
      this.updateTransform();
      var targetWidth = enabled ? window.innerWidth : self2.width;
      var targetHeight = enabled ? height : self2.height;
      fsTimeout = setTimeout(function() {
        requestAnimationFrame(function() {
          if (!content) return;
          content.style.width = Helpers.toPixels(targetWidth);
          content.style.height = Helpers.toPixels(targetHeight);
          void content.offsetWidth;
          Helpers.transformElement(content, { x: 0, y: 0, scaleX: 1 / scaleX, scaleY: 1 / scaleY });
        });
      }, 50);
    });
  } else {
    var startPos = self2.position, startSize = self2.size;
    enable = !target.classList.contains("maximized");
    var toggleMaximized = function() {
      self2.x = startPos.x;
      self2.y = startPos.y;
      self2.width = startSize.x;
      self2.height = startSize.y;
      self2.target.classList.toggle("maximized", enable);
    };
    if (!enable) toggleMaximized();
    Anim.animate(300, function(t) {
      var ease = Anim.easeSharpCenterStrong(t);
      if (enable) {
        self2.x = Anim.lerp(startPos.x, 0, ease);
        self2.y = Anim.lerp(startPos.y, 0, ease);
        self2.width = Anim.lerp(startSize.x, window.innerWidth, ease);
        self2.height = Anim.lerp(startSize.y, window.innerHeight, ease);
      } else {
        self2.x = Anim.lerp(0, startPos.x, ease);
        self2.y = Anim.lerp(0, startPos.y, ease);
        self2.width = Anim.lerp(window.innerWidth, startSize.x, ease);
        self2.height = Anim.lerp(window.innerHeight, startSize.y, ease);
      }
    }, function() {
      self2.maximizeAnimations--;
      self2._maximizePending = null;
      if (enable) toggleMaximized();
    });
  }
};
Dialog.prototype.maximize = function() {
  this.toggleMaximized(true);
};
Dialog.prototype.messageFrame = function(type, message) {
  var frame = this.frame;
  if (frame) LVMessenger.broadcastToChild(type, frame, message);
};
Dialog.prototype.updateTransform = function(animate) {
  if (this.useTransform && this.transform)
    if (this._maximizing) this.transform.move(0, 0, animate);
    else this.transform.move(this.x, this.y, animate);
};
Dialog.prototype.updatePosition = function() {
  if (this.useTransform) this.updateTransform();
  else this.setInset(this.top, this.left, this.right, this.bottom);
  windowManager.notifyExtensions("onWindowMove", this);
};
Dialog.prototype.broadcastState = function(overrides) {
  if (!windowManager || !flags.broadcastWindowMoves || !document.hasFocus()) return;
  if (this.id) windowManager.broadcast("dialog-state", overrides || this.getState(), this.id);
};
Dialog.prototype.move = function(x, y, update, animate) {
  if (this.fixed) return;
  var prevX = this.x, prevY = this.y;
  if (typeof x === "undefined" || x === null) x = this.x;
  if (typeof y === "undefined" || y === null) y = this.y;
  if (this.heightSnapped) y = this.y;
  if (typeof this._exposeVisualScale !== "number") {
    var bounds = WindowManager.windowRect;
    if (x < bounds.left) x = bounds.left;
    if (bounds.right !== Infinity && x > bounds.right - this.width) x = bounds.right - this.width;
    if (y < bounds.top) y = bounds.top;
    if (bounds.bottom !== Infinity && y > bounds.bottom - this.height) y = bounds.bottom - this.height;
  }
  var windowWidth = Helpers.getViewportWidth();
  var windowHeight = Helpers.getViewportHeight();
  var previousX = this._x, previousY = this._y;
  this._x = x / windowWidth, this._y = y / windowHeight;
  if (this.velocityTracking) this.velocityX = this.x - prevX, this.velocityY = this.y - prevY;
  if (update !== false)
    if (animate) this.animate(this.updatePosition);
    else this.updatePosition();
  if (previousX === this._x && previousY === this._y) return;
  var state = {};
  if (previousX !== this._x) state.x = this.x;
  if (previousY !== this._y) state.y = this.y;
  this.broadcastState(state);
};
Dialog.prototype.moveCenterTo = function(centerX, centerY, animate) {
  this.move(centerX - this.width / 2, centerY - this.height / 2, true, animate);
};
Dialog.prototype.setZ = function(z) {
  if (this.fixed) return;
  var prev = this._z;
  if (typeof z === "undefined") {
    if (this._z !== windowManager.topZ) this._z = ++windowManager.topZ;
  } else this._z = z;
  if (Helpers.isElement(this.target)) this.target.style.zIndex = String(this._z);
  if (prev !== this._z) this.broadcastState({ z: this._z });
};
Dialog.prototype.updateWidth = function() {
  this.useTransform || this.useScale ? this.target.style.width = Helpers.toPixels(this._width) : this.target.style.right = Helpers.toPixels(this.right);
};
Dialog.prototype.updateHeight = function() {
  this.useTransform || this.useScale ? this.target.style.height = Helpers.toPixels(this._height) : this.target.style.bottom = Helpers.toPixels(this.bottom);
};
Dialog.prototype._setSize = function(axis, size, update, animate) {
  if (typeof size !== "number" || axis === "height" && !this.target) return;
  var isW = axis === "width", b = WindowManager.windowRect, far = isW ? b.right : b.bottom, near = isW ? b.left : b.top, pos = isW ? this.x : this.y;
  if (far !== Infinity) {
    var overflow = pos + size - far;
    if (overflow > 0) {
      var np = pos - overflow;
      if (near !== void 0 && np < near) np = near;
      isW ? this.move(np) : this.move(this.x, np);
    }
    size = Math.min(size, far - (isW ? this.x : this.y));
  }
  if (isW) {
    this._width = Math.max(Math.min(size, this.maxWidth), this.minWidth);
    this._isMinWidth = this._width === this.minWidth;
  } else {
    this._height = Math.max(Math.min(size, this.maxHeight), this.minHeight);
    this._isMinHeight = this._height === this.minHeight;
  }
  if (update !== false) animate ? this.animate(isW ? this.updateWidth : this.updateHeight) : isW ? this.updateWidth() : this.updateHeight();
};
Dialog.prototype.setWidth = function(width, update, animate) {
  this._setSize("width", width, update, animate);
};
Dialog.prototype.setHeight = function(height, update, animate) {
  this._setSize("height", height, update, animate);
};
Dialog.prototype.resize = function(width, height, direction) {
  if (this.fixed) return;
  if (typeof width === "undefined" || width === null) width = this.width;
  if (typeof height === "undefined" || height === null) height = this.height;
  if (this.heightSnapped) height = this.height;
  var oldWidth = this.width, oldHeight = this.height;
  if (this._aspectRatioEnabled && this._aspectRatio) this._resizeWithAspect(width, height, direction);
  else this._resizeFree(width, height, direction);
  if (oldWidth !== this.width || oldHeight !== this.height) {
    var state = {};
    if (oldWidth !== this.width) state.width = this.width;
    if (oldHeight !== this.height) state.height = this.height;
    this.broadcastState(state);
  }
};
Dialog.prototype._resizeFree = function(width, height, direction) {
  var oldX = this.x, oldY = this.y;
  var oldW = this.width, oldH = this.height;
  var bounds = WindowManager.windowRect;
  var maxW = this._maxWidth, maxH = this._maxHeight;
  var minW = this._minWidth, minH = this._minHeight;
  width = Math.max(Math.min(width, maxW), minW);
  height = Math.max(Math.min(height, maxH), minH);
  var newW = width, newH = height;
  if (direction === "left" || direction === "bottom-left" || direction === "top-left")
    newW = Math.min(newW, oldX + oldW - bounds.left);
  else if (direction !== "top" && direction !== "bottom")
    newW = Math.min(newW, bounds.right - oldX);
  if (direction === "top" || direction === "top-left" || direction === "top-right")
    newH = Math.min(newH, oldY + oldH - bounds.top);
  else if (direction !== "left" && direction !== "right")
    newH = Math.min(newH, bounds.bottom - oldY);
  if (newW === oldW && newH === oldH) return;
  var newX = oldX, newY = oldY;
  switch (direction) {
    case "bottom-left":
    case "left":
      newX = oldX + oldW - newW;
      break;
    case "top-left":
      newX = oldX + oldW - newW;
    case "top-right":
    case "top":
      newY = oldY + oldH - newH;
      break;
  }
  this._width = newW;
  this._height = newH;
  this._isMinWidth = newW === minW;
  this._isMinHeight = newH === minH;
  if (newX !== oldX || newY !== oldY) this.move(newX, newY);
  this.updateWidth();
  this.updateHeight();
};
Dialog.prototype._resizeWithAspect = function(width, height, direction) {
  var ratio = this._aspectRatio;
  var oldX = this.x, oldY = this.y;
  var oldW = this.width, oldH = this.height;
  var oldRight = oldX + oldW, oldBottom = oldY + oldH;
  var bounds = WindowManager.windowRect;
  var maxW = this._maxWidth, maxH = this._maxHeight;
  var minW = this._minWidth, minH = this._minHeight;
  var isCorner = direction === "top-left" || direction === "top-right" || direction === "bottom-left" || direction === "bottom-right";
  var newW, newH;
  if (isCorner && this._constrainAspectRatioLine) {
    var fX, fY, cX, cY, diagX, diagY;
    switch (direction) {
      case "top-left":
        fX = oldRight;
        fY = oldBottom;
        cX = oldRight - width;
        cY = oldBottom - height;
        diagX = -1;
        diagY = -1 / ratio;
        break;
      case "top-right":
        fX = oldX;
        fY = oldBottom;
        cX = oldX + width;
        cY = oldBottom - height;
        diagX = 1;
        diagY = -1 / ratio;
        break;
      case "bottom-left":
        fX = oldRight;
        fY = oldY;
        cX = oldRight - width;
        cY = oldY + height;
        diagX = -1;
        diagY = 1 / ratio;
        break;
      default:
        fX = oldX;
        fY = oldY;
        cX = oldX + width;
        cY = oldY + height;
        diagX = 1;
        diagY = 1 / ratio;
        break;
    }
    var scale = ((cX - fX) * diagX + (cY - fY) * diagY) / (diagX * diagX + diagY * diagY);
    if (scale < 0) scale = 0;
    newW = scale;
    newH = scale / ratio;
  } else {
    if (width < 0) width = 0;
    if (height < 0) height = 0;
    var driveByWidth;
    if (direction === "top" || direction === "bottom")
      driveByWidth = false;
    else if (isCorner) {
      var boxRatio = height ? width / height : width > 0 ? Infinity : 1;
      driveByWidth = this._constrainAspectRatioInner ? boxRatio <= ratio : boxRatio > ratio;
    } else driveByWidth = true;
    if (driveByWidth) {
      newW = Math.max(Math.min(width, maxW), minW);
      newH = newW / ratio;
      if (newH > maxH) {
        newH = maxH;
        newW = newH * ratio;
      }
      if (newH < minH) {
        newH = minH;
        newW = newH * ratio;
      }
    } else {
      newH = Math.max(Math.min(height, maxH), minH);
      newW = newH * ratio;
      if (newW > maxW) {
        newW = maxW;
        newH = newW / ratio;
      }
      if (newW < minW) {
        newW = minW;
        newH = newW / ratio;
      }
    }
  }
  var fromLeft = direction === "left" || direction === "bottom-left" || direction === "top-left";
  newW = Math.min(newW, fromLeft ? oldRight - bounds.left : bounds.right - oldX);
  newH = newW / ratio;
  var fromTop = direction === "top" || direction === "top-left" || direction === "top-right";
  newH = Math.min(newH, fromTop ? oldBottom - bounds.top : bounds.bottom - oldY);
  newW = newH * ratio;
  var minScale = Math.max(minW, minH * ratio);
  var maxScale = Math.min(maxW, maxH * ratio);
  if (newW < minScale) newW = minScale;
  if (newW > maxScale) newW = maxScale;
  newH = newW / ratio;
  if (newW === oldW && newH === oldH) return;
  var newX = oldX, newY = oldY;
  switch (direction) {
    case "bottom-left":
      newX = oldRight - newW;
      break;
    case "top-left":
      newX = oldRight - newW;
    case "top-right":
      newY = oldBottom - newH;
      break;
    case "left":
      newX = oldRight - newW;
    case "right":
      newY = oldY + oldH / 2 - newH / 2;
      break;
    case "top":
      newY = oldBottom - newH;
    case "bottom":
      newX = oldX + oldW / 2 - newW / 2;
      break;
  }
  this._width = newW;
  this._height = newH;
  this._isMinWidth = newW === minW;
  this._isMinHeight = newH === minH;
  if (newX !== oldX || newY !== oldY) this.move(newX, newY);
  this.updateWidth();
  this.updateHeight();
};
Dialog.prototype.update = function() {
  this.move();
  this.resize();
};
Dialog.prototype.setMinSize = function(width, height, update) {
  this._minWidth = typeof width === "number" ? width : 180;
  this._minHeight = typeof height === "number" ? height : 200;
  if (update !== false) this.resize();
};
Dialog.prototype.setMaxSize = function(width, height) {
  this._maxWidth = typeof width === "number" ? width : 180;
  this._maxHeight = typeof height === "number" ? height : 200;
  this.resize();
};
Dialog.prototype.updateBodyOffset = function() {
  var bodyRect = this.getRect(true);
  return { width: this.width - bodyRect.width, height: this.height - bodyRect.height, x: this.x - bodyRect.x, y: this.y - bodyRect.y };
};
Dialog.prototype.resizeBody = function(width, height) {
  var offset = this.updateBodyOffset();
  this.resize(width + offset.width, height + offset.height);
};
Dialog.prototype.moveBody = function(x, y) {
  var offset = this.updateBodyOffset();
  this.move(x + offset.x, y + offset.y);
};
Dialog.prototype.setInset = function(top, left, right, bottom) {
  if (this.useScale) Helpers.insetElement(this.target, top, left);
  else Helpers.insetElement(this.target, top, left, right, bottom);
};
Dialog.prototype.openUrl = function(url) {
  var self2 = this;
  var frame = this.getOrCreateFrame(true);
  if (!frame)
    return setTimeout(function() {
      self2.openUrl(url);
    }, 5);
  var timeout = -1;
  var refreshLayout = function() {
    try {
      self2.updateBodyOffset();
      self2.resize(self2.width, self2.height);
      self2.update();
    } catch (ex) {
      console.warn(ex);
    }
  };
  frame.onload = function() {
    clearTimeout(timeout);
    self2.reportState();
    refreshLayout();
    setTimeout(refreshLayout, 50);
  };
  var baseUrls = [url || this.src, this.application.distSrc];
  if (!isLocal) baseUrls.reverse();
  var urls = baseUrls.concat(this.application.altUrls || []);
  function tryNext() {
    var nextUrl;
    while (urls.length && !(nextUrl = urls.shift())) ;
    if (!nextUrl || !frame) return;
    frame.src = nextUrl;
    self2._src = nextUrl;
    clearTimeout(timeout);
    timeout = setTimeout(tryNext, 3e3);
  }
  frame.addEventListener("error", tryNext, false);
  tryNext();
};
Dialog.prototype.refresh = function() {
  if (this.frame) this.openUrl(this.frame.src);
};
Dialog.prototype.launch = function() {
  this._killing = false;
  if (!this.target.parentNode) this.insertIntoDOM();
  this.target.classList.remove("hidden");
  if (flags.useAnimations) {
    var target = this.target;
    var clearLaunch = function() {
      target.classList.remove("launching");
      target.removeEventListener("animationend", clearLaunch, false);
    };
    target.classList.remove("launching");
    void target.offsetWidth;
    target.classList.add("launching");
    target.addEventListener("animationend", clearLaunch, false);
    setTimeout(clearLaunch, 600);
  }
  this.open();
};
Dialog.prototype.kill = function() {
  if (this._killing) return;
  this._killing = true;
  var parent = this.target.parentElement;
  if (parent && this.killable) parent.removeChild(this.target);
  this.target.classList.remove("open");
  this._stateOpen = false;
  this.fileOpenHandler = null;
  windowManager.saveState();
};
Dialog.prototype.eject = function() {
  this.createPopOut(), this.close();
};
Dialog.prototype.createPopOut = function() {
  var body = this.body, titleBar = this.titleBar;
  if (!body || !this.href) return;
  var rect = body.getBoundingClientRect();
  var v2 = Helpers.getViewBoxPosition(), th = titleBar && titleBar.getBoundingClientRect().height || 0;
  this._popupWindow = window.open(this.href, this.title || "LVOS", Helpers.stringifyWindowOpenProperties({
    scrollbars: true,
    resizable: true,
    status: false,
    location: false,
    toolbar: false,
    menubar: false,
    width: rect.width,
    height: rect.height,
    left: rect.left + v2.x,
    top: rect.top + v2.y + th
  }));
  if (!this._popupWindow) return;
  var self2 = this, prev = { x: -1, y: -1, w: -1, h: -1 };
  var wChrome = Helpers.getWindowChromeHeight(window), pChrome = Helpers.getWindowChromeHeight(this._popupWindow);
  this._popupPositionInterval = setInterval(function() {
    var p = self2._popupWindow;
    if (!p || p.closed) {
      clearInterval(self2._popupPositionInterval);
      self2._popupPositionInterval = 0;
      self2.launch();
      return;
    }
    var ox = Math.round(p.screenX), oy = Math.round(p.screenY), w = Math.round(p.outerWidth), h = Math.round(p.innerHeight || p.outerHeight);
    if (ox !== prev.x || oy !== prev.y) {
      self2.moveBody(ox - window.screenX, oy - window.screenY - wChrome + pChrome);
      prev.x = ox;
      prev.y = oy;
    }
    if (w !== prev.w || h !== prev.h) {
      self2.resizeBody(w, h);
      prev.w = w;
      prev.h = h;
    }
  }, 100);
};
Dialog.prototype.updateUseTransform = function(useTransform2) {
  this._useTransform = useTransform2;
  var target = this.target;
  if (useTransform2) target.style.top = "", target.style.left = "";
  else target.style.transform = "", target.style.webkitTransform = "", target.style.width = "", target.style.height = "";
  this.updateScale(this.useScale);
  this.update();
};
Dialog.prototype.updateScale = function(useScale2) {
  this._useScale = useScale2;
  var target = this.target;
  if (useScale2) {
    target.style.right = "";
    target.style.bottom = "";
    this.toggleMinSizeConstraints(this.maximized);
  } else {
    if (this.useTransform) return;
    var right = this.right, bottom = this.bottom;
    if (right === right) target.style.right = Helpers.toPixels(right);
    if (bottom === bottom) target.style.bottom = Helpers.toPixels(bottom);
  }
  target.classList.toggle("use-scale", useScale2);
  this.update();
};
Dialog.prototype.toggleMinSizeConstraints = function(isMaximized) {
  this.target.style.minWidth = isMaximized ? "100%" : Helpers.toPixels(this.minWidth);
  this.target.style.minHeight = isMaximized ? "100%" : Helpers.toPixels(this.minHeight);
};
Dialog.prototype.getState = function() {
  return { title: this.title || this.id || "Unc", x: this.x, y: this.y, z: this.z, width: this.width || this.minWidth, height: this.height || this.minHeight, open: this._stateOpen || this.isOpen || false, maximized: this.maximized };
};
Dialog.prototype.loadState = function(state) {
  if ("open" in state)
    if (state.open) this.launch();
    else this.toggleOpen(false);
  if ("title" in state) this.title = state.title;
  if ("x" in state || "y" in state)
    this.move("x" in state ? state.x : this.x, "y" in state ? state.y : this.y, true, false);
  if ("z" in state && typeof state.z === "number") this.setZ(state.z);
  if ("width" in state || "height" in state)
    this.resize("width" in state ? state.width : this.width, "height" in state ? state.height : this.height);
  if ("maximized" in state) this.toggleMaximized(state.maximized === true);
};
Dialog.prototype.getElementById = function(id) {
  var frame = this.frame;
  return frame && frame.contentDocument && frame.contentDocument.getElementById(id);
};
Dialog.prototype.insertIntoDOM = function() {
  var container = document.getElementById("window-section");
  if (container) container.appendChild(this.target);
  this.attachWindowTarget();
};
Dialog.prototype.moveElementIntoPipById = function(id, stylesheet) {
  var targetElement = this.getElementById(id);
  if (targetElement && Modern) Modern.toggleElementPip(targetElement, function(window2) {
    window2.onresize = function() {
      if (!(targetElement instanceof HTMLCanvasElement)) return;
      targetElement.width = targetElement.clientWidth;
      targetElement.height = targetElement.clientHeight;
    };
  }, stylesheet);
};
function DragAction() {
  this.execute = function() {
  };
  var resizeFunctions = [
    function move(dialog, offset, d) {
      dialog.move(offset.startX + d.x, offset.startY + d.y);
    },
    function top(dialog, offset, d) {
      dialog.resize(offset.width, offset.height - d.y, "top");
    },
    function right(dialog, offset, d) {
      dialog.resize(offset.width + d.x, offset.height, "right");
    },
    function bottom(dialog, offset, d) {
      dialog.resize(offset.width, offset.height + d.y, "bottom");
    },
    function left(dialog, offset, d) {
      dialog.resize(offset.width - d.x, offset.height, "left");
    },
    function topLeft(dialog, offset, d) {
      dialog.resize(offset.width - d.x, offset.height - d.y, "top-left");
    },
    function topRight(dialog, offset, d) {
      dialog.resize(offset.width + d.x, offset.height - d.y, "top-right");
    },
    function bottomRight(dialog, offset, d) {
      dialog.resize(offset.width + d.x, offset.height + d.y, "bottom-right");
    },
    function bottomLeft(dialog, offset, d) {
      dialog.resize(offset.width - d.x, offset.height + d.y, "bottom-left");
    }
  ];
  this.resizeFunctions = resizeFunctions;
  this.direction = 0;
}
DragAction.prototype.set = function(direction) {
  this.execute = this.resizeFunctions[this.direction = direction || 0] || function() {
  };
};
var fullscreenBlurWatchInstalled = false;
function updateFullscreenBlurState() {
  var anyFullscreen = !!document.querySelector(".window.open.maximized");
  document.body.classList.toggle("no-blur", anyFullscreen && flags.noBlurFullscreen === true);
}
function ensureFullscreenBlurWatch() {
  if (fullscreenBlurWatchInstalled || typeof MutationObserver === "undefined" || !document.body) return;
  fullscreenBlurWatchInstalled = true;
  new MutationObserver(updateFullscreenBlurState).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class"]
  });
}
window.addEventListener("resize", WindowManager.updateWindowRect, false);
window.addEventListener("load", WindowManager.updateWindowRect, false);
window.addEventListener("load", updateFullscreenBlurState, false);
window.addEventListener("dragover", function(ev) {
  if (!Helpers.hasLvosFilePayload || !Helpers.hasLvosFilePayload(ev)) Helpers.cancelDomEvent(ev);
}, false);
window.addEventListener("drop", function(e) {
  e.preventDefault();
}, false);
var os = "VulpOS" in window && window.VulpOS ? new VulpOS(flags) : null;
window.os = os;
var windowManager = os ? os.wm : new WindowManager();
window.windowManager = windowManager;
windowManager.isWindowUpdatesEnabled = true;
function ElementPicker(options) {
  this.active = false;
  this.onSelect = options.onSelect || function(el) {
    console.log("Selected:", el);
  };
  this.statusEl = null;
  this.hovered = null;
  this.prevOutline = "";
  var self2 = this;
  this.onMove = function(e) {
    var el = e.target;
    if (!(el instanceof HTMLElement)) return;
    if (options.onMove && options.onMove.call(self2, el)) return;
    this.highlight(el);
  };
  this.boundMove = this.onMove.bind(this);
  this.boundClick = this.onClick.bind(this);
  this.boundKey = this.onKey.bind(this);
}
ElementPicker.prototype.register = function() {
  var self2 = this;
  document.addEventListener("keydown", function(e) {
    if (e.shiftKey && e.key.toLowerCase() === "s") {
      e.preventDefault();
      self2.active ? self2.stop() : self2.start();
    }
  });
};
ElementPicker.prototype.start = function() {
  this.active = true;
  document.body.style.cursor = "crosshair";
  document.addEventListener("mousemove", this.boundMove, true);
  document.addEventListener("click", this.boundClick, true);
  document.addEventListener("keydown", this.boundKey, true);
  this.status("Pick mode: click an element (Esc to cancel)");
  document.body.classList.add("picking");
};
ElementPicker.prototype.stop = function() {
  this.active = false;
  document.body.style.cursor = "";
  document.removeEventListener("mousemove", this.boundMove, true);
  document.removeEventListener("click", this.boundClick, true);
  document.removeEventListener("keydown", this.boundKey, true);
  this.status("");
  document.body.classList.remove("picking");
};
ElementPicker.prototype.highlight = function(el) {
  if (el === this.hovered) return;
  this.unhighlight();
  this.hovered = el;
  this.prevOutline = el.style.outline;
  el.style.outline = "3px solid #2f81f7";
};
ElementPicker.prototype.unhighlight = function(skipRemove) {
  if (!this.hovered) return;
  this.hovered.style.outline = this.prevOutline;
  if (skipRemove) return;
  this.hovered = null;
  this.prevOutline = "";
};
ElementPicker.prototype.onClick = function(e) {
  if (!e.isTrusted) return;
  e.preventDefault();
  e.stopPropagation();
  this.stop();
  this.unhighlight(true);
  if (this.hovered) this.onSelect(this.hovered);
  this.unhighlight();
};
ElementPicker.prototype.onKey = function(e) {
  if (e.key === "Escape") this.stop();
};
ElementPicker.prototype.status = function(msg) {
  if (!this.statusEl) {
    this.statusEl = document.createElement("div");
    Object.assign(this.statusEl.style, {
      position: "fixed",
      bottom: "12px",
      right: "12px",
      background: "#222",
      color: "#fff",
      padding: "6px 12px",
      borderRadius: "6px",
      font: "13px system-ui, sans-serif",
      zIndex: 2147483647,
      display: "none"
    });
    document.body.appendChild(this.statusEl);
  }
  this.statusEl.textContent = msg;
  this.statusEl.style.display = msg ? "block" : "none";
};
function UI() {
}
UI.escapeHTML = function(value) {
  return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#39;");
};
UI.toggleList = function(items) {
  var list = document.createElement("ul");
  items.forEach(function(item) {
    var listItem = document.createElement("li");
    var label = document.createElement("label");
    var checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    label.textContent = item.label;
    checkbox.ontoggle = function() {
      return item.onToggle(checkbox.checked);
    };
    listItem.appendChild(label);
    label.appendChild(checkbox);
    list.appendChild(listItem);
  });
  return list;
};
UI.section = function(title, content) {
  var section = document.createElement("section");
  var header = document.createElement("h2");
  header.textContent = title;
  section.appendChild(header);
  section.appendChild(content);
  return section;
};
UI.sections = function(sections) {
  var article = document.createElement("article");
  sections.forEach(function(section) {
    article.appendChild(UI.section(section.title, section.content));
  });
  return article;
};
UI.html = {
  /** Start button + clock for the desktop dock. */
  dockControls: function() {
    return '<button id="start-button">Start</button>\n						<time id="clock" is="odometer-time"></time>';
  },
  /** Settings button for the app list. */
  settingsButton: function() {
    return '<button type="button" id="settings-button">Settings</button>';
  }
};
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
  return { startButton: (
    /** @type {HTMLButtonElement} */
    startButton
  ), clock: (
    /** @type {HTMLElement} */
    clock
  ) };
};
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
  return (
    /** @type {HTMLButtonElement} */
    button
  );
};
if (typeof module !== "undefined" && module.exports) module.exports = UI;
function Tab(content, id) {
  this.content = document.createElement("section");
  this.content.className = "tab-page";
  this.content.id = id;
  this.content.setAttribute("role", "tabpanel");
  if (content) this.content.appendChild(content);
  this.button = null;
  this.onActivate = null;
  this.activated = false;
}
Tab.prototype.createButton = function(asButton) {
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
Tab.prototype.setTitle = function(title) {
  if (this.button) this.button.innerText = title;
};
function TabScroller(parent, hasButtons) {
  this.buttonHeader = hasButtons ? document.createElement("div") : null;
  this.element = document.createElement("div");
  this.element.className = "tab-scroller";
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
    var self2 = this;
    button.addEventListener("click", function() {
      return self2.activateTab(index, true);
    }, false);
    this.buttonHeader.appendChild(button);
    if (title) tab.setTitle(title);
  }
  if (this.tabs.length === 1) this.activateTab(0, false);
};
TabScroller.prototype.restoreFromHash = function() {
  var hash = window.location.hash.slice(1);
  var index = this.tabs.findIndex(function(tab) {
    return tab.content.id === hash;
  });
  if (index >= 0) {
    this.activateTab(index, false, false);
    this.element.scrollLeft = index * this.element.clientWidth;
  }
  this.hashSyncEnabled = true;
  return index >= 0;
};
TabScroller.prototype.setupScollHandler = function() {
  var self2 = this;
  this.element.addEventListener("scroll", function() {
    if (!self2.element.clientWidth || self2.tabs.length === 0) return;
    var index = Math.round(self2.element.scrollLeft / self2.element.clientWidth);
    index = Math.max(0, Math.min(index, self2.tabs.length - 1));
    self2.activateTab(index, false);
  }, { passive: true });
};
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
if (typeof UI !== "undefined") {
  UI.Tab = Tab;
  UI.TabScroller = TabScroller;
}
if (typeof window !== "undefined" && window.os) {
  var ui = window.os.ui || (window.os.ui = /** @type {any} */
  {});
  ui.UI = typeof UI !== "undefined" ? UI : ui.UI;
  ui.Tab = Tab;
  ui.TabScroller = TabScroller;
}
let nextViewTransitionId = 0;
class WindowElement extends HTMLDivElement {
  constructor() {
    super();
    this.dialog = null;
    this._viewTransitionId = ++nextViewTransitionId;
  }
  /**
   * Give each window its own stable name so view transitions never have to
   * strip or restore names to avoid duplicates. The counter keeps the name
   * unique even if two ids sanitise to the same CSS identifier.
   * @param {string} id
   */
  setViewTransitionName(id) {
    const safe = String(id || "unk").replace(/[^a-zA-Z0-9_-]/g, "-");
    this.style.viewTransitionName = `window-${safe}-${this._viewTransitionId}`;
  }
  /**
   * @param {boolean} [enable] Enable maximization
   * @param {() => void} [onEnd]
   */
  toggleMaximizedVT(enable, onEnd) {
    document.activeViewTransition?.skipTransition();
    const toggle = () => this.classList.toggle("maximized", enable);
    if (!("startViewTransition" in document)) {
      toggle();
      if (onEnd) onEnd();
      return;
    }
    var transition = document.startViewTransition(toggle);
    transition.ready.catch((ev) => console.warn("transition interrupted:", ev));
    transition.finished.finally(() => {
      if (onEnd) onEnd();
    });
  }
}
class OdometerDigit extends HTMLSpanElement {
  constructor() {
    super();
    this.lineHeight = 40;
  }
  /** @param {number} digit Digit value */
  set value(digit) {
    this.style.transform = `translateY(-${digit * this.lineHeight}px)`;
  }
}
class OdometerDisplay extends HTMLTimeElement {
  constructor() {
    super();
    this.tracks = [];
  }
  connectedCallback() {
    this.textContent = "";
    this.style.display = "flex";
    this.style.overflow = "hidden";
  }
  /**
   * Rebuilds the tracks: one for every digit, the groups separated by a colon.
   * @param {number[]} groups Number of digits in each group
   */
  buildTracks(groups) {
    this.textContent = "";
    this.tracks.length = 0;
    const height = this.clientHeight;
    groups.forEach((digits, group) => {
      for (let i = 0; i < digits; i++) {
        const track = document.createElement("span", { is: "odometer-track" });
        track.textContent = "0\n1\n2\n3\n4\n5\n6\n7\n8\n9";
        if (track instanceof OdometerDigit) {
          if (height > 0) track.lineHeight = height;
          this.tracks.push(track);
        }
        this.appendChild(track);
      }
      if (group < groups.length - 1) this.append(":");
    });
  }
  /** @param {number} digits Number of digits */
  init(digits) {
    this.buildTracks([digits]);
  }
  /** @type {DigitGetter} */
  getDigit = (value, pos) => Math.floor(value / Math.pow(10, pos)) % 10;
  /** @param {number} value */
  set value(value) {
    this.tracks.forEach((track, i) => track.value = this.getDigit(value, this.tracks.length - 1 - i));
  }
}
class OdometerTime extends OdometerDisplay {
  static get observedAttributes() {
    return ["datetime", "value"];
  }
  connectedCallback() {
    if (!this.hasAttribute("value") && !this.hasAttribute("datetime") && this.textContent.trim())
      this.setAttribute("value", this.textContent.trim());
    this.buildTracks(this.groupSizes());
    this.update();
    this.style.overflow = "hidden";
  }
  /** Whether the digits come from the value attribute instead of the date. */
  usingValue() {
    return this.hasAttribute("value");
  }
  /** The digits of each group: the groups of the value, or the hours, minutes and seconds. */
  groups() {
    if (!this.usingValue()) {
      const date = new Date(this.dateTime);
      return [date.getHours(), date.getMinutes(), date.getSeconds()].map((part) => String(part || 0).padStart(2, "0"));
    }
    const parts = (this.getAttribute("value") || "00:00:00").split(":");
    return parts.map((part, i) => String(parseInt(part, 10) || 0).padStart(i === 0 && parts.length === 4 ? 3 : 2, "0"));
  }
  /** The number of digits in each group. */
  groupSizes() {
    return this.groups().map((group) => group.length);
  }
  /**
   * @param {string} name Name of the attribute
   * @param {string} oldValue Old value
   * @param {string} newValue New value
   */
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;
    if (name === "value") return this.update();
    if (name !== "datetime" || this.usingValue()) return;
    if (this.tracks.length !== 6) this.buildTracks([2, 2, 2]);
    this.update();
  }
  update() {
    const digits = this.groups().join("").split("").map(Number);
    this.tracks.forEach((track, i) => {
      if (digits[i] !== void 0) track.value = digits[i];
    });
  }
}
let customElems;
const customs = customElems = {
  "window-div": { constructor: WindowElement, extends: "div" },
  "odometer-track": { constructor: OdometerDigit, extends: "span" },
  "odometer-display": { constructor: OdometerDisplay, extends: "time" },
  "odometer-time": { constructor: OdometerTime, extends: "time" }
};
Object.entries(customElems).forEach(([name, c]) => {
  if (!customElements.get(name)) customElements.define(name, c.constructor, c);
});
class Modern {
  /**
   * Moves an element into a picture-in-picture window, and back when it closes.
   * @param {HTMLElement} el The element to move
   * @param {(pipWindow: Window)=>void} callback Called when the window is open
   * @param {string|string[]} [stylesheets] The stylesheets the window should use
   */
  static toggleElementPip(el, callback, stylesheets) {
    const pip = window.documentPictureInPicture;
    if (!pip) return console.warn("Document Picture-in-Picture not supported in this browser.");
    pip.window?.close();
    const rect = el.getBoundingClientRect();
    pip.requestWindow({ width: Math.round(rect.width) || 400, height: Math.round(rect.height) || 300 }).then((pipWindow) => {
      const parent = el.parentNode, sibling = el.nextSibling;
      const sheets = ["./Styles/pip.css"];
      if (stylesheets) sheets.push(...Array.isArray(stylesheets) ? stylesheets : [stylesheets]);
      Modern.loadStylesheets(pipWindow, sheets).then(() => pipWindow.dispatchEvent(new Event("resize")));
      pipWindow.document.body.appendChild(el);
      pipWindow.addEventListener("pagehide", () => parent && (sibling ? parent.insertBefore(el, sibling) : parent.appendChild(el)), { once: true });
      callback(pipWindow);
    });
  }
  /**
   * Loads stylesheets into a picture-in-picture window. The window is a document
   * of its own, so it needs the styles it should have.
   * @param {Window} pipWindow The window to load the stylesheets into
   * @param {string[]} stylesheets The stylesheets to load
   */
  static loadStylesheets(pipWindow, stylesheets) {
    const head = pipWindow.document.head || pipWindow.document.documentElement;
    return Promise.all(stylesheets.map((stylesheet) => new Promise((resolve) => {
      const link = pipWindow.document.createElement("link");
      link.rel = "stylesheet";
      link.href = new URL(stylesheet, document.baseURI).href;
      link.addEventListener("load", resolve, { once: true });
      link.addEventListener("error", resolve, { once: true });
      head.appendChild(link);
    })));
  }
}
"use strict";
var GLASS_FILTERS_SVG_MARKUP = '<svg width="0" height="0"><filter id="firefox-glass-simple"><feTurbulence id="noise" type="fractalNoise" result="noise" numOctaves="2" seed="69" baseFrequency="0.01 0.01"></feTurbulence><feDisplacementMap in="SourceGraphic" in2="noise" xChannelSelector="R" yChannelSelector="G" scale="100"></feDisplacementMap></filter></svg><svg class="filter" xmlns="http://www.w3.org/2000/svg" style="touch-action: none;"><defs style="touch-action: none;"><filter id="glass" color-interpolation-filters="sRGB" style="touch-action: none;"><feTurbulence id="noise" type="fractalNoise" result="map" numOctaves="2" seed="69" baseFrequency="0.01 0.01"></feTurbulence><feDisplacementMap in="SourceGraphic" in2="map" id="redchannel" xChannelSelector="R" yChannelSelector="B" result="dispRed" scale="30" style="touch-action: none;"></feDisplacementMap><feColorMatrix in="dispRed" type="matrix" values="1 0 0 0 0\n                      0 0 0 0 0\n                      0 0 0 0 0\n                      0 0 0 1 0" result="red" style="touch-action: none;"></feColorMatrix><feDisplacementMap in="SourceGraphic" in2="map" id="greenchannel" xChannelSelector="R" yChannelSelector="B" result="dispGreen" scale="60" style="touch-action: none;"></feDisplacementMap><feColorMatrix in="dispGreen" type="matrix" values="0 0 0 0 0\n                      0 1 0 0 0\n                      0 0 0 0 0\n                      0 0 0 1 0" result="green" style="touch-action: none;"></feColorMatrix><feDisplacementMap in="SourceGraphic" in2="map" id="bluechannel" xChannelSelector="R" yChannelSelector="B" result="dispBlue" scale="80" style="touch-action: none;"></feDisplacementMap><feColorMatrix in="dispBlue" type="matrix" values="0 0 0 0 0\n                      0 0 0 0 0\n                      0 0 1 0 0\n                      0 0 0 1 0" result="blue" style="touch-action: none;"></feColorMatrix><feBlend in="red" in2="green" mode="screen" result="rg" style="touch-action: none;"></feBlend><feBlend in="rg" in2="blue" mode="screen" result="output" style="touch-action: none;"></feBlend><feGaussianBlur in="output" stdDeviation="0" style="touch-action: none;"></feGaussianBlur></filter></defs></svg>';
function glassFiltersPresent() {
  try {
    return !!document.getElementById("glass") && !!document.getElementById("firefox-glass-simple");
  } catch (ex) {
    return false;
  }
}
function buildGlassFilters() {
  try {
    if (glassFiltersPresent()) return true;
    if (!document || !document.body) return false;
    var template = document.createElement("template");
    template.innerHTML = GLASS_FILTERS_SVG_MARKUP;
    var content = template.content || template;
    var child;
    while (content.firstChild) {
      child = content.firstChild;
      document.body.appendChild(child);
    }
    return glassFiltersPresent();
  } catch (ex) {
    if (ex instanceof Error) console.warn("Failed to build glass filters:", ex.message);
    return false;
  }
}
function injectGlassFilters() {
  buildGlassFilters();
  return glassFiltersPresent();
}
function ensureGlassFilters() {
  if (!glassFiltersPresent()) buildGlassFilters();
  return glassFiltersPresent();
}
function createGlassFilters() {
  return buildGlassFilters();
}
function injectSvgFilters() {
  return injectGlassFilters();
}
try {
  window.buildGlassFilters = buildGlassFilters;
  window.injectGlassFilters = injectGlassFilters;
  window.ensureGlassFilters = ensureGlassFilters;
  window.createGlassFilters = createGlassFilters;
  window.injectSvgFilters = injectSvgFilters;
  window.GlassFilters = {
    build: buildGlassFilters,
    inject: injectGlassFilters,
    ensure: ensureGlassFilters,
    create: createGlassFilters,
    present: glassFiltersPresent
  };
} catch (ex) {
}
function injectGlassFiltersWhenReady() {
  try {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function() {
        buildGlassFilters();
      }, false);
    } else {
      buildGlassFilters();
    }
  } catch (ex) {
  }
}
injectGlassFiltersWhenReady();
"use strict";
var launchpad = typeof Launchpad !== "undefined" ? new Launchpad() : null;
var supportsObjectFit = Boolean(document.documentElement && document.documentElement.style && typeof document.documentElement.style.objectFit !== "undefined");
function loadScript(url, callback) {
  var script = document.createElement("script");
  script.src = url;
  script.onload = callback;
  document.head.appendChild(script);
}
function init() {
  if (location.protocol === "file:") try {
    var scripts = document.querySelectorAll('script[type="module"]');
    scripts.forEach(function(s) {
      var replacement = document.createElement("script");
      replacement.src = s.src;
      try {
        s.replaceWith(replacement);
      } catch (ex) {
      }
    });
  } catch (ex) {
  }
  window.metaThemeColor = document.querySelector('meta[name="theme-color"]') || void 0;
  if (window.__LVMessenger)
    window.__LVMessenger.accent = window.metaThemeColor;
}
function ready(fn) {
  if (document.readyState === "complete" || document.readyState === "interactive") {
    setTimeout(fn, 0);
    return;
  }
  window.addEventListener("DOMContentLoaded", fn, false);
}
ready(init);
var eventPrevent = function(event2) {
  event2.preventDefault();
};
var onLoad = function() {
  var desktop = document.getElementById("desktop");
  if (desktop) desktop.onmousedown = function() {
    DesktopManager.toggleCharms(false);
    if (launchpad) launchpad.close();
    contextMenu.close();
  };
  var applist = document.getElementById("applist");
  if (applist)
    applist.onsubmit = eventPrevent;
  var appButtons = document.getElementById("dockapplist");
  if (appButtons) {
    var controls = typeof UI !== "undefined" && UI.mountDockControls ? UI.mountDockControls(appButtons) : null;
    var startButton = controls && controls.startButton || document.getElementById("start-button");
    if (!startButton) {
      startButton = document.createElement("button");
      startButton.innerHTML = "Start";
      startButton.id = "start-button";
      appButtons.appendChild(startButton);
    }
    startButton.addEventListener("click", function() {
      if (launchpad) launchpad.toggle();
    }, false);
    var clock = controls && controls.clock || document.getElementById("clock");
    if (!clock) {
      clock = document.createElement("time", { is: "odometer-time" });
      clock.id = "clock";
      appButtons.appendChild(clock);
    }
    var updateClock = function() {
      var date = /* @__PURE__ */ new Date();
      clock.dateTime = date.toISOString();
      if (!("tracks" in clock))
        clock.innerHTML = date.toLocaleTimeString();
      setTimeout(updateClock, 1e3 - Date.now() % 1e3);
    };
    updateClock();
  }
  document.body.ondragover = window.ondragover = function(ev) {
    Helpers.cancelDomEvent(ev);
    if (ev.dataTransfer && ev.dataTransfer.dropEffect === "none") ev.dataTransfer.dropEffect = "copy";
  };
  document.body.ondrop = function(ev) {
    Helpers.cancelDomEvent(ev);
    setDesktopDragOpacity("");
    if (!ev.dataTransfer) return;
    if (isFileDrag(ev)) {
      handleWallpaperDrop(ev);
      return;
    }
    ev.dataTransfer.dropEffect = "copy";
    var dt = ev.dataTransfer;
    if (!dt) return;
    dt.dropEffect = "copy";
    var json = "";
    var plain = "";
    var uriList = "";
    var html = "";
    try {
      json = dt.getData("application/json") || "";
      plain = dt.getData("text/plain") || "";
      uriList = dt.getData("text/uri-list") || "";
      html = dt.getData("text/html") || "";
    } catch (exception) {
    }
    try {
      if (!plain) plain = dt.getData("Text") || "";
    } catch (exception) {
    }
    try {
      if (!uriList) uriList = dt.getData("URL") || "";
    } catch (exception) {
    }
    var droppedUrl = "";
    if (uriList) {
      var line = uriList.split(/\r?\n/).find(function(entry) {
        entry = entry.trim();
        return entry && entry.charAt(0) !== "#";
      });
      droppedUrl = line ? line.trim() : "";
    }
    if (!json && plain && /^[[{]/.test(plain.trim())) json = plain.trim();
    var data = null;
    if (html) {
      try {
        var newDoc = new DOMParser().parseFromString(html, "text/html");
        var trimmed = (newDoc.body && newDoc.body.textContent || html).trim();
        if (trimmed) data = JSON.parse(trimmed);
      } catch (exception) {
        data = null;
      }
    }
    if (!data && json) {
      try {
        data = JSON.parse(json);
      } catch (exception) {
        data = null;
      }
    }
    if (data && data.app && window.windowManager) {
      window.windowManager.dropApplication(data.app, ev.clientX, ev.clientY, data.offset, data.state);
      return;
    }
    var imageUrl = Helpers.getImageUrlFromDrop && Helpers.getImageUrlFromDrop(ev);
    if (imageUrl) {
      var imageFolder = Helpers.closestFolderContent && Helpers.closestFolderContent(ev.target);
      Helpers.addDesktopFile(imageUrl, ev.clientX, ev.clientY, void 0, void 0, imageFolder);
      return;
    }
    if (!droppedUrl && plain && !/^\{|\[/.test(plain.trim())) {
      droppedUrl = plain.trim();
    }
    if (!droppedUrl) {
      if (window.Helpers && typeof window.Helpers.logDroppedData === "function") window.Helpers.logDroppedData(ev, "desktop: no droppedUrl");
      else console.log("[drop debug] desktop: no droppedUrl", ev && ev.dataTransfer ? ev.dataTransfer.types : null, ev && ev.dataTransfer);
      return;
    }
    var url;
    try {
      url = new URL(droppedUrl, location.href).href;
    } catch (exception) {
      return;
    }
    var existing = null;
    for (var id in window.appManager.apps) {
      if (window.appManager.apps.hasOwnProperty(id)) {
        var a = window.appManager.apps[id];
        if (a && (a.src === url || a.distSrc === url)) {
          existing = a;
          break;
        }
      }
    }
    if (existing) {
      window.windowManager.dropApplication(existing, ev.clientX, ev.clientY);
      return;
    }
    var newApp = window.appManager.createApp(url, url, "dropped." + Date.now());
    window.appManager.addApp(newApp);
    window.windowManager.dropApplication(newApp, ev.clientX, ev.clientY);
  };
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js")["then"](function(reg) {
    console.log("Service Worker registered!", reg);
  })["catch"](function(err) {
    console.warn("Registration of service worker failed:", err);
  });
  document.onselectstart = function(event2) {
    return !!(event2 && event2.ctrlKey);
  };
  if (window.desktopManager) window.desktopManager.init();
  if (window.desktopManager && typeof window.desktopManager.populateDesktopShortcuts === "function")
    window.desktopManager.populateDesktopShortcuts();
  else
    window.os.to("desktop-folder").addFileView([
      { name: "Konk", icon: "Assets/icon-192.png" },
      { name: "Kink", icon: "Assets/icon-192.png" },
      { name: "Kenk", icon: "Assets/icon-192.png" },
      { name: "Kank", icon: "Assets/icon-192.png" },
      { name: "Kunk", icon: "Assets/icon-192.png" }
    ]);
  contextMenu = new ContextMenu();
  var launchpadElement = document.getElementById("launchpad");
  if (launchpad && launchpadElement) {
    launchpad.init(launchpadElement);
    if (typeof appManager !== "undefined") {
      appManager.forEachApp(launchpad.addApp.bind(launchpad));
      appManager.reloadWallpaper();
    }
  }
};
function createDesktop() {
  var windowSection = document.createElement("section");
  windowSection.className = "window-section";
  var wallpaper2 = document.getElementById("wallpaper").cloneNode(true);
  windowSection.appendChild(wallpaper2);
  var sourceFolder = document.getElementById("desktop-folder");
  if (sourceFolder) {
    var desktopFolder = sourceFolder.cloneNode(false);
    desktopFolder.removeAttribute("id");
    desktopFolder.classList.add("desktop-folder");
    while (desktopFolder.firstChild) desktopFolder.removeChild(desktopFolder.firstChild);
    windowSection.appendChild(desktopFolder);
  }
  var dockArea = document.getElementById("dock-area").cloneNode(true);
  windowSection.appendChild(dockArea);
  windowSection.onpointerup = function() {
    windowSection.scrollIntoView();
  };
  return windowSection;
}
function Desktop(name, desktopElement) {
  this.name = name;
  this.target = desktopElement || createDesktop();
}
Desktop.prototype.insertWindow = function(dialog) {
  dialog.setParentElement(this.target);
};
window.addEventListener("load", onLoad, false);
function ContextMenu() {
  this.element = document.getElementById("context-menu");
  if (!this.element) {
    this.element = document.createElement("div");
    this.element.className = "context-menu";
    this.element.id = "context-menu";
  }
}
ContextMenu.prototype.open = function(x, y) {
  this.element.style.left = Helpers.toPixels(x);
  this.element.style.top = Helpers.toPixels(y);
  this.element.classList.add("open");
};
ContextMenu.prototype.close = function() {
  this.element.classList.remove("open");
};
ContextMenu.prototype.setItems = function(items) {
  new window.os.UIBuilder(this.element, true).addList(items);
};
if (window.os) window.os.ContextMenu = ContextMenu;
window.ContextMenu = ContextMenu;
var contextMenu;
document.addEventListener("contextmenu", function(e) {
  if (!contextMenu) return;
  console.log("tarnk");
  e.preventDefault();
  contextMenu.setItems([
    { label: "New file", onClick: function() {
      console.log("hi");
    } },
    { label: "silly", onClick: function() {
      console.log("hi");
    } }
  ]);
  contextMenu.open(e.clientX, e.clientY);
}, false);
window.addEventListener("keydown", function(event2) {
  switch (event2.key) {
    case "F11":
      event2.preventDefault();
      void document.documentElement.requestFullscreen();
      break;
    case "F10":
      event2.preventDefault();
      var c = windowManager.windows["console"];
      if (c) {
        c.open();
        c.maximize();
      }
      break;
    case "F9":
      event2.preventDefault();
      this.alert("I'm alive!");
      break;
    case "F8":
      event2.preventDefault();
      downloadSettings();
      break;
  }
}, false);
function DesktopManager() {
  this.wallpaperImage = null;
  this.desktops = [];
  this.scrollTabs = null;
  this.desktopParent = null;
  this.desktopNextSibling = null;
  this._endAnim = null;
}
Object.defineProperty(DesktopManager.prototype, "isExpos\xE9", {
  get: function() {
    return Boolean(document.scrollingElement && document.scrollingElement.scrollTop);
  }
});
DesktopManager.prototype.getDesktopIndexAt = function(x, y) {
  for (var i = 0; i < this.desktops.length; i++) {
    var desktop = this.desktops[i];
    if (!desktop) continue;
    var element = desktop.target;
    var rect = element.getBoundingClientRect();
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return i;
  }
  return -1;
};
DesktopManager.prototype.init = function() {
  if (flags.bootAnimation) this.playBootAnimation();
  var windowSection = document.getElementById("window-section");
  if (windowSection) {
    this.desktopParent = windowSection.parentNode;
    this.desktopNextSibling = windowSection.nextSibling;
  }
  this.setExpos\u00E9Enabled(!(typeof flags !== "undefined" && flags.exposeAndDesktops === false));
  initApps();
  if (document.documentMode === 9) {
    var script = document.createElement("script");
    script.src = "./Scripts/Animation.js";
    var head = document.getElementsByTagName("head")[0];
    if (head) head.appendChild(script);
  }
  if (flags.bootAnimation)
    setTimeout(this.finishBootAnimationEarly.bind(this), 200);
};
Object.defineProperties(DesktopManager.prototype, {
  overlay: {
    get: function() {
      return document.getElementById("overlay");
    }
  },
  desktopIndex: {
    get: function() {
      return this.scrollTabs ? Math.round(this.scrollTabs.element.scrollLeft / window.innerWidth) : 0;
    },
    set: function(index) {
      if (this.scrollTabs) this.scrollTabs.element.scrollLeft = index * window.innerWidth;
    }
  },
  currentDesktop: {
    get: function() {
      return this.desktops[this.desktopIndex];
    }
  }
});
DesktopManager.prototype.toggleOverlayVisible = function(visible, animate, extraClass) {
  var overlay = this.overlay;
  if (!overlay) return;
  if (visible) overlay.classList.add("open");
  else overlay.classList.remove("open");
  if (animate !== false) overlay.classList.add("animating");
  else overlay.classList.remove("animating");
  if (extraClass) overlay.classList.add(extraClass);
};
DesktopManager.prototype.resetOverlay = function() {
  var overlay = this.overlay;
  if (!overlay) return;
  overlay.className = "";
};
DesktopManager.prototype.playBootAnimation = function(name) {
  this.toggleOverlayVisible(true, false, name || "zoom");
  var overlay = this.overlay;
  if (!overlay) return;
  var logo = document.getElementById("boot-logo");
  if (!logo) return;
  var log = logo;
  log.className = "";
  var self2 = this;
  this._endAnim = function() {
    self2.toggleOverlayVisible(false);
    Helpers.animateElement(log, function() {
      log.classList.add("end");
    });
  };
  Helpers.animateElement(log, function() {
    log.classList.add("neutral");
  }, "transform", function() {
    log.classList.add("neutral-big");
    if (this._endAnim) setTimeout(this._endAnim, 500);
  }, this, 2e3);
};
DesktopManager.prototype.finishBootAnimationEarly = function() {
  if (this._endAnim) this._endAnim();
};
DesktopManager.prototype.isExpos\u00E9Supported = function() {
  return "TabScroller" in window && !(document.documentMode && document.documentMode < 10);
};
DesktopManager.prototype.setExpos\u00E9Enabled = function(enabled) {
  if (enabled) this.enableExpos\u00E9();
  else this.disableExpos\u00E9();
};
DesktopManager.prototype.enableExpos\u00E9 = function() {
  if (this.scrollTabs || !this.isExpos\u00E9Supported()) return;
  var windowSection = document.getElementById("window-section");
  if (!windowSection) return;
  if (!this.desktopParent) {
    this.desktopParent = windowSection.parentNode;
    this.desktopNextSibling = windowSection.nextSibling;
  }
  document.body.classList.add("expos\xE9");
  var main = document.getElementById("desktop-area");
  this.scrollTabs = main ? new TabScroller(main) : null;
  this.addDesktop("Main", windowSection);
  this.addDesktop();
  this.addDesktop();
  this.installWallpaperVisibilitySync();
  if (window.os && window.os._layoutReady) this.populateDesktopShortcuts();
};
DesktopManager.prototype.disableExpos\u00E9 = function() {
  document.body.classList.remove("expos\xE9");
  var windowSection = document.getElementById("window-section");
  var parent = this.desktopParent || document.getElementById("desktop-area");
  if (windowSection && parent) {
    if (this.desktopNextSibling && this.desktopNextSibling.parentNode === parent)
      parent.insertBefore(windowSection, this.desktopNextSibling);
    else parent.appendChild(windowSection);
  }
  if (this.scrollTabs && this.scrollTabs.container && this.scrollTabs.container.parentNode)
    this.scrollTabs.container.parentNode.removeChild(this.scrollTabs.container);
  this.scrollTabs = null;
  this.desktops = [];
  this.gapDesktop = null;
  DesktopManager.syncWallpaperVisibility();
};
DesktopManager.prototype.addDesktop = function(name, desktopElement) {
  if (!this.scrollTabs) return;
  var desktop = new Desktop(name || "Desktop " + (this.desktops.length + 1), desktopElement);
  this.scrollTabs.addTab(desktop.target);
  this.desktops.push(desktop);
  this.addOrMoveDesktopGap();
};
DesktopManager.prototype.addOrMoveDesktopGap = function() {
  if (!this.scrollTabs) return;
  if (!this.gapDesktop) {
    this.gapDesktop = document.createElement("div");
    this.gapDesktop.className = "tab-page";
  }
  this.scrollTabs.element.appendChild(this.gapDesktop);
};
function setTheme(theme) {
  document.body.classList.add(theme);
  if (theme === "glass" && typeof window.injectGlassFilters === "function") window.injectGlassFilters();
  window.windowManager.synchronizeStates();
}
DesktopManager.supportsFileView = function() {
  return !!(document && document.body && document.body.classList && document.getElementById && typeof Helpers !== "undefined" && typeof Helpers.createList === "function");
};
DesktopManager.prototype.getAppShortcutIcon = function(app) {
  if (app && app.iconUrl) return app.iconUrl;
  if (app && (app.src || app.distSrc) && typeof Helpers !== "undefined" && typeof Helpers.getDomain === "function") {
    var domain = Helpers.getDomain(app.distSrc || app.src || "");
    if (domain) return "https://" + domain + "/favicon.ico";
  }
  return "Assets/icon-192.png";
};
DesktopManager.prototype.openApplicationsFolder = function() {
  var os2 = window.os;
  if (os2 && typeof os2.openFile === "function") os2.openFile("/home/Desktop/Applications", null, function() {
  });
  return null;
};
DesktopManager.prototype.getApplicationShortcutItems = function() {
  var self2 = this;
  var items = [];
  if (typeof appManager === "undefined") return items;
  appManager.forEachApp(function(app) {
    if (!app || app.hidden) return;
    items.push({
      name: app.title || app.id,
      icon: self2.getAppShortcutIcon(app),
      iconPixelated: !!(app && app.iconPixelated),
      appId: app.id
    });
  });
  items.sort(function(a, b) {
    return String(a.name).localeCompare(String(b.name));
  });
  return items;
};
DesktopManager.prototype.getDesktopFolders = function() {
  var nodes = document.querySelectorAll("#desktop-folder, .desktop-folder");
  var folders = [];
  for (var i = 0; i < nodes.length; i++) if (nodes[i]) folders.push(nodes[i]);
  return folders;
};
DesktopManager.prototype.populateDesktopShortcuts = function() {
  var folders = this.getDesktopFolders();
  var os2 = window.os;
  if (!folders.length || !os2 || !os2.fs) return;
  var self2 = window.desktopManager;
  var token = (this._populateToken || 0) + 1;
  this._populateToken = token;
  folders.forEach(function(folder) {
    while (folder.firstChild) folder.removeChild(folder.firstChild);
  });
  var desktopPath = "/home/Desktop";
  function isCurrent() {
    return token === self2._populateToken;
  }
  function render(items) {
    if (!isCurrent()) return;
    var apply = function(err, icons) {
      if (!isCurrent()) return;
      var layout = { folder: desktopPath, icons: err ? {} : icons || {} };
      folders.forEach(function(folder) {
        if (!folder.parentNode) return;
        if (typeof os2.loadLayout === "function") window.os.to(folder).addFileView(items, void 0, void 0, layout);
        else window.os.to(folder).addFileView(items);
      });
    };
    if (typeof os2.loadLayout === "function") os2.loadLayout(desktopPath, apply);
    else apply(null, {});
  }
  os2.fs.readdir(desktopPath, function(err, names) {
    var items = [];
    var pending;
    if (!isCurrent()) return;
    if (err || !names) {
      render([{
        name: "Applications",
        icon: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><path fill='%23f4c542' d='M3 11h15l4 5h23v25H3z'/></svg>",
        file: "/home/Desktop/Applications",
        onFileDoubleClick: function() {
          os2.openFile("/home/Desktop/Applications", null, function() {
          });
        }
      }]);
      return;
    }
    pending = names.length;
    if (!pending) {
      render([]);
      return;
    }
    names.forEach(function(name) {
      var full = (desktopPath === "/" ? "" : desktopPath) + "/" + name;
      os2.fs.stat(full, function(statErr, info) {
        if (!isCurrent()) return;
        var isDir = !statErr && info && info.type === "dir";
        var icon = isDir ? "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'><path fill='%23f4c542' d='M3 11h15l4 5h23v25H3z'/></svg>" : info && info.meta && info.meta.iconUrl ? info.meta.iconUrl : "Assets/icon-192.png";
        var displayName = name;
        if (!statErr && info && info.meta) {
          displayName = info.meta.displayName || info.meta.name || info.meta.title || displayName;
        }
        if (displayName === name && /\.app$/i.test(name)) displayName = name.replace(/\.app$/i, "");
        items.push({
          name: displayName,
          layoutName: name,
          icon,
          iconPixelated: !!(info && info.meta && info.meta.iconPixelated),
          file: full,
          onFileDoubleClick: function() {
            os2.openFile(full, null, function() {
            });
          }
        });
        pending--;
        if (pending > 0) return;
        items.sort(function(a, b) {
          var ad = a.file === "/home/Desktop/Applications" ? 0 : 1;
          var bd = b.file === "/home/Desktop/Applications" ? 0 : 1;
          if (ad !== bd) return ad - bd;
          return String(a.name).localeCompare(String(b.name));
        });
        render(items);
      });
    });
  });
  var applist = document.getElementById("applist");
  if (applist && DesktopManager.supportsFileView()) applist.style.display = "none";
};
DesktopManager.removeTheme = function(theme) {
  document.body.classList.remove(theme);
};
DesktopManager.toggleCharms = function(force) {
  var charms = document.getElementById("charms");
  if (!charms) return;
  if (charms.classList.toggle.length) return charms.classList.toggle("open", force);
  if (force) charms.classList.add("open");
  else charms.classList.remove("open");
  return force === true;
};
DesktopManager.getWallpaper = function() {
  return document.getElementById("wallpaper");
};
DesktopManager.getWallpaperFrameIn = function(container) {
  if (!container || !container.querySelector) return null;
  var frame = container.querySelector("#wallpaper iframe, iframe#wallpaper-frame, iframe.wallpaper-frame");
  if (!frame) frame = container.querySelector("iframe");
  return frame;
};
DesktopManager.syncWallpaperVisibility = function() {
  var dm = window.desktopManager;
  var activeIndex = dm && typeof dm.desktopIndex === "number" ? dm.desktopIndex : 0;
  var sections = dm && dm.desktops && dm.desktops.length ? dm.desktops.map(function(d) {
    return d && d.target;
  }) : document.querySelectorAll ? Array.prototype.slice.call(document.querySelectorAll("#window-section, .window-section")) : [];
  if (!sections || !sections.length) {
    var frame0 = DesktopManager.getWallpaperFrameIn(document.getElementById("window-section") || document);
    if (frame0 && frame0.contentWindow) {
      try {
        frame0.contentWindow.postMessage({ type: "os-event", name: "wallpaper-visibility", detail: { active: true, index: 0 } }, "*");
      } catch (ex) {
      }
    }
    return;
  }
  for (var i = 0; i < sections.length; i++) {
    var frame = DesktopManager.getWallpaperFrameIn(sections[i]);
    if (frame && frame.contentWindow) {
      try {
        frame.contentWindow.postMessage({ type: "os-event", name: "wallpaper-visibility", detail: { active: i === activeIndex, index: i } }, "*");
      } catch (ex) {
      }
    }
  }
};
DesktopManager.prototype.installWallpaperVisibilitySync = function() {
  if (this._wallpaperVisibilityInstalled) return;
  this._wallpaperVisibilityInstalled = true;
  var sync = function() {
    try {
      DesktopManager.syncWallpaperVisibility();
    } catch (ex) {
    }
  };
  if (typeof TabScroller !== "undefined" && TabScroller.prototype && !TabScroller.prototype.__wallpaperVisibilityHooked) {
    var orig = TabScroller.prototype.activateTab;
    TabScroller.prototype.activateTab = function(index, smooth, syncHash) {
      var r = orig.apply(this, arguments);
      sync();
      return r;
    };
    TabScroller.prototype.__wallpaperVisibilityHooked = true;
  }
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("resize", sync);
    document.addEventListener("load", function(e) {
      var t = e && e.target;
      if (t && t.tagName === "IFRAME") sync();
    }, true);
  }
  setTimeout(sync, 0);
};
(function() {
  if (typeof window === "undefined") return;
  function activeWallpaperFrame() {
    var dm = window.desktopManager;
    if (dm && dm.scrollTabs && dm.desktops && dm.desktops.length) {
      var active = dm.desktops[dm.desktopIndex];
      if (active) return DesktopManager.getWallpaperFrameIn(active.target);
    }
    var wallpaper2 = DesktopManager.getWallpaper();
    return wallpaper2 && wallpaper2.querySelector ? wallpaper2.querySelector("iframe, #wallpaper-frame") : null;
  }
  function forwardToWallpaper(type, e) {
    var frame = activeWallpaperFrame();
    if (!frame || !frame.contentWindow) return;
    try {
      frame.contentWindow.postMessage({
        type: "os-event",
        name: type,
        detail: { clientX: e.clientX, clientY: e.clientY, x: e.clientX, y: e.clientY, buttons: e.buttons, button: e.button }
      }, "*");
    } catch (ex) {
    }
  }
  var downX = 0, downY = 0, moved = false;
  window.addEventListener("mousedown", function(e) {
    downX = e.clientX;
    downY = e.clientY;
    moved = false;
  });
  window.addEventListener("mousemove", function(e) {
    if (Math.abs(e.clientX - downX) > 5 || Math.abs(e.clientY - downY) > 5) moved = true;
    forwardToWallpaper("mousemove", e);
  });
  window.addEventListener("click", function(e) {
    if (moved) return;
    forwardToWallpaper("click", e);
  });
})();
DesktopManager.prototype.applyWallpaperImage = function(url, blurredUrl, onError) {
  this.wallpaperImage = document.createElement("img");
  this.wallpaperImage.onerror = function() {
    console.warn("Failed to load wallpaper image!");
    if (onError) onError();
  };
  var self2 = this;
  var loadHandler = function() {
    var wallpaper2 = DesktopManager.getWallpaper();
    if (!wallpaper2 || !self2.wallpaperImage) return;
    while (wallpaper2.firstChild) wallpaper2.removeChild(wallpaper2.firstChild);
    if (typeof blurredUrl === "string") wallpaper2.setAttribute("data-blurred-src", blurredUrl);
    else wallpaper2.removeAttribute("data-blurred-src");
    wallpaper2.classList.toggle("legacy-wallpaper", !supportsObjectFit);
    wallpaper2.style.backgroundImage = "";
    wallpaper2.appendChild(self2.wallpaperImage);
  };
  this.wallpaperImage.onload = loadHandler;
  if (supportsObjectFit) {
    this.wallpaperImage.src = url;
    this.wallpaperImage.className = "wallpaper-image";
  } else {
    this.wallpaperImage.className = "wallpaper-image legacy-wallpaper-image";
    this.wallpaperImage.removeAttribute("src");
    this.wallpaperImage.style.backgroundImage = "url('" + url.replace(/'/g, "\\'") + "')";
    loadHandler();
  }
  if (blurredUrl) this.wallpaperImage.setAttribute("blurred-src", blurredUrl);
};
DesktopManager.prototype.ensureWallpaperFrame = function() {
  var wallpaper2 = DesktopManager.getWallpaper();
  if (!wallpaper2) return null;
  var frame = wallpaper2.querySelector ? wallpaper2.querySelector("iframe, #wallpaper-frame") : null;
  if (frame instanceof HTMLIFrameElement) return frame;
  frame = document.createElement("iframe");
  frame.id = "wallpaper-frame";
  frame.frameBorder = "0";
  frame.addEventListener("load", function() {
    frame.classList.add("wallpaper-loaded");
  });
  wallpaper2.appendChild(frame);
  return frame;
};
DesktopManager.prototype.clearWallpaperContent = function() {
  var wallpaper2 = DesktopManager.getWallpaper();
  if (!wallpaper2) return;
  this.wallpaperImage = null;
  while (wallpaper2.firstChild) wallpaper2.removeChild(wallpaper2.firstChild);
  wallpaper2.classList.remove("legacy-wallpaper");
  wallpaper2.classList.remove("legacy-wallpaper-image");
  wallpaper2.removeAttribute("data-blurred-src");
  wallpaper2.style.backgroundImage = "";
};
DesktopManager.prototype.setWallpaper = function(element) {
  var wallpaper2 = DesktopManager.getWallpaper();
  if (!wallpaper2) return;
  this.clearWallpaperContent();
  var target = wallpaper2;
  if (typeof document.createElement("div").attachShadow === "function") {
    var host = document.createElement("div");
    wallpaper2.appendChild(host);
    target = host.attachShadow({ mode: "open" });
  }
  if (element instanceof HTMLElement) target.appendChild(element);
};
DesktopManager.prototype.setWallpaperHtml = function(html) {
  var wallpaper2 = DesktopManager.getWallpaper();
  if (!wallpaper2) return;
  this.clearWallpaperContent();
  if (typeof html !== "string") return;
  var target = wallpaper2;
  if (typeof document.createElement("div").attachShadow === "function") {
    var host = document.createElement("div");
    wallpaper2.appendChild(host);
    target = host.attachShadow({ mode: "open" });
  }
  var parser = new DOMParser();
  var doc = parser.parseFromString(html, "text/html");
  var head = doc && doc.head ? doc.head : null;
  if (head && head.querySelectorAll) {
    var styleNodes = head.querySelectorAll("style, link[rel='stylesheet']");
    for (var i = 0; i < styleNodes.length; i++) target.appendChild(styleNodes[i].cloneNode(true));
  }
  var tmp = document.createElement("div");
  if (doc && doc.body) tmp.innerHTML = doc.body.innerHTML;
  else tmp.innerHTML = html;
  while (tmp.firstChild) target.appendChild(tmp.firstChild);
  if (doc && doc.querySelectorAll) {
    var scriptNodes = doc.querySelectorAll("script");
    for (var s = 0; s < scriptNodes.length; s++) {
      var oldScript = scriptNodes[s];
      var newScript = document.createElement("script");
      if (oldScript.src) newScript.src = oldScript.src;
      else newScript.textContent = oldScript.textContent;
      target.appendChild(newScript);
    }
  }
};
DesktopManager.prototype.applyRegisteredWallpaper = function(id) {
  this.clearWallpaperContent();
  if (typeof flags !== "undefined" && flags.unsandboxedWallpapers) {
    var app = typeof appManager !== "undefined" && typeof appManager.getApp === "function" ? appManager.getApp(id) : null;
    var url = app && (app.distSrc || app.src);
    if (url && typeof Helpers !== "undefined" && typeof Helpers.fetchHtmlString === "function") {
      var self2 = this;
      Helpers.fetchHtmlString(url).then(function(html) {
        self2.setWallpaperHtml(html);
      }).catch(function(err) {
        console.warn("Unsandboxed wallpaper failed, falling back to iframe", err);
        self2.clearWallpaperContent();
        var frame2 = self2.ensureWallpaperFrame();
        if (!frame2) return;
        if (typeof appManager !== "undefined" && typeof appManager.setWallpaper === "function") appManager.setWallpaper(id);
        else {
          frame2.classList.remove("wallpaper-loaded");
          frame2.src = url;
        }
      });
      return;
    }
  }
  var frame = this.ensureWallpaperFrame();
  if (!frame) return;
  if (typeof appManager !== "undefined" && typeof appManager.setWallpaper === "function")
    appManager.setWallpaper(id);
  else frame.src = "https://iemand005.github.io/FrostedColours/";
};
DesktopManager.prototype.restoreDefaultWallpaper = function() {
  var defaultId = "colors";
  if (typeof appManager !== "undefined" && appManager._wallpaper)
    defaultId = appManager._wallpaper.id;
  this.applyRegisteredWallpaper(defaultId);
};
DesktopManager.prototype.clearWallpaperCache = function() {
  var fs = getWallpaperVfs();
  if (!fs) return;
  fs.readdir(WALLPAPER_VFS_DIR, function(err, names) {
    var list = !err && names && names.length ? names : [];
    list.forEach(function(name) {
      if (isWallpaperFileName(name)) fs.remove(WALLPAPER_VFS_DIR + "/" + name, function() {
      });
    });
  });
};
window.desktopManager = new DesktopManager();
function isFileDrag(ev) {
  var transfer = ev && ev.dataTransfer;
  var types = transfer && transfer.types;
  if (!types) return false;
  for (var i = 0; i < types.length; i++) {
    if (String(types[i]).toLowerCase() === "files") return true;
  }
  return false;
}
function setDesktopDragOpacity(opacity) {
  var desktop = document.getElementById("desktop");
  if (desktop) desktop.style.opacity = opacity;
}
window.ondrag = document.ondrag = function(ev) {
  ev = ev || window.event;
  if (!isFileDrag(ev)) return;
  setDesktopDragOpacity("0.5");
};
window.ondragleave = document.ondragleave = function(ev) {
  ev = ev || window.event;
  if (!isFileDrag(ev)) return;
  setDesktopDragOpacity("");
};
window.ondragend = document.ondragend = function() {
  setDesktopDragOpacity("");
};
var WALLPAPER_VFS_DIR = "/home/Pictures";
var WALLPAPER_VFS_PATH = "/home/Pictures/Wallpaper.png";
function getWallpaperVfs() {
  return window.os && window.os.fs ? window.os.fs : null;
}
function dataUrlMime(dataUrl) {
  var match = /^data:([^;,]+)/.exec(String(dataUrl || ""));
  return match ? match[1] : "";
}
function wallpaperPathForDataUrl(dataUrl) {
  return WALLPAPER_VFS_PATH;
}
function isWallpaperFileName(name) {
  return /^Wallpaper\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(String(name || ""));
}
function saveWallpaperToCache(blob, dataUrl) {
  if (typeof dataUrl !== "string" || !dataUrl) return;
  var fs = getWallpaperVfs();
  if (!fs) {
    try {
      if (typeof settings !== "undefined" && settings.set) settings.set("wallpaperImage", dataUrl);
    } catch (ex) {
      try {
        window.localStorage.setItem("wallpaperImage", dataUrl);
      } catch (ex2) {
      }
    }
    return;
  }
  var targetPath = wallpaperPathForDataUrl(dataUrl);
  fs.mkdirp(WALLPAPER_VFS_DIR, function() {
    fs.readdir(WALLPAPER_VFS_DIR, function(err, names) {
      var list = !err && names && names.length ? names : [];
      var pending = 0;
      function finishWrite() {
        fs.write(targetPath, dataUrl, { kind: "file", mime: dataUrlMime(dataUrl) || "image/png" }, function(writeErr) {
          if (writeErr) console.warn("Failed to save wallpaper to VFS:", writeErr);
        });
      }
      list.forEach(function(name) {
        if (!isWallpaperFileName(name)) return;
        var full = WALLPAPER_VFS_DIR + "/" + name;
        if (full === targetPath) return;
        pending++;
        fs.remove(full, function() {
          pending--;
          if (pending <= 0) finishWrite();
        });
      });
      if (pending === 0) finishWrite();
    });
  });
}
function hasRegisteredWallpaperSelection() {
  if (typeof settings === "undefined" || !settings || typeof settings.get !== "function") return false;
  var selection = settings.get("wallpaper");
  return typeof selection === "string" && selection.indexOf("registered:") === 0;
}
function readLegacyWallpaperDataUrl() {
  var key = "wallpaperImage";
  var cachedWallpaper;
  try {
    cachedWallpaper = typeof settings !== "undefined" ? settings.get(key) : window.localStorage.getItem(key);
  } catch (ex) {
    try {
      cachedWallpaper = window.localStorage.getItem(key);
    } catch (ex2) {
    }
  }
  return typeof cachedWallpaper === "string" && cachedWallpaper ? cachedWallpaper : null;
}
function loadWallpaperFromCache() {
  if (hasRegisteredWallpaperSelection()) return;
  var fs = getWallpaperVfs();
  if (!fs) {
    setTimeout(loadWallpaperFromCache, 50);
    return;
  }
  fs.readdir(WALLPAPER_VFS_DIR, function(err, names) {
    var candidates = [];
    if (!err && names && names.length) {
      names.forEach(function(name) {
        if (isWallpaperFileName(name)) candidates.push(WALLPAPER_VFS_DIR + "/" + name);
      });
    }
    candidates.sort(function(a, b) {
      if (a === WALLPAPER_VFS_PATH) return -1;
      if (b === WALLPAPER_VFS_PATH) return 1;
      return a.localeCompare(b);
    });
    function tryNext(index) {
      if (index >= candidates.length) {
        var legacy = readLegacyWallpaperDataUrl();
        if (legacy && window.desktopManager) {
          window.desktopManager.applyWallpaperImage(legacy);
          saveWallpaperToCache(null, legacy);
          return;
        }
        migrateLegacyIndexedDbWallpaper();
        return;
      }
      var path = candidates[index];
      fs.read(path, function(readErr, data) {
        if (!readErr && typeof data === "string" && data && window.desktopManager) {
          window.desktopManager.applyWallpaperImage(data);
          return;
        }
        tryNext(index + 1);
      });
    }
    tryNext(0);
  });
}
function migrateLegacyIndexedDbWallpaper() {
  if (typeof indexedDB === "undefined" || window.location.protocol === "file:") return;
  try {
    var request = indexedDB.open("LVOSWallpaperDB", 1);
    request.onerror = function() {
    };
    request.onsuccess = function() {
      var db = request.result;
      try {
        var store = db.transaction(["wallpapers"], "readonly").objectStore("wallpapers");
        var getReq = store.get("current");
        getReq.onsuccess = function() {
          var result = getReq.result;
          if (result && result.blob && window.desktopManager && !hasRegisteredWallpaperSelection()) {
            var reader = new FileReader();
            reader.onload = function(e) {
              var dataUrl = e && e.target ? e.target.result : null;
              if (typeof dataUrl === "string" && dataUrl) {
                window.desktopManager.applyWallpaperImage(dataUrl);
                saveWallpaperToCache(result.blob, dataUrl);
              }
            };
            reader.readAsDataURL(result.blob);
          } else {
            try {
              db.close();
            } catch (ex) {
            }
          }
        };
        getReq.onerror = function() {
          try {
            db.close();
          } catch (ex) {
          }
        };
      } catch (ex) {
        try {
          db.close();
        } catch (ex2) {
        }
      }
    };
  } catch (ex) {
  }
}
function handleWallpaperDrop(ev, folder) {
  ev.preventDefault();
  ev.stopPropagation();
  setDesktopDragOpacity("");
  if (!ev.dataTransfer || !ev.dataTransfer.files) return;
  var files = ev.dataTransfer.files;
  var folder = arguments.length > 1 ? arguments[1] : null;
  if (!folder) folder = document.getElementById("desktop-folder") || document.body;
  for (var i = 0; i < files.length; i++) {
    Helpers.addDesktopFile(files[i], ev.clientX + i * 24, ev.clientY + i * 24, void 0, void 0, folder);
  }
  for (var j = 0; j < files.length; j++) {
    var file = files[j];
    if (!file.type || !file.type.match(/^image\//)) continue;
    var reader = new FileReader();
    reader.onload = function(e) {
      if (!e.target) return;
      var dataUrl = e.target.result;
      if (!(typeof dataUrl === "string")) return;
      try {
        if (window.desktopManager) {
          window.desktopManager.applyWallpaperImage(dataUrl);
          saveWallpaperToCache(file, dataUrl);
        }
      } catch (ex) {
      }
    };
    reader.readAsDataURL(file);
    break;
  }
}
window.ondrop = document.ondrop = handleWallpaperDrop;
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", loadWallpaperFromCache, false);
} else {
  loadWallpaperFromCache();
}
var jebNumber = 0;
window.addEventListener("keydown", function(event2) {
  if (event2.key === "Shift" || event2.keyCode === 16) {
    document.body.classList.add("slow-animations");
  }
  console.log(event2.key);
  if (event2.key === "j" && jebNumber === 0) {
    jebNumber++;
  } else if (event2.key === "e" && jebNumber === 1) {
    jebNumber++;
  } else if (event2.key === "b" && jebNumber === 2) {
    setTheme("jeb");
  }
  if (event2.ctrlKey) switch (event2.key) {
    case "ArrowLeft":
      this.desktopManager.desktopIndex--;
    case "ArrowRight":
      this.desktopManager.desktopIndex++;
  }
}, false);
window.addEventListener("keyup", function(event2) {
  if (event2.key === "Shift" || event2.keyCode === 16) {
    document.body.classList.remove("slow-animations");
  }
}, false);
var wallpaper = DesktopManager.getWallpaper();
if (wallpaper) {
  wallpaper.ondragover = function(ev) {
    ev.preventDefault();
  };
  wallpaper.ondrop = function(ev) {
    ev.preventDefault();
  };
}
var vv = window.visualViewport;
if (vv) {
  var v = vv;
  var updateZoomClass = function() {
    if (!document.body) return;
    document.body.classList.toggle("zoomed", v.scale > 1.01);
  };
  v.addEventListener("resize", updateZoomClass);
  if (document.body) updateZoomClass();
  else window.addEventListener("DOMContentLoaded", updateZoomClass, { once: true });
}
"use strict";
function SettingsHandler() {
  this.storage = typeof localStorage !== "undefined" && localStorage || typeof ActiveXStorage !== "undefined" && new ActiveXStorage();
}
SettingsHandler.prototype.get = function(key) {
  if (!this.storage) return null;
  var value = this.storage.getItem(key);
  if (value == null) return null;
  try {
    return JSON.parse(value);
  } catch (ex) {
    return value;
  }
};
SettingsHandler.prototype.set = function(key, value) {
  if (this.storage) this.storage.setItem(key, value);
};
SettingsHandler.prototype.saveFlags = function(flags2) {
  var saved = {};
  for (var flagId in flags2) {
    if (!flags2.hasOwnProperty(flagId) || flagId.charAt(0) === "_") continue;
    saved[flagId] = flags2[flagId];
  }
  this.set("flags", JSON.stringify(saved));
};
SettingsHandler.prototype.restoreFlags = function(flags2) {
  var saved = this.get("flags");
  if (!saved || typeof saved !== "object") return;
  for (var flagId in saved) {
    if (!saved.hasOwnProperty(flagId)) continue;
    if (typeof flags2[flagId] === "boolean" && typeof saved[flagId] === "boolean") {
      flags2[flagId] = saved[flagId];
    }
  }
};
SettingsHandler.prototype.loadFlags = function(flags2) {
  var handler = this;
  handler.restoreFlags(flags2);
  var flagsElement = document.createElement("ul");
  for (var flagId in flags2) {
    if (!flags2.hasOwnProperty(flagId) || flagId.charAt(0) === "_") continue;
    var flag = flags2[flagId];
    switch (typeof flag) {
      case "boolean":
        var row = document.createElement("li");
        (function(currentKey) {
          var toggle = document.createElement("input");
          toggle.type = "checkbox";
          toggle.id = "flag-" + flagId;
          toggle.checked = flag || false;
          toggle.onchange = function() {
            flags2[currentKey] = toggle.checked;
            handler.saveFlags(flags2);
          };
          var label = document.createElement("label");
          label.htmlFor = toggle.id;
          label.appendChild(document.createTextNode(Helpers.formatCamelCase(flagId)));
          row.appendChild(toggle);
          row.appendChild(label);
          flagsElement.appendChild(row);
        })(flagId);
        break;
    }
  }
  var settingsElement = document.getElementById("settings");
  if (settingsElement) settingsElement.appendChild(flagsElement);
};
var settings = new SettingsHandler();
var THEMES = ["blur", "default-theme", "flippy", "glass", "gnome", "mac-os", "mica", "modern", "modern-blur", "windows", "windows-10", "windows-11", "windows-95"];
var BASE_THEMES = {
  "windows-95": "windows",
  "windows-10": "windows",
  "windows-11": "windows",
  "mac-os": "modern"
};
var DEFAULT_COLOR = "#ff8000";
var DEFAULT_ACCENT_COLOR = "#ff8000";
function applyStartButtonIcon(theme) {
  var startButton = document.getElementById("start-button");
  if (!startButton) return;
  if (theme === "windows-10") {
    var logoIcon = document.createElement("img");
    logoIcon.onload = function() {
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
  var previous = settings.get("theme");
  var blurWasOn = previous === "blur" || previous === "glass" || previous === "modern-blur";
  var previousBase = BASE_THEMES[previous];
  if (previous && previous !== theme) {
    if (THEMES.indexOf(previous) !== -1) DesktopManager.removeTheme(previous);
    if (previous === "glass") DesktopManager.removeTheme("blur");
    if (previous === "modern-blur") {
      DesktopManager.removeTheme("blur");
      DesktopManager.removeTheme("modern");
    }
    if (previousBase) DesktopManager.removeTheme(previousBase);
  }
  if (theme && THEMES.indexOf(theme) !== -1) {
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
    for (var index in windowManager.windows) if (windowManager.windows.hasOwnProperty(index)) windowManager.windows[index].borderSize = size;
  }
}
function hexToRGB(hex) {
  if (typeof hex === "undefined" || !hex) return;
  var bla = 0;
  return { r: bla >> 16 & 255, g: bla >> 8 & 255, b: bla & 255 };
}
function isColorDark(color) {
  if (typeof color === "undefined") return;
  var rgb = hexToRGB(color);
  if (!rgb) return false;
  return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b < 128;
}
function setColor(color) {
  if (typeof color !== "string" || !color) return;
  settings.set("color", color);
  if (elements.color) elements.color.value = color;
  var isWhite = isColorDark(color);
  if (!("windowManager" in window) || !windowManager || !windowManager.windows) return;
  for (var index in windowManager.windows) if (windowManager.windows.hasOwnProperty(index)) {
    var dialog = windowManager.windows[index];
    if (!dialog || !dialog.target) continue;
    var content = dialog.target.getElementsByTagName("content")[0];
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
    for (var index in windowManager.windows) if (windowManager.windows.hasOwnProperty(index)) {
      var dialog = windowManager.windows[index];
      if (!dialog || !dialog.target) continue;
      var content = dialog.target.getElementsByTagName("content")[0];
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
  var isWhite = isColorDark(color);
  var metro = document.getElementById("metro");
  if (metro) {
    metro.style.backgroundColor = color;
    metro.style.color = isWhite ? "white" : "black";
  }
  var charms = document.getElementById("charms");
  if (charms) {
    charms.style.backgroundColor = color;
    charms.style.color = isWhite ? "white" : "black";
  }
}
function resetAccentColor() {
  settings.set("accentColor", "");
  if (elements.accent) elements.accent.value = DEFAULT_ACCENT_COLOR;
  ["metro", "charms"].forEach(function(id) {
    var element = document.getElementById(id);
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
  var options = [{ value: "", label: "None" }];
  if (typeof appManager !== "undefined" && appManager && typeof appManager.forEachWallpaper === "function") {
    appManager.forEachWallpaper(function(app, id) {
      options.push({ value: "registered:" + id, label: app.title || id });
    });
  }
  options.push({ value: "image", label: "Image\u2026" });
  return options;
}
function loadWallpaperOptions() {
  if (!elements.wallpaperSelect) return;
  var current = settings.get("wallpaper") || "";
  elements.wallpaperSelect.innerHTML = "";
  getWallpaperOptions().forEach(function(option) {
    var optionElement = document.createElement("option");
    optionElement.value = option.value;
    optionElement.textContent = option.label;
    elements.wallpaperSelect.appendChild(optionElement);
  });
  elements.wallpaperSelect.value = current;
  updateWallpaperImageButton();
}
function restoreWallpaperSetting() {
  loadWallpaperOptions();
  var wallpaper2 = settings.get("wallpaper");
  if (typeof wallpaper2 !== "string" || !wallpaper2) return;
  if (wallpaper2 === "image") return;
  if (wallpaper2.indexOf("registered:") === 0 && window.desktopManager && typeof window.desktopManager.applyRegisteredWallpaper === "function") {
    window.desktopManager.applyRegisteredWallpaper(wallpaper2.slice("registered:".length));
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
    var id = value.slice("registered:".length);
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
  var file = files[0];
  if (typeof file.type !== "string" || !file.type.match(/^image\//)) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    if (!e.target) return;
    var dataUrl = e.target.result;
    if (typeof dataUrl !== "string" || !window.desktopManager) return;
    window.desktopManager.applyWallpaperImage(dataUrl, void 0, function() {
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
    var comma = dataUrl.indexOf(",");
    if (comma === -1) throw new Error("Invalid data URL");
    var mimeMatch = /^data:([^;,]+)/.exec(dataUrl);
    var mime = mimeMatch ? mimeMatch[1] : "image/png";
    var binary = atob(dataUrl.substring(comma + 1));
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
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
    window.desktopManager.applyWallpaperImage(dataUrl, void 0, function() {
      console.warn("Failed to apply wallpaper image");
    });
  }
  cacheWallpaperDataUrl(dataUrl);
  updateWallpaperImageButton();
}
function loadThemeSetting() {
  var theme = settings.get("theme");
  if (THEMES.indexOf(theme) !== -1) {
    for (var i = 0; i < THEMES.length; i++) document.body.classList.remove(THEMES[i]);
    for (var base in BASE_THEMES) {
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
  var colorDebug = settings.get("color-debug");
  if (typeof colorDebug === "boolean") {
    document.body.classList.toggle("color-debug", colorDebug);
    if (elements.colorDebug) elements.colorDebug.checked = colorDebug;
  }
  var squircles = settings.get("squircles");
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
    var app;
    if (useProxy) {
      var proxyUrl = "https://browz.netlify.app/browz-set-cookie/";
      app = appManager.createApp(
        proxyUrl + url,
        getSiteName(url),
        "custom." + getDomain(url),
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
  var state = SettingsService.getState();
  windowManager.forEachWindow(function(dialog) {
    if (!dialog || typeof dialog.messageFrame !== "function" || !dialog.application) return;
    if (String(dialog.application.id || "").split("#")[0] === "settings")
      dialog.messageFrame("settings-change", state);
  });
}
var SettingsService = {
  THEMES,
  /** @returns {{theme: string, colorDebug: boolean, squircles: boolean, color: string, accentColor: string, borderSize: number, wallpaper: string, wallpaperOptions: {value: string, label: string}[]}} */
  getState: function() {
    var color = settings.get("color");
    var accentColor = settings.get("accentColor");
    var borderSize = Number(settings.get("borderSize"));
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
  setTheme: function(theme) {
    setThemeOption(String(theme || ""));
    var className = document.body.className;
    if (typeof windowManager !== "undefined" && windowManager && typeof windowManager.forEachWindow === "function") {
      windowManager.forEachWindow(function(dialog) {
        if (dialog && typeof dialog.messageFrame === "function")
          dialog.messageFrame("theme", { className });
      });
    }
    notifySettingsChange();
  },
  /** @param {boolean} enabled */
  toggleColorDebug: function(enabled) {
    toggleColorDebug(!!enabled);
    notifySettingsChange();
  },
  /** @param {boolean} enabled */
  toggleSquircles: function(enabled) {
    toggleSquircles(!!enabled);
    notifySettingsChange();
  },
  /** @param {string} color */
  setColor: function(color) {
    setColor(color);
    notifySettingsChange();
  },
  resetColor: function() {
    resetColor();
    notifySettingsChange();
  },
  /** @param {string} color */
  setAccentColor: function(color) {
    setAccentColor(color);
    notifySettingsChange();
  },
  resetAccentColor: function() {
    resetAccentColor();
    notifySettingsChange();
  },
  /** @param {number | string} size */
  setBorderSize: function(size) {
    setBorderSize(Number(size) || 0);
    notifySettingsChange();
  },
  /** @param {string} value */
  setWallpaper: function(value) {
    setWallpaperOption(String(value || ""));
    notifySettingsChange();
  },
  /** @param {string} dataUrl */
  applyWallpaperDataUrl: function(dataUrl) {
    applyWallpaperDataUrl(dataUrl);
    notifySettingsChange();
  },
  /** @param {string} url @param {boolean} [useProxy] */
  installApp: function(url, useProxy) {
    installAppFromUrl(!!useProxy, url);
  },
  /** Persist one of the experimental flags toggled from the Settings app. */
  /** @param {string} key @param {boolean} enabled */
  setFlag: function(key, enabled) {
    if (typeof key !== "string" || typeof flags === "undefined" || !(key in flags)) return;
    flags[key] = !!enabled;
    settings.saveFlags(flags);
    notifySettingsChange();
  }
};
if (typeof VulpOS !== "undefined") VulpOS.prototype.settings = SettingsService;
if (window.os) window.os.settings = SettingsService;
function loadElements() {
  if (typeof flags !== "undefined") settings.loadFlags(flags);
  if (typeof flags === "undefined" || !flags.bootAnimation) {
    var logo = document.getElementById("overlay");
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
  var applist = document.getElementById("applist");
  var charmsButton = typeof UI !== "undefined" && UI.mountSettingsButton ? UI.mountSettingsButton(applist) : applist ? applist.appendChild(document.createElement("button")) : document.createElement("button");
  if (charmsButton && !charmsButton.textContent) charmsButton.textContent = "Settings";
  if (charmsButton) charmsButton.onclick = function() {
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
  if (elements.resetColor) elements.resetColor.onclick = function() {
    SettingsService.resetColor();
  };
  if (elements.resetAccent) elements.resetAccent.onclick = function() {
    SettingsService.resetAccentColor();
  };
  if (elements.installAppButton) elements.installAppButton.onclick = function() {
    installAppFromUrl(false);
  };
  if (elements.installAppProxiedButton) elements.installAppProxiedButton.onclick = function() {
    installAppFromUrl(true);
  };
  if (elements.wallpaperSelect) elements.wallpaperSelect.onchange = function() {
    SettingsService.setWallpaper(this.value);
  };
  if (elements.wallpaperInput) elements.wallpaperInput.onchange = function() {
    applyWallpaperFile(this.files);
  };
  if (elements.wallpaperImageButton) elements.wallpaperImageButton.onclick = function() {
    if (elements.wallpaperInput) elements.wallpaperInput.click();
  };
  if (elements.installAppUrl && elements.installAppUrl.form) {
    elements.installAppUrl.form.addEventListener("submit", function(event2) {
      event2.preventDefault();
      installAppFromUrl(false);
    }, false);
  }
}
addEventListener("load", function() {
  loadElements();
  loadSettings();
}, false);
function downloadObject(object, fileName) {
  var uri = "data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(object));
  var a = document.createElement("a");
  a.setAttribute("href", uri);
  a.setAttribute("download", fileName || "\xF6bject.json");
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
function downloadSettings() {
  downloadObject(localStorage);
}
"use strict";
var dockAppList = document.getElementById("dockapplist");
function findAppById(id) {
  for (var i = 0; i < applications.length; i++) if (applications[i] && applications[i].id === id) return applications[i];
  return null;
}
function dockDialog(dialog, pinned) {
  if (!dockAppList) dockAppList = document.getElementById("dockapplist");
  if (!dockAppList || !dialog) return;
  if (dialog._taskbarButton && dialog._taskbarButton.parentNode === dockAppList) {
    if (pinned) dialog._pinnedTaskbar = true;
    return;
  }
  var btn = dialog.createOpenButton();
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
  var _originalDialogLaunch = Dialog.prototype.launch;
  Dialog.prototype.launch = function() {
    var result = _originalDialogLaunch.apply(this, arguments);
    dockDialog(this);
    return result;
  };
  var _originalDialogToggleOpen = Dialog.prototype.toggleOpen;
  Dialog.prototype.toggleOpen = function(forceOpen, kill) {
    var result = _originalDialogToggleOpen.apply(this, arguments);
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
  provisionedApp("Galaxy", "galaxy", "Applications/GalaxyWallpaper/index.html", { distSrc: "Applications/GalaxyWallpaper/docs/index.html", altUrls: ["https://iemand005.github.io/GalaxyWallpaper"], wallpaper: true }),
  provisionedApp("Fluids", "fluids", "Applications/FluidJS/index.html", { wallpaper: true }),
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
  provisionedApp("MPTool", "mptool", "./Applications/MPTool/index.html", { hidden: true, iconUrl: "Applications/MPTool/icon.png" }),
  provisionedApp("Autostereograms", "stereograms", "./Applications/StereogramMaker/index.html", { hidden: true }),
  provisionedApp("Metronome", "cyanide.metronome", "./Applications/Cyanide/metronome/index.html", { hidden: true }),
  provisionedApp("Rainboy", "cyanide.rainboy", "./Applications/Cyanide/rainboy/index.html", { hidden: true }),
  provisionedApp("OPC", "opc", "https://bypass-online.netlify.app/", { iconUrl: "https://iemand005.github.io/OPC/files/apps/me.flexan.terminal/terminal.png", accentColor: "rgb(37, 104, 245)" }),
  provisionedApp("daedalOS", "daedal", "https://dustinbrett.com/", { iconUrl: "https://dustinbrett.com/favicon.ico" }),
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
  provisionedApp("Furzona Lite", "furzona", "https://iemand005.github.io/FurzonaWeb", { iconUrl: "https://iemand005.github.io/FurzonaWeb/assets/Logo.png" }),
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
      ["browser", "console", "music"].forEach(function(id) {
        var app = findAppById(id);
        if (!app && typeof appManager !== "undefined" && appManager.getApp) app = appManager.getApp(id);
        if (!app && id === "console") {
          var consoleElement = document.getElementById("console");
          if (consoleElement && windowManager.createAppFromElement) app = windowManager.createAppFromElement(consoleElement);
        }
        if (!app) return;
        if (!windowManager.windows[id]) windowManager.launchApp(app);
        var dialog = windowManager.windows[id];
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
var bindConsole = false;
var ConsoleOutType = {
  Input: -1,
  Return: 0,
  Log: 1,
  Warn: 2,
  Error: 3
};
function ConsoleInterceptor() {
  this.results = [];
  this.stdout = null;
  this.stdin = null;
}
ConsoleInterceptor.prototype.intercept = function() {
  if (!this.stdout) return;
  try {
    if (this.stdout.firstChild) this.stdout.removeChild(this.stdout.firstChild);
    var html = this.getHTML();
    this.stdout.appendChild(html);
    this.stdout.scrollTop = this.stdout.scrollHeight;
  } catch (ex) {
    alert(ex);
  }
};
ConsoleInterceptor.prototype.init = function() {
  var self = this;
  var consoleForm = document.getElementById("console").getElementsByTagName("form")[0];
  this.stdout = consoleForm.stdout || consoleForm.getElementsByTagName("output")[0] || document.getElementById("stdout");
  this.stdin = consoleForm.stdin || consoleForm.getElementsByTagName("INPUT")[0] || consoleForm.getElementById("stdin");
  var interceptConsole = function() {
    self.intercept();
  };
  consoleForm.addEventListener("submit", function(event) {
    event.preventDefault();
    try {
      var input = (event.target.input || this.stdin).value;
      self.results.push({
        type: ConsoleOutType.Input,
        data: [input]
      });
      self.results.push({
        type: ConsoleOutType.Log,
        data: [eval(input)]
      });
    } catch (exception) {
      alert(exception);
      self.results.push({ type: ConsoleOutType.Error, data: [exception] });
    }
    interceptConsole();
  }, false);
};
ConsoleInterceptor.prototype.bindage = function() {
  var self2 = this;
  if (bindConsole && console && console.log) {
    console.standardLog = console.log.bind(console);
    console.logs = [];
    console.log = function() {
      console.standardLog.apply(console, arguments);
      self2.results.push({ type: ConsoleOutType.Log, data: arguments });
      self2.intercept();
    };
    console.standardWarning = console.error.bind(console);
    console.warnings = [];
    console.warn = function() {
      console.standardWarning.apply(console, arguments);
      self2.results.push({ type: ConsoleOutType.Warn, data: arguments });
      self2.intercept();
    };
    console.standardError = console.error.bind(console);
    console.errors = [];
    console.error = function() {
      console.standardError.apply(console, arguments);
      self2.results.push({ type: ConsoleOutType.Error, data: arguments });
      self2.intercept();
    };
  }
};
ConsoleInterceptor.prototype.getHTML = function() {
  var output = document.createElement("table");
  for (var i = 0; i < this.results.length; i++) {
    var result = this.results[i];
    var tableRow = document.createElement("tr");
    var tableData = document.createElement("td");
    for (var j = 0; j < result.data.length; j++) {
      var data = result.data[j];
      var span = document.createElement("span");
      if (result.type === ConsoleOutType.Input) {
        span.style.color = "black";
        span.appendChild(document.createTextNode(data));
        tableData.appendChild(document.createTextNode("\u2190 "));
        tableData.appendChild(span);
      } else if (result.type === ConsoleOutType.Log) {
        span.style.color = "gray";
        span.appendChild(document.createTextNode(data));
        tableData.appendChild(document.createTextNode("\u2192 "));
        tableData.appendChild(span);
      } else if (result.type === ConsoleOutType.Warn) {
        span.style.color = "yellow";
        span.appendChild(document.createTextNode("\u26A0 " + data));
        tableData.appendChild(span);
      } else if (result.type === ConsoleOutType.Error) {
        span.style.color = "red";
        span.appendChild(document.createTextNode("\u26A0 " + data));
        tableData.appendChild(span);
      } else {
        tableData.appendChild(document.createTextNode(data + "	"));
      }
    }
    tableRow.appendChild(tableData);
    output.appendChild(tableRow);
  }
  return output;
};
var interceptor = new ConsoleInterceptor();
interceptor.bindage();
window.addEventListener("load", function() {
  if (bindConsole) interceptor.init();
}, false);
