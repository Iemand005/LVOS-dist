class Anim {
    /**
     * @param {number} duration
     * @param {(time:number)=>void} update
     * @param {()=>void} complete
     */
    static animate(duration, update, complete) {
        const start = new Date().getTime();

        function tick() {
            const now = new Date().getTime();
            let t = (now - start) / duration;

            if (t > 1) t = 1;

            update(t);

            if (t < 1) {
                setTimeout(tick, 16);
            } else if (complete) {
                complete();
            }
        }

        tick();
    }

    /**
     * @param {number} a
     * @param {number} b
     * @param {number} t
     */
    static lerp(a, b, t) {
        return a + (b - a) * t;
    }

    /** @param {number} t */
    static ease(t) {
        return t * t * (3 - 2 * t);
    }

    /** @param {number} t */
    static easeOutLog(t) {
        return Math.log(1 + 9 * t) / Math.log(10);
    }

    /** @param {number} t */
    static easeSharpCenter(t) {
        return 0.5 - 0.5 * Math.cos(Math.PI * t);
    }

    /** @param {number} t */
    static easeSharpCenterStrong(t) {
        t = 0.5 - 0.5 * Math.cos(Math.PI * t);
        return 0.5 - 0.5 * Math.cos(Math.PI * t);
    }

    /** @param {number} t */
    static easeSharpMiddle(t) {
        return 0.5 + (t - 0.5) * Math.abs(2 * t - 1);
    }
}