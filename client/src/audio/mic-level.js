// Mede o volume do microfone com um AnalyserNode. Guarda o pico dos últimos segundos,
// para saber se a frase que acabou de ser reconhecida foi dita alto.
export async function createMicLevel(ctx) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
  });
  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  src.connect(analyser); // não liga no destino: não queremos ouvir o próprio mic
  const buf = new Float32Array(analyser.fftSize);
  const history = []; // [tempo, nível]
  let level = 0;

  function sample() {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const rms = Math.sqrt(sum / buf.length);
    level = Math.min(1, rms * 3);
    const now = performance.now();
    history.push([now, level]);
    while (history.length && now - history[0][0] > 8000) history.shift();
  }
  const timer = setInterval(sample, 50);

  return {
    get level() {
      return level;
    },
    peak(ms = 5000) {
      const now = performance.now();
      let p = 0;
      for (const [t, l] of history) if (now - t <= ms && l > p) p = l;
      return p;
    },
    stop() {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}
