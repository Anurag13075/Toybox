import * as THREE from 'three';

/**
 * Handcrafted Summer Sky Dome GLSL Shader:
 * Seamlessly wraps our artist-painted Studio-Ghibli/MK8 cumulus sky texture across 360°
 * using mirrored azimuth sampling (zero hard seam!), slow summer breeze rotation,
 * warm golden sun disc + Mie atmospheric scattering, and soft horizon haze.
 */
export function createMasterpieceSkyMaterial(skyTex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSkyMap: { value: skyTex },
      uSunDir: { value: new THREE.Vector3(0.54, 0.48, -0.68).normalize() },
      uTime: { value: 0 },
      uSunsetMix: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform sampler2D uSkyMap;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uSunsetMix;

      void main() {
        vec3 d = normalize(vDir);
        float elev = clamp(d.y, -0.1, 1.0);

        // Seamless 360-degree ping-pong azimuth UV (2 panoramas mirrored cleanly around sky)
        float az = atan(d.z, d.x) / 6.2831853 + 0.5 + uTime * 0.0022;
        float ping = fract(az * 2.0);
        float u = ping < 0.5 ? ping * 2.0 : (1.0 - ping) * 2.0;
        u = clamp(u, 0.005, 0.995);

        // Map horizon (elev = 0.0) to bottom of painted sky and zenith to top
        float v = clamp(pow(max(elev, 0.0), 0.72) * 0.96 + 0.02, 0.02, 0.98);
        vec3 painted = texture2D(uSkyMap, vec2(u, v)).rgb;

        // Smooth zenith cobalt polish to prevent any pole pinch at straight-up
        vec3 zenithCol = vec3(0.05, 0.31, 0.80);
        vec3 dayCol = mix(painted, zenithCol, smoothstep(0.76, 0.99, elev));

        // Warm golden-hour sunset gradient blended with cloud luminance from sky texture
        float cloudLuma = dot(painted, vec3(0.3, 0.59, 0.11));
        vec3 sunsetHorizon = vec3(1.0, 0.68, 0.30);
        vec3 sunsetMid = vec3(0.92, 0.42, 0.34);
        vec3 sunsetZenith = vec3(0.20, 0.16, 0.40);
        vec3 sunsetBase = mix(sunsetHorizon, sunsetMid, smoothstep(0.0, 0.30, max(elev, 0.0)));
        sunsetBase = mix(sunsetBase, sunsetZenith, smoothstep(0.24, 0.78, max(elev, 0.0)));
        vec3 sunsetCol = mix(sunsetBase * 0.86, sunsetBase + vec3(0.32, 0.18, 0.08), smoothstep(0.52, 0.92, cloudLuma));

        vec3 col = mix(dayCol, sunsetCol, uSunsetMix);

        // Sun disc + Mie atmospheric scattering glow
        float sunDot = max(dot(d, uSunDir), 0.0);
        vec3 mieCol = mix(vec3(1.0, 0.91, 0.70), vec3(1.0, 0.60, 0.22), uSunsetMix);
        col += mieCol * pow(sunDot, mix(10.0, 6.0, uSunsetMix)) * mix(0.30, 0.55, uSunsetMix);
        col += vec3(1.0, 0.96, 0.84) * smoothstep(0.995, 0.999, sunDot) * 1.25;

        // Horizon mist band uniting sky & distant mountain ridges
        vec3 horizonFog = mix(vec3(0.76, 0.91, 1.0), vec3(0.98, 0.66, 0.42), uSunsetMix);
        col = mix(col, horizonFog, smoothstep(0.16, -0.02, elev) * 0.72);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Custom Multi-Layer Stylized Terrain Splatting Shader:
 * Blends Lush Painted Meadow Grass, Steep Cliff Rock & Earth, Riverbank Pebbles,
 * and Trackside Warm Dirt Embankments using real surface slope + vertex weights,
 * with directional golden sun, hemisphere sky bounce, and aerial perspective fog.
 */
export function createMultiLayerTerrainMaterial(
  grassTex: THREE.Texture,
  cliffTex: THREE.Texture,
  stoneTex: THREE.Texture
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uGrassMap: { value: grassTex },
      uCliffMap: { value: cliffTex },
      uStoneMap: { value: stoneTex },
      uSunDir: { value: new THREE.Vector3(0.54, 0.48, -0.68).normalize() },
      uFogColor: { value: new THREE.Color(0xb8e2ff) },
      uFogDensity: { value: 0.0022 },
      uSunsetMix: { value: 0 },
    },
    vertexShader: `
      attribute vec4 aSplat; // x = roadShoulder, y = riverbed, z = meadowSunTint, w = castleRock
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec4 vSplat;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vSplat = aSplat;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uGrassMap;
      uniform sampler2D uCliffMap;
      uniform sampler2D uStoneMap;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uSunsetMix;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec4 vSplat;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec2 uvMacro = vWorldPos.xz * 0.055;
        vec2 uvFine = vWorldPos.xz * 0.145;

        // Dual-scale grass sampling eliminates visible repetition across wide vistas
        vec3 grassFine = texture2D(uGrassMap, uvFine).rgb;
        vec3 grassMacro = texture2D(uGrassMap, uvMacro * 0.42 + vec2(0.37, 0.19)).rgb;
        vec3 grassCol = mix(grassFine, grassMacro, 0.38);

        // Subtle warm golden sunlight dappling across rolling hills
        float dapple = 0.5 + 0.5 * sin(vWorldPos.x * 0.045) * cos(vWorldPos.z * 0.045);
        grassCol *= mix(vec3(0.88, 0.96, 0.84), vec3(1.12, 1.08, 0.88), dapple * 0.65 + vSplat.z * 0.35);

        // Tri-planar / sloped cliff rock + soil sampling
        vec3 cliffCol = texture2D(uCliffMap, vWorldPos.xz * 0.075 + vec2(0.0, vWorldPos.y * 0.08)).rgb;
        vec3 stoneCol = texture2D(uStoneMap, vWorldPos.xz * 0.09).rgb;

        // Slope mask: steep hills automatically expose handcrafted layered cliff rock!
        float slope = clamp(1.0 - N.y, 0.0, 1.0);
        float cliffWeight = smoothstep(0.16, 0.42, slope + vSplat.w * 0.35);
        vec3 albedo = mix(grassCol, cliffCol, cliffWeight);

        // Warm gravel/earth shoulder hugging racing curbs
        vec3 shoulderCol = mix(cliffCol * vec3(1.05, 0.96, 0.82), vec3(0.62, 0.48, 0.33), 0.32);
        albedo = mix(albedo, shoulderCol, clamp(vSplat.x * 0.82, 0.0, 0.82));

        // Pebbled sandy riverbank along Crystal Creek
        vec3 riverBankCol = mix(stoneCol * vec3(0.86, 0.92, 0.94), vec3(0.68, 0.64, 0.52), 0.45);
        albedo = mix(albedo, riverBankCol, clamp(vSplat.y, 0.0, 0.95));

        // Rich physical-inspired stylized daylight -> golden-hour sunset lighting
        float ndl = max(dot(N, uSunDir), 0.0);
        float wrappedSun = smoothstep(-0.15, 0.95, dot(N, uSunDir));
        vec3 sunTint = mix(vec3(1.06, 0.98, 0.84), vec3(1.24, 0.72, 0.42), uSunsetMix);
        vec3 sunLight = sunTint * (ndl * 0.74 + wrappedSun * 0.25);
        vec3 hemiSky = mix(vec3(0.56, 0.74, 0.94), vec3(0.76, 0.48, 0.54), uSunsetMix);
        vec3 hemiGround = mix(vec3(0.28, 0.36, 0.26), vec3(0.32, 0.22, 0.24), uSunsetMix);
        vec3 hemiLight = mix(hemiGround, hemiSky, N.y * 0.5 + 0.5) * 0.62;

        vec3 lit = albedo * (sunLight + hemiLight);

        // Aerial perspective fog matching the summer/sunset horizon
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.65));
        lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 0.88));

        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });
}

/**
 * Stylized Reflective Crystal Creek Water GLSL Shader:
 * Dual scrolling normal ripples, Fresnel sky reflections, sparkling afternoon sun glints,
 * turquoise-to-sapphire depth gradient, and crisp animated shoreline foam!
 */
export function createCrystalWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.54, 0.48, -0.68).normalize() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform float uTime;

      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(p.x * 0.65 + uTime * 2.5) * 0.045 + cos(p.z * 0.45 - uTime * 3.1) * 0.045;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec3 uSunDir;

      void main() {
        vec2 p1 = vWorldPos.xz * 0.28 + vec2(0.0, -uTime * 0.55);
        vec2 p2 = vWorldPos.xz * 0.44 + vec2(uTime * 0.22, -uTime * 0.82);

        float w1 = sin(p1.x * 2.8 + sin(p1.y * 2.4)) * cos(p1.y * 2.6);
        float w2 = cos(p2.x * 3.4 - p2.y * 2.2) * sin(p2.y * 3.1 + p2.x);
        float ripple = (w1 + w2) * 0.5;

        // Perturbed stylized water surface normal for Fresnel & sparkling specular highlights
        vec3 N = normalize(vec3(w1 * 0.22, 1.0, w2 * 0.22));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);

        vec3 H = normalize(uSunDir + V);
        float sparkle = pow(max(dot(N, H), 0.0), 72.0) * 1.45;
        float caustics = smoothstep(0.32, 0.85, ripple + 0.45);

        float bankEdge = abs(vUv.x - 0.5) * 2.0; // 0 center, 1 edge
        float shoreFoam = smoothstep(0.68, 0.96, bankEdge + sin(vWorldPos.z * 0.9 + uTime * 3.2) * 0.08);

        vec3 deepWater = vec3(0.03, 0.44, 0.78);
        vec3 shallowTurquoise = vec3(0.14, 0.76, 0.88);
        vec3 skyReflect = vec3(0.62, 0.88, 1.0);
        vec3 foam = vec3(0.95, 0.99, 1.0);

        vec3 col = mix(deepWater, shallowTurquoise, clamp(bankEdge * 0.75 + 0.2, 0.0, 1.0));
        col += vec3(0.18, 0.34, 0.36) * caustics * 0.45;
        col = mix(col, skyReflect, clamp(fresnel * 0.68, 0.0, 0.68));
        col += vec3(1.0, 0.98, 0.88) * sparkle;
        col = mix(col, foam, clamp(shoreFoam * 0.82 + smoothstep(0.75, 0.96, ripple) * 0.25, 0.0, 0.92));

        float alpha = mix(0.82, 0.94, shoreFoam + fresnel * 0.3);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Cascading 3D Waterfall GLSL Shader with multi-speed turbulent whitewater streaks & misty base fade.
 */
export function createWaterfallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;

      void main() {
        float streak1 = sin(vUv.x * 26.0 + sin(vUv.y * 10.0 + uTime * 7.5)) * 0.5 + 0.5;
        float streak2 = sin(vUv.x * 42.0 - vUv.y * 14.0 - uTime * 11.0) * 0.5 + 0.5;
        float foam = smoothstep(0.38, 0.85, streak1 * 0.6 + streak2 * 0.5);
        float topCrest = smoothstep(0.78, 1.0, vUv.y);
        float baseSplash = smoothstep(0.28, 0.0, vUv.y);

        vec3 waterCol = mix(vec3(0.14, 0.68, 0.95), vec3(0.94, 0.99, 1.0), clamp(foam * 0.72 + topCrest * 0.7 + baseSplash * 0.85, 0.0, 1.0));
        float edgeMask = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        gl_FragColor = vec4(waterCol, edgeMask * 0.92);
      }
    `,
  });
}

/**
 * Alpha-cutout botanical foliage card material with gentle GPU wind sway & warm leaf translucency!
 */
export function createFoliageCardMaterial(
  map: THREE.Texture,
  windAmp = 0.14,
  timeUniform: { value: number }
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.0,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = timeUniform;
    shader.uniforms.uWindAmp = { value: windAmp };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWindTime;
         uniform float uWindAmp;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 instWorld = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           instWorld = instanceMatrix * instWorld;
         #endif
         float sway = sin(uWindTime * 2.1 + instWorld.x * 0.25 + instWorld.z * 0.22) * uWindAmp * uv.y;
         transformed.x += sway;
         transformed.z += sway * 0.5;`
      );
  };
  return mat;
}
