import React, { useState, useEffect, useRef } from 'react';

// Set this to your TAC server's public URL
const SSE_URL = (window.__OWL_BANK_SSE_URL || 'https://YOUR-DOMAIN.ngrok.io') + '/intelligence-sse';

// ── helpers ────────────────────────────────────────────────────────────────────

const SENTIMENT_STYLE = {
  positive: { color: '#16a34a', bg: '#f0fdf4', label: 'Positive', emoji: '😊' },
  negative: { color: '#dc2626', bg: '#fef2f2', label: 'Negative', emoji: '😟' },
  neutral:  { color: '#d97706', bg: '#fffbeb', label: 'Neutral',  emoji: '😐' },
};

function getSentimentStyle(label) {
  return SENTIMENT_STYLE[(label || '').toLowerCase()] || SENTIMENT_STYLE.neutral;
}

// Map operator_type to a readable label + colour
const TYPE_META = {
  'conversation-classify': { label: 'Classification', color: '#7c3aed' },
  'utterance-classify':    { label: 'Utterance',      color: '#0891b2' },
  'extract':               { label: 'Extract',        color: '#0891b2' },
  'extract-normalize':     { label: 'Extract',        color: '#0891b2' },
  'pii-extract':           { label: 'PII',            color: '#dc2626' },
  'text-generation':       { label: 'AI Generated',   color: '#7c3aed' },
  'json':                  { label: 'JSON',            color: '#374151' },
};

function typeMeta(type) {
  return TYPE_META[type] || { label: type || 'Result', color: '#6b7280' };
}

// ── sub-components ─────────────────────────────────────────────────────────────

const Section = ({ title, emoji, accent = '#C0132C', children }) => (
  <div style={{
    background: '#fff', borderRadius: 10, marginBottom: 12,
    border: '1px solid #e5e7eb', borderLeft: `4px solid ${accent}`,
  }}>
    <div style={{
      padding: '9px 14px', borderBottom: '1px solid #f3f4f6',
      display: 'flex', alignItems: 'center', gap: 8, background: '#fafafa',
      borderRadius: '10px 10px 0 0',
    }}>
      <span>{emoji}</span>
      <span style={{ fontSize: 11, fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: 0.5 }}>
        {title}
      </span>
    </div>
    <div style={{ padding: '12px 14px' }}>{children}</div>
  </div>
);

const Bubble = ({ label, color, bg }) => (
  <span style={{
    display: 'inline-block', padding: '2px 10px', borderRadius: 99,
    background: bg || '#f3f4f6', color: color || '#374151',
    fontSize: 11, fontWeight: 600, marginRight: 5, marginBottom: 4,
  }}>{label}</span>
);

// ── main component ─────────────────────────────────────────────────────────────

