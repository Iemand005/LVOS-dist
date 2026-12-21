 // Sensors
 //  Lasse Lauwerys (c) 2026


 /** @type {HTMLCanvasElement} */
 const horizon = document.getElementById("horizon");
 const ctx = horizon.getContext('2d');

 const graphics = new Graphics2D("horizon");

 function drawHorizon(roll, pitch) {
   const w = horizon.width;
   const h = horizon.height;
   const ctx = graphics.ctx;

   const pixelOffset = pitch * 5;

   ctx.clearRect(0, 0, w, h);
   ctx.save();

   ctx.translate(w / 2, h / 2);
   ctx.rotate(roll * Math.PI / 180);

   ctx.fillStyle = "green";
   ctx.fillRect(-w * 2, -h * 2 - pixelOffset, w * 4, h * 2);

   ctx.restore();

   ctx.stroke();
 }

 function handleMotion(e) {
   const g = e.accelerationIncludingGravity;
   if (!g || g.x == null) return;
   const x = g.x;
   const y = g.y;
   const z = g.z;

   const pitch = Math.atan2(z, Math.sqrt(x * x + y * y)) * (180 / Math.PI);
   const roll = Math.atan2(x, y) * (180 / Math.PI);

   drawHorizon(roll, pitch);
 }

 function startLevel() {
   if (typeof DeviceMotionEvent.requestPermission == 'function')
     DeviceMotionEvent.requestPermission().then(permission => {
       if (permission == 'granted')
         window.addEventListener('devicemotion', handleMotion);
     });
   else window.addEventListener('devicemotion', handleMotion);
 }

 function resize() {
   graphics.resize();
 }

 onresize = () => { requestAnimationFrame(resize); };
 resize();

 startLevel();
