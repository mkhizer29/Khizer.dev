/**
 * Can this device run the 3D hero well?
 *
 * - "ok":   hardware WebGL.
 * - "slow": WebGL only through a software renderer (no GPU, or the GPU is
 *           blocklisted). It would run at a few frames a second, so it is
 *           treated as unsupported.
 * - "none": no WebGL at all.
 *
 * `?no3d` in the URL forces the static fallback, for testing.
 */
export type WebGLSupport = "ok" | "slow" | "none";

let cached: WebGLSupport | null = null;

export function webglSupport(): WebGLSupport {
  if (cached) return cached;
  cached = detect();
  return cached;
}

function detect(): WebGLSupport {
  if (new URLSearchParams(window.location.search).has("no3d")) return "none";
  try {
    const canvas = document.createElement("canvas");
    const fast: WebGLContextAttributes = { failIfMajorPerformanceCaveat: true };
    const gl: GL | null = canvas.getContext("webgl2", fast) ?? canvas.getContext("webgl", fast);
    if (gl) {
      release(gl);
      return "ok";
    }
    const any: GL | null = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (any) {
      release(any);
      return "slow";
    }
    return "none";
  } catch {
    return "none";
  }
}

type GL = WebGLRenderingContext | WebGL2RenderingContext;

/** Free the test context straight away: browsers cap live WebGL contexts. */
function release(gl: GL) {
  gl.getExtension("WEBGL_lose_context")?.loseContext();
}
