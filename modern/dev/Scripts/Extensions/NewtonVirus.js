

class NewtonManager {
    constructor() {
        /** @type {DOMHighResTimeStamp} */
        this.lastTime = 0;

        this.gravity = 0.2;
    }

    start() {
        requestAnimationFrame(this.loop.bind(this));
    }

    /** @param {DOMHighResTimeStamp} time */
    loop(time) {
        this.step(time);
        requestAnimationFrame(this.loop.bind(this));
    }

    /** @param {DOMHighResTimeStamp} time */
    step(time) {
        const currentTime = time;
        const deltaTime = this.lastTime - currentTime;
        this.lastTime = currentTime;

        const self = this;

        windowManager.forEachWindow(window => {
            if (window.dragging) return;

            if (!window.velocity) window.velocity = new Vector();
            window.velocity.y -= self.gravity * deltaTime;
            // window.velocity.x -= deltaTime;
            const lastY = window.y;

            window.y += window.velocity.y;
            window.x += window.velocity.x;

            if (window.y === lastY) window.velocity.y = 0;
        });
    }
}