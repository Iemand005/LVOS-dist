
/**
 * @constructor
 * @class
 * @param {CanvasLike} [element]
 * @param {CanvasContext} [context]
 */
class Graphics2D extends GraphicsBase {
 constructor(element, context) {
     super(element, context);
     const ctx = this.canvas.getContext("2d");
     if (!ctx) throw new Error("No 2d graphics??");
     this.ctx = ctx;
 }

 /**
  * @param {number} [width]
  * @param {number} [height]
  */
 resize(width, height) {
     const dpr = GraphicsBase.prototype.resize.call(this, width, height);
     this.ctx.scale(dpr, dpr);
     return dpr;
 }
}