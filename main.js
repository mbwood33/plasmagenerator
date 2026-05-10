const vertexShaderSource = `
    attribute vec2 a_position;
    void main() {
        gl_Position = vec4(a_position, 0.0, 1.0);
    }
`;

const fragmentShaderSource = `
    precision highp float;
    
    uniform vec2 u_resolution;
    uniform float u_time;
    uniform float u_speed;
    uniform float u_scale;
    uniform vec2 u_mouse;
    
    uniform int u_pattern1;
    uniform int u_pattern2;
    uniform float u_pattern_blend;
    
    uniform vec3 u_pal_a;
    uniform vec3 u_pal_b;
    uniform vec3 u_pal_c;
    uniform vec3 u_pal_d;
    
    uniform vec3 u_ripple;

    float getPattern(int type, vec2 uv, vec2 m, float time) {
        float v = 0.0;
        vec2 c = uv;
        if (type == 0) {
            v += sin(c.x + time);
            v += sin((c.y + time) * 0.5);
            v += sin((c.x + c.y + time) * 0.5);
            c += vec2(sin(time * 0.5), cos(time * 0.3)) * 0.5;
            v += sin(length(c) * 3.0 + time);
        } else if (type == 1) {
            v += sin(c.x * 5.0 + time) * cos(c.y * 5.0 - time);
            v += sin(length(c - m) * 4.0 - time);
        } else if (type == 2) {
            float angle = atan(c.y, c.x);
            float radius = length(c);
            v += sin(radius * 10.0 - time * 2.0);
            v += cos(angle * 5.0 + time);
            v += sin(length(c - m) * 3.0);
        } else if (type == 3) {
            v += sin(c.x * 3.0 + sin(c.y * 3.0 + time));
            v += cos(c.y * 3.0 + cos(c.x * 3.0 - time));
            v += sin(length(c - m) * 2.0);
        }
        return v * 0.2 + 0.5;
    }

    void main() {
        vec2 uv = gl_FragCoord.xy / u_resolution.xy;
        uv = uv * 2.0 - 1.0;
        uv.x *= u_resolution.x / u_resolution.y;

        uv *= u_scale;

        vec2 m = u_mouse / u_resolution.xy * 2.0 - 1.0;
        m.x *= u_resolution.x / u_resolution.y;
        m *= u_scale;
        
        float time = u_time * u_speed;
        float distToMouse = length(uv - m);
        
        // Morph between two patterns
        float v1 = getPattern(u_pattern1, uv, m, time);
        float v2 = getPattern(u_pattern2, uv, m, time);
        float v = mix(v1, v2, u_pattern_blend);

        // Ripple injection
        vec2 r_pos = u_ripple.xy / u_resolution.xy * 2.0 - 1.0;
        r_pos.x *= u_resolution.x / u_resolution.y;
        r_pos *= u_scale;
        float r_dist = length(uv - r_pos);
        float r_time = u_ripple.z;
        if (r_time < 10.0) {
            // Decaying sine wave ripple
            float r_effect = sin(r_dist * 20.0 - r_time * 15.0) * exp(-r_dist * 3.0) * exp(-r_time * 2.0);
            v += r_effect;
        }

        // Palette mapping
        float t = v + (time * 0.1);
        vec3 col = u_pal_a + u_pal_b * cos( 6.28318*(u_pal_c*t+u_pal_d) );

        // Mouse glow
        float glow = 0.05 / max(distToMouse, 0.01);
        col += vec3(glow * 0.5, glow * 0.8, glow);

        gl_FragColor = vec4(col, 1.0);
    }
`;

function createShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}

function createProgram(gl, vertexShader, fragmentShader) {
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Program link error:', gl.getProgramInfoLog(program));
        gl.deleteProgram(program);
        return null;
    }
    return program;
}

const canvas = document.getElementById('glcanvas');
const gl = canvas.getContext('webgl');

