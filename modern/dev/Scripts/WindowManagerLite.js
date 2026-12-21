/** @param {{top: number,left:number,resizeTo:(width:number,height:number)=>void}} target  */
class DialogLite {
    constructor(target) {
        this.target = target;
    }

    /**
     * @param {number} x 
     * @param {number} y 
     */
    move(x, y) {
        this.target.left = x;
        this.target.top = y;
    }

    /**
     * @param {number} width 
     * @param {number} height 
     */
    resize(width, height) {
        this.target.resizeTo(width, height);
    }
}

alert("IM GOOD");
