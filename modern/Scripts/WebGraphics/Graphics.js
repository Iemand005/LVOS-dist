/**
 * @constructor
 * @class
 * @param {CanvasLike} [element]
 * @param {CanvasContext} [context]
 */
class GraphicsBase {
    constructor(element, context) {
        /** @type {HTMLCanvasElement | null} */
        let canvas = null;

        if (element instanceof HTMLCanvasElement) canvas = element;
        else if (typeof element === "string") {
            const c = document.getElementById(element);
            if (c instanceof HTMLCanvasElement) canvas = c;
        } else canvas = document.createElement("canvas");

        if (!canvas) throw new Error("Object does not resolve to a canvas!");

        /** @type {HTMLCanvasElement} */
        this.canvas = canvas;

        const self = this;

        this.canvas.onresize = () => { self.resize(); };

        /** @type {RenderingContext | CanvasRenderingContext2D | WebGL2RenderingContext | WebGLRenderingContext | null} */
        this.ctx = context ? canvas.getContext(context) : null;
    }

    get width() { return this.canvas.width; }

    set width(width) {
		if (typeof width === "number")
			this.canvas.width = width;
	}

    get height() { return this.canvas.height; }

    set height(height) {
		if (typeof height === "number")
			this.canvas.height = height;
	}

    /**
     * @param {number} [width]
     * @param {number} [height]
     */
    resize(width, height) {
        if (typeof width === "undefined" || typeof height === "undefined") {
            const rect = this.canvas.getBoundingClientRect();
            width = rect.width;
            height = rect.height;
        }

        const dpr = window.devicePixelRatio || 1;
        this.width = width * dpr;
        this.height = height * dpr;
        return dpr;
    }

    /**
     * @param {string} data
     * @param {string} [filename]
     */
    downloadImage(data, filename) {
        const a = document.createElement('a');
        a.href = data;
        a.download = filename || 'untitled.jpeg';
        document.body.appendChild(a);
        a.click();
    }

    /**
     * @param {"png" | "jpeg" | "webp"} [type]  'png' | 'jpeg' | 'jpg' | 'webp' or a full mime type
     * @param {number} [quality]  0 to 1, used by jpeg and webp only
     */
    getDataUrl(type, quality) {
        return this.canvas.toDataURL(`image/${type || "png"}` , quality || 1);
    }

    /**
     * @param {string} [filename]
     */
    downloadCanvas(filename) {
        this.downloadImage(this.getDataUrl(), filename);
    }
}///