/**
 * Building a large shader takes up to a second or two, and PIXI would make the whole game wait for it.
 * Here the browser does it in the background. When PIXI asks for the very same text later, it gets the finished one.
 */
export async function built(gl, vertex, fragment) {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (!parallel) return; // Firefox: it can only be done while everybody waits
  const program = gl.createProgram(), start = performance.now(), wait = (ms) => new Promise((done) => setTimeout(done, ms));
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text.trim());
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  while (!gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await wait(30);
  gl.getProgramParameter(program, gl.LINK_STATUS); // only after this question does the browser keep the result
  // The driver goes on with its own part for a while, and a picture drawn at once would wait for it
  await wait((performance.now() - start) / 3);
  gl.deleteProgram(program);
}
