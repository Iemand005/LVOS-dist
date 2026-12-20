function Anim() {

}

/**
 * @param {number} duration
 * @param {(time:number)=>void} update
 * @param {()=>void} complete
 */
Anim.animate = (duration, update, complete) => {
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
};
/**
 * @param {number} a
 * @param {number} b
 * @param {number} t
 */
Anim.lerp = (a, b, t) => a + (b - a) * t;
/** @param {number} t */
Anim.ease = t => t * t * (3 - 2 * t);
/** @param {number} t */
Anim.easeOutLog = t => Math.log(1 + 9 * t) / Math.log(10);
/** @param {number} t */
Anim.easeSharpCenter = t => 0.5 - 0.5 * Math.cos(Math.PI * t);
/** @param {number} t */
Anim.easeSharpCenterStrong = t => {
    t = 0.5 - 0.5 * Math.cos(Math.PI * t);
    return 0.5 - 0.5 * Math.cos(Math.PI * t);
};
/** @param {number} t */
Anim.easeSharpMiddle = t => 0.5 + (t - 0.5) * Math.abs(2 * t - 1);