// Shared prototype additions used by the modern bundle (Chrome / ES2021+ targets).
// The legacy ES5 / IE11 polyfills live in LegacyPolyfills.js and are only ever
// loaded through a `nomodule` script tag, so they never cost a modern browser anything.
//     Lasse Lauwerys © 2023

/**
 * Array-like iteration shared by every object. The length is read once so a callback
 * that mutates the collection cannot extend the loop, and a missing `length` is
 * treated as an empty collection instead of `undefined`.
 * @template T
 * @this {{length?: number, [key: number]: T}}
 * @param {(this: any, value: T, key: number, array: any) => void} callbackfn
 * @param {any} [thisArg]
 * @returns {void}
 */
function forEachIndexed(callbackfn, thisArg) {
	if (typeof callbackfn !== "function") throw new TypeError(`${callbackfn} is not a function`);
	const length = this == null || typeof this.length !== "number" ? 0 : this.length >>> 0;
	for (let i = 0; i < length; ++i) callbackfn.call(thisArg, this[i], i, this);
}

// Non-enumerable and configurable: it must not show up in for-in loops, but another
// implementation is still allowed to replace it.
if (!Object.prototype.hasOwnProperty("forEach")) Object.defineProperty(Object.prototype, "forEach", {
	value: forEachIndexed,
	writable: true,
	configurable: true
});

/**
 * @constructor
 * @param {number} [x]
 * @param {number} [y]
 */
class Vector {
    constructor(x, y) {
        if (typeof x != "number") x = 0, y = 0;
        else if (typeof y != "number") y = x;
        this.x = x;
        this.y = y;
    }

    /** @param {Vector} vector */
    add(vector) { return this.x += vector.x, this.y += vector.y, this; }

    /** @param {Vector} vector */
    sub(vector) { return this.x -= vector.x, this.y -= vector.y, this; }

    /** @param {Vector} vector */
    mul(vector) { return this.x *= vector.x, this.y *= vector.y, this; }

    /** @param {Vector} vector */
    div(vector) { return this.x /= vector.x, this.y /= vector.y, this; }

    /** @param {Vector} vector */
    sum(vector) { return new Vector(this.x + vector.x, this.y + vector.y); }

    /** @param {Vector} vector */
    difference(vector) { return new Vector(this.x - vector.x, this.y - vector.y); }

    /** @param {Vector} vector */
    product(vector) { return new Vector(this.x * vector.x, this.y * vector.y); }

    /** @param {Vector} vector */
    quotient(vector) { return new Vector(this.x / vector.x, this.y / vector.y); }

    /** @param {Vector} vector */
    set(vector) { return this.x = vector.x, this.y = vector.y, this; }

    clone() { return new Vector(this.x, this.y); }
}
