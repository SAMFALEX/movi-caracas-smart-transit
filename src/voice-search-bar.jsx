// ============ Barra superior de búsqueda y dictado por voz ============
function VoiceSearchBar({ routes, viewKey, onNavigate }) {
  const inputRef = useRef(null);
  const voice = useVoiceNavigation({
    routes,
    onResolved: parsed => onNavigate?.(parsed)
  });

  // Cancela escucha pendiente al cambiar de vista (evita conflictos con otros permisos)
  useEffect(() => {
    voice.cancelListening();
  }, [viewKey]);

  const handleSubmit = e => {
    e.preventDefault();
    voice.submitManualQuery(voice.queryText);
  };

  const handleCorrect = () => {
    voice.cancelListening();
    voice.setQueryText('');
    onNavigate?.(null);
    setTimeout(() => inputRef.current?.focus(), 20);
  };

  const isListening = voice.status === 'listening';
  const isProcessing = voice.status === 'processing';

  return (
    <div className="voice-wrap">
      <form className={'voice-bar ' + (isListening ? 'is-listening' : '')} onSubmit={handleSubmit} role="search" aria-label="Buscar o dictar destino">
        <Ic n="Search" s={17} />
        <input
          ref={inputRef}
          type="search"
          className="voice-input"
          value={isListening ? (voice.interimText || 'Escuchando… di tu destino') : voice.queryText}
          readOnly={isListening}
          onChange={e => voice.setQueryText(e.target.value)}
          placeholder="¿A dónde vas? Escribe o dicta tu destino..."
          aria-label="¿A dónde vas? Escribe o dicta tu destino"
        />
        {isListening ? (
          <div className="voice-live-actions">
            <span className="voice-waves" aria-hidden="true"><i /><i /><i /></span>
            <button
              type="button"
              className="voice-mic-btn active"
              onClick={voice.stopListening}
              aria-label="Detener dictado"
              title="Detener"
            >
              <Ic n="Square" s={16} />
            </button>
            <button
              type="button"
              className="voice-clear-btn"
              onClick={voice.cancelListening}
              aria-label="Cancelar dictado"
              title="Cancelar"
            >
              <Ic n="X" s={16} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={'voice-mic-btn' + (isProcessing ? ' busy' : '')}
            disabled={isProcessing}
            onClick={() => voice.startListening(0)}
            aria-label="Dictar destino por voz"
            title="Dictar destino por voz"
          >
            <Ic n={isProcessing ? 'Loader' : 'Mic'} s={18} />
          </button>
        )}
      </form>

      {isListening && voice.interimText && (
        <div className="voice-feedback listening" role="status" aria-live="polite">
          <span>Escuchando:</span> <strong>“{voice.interimText}”</strong>
        </div>
      )}

      {isProcessing && (
        <div className="voice-feedback processing" role="status" aria-live="polite">
          Resolviendo destino en Caracas / IVIC…
        </div>
      )}

      {voice.status === 'confirmed' && voice.result?.destination && (
        <div className="voice-feedback confirmed" role="status" aria-live="polite">
          <div className="grow">
            <Ic n="Navigation" s={14} />{' '}
            <span>
              {voice.result.origin
                ? <>De <strong>{voice.result.origin.nombre}</strong> a </>
                : 'Llevándote a: '}
              <strong>{voice.result.destination.nombre}</strong>
            </span>
          </div>
          <button type="button" className="voice-fix-btn" onClick={handleCorrect}>
            Corregir
          </button>
        </div>
      )}

      {voice.status === 'ambiguous' && voice.result?.candidates?.length > 0 && (
        <div className="voice-feedback ambiguous" role="status" aria-live="polite">
          <span className="xs muted">¿A cuál de estos destinos te diriges?</span>
          <div className="voice-chips">
            {voice.result.candidates.map(c => (
              <button
                key={c.id}
                type="button"
                className="voice-chip"
                onClick={() => voice.confirmCandidate(c)}
              >
                {c.nombre}
              </button>
            ))}
          </div>
        </div>
      )}

      {voice.status === 'error' && voice.errorMsg && (
        <div className="voice-feedback error" role="alert">
          <span>{voice.errorMsg}</span>
          <button type="button" className="voice-fix-btn" onClick={() => voice.startListening(0)}>
            Reintentar
          </button>
        </div>
      )}
    </div>
  );
}