if (!gl) {
    alert('WebGL not supported');
    throw new Error('WebGL not supported');
}

const vertexShader = createShader(gl, gl.VERTEX_SHADER, vertexShaderSource);
const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSource);
const program = createProgram(gl, vertexShader, fragmentShader);

const positionAttributeLocation = gl.getAttribLocation(program, "a_position");
const positionBuffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);

const positions = [
    -1, -1,
     1, -1,
    -1,  1,
    -1,  1,
     1, -1,
     1,  1,
];
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

// Uniform locations
const locs = {
    resolution: gl.getUniformLocation(program, "u_resolution"),
    time: gl.getUniformLocation(program, "u_time"),
    speed: gl.getUniformLocation(program, "u_speed"),
    scale: gl.getUniformLocation(program, "u_scale"),
    mouse: gl.getUniformLocation(program, "u_mouse"),
    pattern1: gl.getUniformLocation(program, "u_pattern1"),
    pattern2: gl.getUniformLocation(program, "u_pattern2"),
    patternBlend: gl.getUniformLocation(program, "u_pattern_blend"),
    palA: gl.getUniformLocation(program, "u_pal_a"),
    palB: gl.getUniformLocation(program, "u_pal_b"),
    palC: gl.getUniformLocation(program, "u_pal_c"),
    palD: gl.getUniformLocation(program, "u_pal_d"),
    ripple: gl.getUniformLocation(program, "u_ripple")
};

const PALETTES = [
    {a: [0.5,0.5,0.5], b: [0.5,0.5,0.5], c: [1.0,1.0,1.0], d: [0.0,0.33,0.67]},
    {a: [0.5,0.5,0.5], b: [0.5,0.5,0.5], c: [1.0,1.0,1.0], d: [0.0,0.10,0.20]},
    {a: [0.5,0.5,0.5], b: [0.5,0.5,0.5], c: [1.0,1.0,1.0], d: [0.30,0.20,0.20]},
    {a: [0.2,0.8,0.2], b: [0.2,0.8,0.2], c: [1.0,1.0,1.0], d: [0.0,0.20,0.40]},
    {a: [0.1,0.4,0.7], b: [0.2,0.3,0.8], c: [1.0,1.0,1.0], d: [0.0,0.30,0.60]} 
];

let state = {
    speed: 1.0,
    scale: 3.0,
    mouse: [window.innerWidth / 2, window.innerHeight / 2],
    
    paletteIndex: 0,
    targetPaletteIndex: 0,
    paletteBlend: 0.0,
    
    patternIndex: 0,
    targetPatternIndex: 0,
    patternBlend: 0.0,
    
    ripple: [0, 0, 100.0] // x, y, time
};

const NUM_PALETTES = PALETTES.length;
const NUM_PATTERNS = 4;

const ui = {
    speed: document.getElementById('speed-val'),
    scale: document.getElementById('scale-val'),
    palette: document.getElementById('palette-val'),
    pattern: document.getElementById('pattern-val')
};

function updateUI() {
    ui.speed.textContent = state.speed.toFixed(1);
    ui.scale.textContent = state.scale.toFixed(1);
    ui.palette.textContent = state.targetPaletteIndex;
    ui.pattern.textContent = state.targetPatternIndex;
}

function resizeCanvasToDisplaySize(canvas) {
    const displayWidth  = window.innerWidth;
    const displayHeight = window.innerHeight;
    if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
        canvas.width  = displayWidth;
        canvas.height = displayHeight;
    }
}

// Event Listeners
window.addEventListener('mousemove', (e) => {
    state.mouse[0] = e.clientX;
    state.mouse[1] = window.innerHeight - e.clientY;
    document.body.classList.remove('idle');
    clearTimeout(idleTimeout);
    idleTimeout = setTimeout(() => document.body.classList.add('idle'), 2000);
});

let idleTimeout = setTimeout(() => document.body.classList.add('idle'), 2000);

