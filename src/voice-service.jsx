// ============ Motor híbrido de captura de voz (Web Speech API + MediaRecorder Whisper fallback) ============
function playVoiceCue(type) {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(type === 'start' ? 35 : [25, 40, 25]);
    }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = type === 'start' ? 660 : 520;
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
    setTimeout(() => ctx.close?.().catch(() => {}), 260);
  } catch {
    // El audio de confirmación es opcional
  }
}

function mapSpeechError(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
    case 'PermissionDeniedError':
      return 'Permiso de micrófono denegado. Habilítalo en el navegador para dictar tu destino.';
    case 'audio-capture':
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No se encontró un micrófono conectado en este dispositivo.';
    case 'network':
      return 'Sin conexión para reconocer la voz. Revisa tu red o escribe tu destino.';
    case 'no-speech':
    case 'empty':
      return 'No te escuché bien, intenta de nuevo.';
    case 'aborted':
      return '';
    default:
      return 'No se pudo procesar el audio. Intenta dictar de nuevo o escribe tu destino.';
  }
}

function releaseMediaStream(stream) {
  if (!stream) return;
  try {
    stream.getTracks().forEach(track => {
      try { track.stop(); } catch {}
    });
  } catch {}
}

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

const voiceService = {
  supportsWebSpeech() {
    return Boolean(getSpeechRecognitionCtor());
  },
  supportsMediaRecorder() {
    return Boolean(
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== 'undefined'
    );
  },
  async transcribeAudioBlob(blob) {
    const fd = new FormData();
    fd.append('audio', blob, 'dictado.webm');
    fd.append('language', 'es');
    const res = await fetch('/api/transcribe', { method: 'POST', body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'El endpoint de transcripción no está disponible en este entorno.');
    }
    return String(data.text || '').trim();
  }
};

