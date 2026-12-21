//    Simple replacements for missing prototypes in Internet Explorer 11 due to it still using ES5. I tried my best to make my own prototypes to fill the missing functions so I can at least use some modern functions.
//    Loaded through `nomodule` (or directly from a legacy page), so modern browsers never download or execute any of it.
//    Lasse Lauwerys © 2023
//    23/12/2023

// alert( "OKKK")

if (typeof HTMLElement != 'undefined') {
    if(!HTMLElement.prototype.createAttribute) HTMLElement.prototype.createAttribute = function(attribute) {
        this.setAttribute(attribute, null);
    };

    // Bug fix, "force == null" --> "typeof force == 'undefined'".
    if(!HTMLElement.prototype.toggleAttribute) HTMLElement.prototype.toggleAttribute = function(attribute, force) {
        if (typeof force == 'undefined'? force = !this.hasAttribute(attribute) : force) this.createAttribute(attribute);
        else this.removeAttribute(attribute);
        return !force;
    };
}

// This one was a little bit more difficult to get working right but I tested most values like numbers, null, true, false, undefined and it all gave the same results as the Array.fill method in Chrome does so I expect this polyfill to work the same for my applications.
if(!Array.prototype.fill) Array.prototype.fill = function(value, from, to){
    for (/*let*/let index = typeof from != 'undefined' ? Number(from) : 0; index < Number(typeof to != 'undefined' ? to : this.length); index++) this[index] = value;
    return this;
};

if(typeof MutationObserver == "undefined") window.MutationObserver = function(callback) {
    /**
     * @param {Node} target
     * @param {MutationObserverInit} [options]
     */
    this.observe = (target, options) => {
        target.addEventListener('DOMNodeInserted', callback, false);
    }
    this.disconnect = (target, options) => {};
    /** @returns {MutationRecord[]} */
    this.takeRecords = () => [];
};

if (!Object.hasOwn) Object.hasOwn = (o, v) => o.hasOwnProperty(v);

if (typeof Object.create != "function") Object.create = proto => {
	if (proto === null || (typeof proto !== "object" && typeof proto !== "function")) throw new TypeError("Object prototype may only be an Object or null");
	function F() {}
	F.prototype = proto;
	return new F();
};

if (typeof Object.keys != "function") Object.keys = obj => {
	const keys = [];
	let key;
	if (obj === null || (typeof obj !== "object" && typeof obj !== "function")) throw new TypeError("Object.keys called on non-object");
	for (key in obj) if (Object.prototype.hasOwnProperty.call(obj, key)) keys.push(key);
	return keys;
};

if (typeof Object.assign != "function") Object.assign = function (target) {
    if (target == null) throw new TypeError("Cannot convert undefined or null to object");
    const to = Object(target);
    for (let i = 1; i < arguments.length; i++) {
        const source = arguments[i];
        if (source == null) continue;
        for (const key in source) if (Object.prototype.hasOwnProperty.call(source, key)) to[key] = source[key];
    }
    return to;
};

/**
 * @template T
 * @param {(value: T, key: number, array: T[]) => void} callbackfn 
 * @param {any} thisArg
 */
const forEachIndexed = function(callbackfn, thisArg) {
    for (let i = 0; i < this.length; ++i) callbackfn.call(thisArg, this[i], i, this);
};


// Deze is niet volledig, ik moet nog de thisArguments toevoegen, wat ook afhangt van de stricte modus. Ik gebruik hier wel hasOwnProperty om te verifiëren dat we geen sleutels binnen krijgen die niet in ons object bestaan (gebeurt normaal niet).
if(!Array.prototype.forEach) Array.prototype.forEach = forEachIndexed;
// IE9 does not expose a global NodeList constructor, so only patch it when it exists.
const nodeListPrototype = typeof NodeList != "undefined" ? NodeList.prototype : null;
if (nodeListPrototype && !nodeListPrototype.forEach) nodeListPrototype.forEach = forEachIndexed;

if (!(document.documentMode && document.documentMode < 9))
if (!Object.defineProperty) {
    Object.defineProperty = (o, key, attributes) => {
        if (!attributes || !(o instanceof Object)) return;
        if (attributes.get) o.__defineGetter__(key, attributes.get);
        if (attributes.set) o.__defineSetter__(key, attributes.set);
    };
} else {
    try {
        Object.defineProperty({}, "__test__", { value: true });
    } catch (ex) {
        Object.defineProperty = (o, key, attributes) => {
            if (!attributes || !(o instanceof Object)) return;
            if ('value' in attributes) o[key] = attributes.value;
            // Getters/setters are not supported on plain objects in this environment.
        };
    }
}