window.addEventListener('mousedown', (e) => {
    if (e.button === 0) { // Left click
        state.ripple[0] = e.clientX;
        state.ripple[1] = window.innerHeight - e.clientY;
        state.ripple[2] = 0.0; // Reset time to start ripple
    }
});

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        state.targetPaletteIndex = (state.targetPaletteIndex + 1) % NUM_PALETTES;
    } else if (e.code === 'KeyP') {
        state.targetPatternIndex = (state.targetPatternIndex + 1) % NUM_PATTERNS;
    } else if (e.key === 'ArrowUp') {
        state.speed += 0.2;
    } else if (e.key === 'ArrowDown') {
        state.speed = Math.max(0.0, state.speed - 0.2);
    } else if (e.key === 'ArrowLeft') {
        state.scale = Math.max(0.5, state.scale - 0.5);
    } else if (e.key === 'ArrowRight') {
        state.scale += 0.5;
    }
    updateUI();
});

let lastTime = 0;

function render(timeMs) {
    const time = timeMs * 0.001;
    const dt = time - lastTime;
    lastTime = time;

    // Advance ripple time
    if (state.ripple[2] < 100.0) {
        state.ripple[2] += dt;
    }

    // Blend Palette
    if (state.paletteIndex !== state.targetPaletteIndex) {
        state.paletteBlend += dt * 1.5; // Fades over ~0.66s
        if (state.paletteBlend >= 1.0) {
            state.paletteIndex = state.targetPaletteIndex;
            state.paletteBlend = 0.0;
        }
    }

    // Blend Pattern
    if (state.patternIndex !== state.targetPatternIndex) {
        state.patternBlend += dt * 1.5; // Fades over ~0.66s
        if (state.patternBlend >= 1.0) {
            state.patternIndex = state.targetPatternIndex;
            state.patternBlend = 0.0;
        }
    }

    resizeCanvasToDisplaySize(canvas);

    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(program);

    gl.enableVertexAttribArray(positionAttributeLocation);
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.vertexAttribPointer(positionAttributeLocation, 2, gl.FLOAT, false, 0, 0);

    gl.uniform2f(locs.resolution, gl.canvas.width, gl.canvas.height);
    gl.uniform1f(locs.time, time);
    gl.uniform1f(locs.speed, state.speed);
    gl.uniform1f(locs.scale, state.scale);
    gl.uniform2f(locs.mouse, state.mouse[0], state.mouse[1]);
    
    // Pattern uniforms
    gl.uniform1i(locs.pattern1, state.patternIndex);
    gl.uniform1i(locs.pattern2, state.targetPatternIndex);
    gl.uniform1f(locs.patternBlend, state.patternBlend);
    
    // Palette uniforms (Interpolate a,b,c,d vectors)
    let curPal = PALETTES[state.paletteIndex];
    let nextPal = PALETTES[state.targetPaletteIndex];
    let pb = state.paletteBlend;
    
    // Manual vec3 interpolation
    let palA = [0,0,0], palB = [0,0,0], palC = [0,0,0], palD = [0,0,0];
    for(let i=0; i<3; i++) {
        palA[i] = curPal.a[i] * (1-pb) + nextPal.a[i] * pb;
        palB[i] = curPal.b[i] * (1-pb) + nextPal.b[i] * pb;
        palC[i] = curPal.c[i] * (1-pb) + nextPal.c[i] * pb;
        palD[i] = curPal.d[i] * (1-pb) + nextPal.d[i] * pb;
    }

    gl.uniform3fv(locs.palA, palA);
    gl.uniform3fv(locs.palB, palB);
    gl.uniform3fv(locs.palC, palC);
    gl.uniform3fv(locs.palD, palD);

    // Ripple uniform
    gl.uniform3f(locs.ripple, state.ripple[0], state.ripple[1], state.ripple[2]);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    requestAnimationFrame(render);
}

requestAnimationFrame(render);
