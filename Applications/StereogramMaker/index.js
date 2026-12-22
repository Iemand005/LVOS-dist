const vertShader=`
attribute vec3 position;
varying vec2 vUv;

void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position, 1.0);
}
`,fragShader=`
precision highp float;
uniform vec2 iResolution;
uniform sampler2D patternTexture;
uniform sampler2D depthBuffer;
uniform sampler2D depthImage;
uniform float usePatternTexture;
uniform float useDepthImage;
uniform float frameSeed;
varying vec2 vUv;

float random(vec2 st) {
    // Hash-based random with fewer visible bands than sin(dot()) noise.
    vec3 p3 = fract(vec3(st.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

void main() {
    float numTiles = 6.0;
    float maxDepthShift = 25.0; 
    float tileWidth = iResolution.x / numTiles;
    
    float x = gl_FragCoord.x;
    float y = gl_FragCoord.y;

    // 1. The Stereogram Chain
    for (int i = 0; i < 30; i++) {
        if (x < tileWidth) break;
        
        // Sample depth at the current tracing point
        float d = useDepthImage > 0.5
            ? texture2D(depthImage, vec2(x, y) / iResolution.xy).r
            : texture2D(depthBuffer, vec2(x, y) / iResolution.xy).r;
        
        // The jump
        x -= (tileWidth - d * maxDepthShift);
    }
    
    // 2. Normalize x to the [0, 1] range of the first tile
    float relativeX = x / tileWidth;
    vec2 patternUV = vec2(relativeX, y / iResolution.y);

    // 3. Create the "Noisy Anchor Bar"
    // We use a fixed seed based on 'y' and a tiny 'x' range 
    // so the noise is identical in every repetition's anchor.
    bool isAnchorZone = relativeX < 0.05; 
    float anchorNoise = random(vec2(0.5, floor(y))); // floor(y) makes it blocky noise

    if (isAnchorZone && false) {
        float brightness = (anchorNoise > 0.8) ? 1.0 : 0.0;
        gl_FragColor = vec4(vec3(brightness), 1.0);
    } else {
        if (usePatternTexture > 0.5) {
            gl_FragColor = texture2D(patternTexture, patternUV);
        } else {
            vec2 cell = floor(patternUV * vec2(256.0, 128.0));
            float noise = random(cell + frameSeed * vec2(17.0, 31.0));
            gl_FragColor = vec4(vec3(noise), 1.0);
        }
    }
}
`;let uploadDepthFrame=null;const stereogramState={patternSource:"texture",depthSource:"image"};function init(){const c=document.getElementById("autostereogram");if(!(c instanceof HTMLCanvasElement))return;const t=c.getContext("webgl");if(!t)return;const F=document.getElementById("pattern-image"),r=document.getElementById("depth-image"),e=document.getElementById("pattern-source"),f=document.getElementById("depth-source");function R(a,E){if(!t)throw new Error("No GL");const i=t.createShader(a);if(!i)throw new Error("No shader");if(t.shaderSource(i,E),t.compileShader(i),!t.getShaderParameter(i,t.COMPILE_STATUS)){const u=t.getShaderInfoLog(i);throw console.error(u),alert("Shader Error: "+u),new Error(u||"Unknown error")}return i}const n=t.createProgram();t.attachShader(n,R(t.VERTEX_SHADER,vertShader)),t.attachShader(n,R(t.FRAGMENT_SHADER,fragShader)),t.linkProgram(n),t.useProgram(n);const A=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,A),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),t.STATIC_DRAW);const U=t.getAttribLocation(n,"position");t.enableVertexAttribArray(U),t.vertexAttribPointer(U,2,t.FLOAT,!1,0,0);const p=t.getUniformLocation(n,"iResolution");t.uniform2f(p,c.width,c.height);const h=t.getUniformLocation(n,"frameSeed"),g=t.getUniformLocation(n,"usePatternTexture"),_=t.getUniformLocation(n,"useDepthImage");let v=null,T=null,o=null,s=0;function l(a){const E=t.createTexture();if(!E)throw new Error("Unable to create texture");return t.activeTexture(t.TEXTURE0+a),t.bindTexture(t.TEXTURE_2D,E),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),E}function m(a,E,i){if(!(a instanceof HTMLImageElement))return null;const u=E||l(i),d=function(){t.activeTexture(t.TEXTURE0+i),t.bindTexture(t.TEXTURE_2D,u),t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,!0),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,t.RGBA,t.UNSIGNED_BYTE,a),L()};return a.complete&&a.naturalWidth>0?d():a.addEventListener("load",d,{once:!0}),u}function x(){return o||(o=l(1),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,c.width,c.height,0,t.RGBA,t.UNSIGNED_BYTE,null),o)}uploadDepthFrame=function(a,E,i){x();const u=new Uint8Array(a.length),d=E*4;for(let D=0;D<i;D++){const B=D*d,b=(i-1-D)*d;u.set(a.subarray(B,B+d),b)}t.activeTexture(t.TEXTURE1),t.bindTexture(t.TEXTURE_2D,o),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,E,i,0,t.RGBA,t.UNSIGNED_BYTE,u),L()};function S(a,E){return m(a,null,E)}t.uniform1i(t.getUniformLocation(n,"patternTexture"),0),t.uniform1i(t.getUniformLocation(n,"depthBuffer"),1),t.uniform1i(t.getUniformLocation(n,"depthImage"),2),stereogramState.patternSource=e instanceof HTMLSelectElement&&e.value==="generated"?"generated":"texture",stereogramState.depthSource=f instanceof HTMLSelectElement&&f.value==="generated"?"generated":"image",t.uniform1f(g,stereogramState.patternSource==="texture"?1:0),t.uniform1f(_,stereogramState.depthSource==="image"?1:0),v=S(F,0),T=S(r,2),x();function P(){stereogramState.patternSource=e instanceof HTMLSelectElement&&e.value==="generated"?"generated":"texture",stereogramState.depthSource=f instanceof HTMLSelectElement&&f.value==="generated"?"generated":"image",t.uniform1f(g,stereogramState.patternSource==="texture"?1:0),t.uniform1f(_,stereogramState.depthSource==="image"?1:0),L()}e instanceof HTMLSelectElement&&e.addEventListener("change",P),f instanceof HTMLSelectElement&&f.addEventListener("change",P);function L(){t&&(s+=1,t.uniform1f(h,s),t.clear(t.COLOR_BUFFER_BIT),t.drawArrays(t.TRIANGLES,0,6))}P()}init();const canvas=document.getElementById("canvas");if(canvas instanceof HTMLCanvasElement){let c=function(T,o){const s=e.createFramebuffer(),l=e.createTexture(),m=e.createTexture();if(!s||!l||!m)throw new Error("Unable to create render target");e.bindTexture(e.TEXTURE_2D,l),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,T,o,0,e.RGBA,e.UNSIGNED_BYTE,null),e.bindTexture(e.TEXTURE_2D,m),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texImage2D(e.TEXTURE_2D,0,e.DEPTH_COMPONENT,T,o,0,e.DEPTH_COMPONENT,e.UNSIGNED_INT,null),e.bindFramebuffer(e.FRAMEBUFFER,s),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,l,0),e.framebufferTexture2D(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.TEXTURE_2D,m,0);const x=e.checkFramebufferStatus(e.FRAMEBUFFER);if(e.bindFramebuffer(e.FRAMEBUFFER,null),x!==e.FRAMEBUFFER_COMPLETE)throw new Error("Framebuffer is incomplete: "+x);return{framebuffer:s,colorTexture:l,depthTexture:m,width:T,height:o}};var createRenderTarget=c;const t="attribute vec4 aVertexPosition; attribute vec4 aVertexColor; uniform mat4 uModelViewMatrix; uniform mat4 uProjectionMatrix; varying highp float vDepth; void main() { vec4 mvPosition = uModelViewMatrix * aVertexPosition; vDepth = -mvPosition.z; gl_Position = uProjectionMatrix * mvPosition; }",F=`
    precision mediump float;
    varying highp float vDepth;
    void main() {
        // Pure grayscale depth gradient, flipped so the foreground is white.
        float depth = 1.0 - smoothstep(2.0, 7.0, vDepth);
        gl_FragColor = vec4(vec3(depth), 1.0);
    }
`,r=new Graphics3D(canvas),e=r.gl;r.setClearColor(0,0,0,1),e.getExtension("WEBGL_depth_texture")||console.warn("WEBGL_depth_texture is not available; framebuffer depth output may be limited."),r.clear(),r.loadShaders(t,F);const f={program:r.shaderProgram,attribLocations:{vertexPosition:e.getAttribLocation(r.shaderProgram,"aVertexPosition"),vertexColor:e.getAttribLocation(r.shaderProgram,"aVertexColor")},uniformLocations:{projectionMatrix:e.getUniformLocation(r.shaderProgram,"uProjectionMatrix"),modelViewMatrix:e.getUniformLocation(r.shaderProgram,"uModelViewMatrix")}},R=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,R);const n=[-1,-1,1,1,-1,1,1,1,1,-1,1,1,-1,-1,-1,-1,1,-1,1,1,-1,1,-1,-1,-1,1,-1,-1,1,1,1,1,1,1,1,-1,-1,-1,-1,1,-1,-1,1,-1,1,-1,-1,1,1,-1,-1,1,1,-1,1,1,1,1,-1,1,-1,-1,-1,-1,-1,1,-1,1,1,-1,1,-1];e.bufferData(e.ARRAY_BUFFER,new Float32Array(n),e.STATIC_DRAW);const A=e.createBuffer();e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,A);const U=[0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,8,10,11,12,13,14,12,14,15,16,17,18,16,18,19,20,21,22,20,22,23],p=[[1,1,1,1],[1,0,0,1],[0,1,0,1],[0,0,1,1],[1,1,0,1],[1,0,1,1]];let h=[];for(let T in p){const o=p[T];h=h.concat(o,o,o,o)}const g=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,g),e.bufferData(e.ARRAY_BUFFER,new Float32Array(h),e.STATIC_DRAW);const _={position:R,indices:A,color:g};e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,_.indices),e.bufferData(e.ELEMENT_ARRAY_BUFFER,new Uint16Array(U),e.STATIC_DRAW),r.buffers=_;const v=canvas.getBoundingClientRect();r.resize(v.width,v.height),r.setRenderTarget(c(canvas.width,canvas.height)),r.startRendering(),console.log(r),window.onresize=function(T){const o=canvas.getBoundingClientRect();r.resize(o.width,o.height),r.setRenderTarget(c(canvas.width,canvas.height))}}