if (!document.querySelectorAll) document.querySelectorAll = selector => document.getElementsByTagName(selector)

if (!document.querySelector) document.querySelector = selector => document.querySelectorAll(selector)[0]

const getElementsByClassName = () => (function(className) {
    const results = [];
    const all = this.getElementsByTagName('*');
    const pattern = new RegExp(`(^|\\s)${className}(\\s|$)`);
    for (let i = 0; i < all.length; i++) {
        if (pattern.test(all[i].className)) results.push(all[i]);
    }
    return results;
});

if (typeof document != 'undefined' && !document.getElementsByClassName) {
  document.getElementsByClassName = getElementsByClassName();
}

if (typeof Document != 'undefined' && Document.prototype && !Document.prototype.getElementsByClassName) {
    Document.prototype.getElementsByClassName = getElementsByClassName();
}

if (typeof Element != 'undefined' && !Element.prototype.getElementsByClassName) {
    Element.prototype.getElementsByClassName = function(className) {
        const results = [];
        const all = this.getElementsByTagName('*');
        const pattern = new RegExp(`(^|\\s)${className}(\\s|$)`);
        for (let i = 0; i < all.length; i++) {
            if (pattern.test(all[i].className)) results.push(all[i]);
        }
        return results;
    };
}

// if (!document.body.getBoundingClientRect) document.body.getBoundingClientRect = function() {}

// Function.prototype.bind =
if (!Function.prototype.bind) Function.prototype.bind = function(thisArg) {
    const fn = this;
    const slice = Array.prototype.slice;
    const args = slice.call(arguments, 1);

    return function() {
      const finalArgs = args.concat(slice.call(arguments));
      return fn.apply(thisArg, finalArgs);
    };  
  };

// if (!Console.prototype.log)
if (typeof console == "undefined") try {
    // Assign through `window`: a bare `console = ...` is a ReferenceError in strict mode.
    console = {
        log(message) {
            // alert(message);
        },
        warn(message) {
            // alert("Warning: " + message);
        },
        error(message) {
            alert(`Error: ${message}`);
        }
    };
} catch(ex) {}

try {
	if (typeof console.log !== "function")
		console.log = awa => {};
	if (typeof console.warn !== "function")
		console.warn = awa => {};
} catch(ex) {}

if (typeof HTMLElement != 'undefined' && !("classList" in document.documentElement)) {
    Object.defineProperty(HTMLElement.prototype, "classList", {
        get() {
            const self = this;
            
            function getClassesArray() {
                return self.className.split(" ").filter(value => value.length > 0);
            }

            const api = {
                add(className) {
                    if (!api.contains(className)) {
                        self.className += (self.className ? " " : "") + className;
                    }
                },
                remove(className) {
                    const reg = new RegExp(`(\\s|^)${className}(\\s|$)`);
                    self.className = self.className.replace(reg, ' ').replace(/^\s+|\s+$/g, "");
                },
                contains(className) {
                    return new RegExp(`(\\s|^)${className}(\\s|$)`).test(self.className);
                },
                toggle(className) {
                    if (api.contains(className)) {
                        api.remove(className);
                    } else {
                        api.add(className);
                    }
                }
            };

            Object.defineProperty(api, "length", {
                get() {
                    return getClassesArray().length;
                },
                configurable: true,
                enumerable: true
            });

            return api;
        },
        configurable: true,
        enumerable: true
    });
}

//Object.prototype.forEach = forEach; //Geeft problemen met normale lussen die geen hasOwnProperty bevatten.
try {
    Object.defineProperty(Object.prototype, 'forEach', { value:  forEachIndexed}); // Not enumerable, so we don't mess up forin loops that don't check hasOwnProperty();
} catch (ex) {
    // IE9 refuses defineProperty on Object.prototype; fall back to a plain assignment.
    Object.prototype.forEach = forEachIndexed;
}

//HTMLCollection.prototype.forEach = forForEach;

if (!Array.prototype.find) {
    Array.prototype.find = find;
    if (nodeListPrototype) nodeListPrototype.find = find;
}

var find = function(callback) {
    for (const index in this) if (this.hasOwnProperty(index) && callback(this[index], index, this)) return this[index];
};

