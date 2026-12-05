// Texture is sampled without colour-space decoding: grading happens in gamma space.
uniform sampler2D uMap;
uniform float uImageAspect;
uniform float uPlaneAspect;
uniform float uFade;      // 0 = black, 1 = full
uniform float uLoaded;    // 0..1 fade-in once texture has arrived
uniform float uParallax;  // -0.5..0.5 inner drift

uniform float uExposure;
uniform float uContrast;
uniform float uSaturation;
uniform float uGamma;
uniform vec3 uShadowTint;
uniform vec3 uHighlightTint;
uniform float uVignette;
uniform float uParallaxAmount;

varying vec2 vUv;

void main() {
  // object-fit: cover, with a little headroom for the inner parallax
  vec2 scale = vec2(1.0);
  float ratio = uPlaneAspect / uImageAspect;
  if (ratio > 1.0) scale.y = 1.0 / ratio; else scale.x = ratio;
  scale *= 1.0 - uParallaxAmount;
  vec2 uv = (vUv - 0.5) * scale + 0.5;
  uv.x += uParallax * uParallaxAmount;

  vec3 c = texture2D(uMap, uv).rgb;

  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSaturation);
  c = (c - 0.5) * uContrast + 0.5;
  c = pow(max(c, 0.0), vec3(uGamma));
  c *= uExposure;
  l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c += uShadowTint * (1.0 - l) + uHighlightTint * l;

  vec2 v = vUv - 0.5;
  c *= 1.0 - uVignette * dot(v, v) * 2.0;

  gl_FragColor = vec4(clamp(c, 0.0, 1.0) * uFade * uLoaded, 1.0);
}