const LiveIntelligence = () => {
  const [payload, setPayload] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const esRef = useRef(null);

  useEffect(() => {
    const connect = () => {
      const es = new EventSource(SSE_URL);
      esRef.current = es;
      es.onopen = () => { setConnected(true); setError(null); };
      es.onerror = () => { setConnected(false); setError('TAC server offline — reconnecting...'); };
      es.onmessage = (e) => {
        try { setPayload(JSON.parse(e.data)); } catch (_) {}
      };
    };
    connect();
    return () => esRef.current?.close();
  }, []);

  // Derive display data from payload
  const operators = payload?.operator_results || [];
  const sentences = payload?.sentences || [];

  // Find specific operator types
  const sentiment = operators.find(r =>
    (r.name || '').toLowerCase().includes('sentiment') ||
    r.operator_type === 'conversation-classify'
  );
  const entities = operators.filter(r =>
    ['extract', 'extract-normalize', 'pii-extract'].includes(r.operator_type)
  );
  const classifications = operators.filter(r =>
    r.operator_type === 'conversation-classify' && r !== sentiment
  );
  const utterances = operators.filter(r => r.operator_type === 'utterance-classify');

  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: '12px 14px', background: '#f9fafb', fontFamily: 'system-ui, sans-serif' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 18 }}>🧠</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>Conversation Intelligence</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: connected ? '#16a34a' : '#dc2626', boxShadow: connected ? '0 0 6px #16a34a88' : 'none' }} />
          <span style={{ fontSize: 11, color: connected ? '#16a34a' : '#dc2626', fontWeight: 600 }}>
            {connected ? 'LIVE' : 'OFFLINE'}
          </span>
        </div>
      </div>

      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '10px 12px', marginBottom: 12, fontSize: 12, color: '#dc2626' }}>
          ⚠ {error}
        </div>
      )}

      {!payload && !error && (
        <div style={{ textAlign: 'center', color: '#9ca3af', fontSize: 13, paddingTop: 40 }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>⏳</div>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>Awaiting analysis</div>
          <div style={{ fontSize: 11 }}>Results will appear once the call transcript is processed</div>
        </div>
      )}

      {payload && <>
        {/* Transcript */}
        {sentences.length > 0 && (
          <Section title="Transcript" emoji="💬" accent="#374151">
            <div style={{ maxHeight: 200, overflowY: 'auto' }}>
              {sentences
                .sort((a, b) => a.sentence_index - b.sentence_index)
                .map((s, i) => {
                  const isAgent = s.media_channel === 1 || (s.participant_label || '').toLowerCase().includes('agent');
                  return (
                    <div key={i} style={{
                      display: 'flex', flexDirection: isAgent ? 'row' : 'row-reverse',
                      marginBottom: 8, gap: 8, alignItems: 'flex-start',
                    }}>
                      <div style={{
                        width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                        background: isAgent ? '#C0132C' : '#e5e7eb',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 13,
                      }}>
                        {isAgent ? '🤖' : '👤'}
                      </div>
                      <div style={{
                        background: isAgent ? '#fff1f2' : '#f9fafb',
                        border: `1px solid ${isAgent ? '#fecdd3' : '#e5e7eb'}`,
                        borderRadius: 10, padding: '6px 10px', maxWidth: '80%',
                        fontSize: 12, color: '#374151', lineHeight: 1.5,
                      }}>
                        <div style={{ fontSize: 10, color: '#9ca3af', marginBottom: 2 }}>
                          {s.participant_label || (isAgent ? 'Agent' : 'Customer')}
                          {s.start_time ? ` · ${s.start_time.toFixed(1)}s` : ''}
                        </div>
                        {s.transcript}
                      </div>
                    </div>
                  );
                })}
            </div>
          </Section>
        )}

        {/* Sentiment */}
        {sentiment?.predicted_label && (() => {
          const style = getSentimentStyle(sentiment.predicted_label);
          return (
            <Section title="Sentiment" emoji={style.emoji} accent={style.color}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ padding: '5px 18px', borderRadius: 99, background: style.bg, color: style.color, fontWeight: 700, fontSize: 14 }}>
                  {style.label}
                </div>
                {sentiment.predicted_probability != null && (
                  <span style={{ fontSize: 12, color: '#6b7280' }}>
                    {(sentiment.predicted_probability * 100).toFixed(0)}% confidence
                  </span>
                )}
              </div>
            </Section>
          );
        })()}

        {/* AI Summary */}
        {payload.summary && (
          <Section title="AI Summary" emoji="📋" accent="#7c3aed">
            <p style={{ fontSize: 13, color: '#374151', lineHeight: 1.7, margin: 0 }}>
              {payload.summary}
            </p>
          </Section>
        )}

        {/* Next Best Response */}
        {payload.next_best_response && (
          <Section title="Suggested Response" emoji="💡" accent="#0891b2">
            <p style={{ fontSize: 13, color: '#374151', lineHeight: 1.7, margin: 0, fontStyle: 'italic' }}>
              {payload.next_best_response}
            </p>
          </Section>
        )}

        {/* Entities / Extractions */}
        {entities.length > 0 && entities.some(e => e.extract_results?.length || e.normalized_result) && (
          <Section title="Extracted Entities" emoji="🏷️" accent="#0891b2">
            {entities.map((e, i) => (
              <div key={i} style={{ marginBottom: 6 }}>
                <div style={{ fontSize: 11, color: '#6b7280', fontWeight: 600, marginBottom: 4, textTransform: 'uppercase' }}>
                  {e.name}
                </div>
                {e.extract_results?.map((r, j) => (
                  <Bubble key={j} label={`${r.type}: ${r.value}`} color="#0e7490" bg="#ecfeff" />
                ))}
                {!e.extract_results?.length && e.normalized_result && (
                  <Bubble label={e.normalized_result} color="#0e7490" bg="#ecfeff" />
                )}
              </div>
            ))}
          </Section>
        )}

        {/* Classifications */}
        {classifications.length > 0 && (
          <Section title="Call Classification" emoji="🎯" accent="#7c3aed">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {classifications.map((c, i) => (
                <Bubble key={i} label={`${c.name}: ${c.predicted_label}`} color="#7c3aed" bg="#f5f3ff" />
              ))}
            </div>
          </Section>
        )}

        {/* Utterance results */}
        {utterances.length > 0 && (
          <Section title="Flagged Utterances" emoji="🚩" accent="#dc2626">
            {utterances.map((u, i) => (
              <div key={i} style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#374151', marginBottom: 4 }}>{u.name}</div>
                {(u.utterance_results || []).map((r, j) => (
                  <div key={j} style={{ fontSize: 12, color: '#6b7280', marginBottom: 2 }}>
                    Sentence {r.sentence_index}: <strong style={{ color: '#dc2626' }}>{r.best_label}</strong>
                    {r.best_probability != null && ` (${(r.best_probability * 100).toFixed(0)}%)`}
                  </div>
                ))}
              </div>
            ))}
          </Section>
        )}

        {/* Footer */}
        <div style={{ textAlign: 'center', fontSize: 10, color: '#d1d5db', marginTop: 4 }}>
          Transcript: {payload.transcript_sid} · {new Date(payload.fetched_at).toLocaleTimeString()}
        </div>
      </>}
    </div>
  );
};

export default LiveIntelligence;