if (!Array.prototype.indexOf) {
	Array.prototype.indexOf = function (searchElement, fromIndex) {
		const len = this.length >>> 0;
		const n = fromIndex | 0;
		let k;
		if (len === 0) return -1;
		if (n >= len) return -1;
		k = Math.max(n >= 0 ? n : len - Math.abs(n), 0);
		for (; k < len; k++) if (k in this && this[k] === searchElement) return k;
		return -1;
	};
}

if (typeof Document != 'undefined' && Document.prototype && !Document.prototype.elementsFromPoint) {
    Document.prototype.elementsFromPoint = Document.prototype.msElementsFromPoint || function(x, y) {
        return this.msElementsFromPoint ? this.msElementsFromPoint(x, y) : [];
    };
}

if (!navigator.getUserMedia) navigator.getUserMedia = navigator.webkitGetUserMedia;

// I tested this one with "String.prototype.repeat.bind("hey", 2)()", this gives me the same result with polyfill as the native code!
if (!String.prototype.repeat) String.prototype.repeat = function (e) {
    if (typeof this == 'undefined') throw new TypeError("String.prototype.repeat called on null or undefined"); // To correspond to String.prototype.repeat.bind(null, undefined)() in Google Chrome
    /*let*/let result = "";
    for (/*let*/let i = 0; i < e; i++) result += this;
    return result;
}

if (typeof URLSearchParams == "undefined") {
    window.URLSearchParams = function (search) {
        /*const*/const items = search.replace("?", "").split("&");
        // /*const*/var kv = items[0].split("=");
        // /*const*/var key = kv[0], value = kv[1];
        this._data = new Map();
        /*const*/const self = this;
        items.forEach(item => {
            /*const*/const kv = item.split("=");
            if (kv.length != 2) return;
            /*const*/const key = kv[0];
            /*const*/const value = kv[1];

            self._data.set(key, value);
        });
    };

    URLSearchParams.prototype.get = function (key) {
        return this._data.get(key);
    };
	try {
		if (Object.defineProperty) Object.defineProperty(URLSearchParams.prototype, 'size', { get() { return this._data.size; }});

	} catch(ex) {}

// URLSearchParams.prototype.__defineGetter__('size', function() {
//     return this._data.size;
// });
}
// function searchParams(params) {
//     try {
//         return new URL(window.location).searchParams;
//     } finally {
//         window.location.href.split("?")[0];
//         return {
//             search: params,
//             // searchParams: ,
//             get: function (key) {

//             }
//         }
//     }
// }

// // Kan ook in één lijn met arrowfunctie maar dit heeft geen nut aangezien arrowfuncties in Internet Explorer zowieso niet ondersteund worden. Aangepast this object kan ook niet met arrow functie door gebrek aan bindingsfunctionaliteit.
// if(!Array.prototype.forEach) Array.prototype.forEach = callback => { for(/*let*/var index in this) if(this.hasOwnProperty(index)) callback(this[index], index) }

if (!document.elementsFromPoint) document.elementsFromPoint = point => {
    // if (typeof point == "undefined")
    //     point = document.createElement("div");
    // point.style.position = "absolute";
    console.log("Point", point);
}

if (typeof Array.from != "function") {
    const arrayFromPolyfill = arrayLike => {
        const newArray = [];
        if (!arrayLike || typeof arrayLike.length != "number") return newArray;
        for (let i = 0; i < arrayLike.length; i++) newArray.push(arrayLike[i]);
        return newArray;
    };

    Array.from = arrayFromPolyfill;

    try {
        Object.defineProperty(Array, "from", {
            value: arrayFromPolyfill,
            configurable: true,
            writable: true
        });
    } catch (ex) {
        Array.from = arrayFromPolyfill;
    }
}

(() => {
    let lastTime = 0;

    if (!window.requestAnimationFrame) window.requestAnimationFrame = (callback, element) => {
        const currTime = new Date().getTime();
        const fps = 60;
        const timeToCall = Math.max(0, 1000/fps - (currTime - lastTime));
        const id = window.setTimeout(() => { callback(currTime + timeToCall); }, timeToCall);
        lastTime = currTime + timeToCall;
        return id;
    };
})();