function useVoiceNavigation({ routes = [], onResolved } = {}) {
  const [status, setStatus] = useState('idle'); // idle | listening | processing | confirmed | ambiguous | error
  const [interimText, setInterimText] = useState('');
  const [queryText, setQueryText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);

  const recRef = useRef(null);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const listeningRef = useRef(false);
  const mountedRef = useRef(true);

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const cleanupCapture = useCallback(() => {
    listeningRef.current = false;
    clearTimers();
    if (recRef.current) {
      try { recRef.current.onresult = null; recRef.current.onerror = null; recRef.current.onend = null; recRef.current.abort(); } catch {}
      recRef.current = null;
    }
    if (recorderRef.current) {
      try {
        if (recorderRef.current.state !== 'inactive') recorderRef.current.stop();
      } catch {}
      recorderRef.current = null;
    }
    releaseMediaStream(streamRef.current);
    streamRef.current = null;
  }, [clearTimers]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupCapture();
    };
  }, [cleanupCapture]);

  const resolveHypotheses = useCallback((hyps) => {
    if (!mountedRef.current) return;
    setStatus('processing');
    const parsed = destinationParser.parse(hyps, routes);
    if (parsed.status === 'empty') {
      setStatus('error');
      setErrorMsg(parsed.error);
      return;
    }
    setResult(parsed);
    if (parsed.destination?.nombre) {
      setQueryText(parsed.destination.nombre);
    }
    if (parsed.status === 'ambiguous') {
      setStatus('ambiguous');
      setErrorMsg('');
    } else {
      setStatus('confirmed');
      setErrorMsg('');
      onResolved?.(parsed);
    }
  }, [routes, onResolved]);

  const confirmCandidate = useCallback((candidate) => {
    const next = {
      ...(result || {}),
      status: 'confirmed',
      destination: candidate,
      candidates: []
    };
    setResult(next);
    setQueryText(candidate.nombre);
    setStatus('confirmed');
    setErrorMsg('');
    onResolved?.(next);
  }, [result, onResolved]);

  const stopListening = useCallback(() => {
    clearTimers();
    if (recRef.current) {
      try { recRef.current.stop(); } catch {}
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try { recorderRef.current.stop(); } catch {}
    }
    playVoiceCue('end');
  }, [clearTimers]);

  const cancelListening = useCallback(() => {
    cleanupCapture();
    if (!mountedRef.current) return;
    setInterimText('');
    setStatus('idle');
    setErrorMsg('');
  }, [cleanupCapture]);

  const startRecorderFallback = useCallback(async () => {
    if (!voiceService.supportsMediaRecorder()) {
      setStatus('error');
      setErrorMsg('Tu navegador no soporta dictado por voz. Escribe tu destino en la barra.');
      return;
    }
    cleanupCapture();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
        video: false
      });
      if (!mountedRef.current) {
        releaseMediaStream(stream);
        return;
      }
      streamRef.current = stream;
      const chunks = [];
      const mr = new MediaRecorder(stream);
      recorderRef.current = mr;
      setStatus('listening');
      setErrorMsg('');
      setInterimText('Escuchando audio (modo alta precisión)…');
      playVoiceCue('start');

      mr.ondataavailable = ev => { if (ev.data?.size > 0) chunks.push(ev.data); };
      mr.onstop = async () => {
        releaseMediaStream(stream);
        streamRef.current = null;
        recorderRef.current = null;
        if (!mountedRef.current) return;
        const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
        if (!blob.size) {
          setStatus('error');
          setErrorMsg(mapSpeechError('empty'));
          return;
        }
        setStatus('processing');
        setInterimText('');
        try {
          const text = await voiceService.transcribeAudioBlob(blob);
          if (!text) {
            setStatus('error');
            setErrorMsg(mapSpeechError('empty'));
            return;
          }
          resolveHypotheses([text]);
        } catch (err) {
          setStatus('error');
          setErrorMsg(err?.message || 'No se pudo transcribir el audio.');
        }
      };
      mr.start();
      silenceTimerRef.current = setTimeout(() => {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          stopListening();
        }
      }, 6500);
    } catch (err) {
      cleanupCapture();
      setStatus('error');
      setErrorMsg(mapSpeechError(err?.name || 'permission'));
    }
  }, [cleanupCapture, resolveHypotheses, stopListening]);

  const startListening = useCallback((langIndex = 0) => {
    const langs = ['es-VE', 'es-419', 'es-ES'];
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      startRecorderFallback();
      return;
    }
    cleanupCapture();
    try {
      const rec = new Ctor();
      recRef.current = rec;
      rec.lang = langs[langIndex] || 'es-VE';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 3;

      let latestFinalHyps = [];
      let latestInterim = '';
      let hadResult = false;

      const armSilenceCutoff = (ms = 2600) => {
        clearTimers();
        silenceTimerRef.current = setTimeout(() => {
          try { rec.stop(); } catch {}
        }, ms);
      };

      rec.onstart = () => {
        if (!mountedRef.current) return;
        listeningRef.current = true;
        setStatus('listening');
        setErrorMsg('');
        setInterimText('');
        playVoiceCue('start');
        armSilenceCutoff(4500);
      };

      rec.onresult = ev => {
        if (!mountedRef.current) return;
        hadResult = true;
        armSilenceCutoff(2400);
        const finals = [];
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          if (res.isFinal) {
            for (let a = 0; a < res.length; a++) {
              if (res[a]?.transcript) finals.push(res[a].transcript.trim());
            }
          } else {
            interim += res[0]?.transcript || '';
          }
        }
        if (interim) {
          latestInterim = interim.trim();
          setInterimText(latestInterim);
        }
        if (finals.length) latestFinalHyps = finals;
      };

      rec.onerror = ev => {
        clearTimers();
        if (!mountedRef.current) return;
        if (ev.error === 'language-not-supported' && langIndex + 1 < langs.length) {
          startListening(langIndex + 1);
          return;
        }
        if (ev.error === 'network' && voiceService.supportsMediaRecorder()) {
          startRecorderFallback();
          return;
        }
        const msg = mapSpeechError(ev.error);
        cleanupCapture();
        if (msg) {
          setStatus('error');
          setErrorMsg(msg);
        } else {
          setStatus('idle');
        }
      };

      rec.onend = () => {
        const wasListening = listeningRef.current;
        listeningRef.current = false;
        clearTimers();
        recRef.current = null;
        if (!mountedRef.current) return;
        playVoiceCue('end');
        setInterimText('');
        if (latestFinalHyps.length) {
          resolveHypotheses(latestFinalHyps);
        } else if (hadResult && latestInterim) {
          resolveHypotheses([latestInterim]);
        } else if (wasListening) {
          setStatus('error');
          setErrorMsg(mapSpeechError('empty'));
        }
      };

      rec.start();
    } catch {
      startRecorderFallback();
    }
  }, [cleanupCapture, clearTimers, resolveHypotheses, startRecorderFallback]);

  const submitManualQuery = useCallback((text) => {
    const clean = String(text || '').trim();
    if (!clean) {
      setStatus('idle');
      setResult(null);
      setErrorMsg('');
      return;
    }
    resolveHypotheses([clean]);
  }, [resolveHypotheses]);

  const resetVoice = useCallback(() => {
    cleanupCapture();
    setStatus('idle');
    setInterimText('');
    setQueryText('');
    setErrorMsg('');
    setResult(null);
  }, [cleanupCapture]);

  return {
    status,
    interimText,
    queryText,
    setQueryText,
    errorMsg,
    result,
    startListening,
    stopListening,
    cancelListening,
    confirmCandidate,
    submitManualQuery,
    resetVoice
  };
}
