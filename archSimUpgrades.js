import * as THREE from 'three';

/**
 * 1. THREE.JS WIND RIBBONS (curved swept strips + fading tail + chevron arrowhead)
 * Pass an array of THREE.Vector3 control points per wind stream.
 */
export function createWindRibbonGroup(pathPointsList, options = {}) {
  const group = new THREE.Group();
  const color = new THREE.Color(options.color ?? 0x2b95ff);
  const speed = options.speed ?? 0.35;
  const width = options.width ?? 1.4;

  const ribbonMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    dithering: true,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: color },
      uSpeed: { value: speed },
      uOpacity: { value: options.opacity ?? 0.78 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uSpeed;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // Tail fades in smoothly, head stays crisp
        float tailFade = smoothstep(0.0, 0.55, vUv.x);
        float edgeSoft = 1.0 - smoothstep(0.32, 0.5, abs(vUv.y - 0.5));

        // Animated flowing pulses along the stream
        float wave = 0.65 + 0.35 * sin((vUv.x * 12.0 - uTime * uSpeed * 8.0));
        float alpha = tailFade * edgeSoft * wave * uOpacity;

        // Subtle dithering to prevent 8-bit banding
        float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        vec3 col = clamp(uColor * (0.85 + 0.25 * vUv.x) + dither, 0.0, 1.0);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const arrowMat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: options.opacity ?? 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Flat chevron arrowhead shape aligned along +Y before orienting
  const headShape = new THREE.Shape();
  headShape.moveTo(0, width * 1.15);
  headShape.lineTo(-width * 0.95, -width * 0.55);
  headShape.lineTo(-width * 0.22, -width * 0.12);
  headShape.lineTo(width * 0.95, -width * 0.55);
  headShape.closePath();
  const headGeo = new THREE.ShapeGeometry(headShape);

  const ribbons = [];

  for (const pts of pathPointsList) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const segments = 64;
    const positions = [];
    const uvs = [];
    const indices = [];

    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
      if (side.lengthSq() < 0.001) side.set(1, 0, 0);

      // Taper ribbon slightly toward the tip so the arrowhead joins cleanly
      const halfW = width * 0.5 * THREE.MathUtils.lerp(1.35, 0.28, Math.pow(t, 1.6));
      const left = p.clone().addScaledVector(side, -halfW);
      const right = p.clone().addScaledVector(side, halfW);

      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
      uvs.push(t, 0, t, 1);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, ribbonMat);
    group.add(mesh);

    const tip = curve.getPointAt(1);
    const tipTangent = curve.getTangentAt(1).normalize();
    const arrow = new THREE.Mesh(headGeo, arrowMat);
    arrow.position.copy(tip);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tipTangent);
    arrow.quaternion.copy(quat);
    group.add(arrow);

    ribbons.push({ curve, arrow, headGeo });
  }

  return {
    group,
    update(elapsedTime) {
      ribbonMat.uniforms.uTime.value = elapsedTime;
    },
  };
}

/**
 * 2. GLAZING + MULLIONS SHADER (dark reflective architectural glass + angled mullions)
 * Injects procedural angled mullions & subtle interior reflection into MeshPhysicalMaterial.
 */