(() => {
    if (typeof window.Promise === 'function')
      return;

    const PENDING = 0;
    const FULFILLED = 1;
    const REJECTED = 2;

    class ES3Promise {
        constructor(executor) {
          if (typeof executor != 'function') {
            throw new TypeError('Promise resolver is geen functie');
          }

          const self = this;
          self._state = PENDING;
          self._value = undefined;
          self._deferreds = [];

          const resolve = newValue => {
            try {
              if (newValue && (typeof newValue == 'object' || typeof newValue == 'function')) {
                const then = newValue.then;
                if (typeof then == 'function') {
                  then.call(newValue, resolve, reject);
                  return;
                }
              }
              
              if (self._state !== PENDING) return;
              self._state = FULFILLED;
              self._value = newValue;
              self._handleDeferreds();
            } catch (e) {
              reject(e);
            }
          };

          var reject = reason => {
            if (self._state !== PENDING) return;
            self._state = REJECTED;
            self._value = reason;
            self._handleDeferreds();
          };

          try {
            executor(resolve, reject);
          } catch (err) {
            reject(err);
          }
        }

        _handleDeferreds() {
          const self = this;
          if (self._state === PENDING) return;

          setTimeout(() => {
            while (self._deferreds.length > 0) {
              const deferred = self._deferreds.shift(); 
              const callback = self._state === FULFILLED ? deferred.onFulfilled : deferred.onRejected;

              if (typeof callback != 'function') {
                if (self._state === FULFILLED) {
                  deferred.resolve(self._value);
                } else {
                  deferred.reject(self._value);
                }
                continue;
              }

              try {
                const ret = callback(self._value);
                deferred.resolve(ret);
              } catch (err) {
                deferred.reject(err);
              }
            }
          }, 0);
        }

        static resolve(value) {
          return new ES3Promise(resolve => {
            resolve(value);
          });
        }

        static reject(reason) {
          return new ES3Promise((resolve, reject) => {
            reject(reason);
          });
        }
    }

    ES3Promise.prototype['then'] = function (onFulfilled, onRejected) {
      const self = this;
      return new ES3Promise((resolve, reject) => {
        self._deferreds.push({
          onFulfilled,
          onRejected,
          resolve,
          reject
        });
        self._handleDeferreds();
      });
    };

    ES3Promise.prototype['catch'] = function (onRejected) {
      return this['then'](null, onRejected);
    };

    window.Promise = ES3Promise;
})();

/* Global Event Listener Polyfill for IE8 and IE7 */
((win, doc) => {
	if (win.addEventListener) return; // Native support exists

	function createCustomEvent(element, eventType, handler) {
		return (e = win.event) => {
            // Normalize target
            if (!e.target) e.target = e.srcElement || doc;

            // Polyfill preventDefault
            if (!e.preventDefault) {
				e.preventDefault = () => {
					e.returnValue = false;
				};
			}

            // Polyfill stopPropagation & stopImmediatePropagation
            if (!e.stopPropagation) {
				e.stopPropagation = () => {
					e.cancelBubble = true;
				};
			}
            if (!e.stopImmediatePropagation) {
				e.stopImmediatePropagation = () => {
					e._isImmediatePropagationStopped = true;
					e.cancelBubble = true;
				};
			}

            // Bind correct `this` context to the DOM node
            try {
				return handler.call(element, e);
			} catch(ex){}
        };
	}

	function addEventListenerPolyfill(type, handler) {
		const element = this;
		if (!element._events) element._events = {};
		if (!element._events[type]) element._events[type] = [];

		const wrapper = createCustomEvent(element, type, handler);
		element._events[type].push({ original: handler, wrapper });

		if (element.attachEvent) {
			element.attachEvent(`on${type}`, wrapper);
		}
	}

	function removeEventListenerPolyfill(type, handler) {
		const element = this;
		if (!element._events || !element._events[type]) return;

		const list = element._events[type];
		for (let i = 0; i < list.length; i++) {
			if (list[i].original === handler) {
				if (element.detachEvent) {
					element.detachEvent(`on${type}`, list[i].wrapper);
				}
				list.splice(i, 1);
				break;
			}
		}
	}

	// Apply polyfill globally to Element, Document, and Window
	const targets = [win, doc];
	if (typeof Element !== "undefined") targets.push(Element.prototype);
	if (typeof HTMLDocument !== "undefined") targets.push(HTMLDocument.prototype);
	if (typeof HTMLDocument !== "undefined") targets.push(HTMLDocument.prototype);

	for (let i = 0; i < targets.length; i++) {
		if (targets[i]) {
			targets[i].addEventListener = addEventListenerPolyfill;
			targets[i].removeEventListener = removeEventListenerPolyfill;
		}
	}
})(window, document);

