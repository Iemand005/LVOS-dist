const shaderSource=`
struct Particle {
    pos: vec2<f32>,
    vel: vec2<f32>,
}

struct MouseState {
    pos: vec2<f32>,
    vel: vec2<f32>,
    radius: f32,
    is_active: u32,
}

struct SimParams {
    deltaTime: f32,
    externalForceX: f32,
    externalForceY: f32,
    _pad: f32,
}

@group(0) @binding(0) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(1) var<storage, read> mouseState: MouseState;
@group(0) @binding(2) var<uniform> simParams: SimParams;

// --- COMPUTE SHADER (Simulatie) ---
@compute @workgroup_size(64)
fn computeMain(@builtin(global_invocation_id) id: vec3<u32>) {
    let index = id.x;
    let num_particles = arrayLength(&particles);
    if (index >= num_particles) { return; }

    var p = particles[index];

    // --- VLOEISTOF INSTELLINGEN ---
    let dt = max(simParams.deltaTime, 0.0001);
    let dtScale = dt * 60.0;
    let externalForce = vec2<f32>(simParams.externalForceX, simParams.externalForceY);
    let interaction_radius = 0.06;
    let repel_strength = 0.0003;
    let gravity = 0.0022;
    let damping = 0.95;

    var pressure_force = vec2<f32>(0.0, 0.0);

    // --- LUS DOOR ALLE DEELTJES (Interactie) ---
    for (var i = 0u; i < num_particles; i = i + 1u) {
        if (i == index) { continue; }

        let other = particles[i];
        let dir = p.pos - other.pos;
        let dist = length(dir);

        if (dist < interaction_radius && dist > 0.0001) {
            let overlap = interaction_radius - dist;
            let force = (overlap / interaction_radius) * repel_strength * dtScale;
            pressure_force += normalize(dir) * force;
        }
    }

    // --- MOUSE INTERACTION ---
    let to_mouse = p.pos - mouseState.pos;
    let mouse_dist = length(to_mouse);
    if (mouse_dist < mouseState.radius && mouse_dist > 0.0001) {
        let influence = 1.0 - (mouse_dist / mouseState.radius);
        let mouse_force = normalize(to_mouse) * influence * 0.0035 * dtScale;

        if (mouseState.is_active != 0u) {
            p.vel -= mouse_force;
            p.vel += mouseState.vel * 0.003;
        } else {
            p.vel += mouse_force;
        }
    }

    // --- KRACHTEN TOEPASSEN & INTEGRATIE ---
    p.vel += pressure_force;
    p.vel += externalForce;
    p.vel.y -= gravity * dtScale;
    p.vel *= damping;

    // Update de positie
    p.pos += p.vel * dtScale;

    // --- BOTSER DETECTIE (Grenzen van het scherm) ---
    let bound = 0.95;
    if (p.pos.x < -bound) { p.pos.x = -bound; p.vel.x *= -0.5; }
    if (p.pos.x >  bound) { p.pos.x =  bound; p.vel.x *= -0.5; }
    if (p.pos.y < -bound) { p.pos.y = -bound; p.vel.y *= -0.5; }
    if (p.pos.y >  bound) { p.pos.y =  bound; p.vel.y *= -0.5; }

    // Sla de bijgewerkte data op in de GPU buffer
    particles[index] = p;
}

// --- RENDER SHADER (Visualisatie) ---
struct VertexOutput {
    @builtin(position) position: vec4<f32>,
}

@vertex
fn vertexMain(@location(0) pos: vec2<f32>) -> VertexOutput {
    var output: VertexOutput;
    output.position = vec4<f32>(pos, 0.0, 1.0);
    return output;
}

@fragment
fn fragmentMain() -> @location(0) vec4<f32> {
    return vec4<f32>(1.0, 0.0, 0.0, 1.0);
}
`;class FluidSimulator{constructor(e){if(this.canvas=e,this.device=null,this.context=e.getContext("webgpu"),!this.context)throw new Error("Failed to initialize the canvas webgpu context.");this.format="",this.numParticles=0,this.mouseState={x:0,y:0,vx:0,vy:0,radius:.18,isActive:0},this.pointerActive=!1,this.externalForce={x:0,y:0},this.lastFrameTime=performance.now(),this.pendingResize=null,this.resizeFrameRequested=!1,this.needsClear=!0,this.contextConfigured=!1,this.resizeDebounceHandle=null,this.isResizing=!1,this.resizeObserver=new ResizeObserver(()=>this.resizeCanvas()),this.resizeObserver.observe(this.canvas),this.canvas.addEventListener("pointermove",t=>this.handlePointerMove(t)),this.canvas.addEventListener("pointerdown",t=>this.handlePointerDown(t)),this.canvas.addEventListener("pointerup",()=>this.handlePointerUp()),this.canvas.addEventListener("pointerleave",()=>this.handlePointerUp()),this.canvas.addEventListener("pointercancel",()=>this.handlePointerUp()),window.addEventListener("message",t=>this.handleWindowMessage(t))}async initGPU(){if(!navigator.gpu)throw new Error("WebGPU is not supported by your current browser engine.");const e=await navigator.gpu.requestAdapter();return this.device=await e.requestDevice(),this.format=navigator.gpu.getPreferredCanvasFormat(),this.resizeCanvas(),console.log("WebGPU initialization complete! Context bound successfully."),!0}resizeCanvas(){if(!this.device||!this.context)return;const e=Math.max(1,Math.floor(this.canvas.clientWidth)),t=Math.max(1,Math.floor(this.canvas.clientHeight)),i=this.canvas.width!==e||this.canvas.height!==t;if(!this.contextConfigured){i&&(this.canvas.width=e,this.canvas.height=t),this.context.configure({device:this.device,format:this.format,alphaMode:"premultiplied"}),this.contextConfigured=!0,this.needsClear=!0;return}i&&(this.pendingResize={width:e,height:t},this.isResizing=!0,this.resizeDebounceHandle&&clearTimeout(this.resizeDebounceHandle),this.resizeDebounceHandle=setTimeout(()=>{if(this.resizeDebounceHandle=null,!this.pendingResize)return;const s=this.pendingResize;this.pendingResize=null,(this.canvas.width!==s.width||this.canvas.height!==s.height)&&(this.canvas.width=s.width,this.canvas.height=s.height),this.context.configure({device:this.device,format:this.format,alphaMode:"premultiplied"}),this.needsClear=!0,this.isResizing=!1},80))}initBuffers(e=1e4){this.numParticles=e;const t=new Float32Array(e*4);for(let i=0;i<e;i++)t[i*4+0]=Math.random()*2-1,t[i*4+1]=Math.random()*2-1,t[i*4+2]=(Math.random()-.5)*.1,t[i*4+3]=(Math.random()-.5)*.1;this.particleBuffer=this.device.createBuffer({label:"Particle Buffer",size:t.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST,mappedAtCreation:!0}),new Float32Array(this.particleBuffer.getMappedRange()).set(t),this.particleBuffer.unmap(),this.mouseBuffer=this.device.createBuffer({label:"Mouse State Buffer",size:32,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST}),this.simParamsBuffer=this.device.createBuffer({label:"Simulation Parameters Buffer",size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.updateMouseBuffer(),this.updateSimParamsBuffer(1/60)}initPipelines(){const e=this.device.createShaderModule({code:shaderSource});this.computePipeline=this.device.createComputePipeline({label:"Simulation Pipeline",layout:"auto",compute:{module:e,entryPoint:"computeMain"}}),this.computeBindGroup=this.device.createBindGroup({layout:this.computePipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:this.particleBuffer}},{binding:1,resource:{buffer:this.mouseBuffer}},{binding:2,resource:{buffer:this.simParamsBuffer}}]}),this.renderPipeline=this.device.createRenderPipeline({label:"Renderer Pipeline",layout:"auto",vertex:{module:e,entryPoint:"vertexMain",buffers:[{arrayStride:16,attributes:[{shaderLocation:0,offset:0,format:"float32x2"}]}]},fragment:{module:e,entryPoint:"fragmentMain",targets:[{format:this.format}]},primitive:{topology:"point-list"}})}handleWindowMessage(e){try{const t=typeof e.data=="string"?JSON.parse(e.data):e.data,i=t&&typeof t=="object"?t.data:null,s=i&&typeof i=="object"&&"difference"in i?i.difference:i;if(s&&typeof s.x=="number"&&typeof s.y=="number"){this.externalForce.x=s.x*9e-4,this.externalForce.y=-s.y*9e-4,this.updateSimParamsBuffer(1/60);return}}catch{}this.externalForce.x=0,this.externalForce.y=0}getNormalizedMousePosition(e){const t=this.canvas.getBoundingClientRect(),i=(e.clientX-t.left)/t.width*2-1,s=1-(e.clientY-t.top)/t.height*2;return{x:i,y:s}}handlePointerMove(e){const t=this.getNormalizedMousePosition(e);this.mouseState.vx=(t.x-this.mouseState.x)*.5,this.mouseState.vy=(t.y-this.mouseState.y)*.5,this.mouseState.x=t.x,this.mouseState.y=t.y,this.mouseState.isActive=this.pointerActive?1:0,this.updateMouseBuffer()}handlePointerDown(e){this.canvas.setPointerCapture(e.pointerId);const t=this.getNormalizedMousePosition(e);this.pointerActive=!0,this.mouseState.x=t.x,this.mouseState.y=t.y,this.mouseState.vx=0,this.mouseState.vy=0,this.mouseState.isActive=1,this.updateMouseBuffer()}handlePointerUp(){this.pointerActive=!1,this.mouseState.isActive=0,this.mouseState.vx=0,this.mouseState.vy=0,this.updateMouseBuffer()}updateMouseBuffer(){if(!this.mouseBuffer)return;const e=new Float32Array(8);e[0]=this.mouseState.x,e[1]=this.mouseState.y,e[2]=this.mouseState.vx,e[3]=this.mouseState.vy,e[4]=this.mouseState.radius,e[5]=this.mouseState.isActive,e[6]=0,e[7]=0,this.device.queue.writeBuffer(this.mouseBuffer,0,e)}updateSimParamsBuffer(e){if(!this.simParamsBuffer)return;const t=new Float32Array(4);t[0]=e,t[1]=this.externalForce.x,t[2]=this.externalForce.y,t[3]=0,this.device.queue.writeBuffer(this.simParamsBuffer,0,t)}frame(){if(!this.contextConfigured||!this.device||!this.computePipeline||!this.renderPipeline||!this.particleBuffer){requestAnimationFrame(()=>this.frame());return}const e=performance.now(),t=Math.min(.033,Math.max(.001,(e-this.lastFrameTime)/1e3));this.lastFrameTime=e;const i=.3;this.externalForce.x*=i,this.externalForce.y*=i,this.updateMouseBuffer(),this.updateSimParamsBuffer(t);const s=this.device.createCommandEncoder(),r=s.beginComputePass();r.setPipeline(this.computePipeline),r.setBindGroup(0,this.computeBindGroup);const o=Math.ceil(this.numParticles/64);r.dispatchWorkgroups(o),r.end();const a=s.beginRenderPass({colorAttachments:[{view:this.context.getCurrentTexture().createView(),clearValue:{r:.05,g:.05,b:.08,a:0},loadOp:this.needsClear&&!this.isResizing?"clear":"load",storeOp:"store"}]});a.setPipeline(this.renderPipeline),a.setVertexBuffer(0,this.particleBuffer),a.draw(this.numParticles),a.end(),this.needsClear=!1,this.device.queue.submit([s.finish()]),requestAnimationFrame(()=>this.frame())}}const canvas=document.getElementById("canvas"),fluidSimulation=new FluidSimulator(canvas);fluidSimulation.initGPU().then(()=>{fluidSimulation.initBuffers(),fluidSimulation.initPipelines(),fluidSimulation.frame()}),window.oncontextmenu=n=>n.preventDefault();
