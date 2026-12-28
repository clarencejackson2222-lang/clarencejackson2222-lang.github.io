(function () {
  const canvases = document.querySelectorAll("[data-model='sculpture']");

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  function multiply(a, b) {
    const out = new Array(16).fill(0);
    for (let column = 0; column < 4; column++) {
      for (let row = 0; row < 4; row++) {
        for (let k = 0; k < 4; k++) {
          out[column * 4 + row] += a[k * 4 + row] * b[column * 4 + k];
        }
      }
    }
    return out;
  }

  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, (2 * far * near) * nf, 0];
  }

  function rotationX(angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1];
  }

  function rotationY(angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1];
  }

  function setupCanvas(canvas) {
    const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
    if (!gl) return;

    const vertexSource = `
      attribute vec3 aPosition;
      attribute vec3 aNormal;
      uniform mat4 uMatrix;
      varying vec3 vNormal;
      varying vec3 vPosition;
      void main() {
        vNormal = normalize(aNormal);
        vPosition = aPosition;
        gl_Position = uMatrix * vec4(aPosition, 1.0);
      }
    `;
    const fragmentSource = `
      precision mediump float;
      varying vec3 vNormal;
      varying vec3 vPosition;
      void main() {
        vec3 normal = normalize(vNormal);
        vec3 viewDirection = normalize(vec3(0.0, 0.0, 1.0));

        vec3 keyDirection = normalize(vec3(-0.65, 0.75, 0.85));
        vec3 fillDirection = normalize(vec3(0.75, 0.15, 0.55));
        vec3 rimDirection = normalize(vec3(0.15, -0.25, -1.0));

        float key = max(dot(normal, keyDirection), 0.0);
        float fill = max(dot(normal, fillDirection), 0.0);
        float rim = pow(max(dot(normal, rimDirection), 0.0), 3.0);
        float facing = max(dot(normal, viewDirection), 0.0);
        float specular = pow(max(dot(normalize(keyDirection + viewDirection), normal), 0.0), 28.0);

        vec3 base = vec3(0.604, 0.239, 0.137);
        vec3 warmKey = vec3(1.0, 0.86, 0.72);
        vec3 coolFill = vec3(0.64, 0.76, 0.82);
        vec3 warmRim = vec3(1.0, 0.58, 0.38);
        vec3 color = base * (0.16 + key * 0.62 + fill * 0.24);
        color *= mix(vec3(0.84), warmKey, key * 0.48);
        color += coolFill * fill * 0.10;
        color += warmRim * rim * 0.52;
        color += warmKey * specular * 0.30;
        color *= 0.92 + facing * 0.08;
        gl_FragColor = vec4(color, 1.0);
      }
    `;

    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    gl.useProgram(program);

    const segments = 96;
    const sides = 18;
    const positions = [];
    const normals = [];
    const indices = [];

    for (let i = 0; i <= segments; i++) {
      const u = i / segments * Math.PI * 2;
      for (let j = 0; j <= sides; j++) {
        const v = j / sides * Math.PI * 2;
        const major = 1.12 + 0.12 * Math.sin(u * 3);
        const minor = 0.34 + 0.055 * Math.cos(u * 3);
        const x = (major + minor * Math.cos(v)) * Math.cos(u);
        const y = (major + minor * Math.cos(v)) * Math.sin(u);
        const z = minor * Math.sin(v) + 0.18 * Math.sin(u * 2);
        positions.push(x, y, z);

        const nx = Math.cos(v) * Math.cos(u);
        const ny = Math.cos(v) * Math.sin(u);
        const nz = Math.sin(v);
        normals.push(nx, ny, nz);
      }
    }

    const row = sides + 1;
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < sides; j++) {
        const a = i * row + j;
        const b = (i + 1) * row + j;
        const c = (i + 1) * row + j + 1;
        const d = i * row + j + 1;
        indices.push(a, b, d, b, c, d);
      }
    }

    function buffer(target, data, usage) {
      const b = gl.createBuffer();
      gl.bindBuffer(target, b);
      gl.bufferData(target, data, usage);
      return b;
    }

    buffer(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
    const positionLocation = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);

    buffer(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
    const normalLocation = gl.getAttribLocation(program, "aNormal");
    gl.enableVertexAttribArray(normalLocation);
    gl.vertexAttribPointer(normalLocation, 3, gl.FLOAT, false, 0, 0);

    const indexBuffer = buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    const matrixLocation = gl.getUniformLocation(program, "uMatrix");
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    let yaw = -0.55;
    let pitch = 0.38;
    let dragging = false;
    let previousX = 0;
    let previousY = 0;

    canvas.addEventListener("pointerdown", (event) => {
      dragging = true;
      previousX = event.clientX;
      previousY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      yaw += (event.clientX - previousX) * 0.008;
      pitch += (event.clientY - previousY) * 0.008;
      pitch = Math.max(-1.2, Math.min(1.2, pitch));
      previousX = event.clientX;
      previousY = event.clientY;
    });
    canvas.addEventListener("pointerup", () => { dragging = false; });
    canvas.addEventListener("pointercancel", () => { dragging = false; });

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    }

    function render(time) {
      resize();
      gl.clearColor(42 / 255, 40 / 255, 36 / 255, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const autoYaw = dragging ? 0 : time * 0.00018;
      const aspect = canvas.width / canvas.height;
      const projection = perspective(Math.PI / 4.2, aspect, 0.1, 100);
      const rotation = multiply(rotationX(pitch), rotationY(yaw + autoYaw));
      const view = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,-4.1,1];
      gl.uniformMatrix4fv(matrixLocation, false, new Float32Array(multiply(projection, multiply(view, rotation))));
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      requestAnimationFrame(render);
    }

    requestAnimationFrame(render);
  }

  canvases.forEach(setupCanvas);
})();