export function createGlazingWithMullionsMaterial(options = {}) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(options.glassColor ?? 0x0b1015),
    roughness: options.roughness ?? 0.08,
    metalness: options.metalness ?? 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
    envMapIntensity: options.envMapIntensity ?? 1.6,
    side: THREE.DoubleSide,
    dithering: true,
  });

  const uniforms = {
    uMullionSpacing: { value: options.spacing ?? 4.5 },
    uMullionThickness: { value: options.thickness ?? 0.14 },
    uMullionAngle: { value: options.angleRad ?? 0.24 }, // slight diagonal tilt like render
    uMullionColor: { value: new THREE.Color(options.mullionColor ?? 0x16191d) },
  };

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWorldPosGlazing;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vec4 glazingWp = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           glazingWp = instanceMatrix * glazingWp;
         #endif
         glazingWp = modelMatrix * glazingWp;
         vWorldPosGlazing = glazingWp.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWorldPosGlazing;
         uniform float uMullionSpacing;
         uniform float uMullionThickness;
         uniform float uMullionAngle;
         uniform vec3 uMullionColor;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
         // Angled vertical mullions + subtle horizontal transoms
         float coord = (vWorldPosGlazing.x + vWorldPosGlazing.z * 0.7) * cos(uMullionAngle)
                     + vWorldPosGlazing.y * sin(uMullionAngle);
         float cell = abs(fract(coord / uMullionSpacing - 0.5) - 0.5) * uMullionSpacing;
         float mullionMask = 1.0 - smoothstep(uMullionThickness * 0.4, uMullionThickness, cell);

         // Subtle horizontal spandrel/transom band
         float transom = 1.0 - smoothstep(0.03, 0.09, abs(fract(vWorldPosGlazing.y / 3.8 - 0.5) - 0.5) * 3.8);
         float frameMask = clamp(mullionMask + transom * 0.45, 0.0, 1.0);

         // Subtle grazing Fresnel sheen so black glass reads like architectural curtain wall
         vec3 viewDirW = normalize(cameraPosition - vWorldPosGlazing);
         float fresnel = pow(1.0 - clamp(abs(viewDirW.y), 0.0, 1.0), 2.2);

         gl_FragColor.rgb = mix(gl_FragColor.rgb, uMullionColor, frameMask);
         gl_FragColor.rgb += vec3(0.14, 0.18, 0.22) * fresnel * (1.0 - frameMask * 0.7);
         #include <dithering_fragment>`
      );
  };

  mat.customProgramCacheKey = () => 'arch-glazing-mullions-v1';
  return mat;
}

/**
 * 3. SMOOTH RIVER + PROCEDURAL FOG SHADER
 * Continuous smoothstep blue gradient (no banding) + distance & height atmospheric fog.
 */
export function createSmoothRiverFogMaterial(options = {}) {
  return new THREE.ShaderMaterial({
    transparent: false,
    dithering: true,
    uniforms: {
      uTime: { value: 0 },
      uLightBlue: { value: new THREE.Color(options.lightBlue ?? 0x8fb8f0) },
      uMidBlue: { value: new THREE.Color(options.midBlue ?? 0x1d5ec4) },
      uDeepBlue: { value: new THREE.Color(options.deepBlue ?? 0x06193b) },
      uFogColor: { value: new THREE.Color(options.fogColor ?? 0xd8e2ea) },
      uFogDensity: { value: options.fogDensity ?? 0.0045 },
      uFogHeightFalloff: { value: options.fogHeightFalloff ?? 0.035 },
      uFlowSpeed: { value: options.flowSpeed ?? 0.12 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uLightBlue;
      uniform vec3 uMidBlue;
      uniform vec3 uDeepBlue;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uFogHeightFalloff;
      uniform float uFlowSpeed;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        // Continuous gradient ramp matching reference (no hard bands)
        float flowCoord = fract(vUv.y - uTime * uFlowSpeed);
        float n = noise(vWorldPos.xz * 0.08 + vec2(0.0, -uTime * uFlowSpeed * 4.0));
        float t = clamp(mix(flowCoord, n, 0.35), 0.0, 1.0);

        vec3 waterCol = mix(uLightBlue, uMidBlue, smoothstep(0.0, 0.52, t));
        waterCol = mix(waterCol, uDeepBlue, smoothstep(0.45, 1.0, t));

        // Soft specular ripple highlight
        float ripple = smoothstep(0.68, 0.92, noise(vWorldPos.xz * 0.45 + uTime * 0.6));
        waterCol += vec3(0.18, 0.24, 0.30) * ripple * 0.35;

        // Procedural distance + height fog
        float dist = length(cameraPosition - vWorldPos);
        float heightFactor = exp(-max(vWorldPos.y, 0.0) * uFogHeightFalloff);
        float fogAmount = 1.0 - exp(-pow(dist * uFogDensity, 2.0) * heightFactor);
        fogAmount = clamp(fogAmount, 0.0, 1.0);

        vec3 finalCol = mix(waterCol, uFogColor, fogAmount);

        // Micro-dither to eliminate banding
        float dither = (hash(gl_FragCoord.xy) - 0.5) / 255.0;
        gl_FragColor = vec4(clamp(finalCol + dither, 0.0, 1.0), 1.0);
      }
    `,
  });
}