(() => {
    class Element {
        getBoundingClientRect() {
            return getRect(this);
        }
    }

    if (!("Element" in window)) {
		window.Element = Element;
	}
})();

(() => {

    if (window.addEventListener) return;

    const patch = target => {
        if (!target) return;

        if (!target._ieListeners) {
            target._ieListeners = [];
        }

        target.addEventListener = function (type, listener) {
            const self = this;
            const eventType = `on${type}`;

            const wrapped = () => {
                const event = window.event;

                if (!event.target) {
                    event.target = event.srcElement;
                }

                if (!event.preventDefault) {
                    event.preventDefault = () => {
                        event.returnValue = false;
                    };
                }

                if (!event.stopPropagation) {
                    event.stopPropagation = () => {
                        event.cancelBubble = true;
                    };
                }

                // SAFE CALL (IE8 FIX)
                if (typeof listener == "function") {
                    listener.apply(self, [event]);
                } else {
                    self._currentListener = listener;
                    self._currentListener(event);
                    self._currentListener = null;
                }
            };

            this._ieListeners.push({
                type,
                original: listener,
                wrapped
            });

            this.attachEvent(eventType, wrapped);
        };

        target.removeEventListener = function (type, listener) {
            const eventType = `on${type}`;

            if (!this._ieListeners) return;

            for (let i = 0; i < this._ieListeners.length; i++) {
                const item = this._ieListeners[i];

                if (item.type === type && item.original === listener) {
                    this.detachEvent(eventType, item.wrapped);
                    this._ieListeners.splice(i, 1);
                    return;
                }
            }
        };
    };

    patch(window);
    patch(document);
    patch(Element.prototype);

})();


(() => {
    if (Element.prototype.getBoundingClientRect) {
        return; // already supported
    }

    const getRect = el => {
        let x = 0;
        let y = 0;
        const w = el.offsetWidth || 0;
        const h = el.offsetHeight || 0;

        let node = el;

        while (node) {
            x += node.offsetLeft || 0;
            y += node.offsetTop || 0;
            node = node.offsetParent;
        }

        // include scroll offsets (important in old browsers)
        x -= document.body.scrollLeft || document.documentElement.scrollLeft || 0;
        y -= document.body.scrollTop || document.documentElement.scrollTop || 0;

        return {
            left: x,
            top: y,
            right: x + w,
            bottom: y + h,
            width: w,
            height: h
        };
    };
})();

// if (typeof module != "undefined" && module.)
if (typeof window.HTMLElement == "undefined") window.HTMLElement = Element;
if (typeof window.HTMLInputElement == "undefined") window.HTMLInputElement = Element;
if (typeof window.HTMLTemplateElement == "undefined") window.HTMLTemplateElement = () => {};

// IE / HTA settings storage. Settings.js falls back to this when localStorage is missing.
const STORAGE_FILE = "app_storage.json";

(() => {
	try {
        class ActiveXStorage {
            constructor() {
                if (!window.ActiveXObject) throw new Error("ActiveX not supported!");
                this.fso = new window.ActiveXObject("Scripting.FileSystemObject");
            }

            /** @param {string} key @param {*} value */
            setItem(key, value) {
                let data = {};
                if (this.fso.FileExists(STORAGE_FILE)) try {
                    const readFile = this.fso.OpenTextFile(STORAGE_FILE, 1);
                    data = JSON.parse(readFile.ReadAll());
                    readFile.Close();
                } catch (e) { data = {}; }
                data[key] = value;
                const writeFile = this.fso.OpenTextFile(STORAGE_FILE, 2, true);
                writeFile.Write(JSON.stringify(data));
                writeFile.Close();
            }

            getItem(key) {
                if (!this.fso.FileExists(STORAGE_FILE)) return null;
                try {
                    const readFile = this.fso.OpenTextFile(STORAGE_FILE, 1);
                    const data = JSON.parse(readFile.ReadAll());
                    readFile.Close();
                    return data[key] !== undefined ? data[key] : null;
                } catch (e) {
                    return null;
                }
            }
        }
    } catch(ex) {console.log("ActiveX" , ex)}

})();

(() => {
    if (typeof window.CSS !== "undefined") return;

    class CSS {
        supports() { return false; }

        // ScrollTabs.js calls the *static* CSS.supports(...), not an instance method.
        static supports() { return false; }
    }

    window.CSS = CSS;
})();

