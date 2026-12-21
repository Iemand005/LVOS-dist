  // iFrame <-> mainFrame LVMessenger
  // Lasse Lauwerys (c) 2026
  // 8/1/2024 -> patch 11/1/2024, added origin identifier without CORS -> patch 01/02/2026, don't parse if not a string, did other stuff ya kno -> patch 08/03/2026, remove duplicate function

  /** @class */
  class LVMessenger {
      /**
       * @param {Window | BroadcastChannel} target
       * @param {MessageType} type
       * @param {*} data
       * @param {string} [id]
       */
      static broadcast(target, type, data, id) {
          if(target && "JSON" in window) target.postMessage(JSON.stringify({type, data, id}), "*");
      }

      /**
       * @param {(type:MessageType,data:*,id?:string)=>void} callback
       * @param {MessageType} [destroyWhenType]
       */
      static receive(callback, destroyWhenType) {
          /** @type {(this: Window, ev: MessageEvent<any>) => any} */
          const messageListener = function (ev) {
              try {
                  /** @type {LVMessage} */
                  const data = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;

                  if (data.type) switch (data.type) {
                      default: callback(data.type, data.data, data.id); break;
                      case "identify":
                          console.log("Reveived an identity request", ev);
                          /** @type {Identity} */
                          const identity = { name: "LVOS" };
                          if (ev.source instanceof Window && typeof ev.source.postMessage === "function")
                              LVMessenger.broadcast(ev.source, "identity",  identity);
                          else console.warn("Couldn't send identity request!", ev);
                          break;
                  }
                  // else console.warn("Missing data property", data);
                  if (data.type === destroyWhenType) this.window.removeEventListener("message", messageListener);
              } catch (ex) {
                  console.warn("Error decoding data", ev.data, ex);
              }
          };

          window.addEventListener("message", messageListener, false);

          return messageListener;
      }

      /**
       * @template {MessageType} T
       * @param {T} type
       * @param {unknown} [message]
       * @param {string} [id]
       * @param {CallbackFor<T>} [callback]
       */
      static broadcastToParent(type, message, id, callback) {
          const target = getParentWindow();
          let response;
          try {
              if (target && typeof target.__LVMessengerReceive === "function")
                  response = target.__LVMessengerReceive(type, message, id);
          } catch (ex) {
              console.warn("Direct parent bridge failed, falling back to postMessage.", ex);
              if (target) LVMessenger.broadcast(target, type, message, id);
          }
          // @ts-ignore
          if (callback) callback(response);
      }

      /**
       * @typedef {{
       *   os: (os: VulpOS) => void,
       * }} MessageCallbackMap
       */

      /**
       * @template {MessageType} T
       * @typedef {T extends keyof MessageCallbackMap ? MessageCallbackMap[T] : () => void} CallbackFor
       */

      /**
       * @template {MessageType} T
       * @param {T} type
       * @param {CallbackFor<T>} [callback]
       */
      static get(type, callback) {
          LVMessenger.broadcastToParent(type, {}, undefined, callback);
      }

      static callParent(type, message) {
          const target = getParentWindow();
          if (!target || typeof target.__LVMessengerReceive !== "function") return false;
          return target.__LVMessengerReceive(type, message, window);
      }

      static registerFileOpenHandler(callback) {
          if (typeof callback !== "function") return false;
          return LVMessenger.callParent("register-file-handler", { callback }) === true;
      }

      /**
       * @param {MessageType} type
       * @param {HTMLIFrameElement} iFrame
       * @param {*} [message]
       */
      static broadcastToChild(type, iFrame, message) {
          if (iFrame.contentWindow) LVMessenger.broadcast(iFrame.contentWindow, type, message);
      }

      /** @param {()=>void} callback */
      static onHostBeingLVOS(callback) {
          try {
              LVMessenger.receive((type, data) => {
                  if (type === "identity" && data.name === "LVOS") callback();
              }, "identity");
              LVMessenger.broadcastToParent("identify");
          } catch (ex) {
              console.warn("Failed to request host OS", ex);
          }
      }

      static registerThemeChangeHandler() {
          LVMessenger.receive((message, data) => {
              if (message === "theme")
                  document.body.className = data.className;
          });
      }

      /**
       * Find the frame that sent a message, on either the desktop or the mobile host.
       * @param {string} [source]
       * @returns {HTMLIFrameElement | null}
       */
      static getFrameForSource(source) {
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
      }

      /**
       * Put a mobile app frame into fullscreen, keeping the app's fullscreen styling in sync.
       * @param {HTMLIFrameElement} frame
       */
      static fullscreenFrame(frame) {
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
                  if (request && typeof request["catch"] === "function") request["catch"](() => {});
              } else if (typeof frame.msRequestFullscreen === "function") frame.msRequestFullscreen();
          } catch (ex) {}
      }
  }

  function getParentWindow() {
      return window.parent && window.parent !== window ? window.parent : window.top;
  }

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

  /**
   * Handle a message sent by an app frame or another LVOS instance.
   * @param {MessageType} type
   * @param {any} data
   * @param {string | Window} [source]
   */
  function messageReceived(type, data, source) {
      const wm = window.windowManager;

      switch (type) {
          case "os": return window.os;
      }

      if (!source) return;

      const dialog = getDialogForSource(source);
      const frame = dialog ? dialog.frame : LVMessenger.getFrameForSource(typeof source === "string" ? source : undefined);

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
              const mountApp = (typeof appManager !== "undefined" && appManager.getApp(appId)) || dialog.application;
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
                  appManager.forEachApp(app => {
                      if (!app || app.hidden) return;
                      list.push({ name: app.title || app.id, icon: (app.iconUrl || (typeof Helpers !== "undefined" && Helpers.getDomain ? (`https://${Helpers.getDomain(app.distSrc || app.src || "")}/favicon.ico`) : "")) || "Assets/icon-192.png", iconPixelated: !!(app && app.iconPixelated), appId: app.id });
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
                      if (typeof overlay.requestFullscreen === "function") overlay.requestFullscreen()["catch"](() => {});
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
