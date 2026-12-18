import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const _targetColor = new THREE.Color();
const _ringAxis = new THREE.Vector3();

function detectSoftwareWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createFinancialOrb(container) {
  if (!container) return null;

  const isSoftwareGl = detectSoftwareWebGL();
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const width = Math.max(container.clientWidth || 420, 260);
  const height = Math.max(container.clientHeight || 250, 220);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
  camera.position.set(0, 0.35, 5.4);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  // Studio Environment Reflection (mandatory for PBR metals/glass)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();

  // Balanced 3-Point Warm/Cool Studio Lighting
  const hemiLight = new THREE.HemisphereLight(0xa7f3d0, 0x0b110f, 0.85);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4dc, 1.85);
  keyLight.position.set(4, 5, 5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xf59e0b, 1.3);
  rimLight.position.set(-4, -2, -4);
  scene.add(rimLight);

  // Composite Hero 3D Subject (THREE.Group)
  const orbGroup = new THREE.Group();
  scene.add(orbGroup);

  // 1. Inner Animated Energy Core (Custom GLSL ShaderMaterial)
  const coreUniforms = {
    uTime: { value: 0 },
    uPrimary: { value: new THREE.Color(0x10b981) },
    uSecondary: { value: new THREE.Color(0xf59e0b) },
    uIntensity: { value: 1.0 },
  };

  const coreGeo = new THREE.IcosahedronGeometry(0.92, 5);
  const coreMat = new THREE.ShaderMaterial({
    uniforms: coreUniforms,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vPos;
      uniform float uTime;
      uniform float uIntensity;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        float wave = sin(position.x * 4.2 + uTime * 1.6)
                   * cos(position.y * 4.2 - uTime * 1.3)
                   * sin(position.z * 3.8 + uTime * 1.1);
        vec3 displaced = position + normal * (wave * 0.065 * uIntensity);
        vPos = displaced;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vPos;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform float uTime;
      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 2.1);
        float band = 0.5 + 0.5 * sin(vPos.y * 4.5 + uTime * 1.8);
        vec3 col = mix(uPrimary, uSecondary, band * 0.72 + fresnel * 0.45);
        col += vec3(0.18, 0.22, 0.35) * fresnel;
        gl_FragColor = vec4(col, 0.96);
      }
    `,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  orbGroup.add(coreMesh);

  // 2. Outer Translucent Crystalline Shell
  const shellGeo = new THREE.IcosahedronGeometry(1.18, 2);
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xa7f3d0,
    metalness: 0.08,
    roughness: 0.14,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.24 : 0.92,
    ior: 1.48,
    thickness: 0.7,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    iridescence: 0.85,
    depthWrite: false,
  });
  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  shellMesh.renderOrder = 2;
  orbGroup.add(shellMesh);

  // 3. Geodesic Wireframe Lattice
  const wireGeo = new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.21, 1));
  const wireMat = new THREE.LineBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.32,
  });
  const wireMesh = new THREE.LineSegments(wireGeo, wireMat);
  orbGroup.add(wireMesh);

  // 4. Three Angled Metallic Gyroscope Rings (varied roughness & metalness)
  const ring1Geo = new THREE.TorusGeometry(1.52, 0.032, 18, 96);
  const ring1Mat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    metalness: 0.88,
    roughness: 0.2,
  });
  const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
  ring1.rotation.set(Math.PI * 0.32, 0.2, 0);
  orbGroup.add(ring1);

  const ring2Geo = new THREE.TorusGeometry(1.76, 0.024, 16, 96);
  const ring2Mat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.92,
    roughness: 0.16,
  });
  const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
  ring2.rotation.set(-Math.PI * 0.28, Math.PI * 0.35, 0.2);
  orbGroup.add(ring2);

  const ring3Geo = new THREE.TorusGeometry(2.02, 0.016, 14, 96);
  const ring3Mat = new THREE.MeshStandardMaterial({
    color: 0x647870,
    metalness: 0.55,
    roughness: 0.52,
  });
  const ring3 = new THREE.Mesh(ring3Geo, ring3Mat);
  ring3.rotation.set(Math.PI * 0.45, -Math.PI * 0.2, 0.4);
  orbGroup.add(ring3);

  // 5. Orbiting Category Data Nodes (InstancedMesh)
  const nodeColors = [0x10b981, 0xf59e0b, 0xf43f5e, 0x3b82f6, 0xf97316, 0x14b8a6, 0x94a3b8];
  const nodeGeo = new THREE.SphereGeometry(0.068, 16, 16);
  const nodeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.4,
    roughness: 0.22,
    emissive: 0x064e3b,
    emissiveIntensity: 0.5,
  });
  const nodeCount = nodeColors.length;
  const nodesMesh = new THREE.InstancedMesh(nodeGeo, nodeMat, nodeCount);
  nodesMesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  for (let i = 0; i < nodeCount; i++) {
    cTmp.setHex(nodeColors[i]);
    nodesMesh.setColorAt(i, cTmp);
  }
  if (nodesMesh.instanceColor) nodesMesh.instanceColor.needsUpdate = true;
  orbGroup.add(nodesMesh);

  // 6. Luminous Particle Halo
  const particleCount = 150;
  const pPositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const r = 1.65 + Math.random() * 1.45;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    pPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    pPositions[i * 3 + 2] = r * Math.cos(phi);
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0x6ee7b7,
    size: 0.036,
    transparent: true,
    opacity: 0.72,
    sizeAttenuation: true,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  orbGroup.add(particles);

  // State & Interactive Pointer Drag
  let mode = 'pulse'; // 'pulse' | 'orbit' | 'calm'
  let healthLevel = 0.45; // 0..1+
  let targetPrimaryHex = 0x10b981;
  let targetSecondaryHex = 0xf59e0b;

  let isDragging = false;
  let prevX = 0;
  let prevY = 0;
  let targetRotY = 0;
  let targetRotX = 0.1;
  let hoverTiltX = 0;
  let hoverTiltY = 0;

  const onPointerDown = (e) => {
    isDragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
  };
  const onPointerMove = (e) => {
    const rect = container.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
    hoverTiltY = nx * 0.25;
    hoverTiltX = ny * 0.18;
    if (isDragging) {
      targetRotY += (e.clientX - prevX) * 0.009;
      targetRotX += (e.clientY - prevY) * 0.007;
      targetRotX = THREE.MathUtils.clamp(targetRotX, -0.85, 0.85);
      prevX = e.clientX;
      prevY = e.clientY;
    }
  };
  const onPointerUp = () => {
    isDragging = false;
  };

  container.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  // ResizeObserver
  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const w = Math.max(entry.contentRect.width, 200);
      const h = Math.max(entry.contentRect.height, 180);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
  });
  resizeObserver.observe(container);

  // Animation Loop with Software-WebGL afterDraw Pacing
  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;

  function afterDraw(cb) {
    const gl = renderer.getContext();
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function tick() {
    if (disposed) return;
    const delta = Math.min(clock.getDelta(), 0.1);
    const elapsed = clock.getElapsedTime();

    const speedMult = prefersReducedMotion
      ? 0.15
      : mode === 'calm'
        ? 0.42
        : mode === 'orbit'
          ? 1.35
          : 0.9 + Math.min(healthLevel, 1.3) * 0.45;

    coreUniforms.uTime.value = elapsed * speedMult;
    coreUniforms.uIntensity.value = THREE.MathUtils.damp(
      coreUniforms.uIntensity.value,
      mode === 'calm' ? 0.45 : 0.9 + Math.min(healthLevel, 1.2) * 0.55,
      4,
      delta
    );

    _targetColor.setHex(targetPrimaryHex);
    coreUniforms.uPrimary.value.lerp(_targetColor, 1 - Math.exp(-3.5 * delta));
    _targetColor.setHex(targetSecondaryHex);
    coreUniforms.uSecondary.value.lerp(_targetColor, 1 - Math.exp(-3.5 * delta));

    // Smooth auto-drift + damped interactive rotation
    if (!isDragging && !prefersReducedMotion) {
      targetRotY += delta * 0.24 * speedMult;
    }
    orbGroup.rotation.y = THREE.MathUtils.damp(orbGroup.rotation.y, targetRotY + hoverTiltY, 5, delta);
    orbGroup.rotation.x = THREE.MathUtils.damp(orbGroup.rotation.x, targetRotX + hoverTiltX, 5, delta);

    // Gyroscope rings harmonic rotation
    ring1.rotation.z += delta * 0.42 * speedMult;
    ring2.rotation.x -= delta * 0.34 * speedMult;
    ring3.rotation.y += delta * 0.26 * speedMult;
    wireMesh.rotation.y -= delta * 0.15 * speedMult;
    particles.rotation.y += delta * 0.08 * speedMult;

    // Orbiting category satellite nodes
    const orbitScale = mode === 'orbit' ? 1.15 : 1.0;
    for (let i = 0; i < nodeCount; i++) {
      const angle = elapsed * (0.45 + i * 0.05) * speedMult + (i * Math.PI * 2) / nodeCount;
      const radius = (1.58 + (i % 3) * 0.22) * orbitScale;
      const tilt = (i % 2 === 0 ? 1 : -1) * 0.55;
      _ringAxis.set(
        Math.cos(angle) * radius,
        Math.sin(angle * 1.2) * 0.65 * tilt,
        Math.sin(angle) * radius
      );
      dummy.position.copy(_ringAxis);
      const s = mode === 'orbit' ? 1.25 : 0.92 + 0.14 * Math.sin(elapsed * 2.2 + i);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      nodesMesh.setMatrixAt(i, dummy.matrix);
    }
    nodesMesh.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    setMode(nextMode) {
      mode = nextMode;
    },
    setTheme(theme) {
      const isLight = theme === 'light';
      wireMat.color.setHex(isLight ? 0x047857 : 0x34d399);
      wireMat.opacity = isLight ? 0.28 : 0.32;
      particleMat.color.setHex(isLight ? 0x059669 : 0x6ee7b7);
      particleMat.opacity = isLight ? 0.5 : 0.72;
    },
    updateFinancialState({ utilizationRatio }) {
      healthLevel = Math.max(0, utilizationRatio || 0);
      if (healthLevel >= 1.0) {
        // Exceeded budget -> crimson / coral alert energy
        targetPrimaryHex = 0xef4444;
        targetSecondaryHex = 0xf43f5e;
      } else if (healthLevel >= 0.75) {
        // Caution -> solar amber / tangerine shift
        targetPrimaryHex = 0xf59e0b;
        targetSecondaryHex = 0xf97316;
      } else {
        // Healthy -> obsidian emerald & solar gold
        targetPrimaryHex = 0x10b981;
        targetSecondaryHex = 0xf59e0b;
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      coreGeo.dispose();
      coreMat.dispose();
      shellGeo.dispose();
      shellMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      ring3Geo.dispose();
      ring3Mat.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      envTex.dispose();
      renderer.dispose();
    },
  };
}
