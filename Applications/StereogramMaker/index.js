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
`;let uploadDepthFrame=null;const stereogramState={patternSource:"texture",depthSource:"image"};function init(){const f=document.getElementById("autostereogram");if(!(f instanceof HTMLCanvasElement))return;const e=f.getContext("webgl");if(!e)return;const r=document.getElementById("pattern-image"),t=document.getElementById("depth-image"),T=document.getElementById("pattern-source"),s=document.getElementById("depth-source");function v(a,u){if(!e)throw new Error("No GL");const i=e.createShader(a);if(!i)throw new Error("No shader");if(e.shaderSource(i,u),e.compileShader(i),!e.getShaderParameter(i,e.COMPILE_STATUS)){const E=e.getShaderInfoLog(i);throw console.error(E),alert("Shader Error: "+E),new Error(E||"Unknown error")}return i}const o=e.createProgram();e.attachShader(o,v(e.VERTEX_SHADER,vertShader)),e.attachShader(o,v(e.FRAGMENT_SHADER,fragShader)),e.linkProgram(o),e.useProgram(o);const S=e.createBuffer();e.bindBuffer(e.ARRAY_BUFFER,S),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),e.STATIC_DRAW);const h=e.getAttribLocation(o,"position");e.enableVertexAttribArray(h),e.vertexAttribPointer(h,2,e.FLOAT,!1,0,0);const F=e.getUniformLocation(o,"iResolution");e.uniform2f(F,f.width,f.height);const p=e.getUniformLocation(o,"frameSeed"),d=e.getUniformLocation(o,"usePatternTexture"),_=e.getUniformLocation(o,"useDepthImage");let A=null,U=null,c=null,n=0;function m(a){const u=e.createTexture();if(!u)throw new Error("Unable to create texture");return e.activeTexture(e.TEXTURE0+a),e.bindTexture(e.TEXTURE_2D,u),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),u}function R(a,u,i){if(!(a instanceof HTMLImageElement))return null;const E=u||m(i),g=function(){e.activeTexture(e.TEXTURE0+i),e.bindTexture(e.TEXTURE_2D,E),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,a),P()};return a.complete&&a.naturalWidth>0?g():a.addEventListener("load",g,{once:!0}),E}function l(){return c||(c=m(1),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,f.width,f.height,0,e.RGBA,e.UNSIGNED_BYTE,null),c)}uploadDepthFrame=function(a,u,i){l();const E=new Uint8Array(a.length),g=u*4;for(let D=0;D<i;D++){const B=D*g,b=(i-1-D)*g;E.set(a.subarray(B,B+g),b)}e.activeTexture(e.TEXTURE1),e.bindTexture(e.TEXTURE_2D,c),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,u,i,0,e.RGBA,e.UNSIGNED_BYTE,E),P()};function x(a,u){return R(a,null,u)}e.uniform1i(e.getUniformLocation(o,"patternTexture"),0),e.uniform1i(e.getUniformLocation(o,"depthBuffer"),1),e.uniform1i(e.getUniformLocation(o,"depthImage"),2),stereogramState.patternSource=T instanceof HTMLSelectElement&&T.value==="generated"?"generated":"texture",stereogramState.depthSource=s instanceof HTMLSelectElement&&s.value==="generated"?"generated":"image",e.uniform1f(d,stereogramState.patternSource==="texture"?1:0),e.uniform1f(_,stereogramState.depthSource==="image"?1:0),A=x(r,0),U=x(t,2),l();function L(){stereogramState.patternSource=T instanceof HTMLSelectElement&&T.value==="generated"?"generated":"texture",stereogramState.depthSource=s instanceof HTMLSelectElement&&s.value==="generated"?"generated":"image",e.uniform1f(d,stereogramState.patternSource==="texture"?1:0),e.uniform1f(_,stereogramState.depthSource==="image"?1:0),P()}T instanceof HTMLSelectElement&&T.addEventListener("change",L),s instanceof HTMLSelectElement&&s.addEventListener("change",L);function P(){e&&(n+=1,e.uniform1f(p,n),e.clear(e.COLOR_BUFFER_BIT),e.drawArrays(e.TRIANGLES,0,6))}L()}init();const canvas=document.getElementById("canvas");if(canvas instanceof HTMLCanvasElement){let s=function(c,n){const m=t.createFramebuffer(),R=t.createTexture(),l=t.createTexture();if(!m||!R||!l)throw new Error("Unable to create render target");t.bindTexture(t.TEXTURE_2D,R),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,c,n,0,t.RGBA,t.UNSIGNED_BYTE,null),t.bindTexture(t.TEXTURE_2D,l),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texImage2D(t.TEXTURE_2D,0,t.DEPTH_COMPONENT,c,n,0,t.DEPTH_COMPONENT,t.UNSIGNED_INT,null),t.bindFramebuffer(t.FRAMEBUFFER,m),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,R,0),t.framebufferTexture2D(t.FRAMEBUFFER,t.DEPTH_ATTACHMENT,t.TEXTURE_2D,l,0);const x=t.checkFramebufferStatus(t.FRAMEBUFFER);if(t.bindFramebuffer(t.FRAMEBUFFER,null),x!==t.FRAMEBUFFER_COMPLETE)throw new Error("Framebuffer is incomplete: "+x);return{framebuffer:m,colorTexture:R,depthTexture:l,width:c,height:n}};var createRenderTarget=s;const f="attribute vec4 aVertexPosition; attribute vec4 aVertexColor; uniform mat4 uModelViewMatrix; uniform mat4 uProjectionMatrix; varying highp float vDepth; void main() { vec4 mvPosition = uModelViewMatrix * aVertexPosition; vDepth = -mvPosition.z; gl_Position = uProjectionMatrix * mvPosition; }",e=`
    precision mediump float;
    varying highp float vDepth;
    void main() {
        // Pure grayscale depth gradient, flipped so the foreground is white.
        float depth = 1.0 - smoothstep(2.0, 7.0, vDepth);
        gl_FragColor = vec4(vec3(depth), 1.0);
    }