(() => {
    if (typeof window.BroadcastChannel !== "undefined") return;

    const instances = [];
    const originId = String(new Date().getTime()) + String(Math.random()).slice(2);
    let counter = 0;
    const KEY_PREFIX = "__lvbc__";

    const clone = value => {
		if (value === null || typeof value !== "object") return value;
		try { return JSON.parse(JSON.stringify(value)); } catch (ex) { return null; }
	};

    const deliver = (channel, data) => {
		if (channel.closed || typeof channel.onmessage !== "function") return;
		channel.onmessage({ type: "message", data: clone(data), target: channel });
	};

    /** @param {string} name */
    class BroadcastChannel {
        constructor(name) {
            this.name = String(name);
            this.onmessage = null;
            this.closed = false;
            this._key = KEY_PREFIX + this.name;
            this._id = `${originId}:${++counter}`;
            instances.push(this);
        }

        postMessage(message) {
            if (this.closed) return;
            let i;
            let other;
            // Same document: hand the message straight to the other channels on this name.
            for (i = 0; i < instances.length; i++) {
                other = instances[i];
                if (other !== this && !other.closed && other.name === this.name) deliver(other, message);
            }
            // Other tabs/windows of the same origin: IE11 has no BroadcastChannel but it
            // does fire `storage` events in every document except the one that wrote.
            try {
                if (window.localStorage) window.localStorage.setItem(this._key, JSON.stringify({ id: this._id, data: message }));
            } catch (ex) {}
        }

        close() {
            this.closed = true;
            const index = instances.indexOf(this);
            if (index > -1) instances.splice(index, 1);
        }
    }

    const onStorageEvent = ev => {
		if (!ev || !ev.key || ev.key.indexOf(KEY_PREFIX) !== 0 || ev.newValue == null) return;
		const name = ev.key.slice(KEY_PREFIX.length);
		let payload;
		try { payload = JSON.parse(ev.newValue); } catch (ex) { return; }
		if (!payload || payload.id === originId) return;
		for (let i = 0; i < instances.length; i++)
			if (!instances[i].closed && instances[i].name === name) deliver(instances[i], payload.data);
	};

    if (window.addEventListener) window.addEventListener("storage", onStorageEvent, false);
	else if (window.attachEvent) window.attachEvent("onstorage", onStorageEvent);

    window.BroadcastChannel = BroadcastChannel;
})();

(() => {
    if (typeof window.Map !== "undefined") return;

    class Map {
        constructor() {
            this.object = {};
        }

        get(key) { return this.object[key]; }
        set(key, value) { return this.object[key] = value; }
    }

    window.Map = Map;
})();

if (!window.cancelAnimationFrame) window.cancelAnimationFrame = () => {};

if (typeof Event !== "undefined" && Event.prototype) {
	if (!Event.prototype.stopImmediatePropagation) {
		Event.prototype.stopImmediatePropagation = function() {
			this.isImmediatePropagationStopped = () => true;
			this.cancelBubble = true;
			if (this.stopPropagation) this.stopPropagation();
		};
	}
}

/* document.hasFocus() Polyfill for IE7 / IE8 */
((doc, win) => {
	if (typeof doc.hasFocus === "function") return; // Native support exists

	// Track document focus state manually
	let isFocused = true;

	function onFocus() {
		isFocused = true;
	}

	function onBlur() {
		isFocused = false;
	}

	// 1. Check IE's legacy activeElement property as an initial indicator
	doc.hasFocus = () => {
		// In IE7/IE8, document.activeElement is set when an element inside the page is focused
		if (doc.activeElement && doc.activeElement.nodeType === 1) {
			return doc.activeElement.tagName.toLowerCase() !== "body";
		}
		return isFocused;
	};

	// 2. Attach focus/blur listeners to window & document for state tracking
	if (win.attachEvent) {
		win.attachEvent("onfocus", onFocus);
		win.attachEvent("onblur", onBlur);
		doc.attachEvent("onfocusin", onFocus);
		doc.attachEvent("onfocusout", onBlur);
	} else if (win.addEventListener) {
		win.addEventListener("focus", onFocus, false);
		win.addEventListener("blur", onBlur, false);
	}
})(document, window);


if (!Array.prototype.find) {
	/** @param {Parameters<typeof Array.prototype.find>[0]} predicate */
	Array.prototype.find = function (predicate) {
		for (let i = 0; i < this.length; i++) {
			if (predicate(this[i], i, this)) {
				return this[i];
			}
		}
		return undefined;
	};
}