`,r=new Graphics3D(canvas),t=r.gl;r.setClearColor(0,0,0,1),t.getExtension("WEBGL_depth_texture")||console.warn("WEBGL_depth_texture is not available; framebuffer depth output may be limited."),r.clear(),r.loadShaders(f,e);const v={program:r.shaderProgram,attribLocations:{vertexPosition:t.getAttribLocation(r.shaderProgram,"aVertexPosition"),vertexColor:t.getAttribLocation(r.shaderProgram,"aVertexColor")},uniformLocations:{projectionMatrix:t.getUniformLocation(r.shaderProgram,"uProjectionMatrix"),modelViewMatrix:t.getUniformLocation(r.shaderProgram,"uModelViewMatrix")}},o=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,o);const S=[-1,-1,1,1,-1,1,1,1,1,-1,1,1,-1,-1,-1,-1,1,-1,1,1,-1,1,-1,-1,-1,1,-1,-1,1,1,1,1,1,1,1,-1,-1,-1,-1,1,-1,-1,1,-1,1,-1,-1,1,1,-1,-1,1,1,-1,1,1,1,1,-1,1,-1,-1,-1,-1,-1,1,-1,1,1,-1,1,-1];t.bufferData(t.ARRAY_BUFFER,new Float32Array(S),t.STATIC_DRAW);const h=t.createBuffer();t.bindBuffer(t.ELEMENT_ARRAY_BUFFER,h);const F=[0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,8,10,11,12,13,14,12,14,15,16,17,18,16,18,19,20,21,22,20,22,23],p=[[1,1,1,1],[1,0,0,1],[0,1,0,1],[0,0,1,1],[1,1,0,1],[1,0,1,1]];let d=[];for(let c in p){const n=p[c];d=d.concat(n,n,n,n)}const _=t.createBuffer();t.bindBuffer(t.ARRAY_BUFFER,_),t.bufferData(t.ARRAY_BUFFER,new Float32Array(d),t.STATIC_DRAW);const A={position:o,indices:h,color:_};t.bindBuffer(t.ELEMENT_ARRAY_BUFFER,A.indices),t.bufferData(t.ELEMENT_ARRAY_BUFFER,new Uint16Array(F),t.STATIC_DRAW),r.buffers=A;const U=canvas.getBoundingClientRect();r.resize(U.width,U.height),r.setRenderTarget(s(canvas.width,canvas.height)),r.startRendering(),console.log(r),window.onresize=function(c){const n=canvas.getBoundingClientRect();r.resize(n.width,n.height),r.setRenderTarget(s(canvas.width,canvas.height))}}
