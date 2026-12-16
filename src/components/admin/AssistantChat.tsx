import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import Alert from '../ui/Alert';
import { DOCUMENTS_HEADING, splitAnswer } from '../../lib/assistant-answer';

// The Document Assistant (#754), as the Admin artboard draws it
// (`AdminAssistant`): a page title with New conversation, the AI notice, the
// conversation as a log of bubbles (the question on the right, the answer on
// the left in its labelled parts, From the documents and General knowledge,
// with its cited sources under it), and the question field below.

interface Source {
  id: string;
  title: string;
  category: string;
  href: string;
}
interface Message {
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  noDocuments?: boolean;
}

/** The answer as the artboard draws it: each part under its label, "From the
 * documents" in the primary colour and "General knowledge" in the accent. */
function AnswerParts({
  content,
  noDocuments,
}: {
  content: string;
  noDocuments: boolean;
}) {
  const parts = splitAnswer(content, noDocuments);
  if (parts.length === 0) {
    return <div className="assistant-panel__text">…</div>;
  }
  return (
    <>
      {parts.map((p, i) => (
        <div key={i} className="assistant-panel__part">
          {p.label && (
            <span
              className={`assistant-panel__part-label ${
                p.label === DOCUMENTS_HEADING
                  ? 'assistant-panel__part-label--documents'
                  : 'assistant-panel__part-label--general'
              }`}
            >
              {p.label}
            </span>
          )}
          <div className="assistant-panel__text">{p.text}</div>
        </div>
      ))}
    </>
  );
}

export default function AssistantChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const historyRef = useRef<Message[]>([]);
  const field = useRef<HTMLTextAreaElement>(null);
  const form = useRef<HTMLFormElement>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || busy) return;
    setError('');
    setInput('');
    setBusy(true);

    const userMsg: Message = { role: 'user', content: question };
    const priorHistory = historyRef.current
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));
    setMessages((m) => [...m, userMsg, { role: 'assistant', content: '' }]);

    try {
      const res = await fetch('/api/admin/assistant', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question, history: priorHistory }),
      });
      if (!res.ok || !res.body) {
        setError(
          (await res.text().catch(() => '')) || 'The assistant is unavailable.',
        );
        setMessages((m) => m.slice(0, -1)); // drop the empty assistant bubble
        return;
      }

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = '';
      let answer = '';
      let sources: Source[] = [];
      let sourcesReceived = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const frames = buf.split('\n\n');
        buf = frames.pop() ?? '';
        for (const frame of frames) {
          const evLine = frame.match(/^event: (.+)$/m);
          const dataLine = frame.match(/^data: (.+)$/m);
          if (!evLine || !dataLine) continue;
          const data = JSON.parse(dataLine[1]);
          if (evLine[1] === 'sources') {
            sources = data as Source[];
            sourcesReceived = true;
            const noDocuments = sources.length === 0;
            setMessages((m) => {
              const next = [...m];
              next[next.length - 1] = {
                ...next[next.length - 1],
                sources,
                noDocuments,
              };
              return next;
            });
          } else if (evLine[1] === 'token') {
            answer += (data as { text: string }).text;
            setMessages((m) => {
              const next = [...m];
              next[next.length - 1] = {
                role: 'assistant',
                content: answer,
                sources,
                noDocuments: sourcesReceived && sources.length === 0,
              };
              return next;
            });
          } else if (evLine[1] === 'error') {
            setError((data as { message: string }).message);
            setMessages((m) => m.slice(0, -1)); // drop the trailing assistant bubble
            return; // stop consuming the stream; don't commit this turn to history
          }
        }
      }
      const finalAssistant: Message = {
        role: 'assistant',
        content: answer,
        sources,
        noDocuments: sourcesReceived && sources.length === 0,
      };
      historyRef.current = [...historyRef.current, userMsg, finalAssistant];
    } catch {
      setError('Network error. Please try again.');
      setMessages((m) => m.slice(0, -1));
    } finally {
      setBusy(false);
    }
  }

  // The field is disabled while an answer comes in, which drops its focus;
  // once the turn ends, focus goes back to it for the next question.
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy) field.current?.focus();
    wasBusy.current = busy;
  }, [busy]);

  /** Enter sends, as the one-line field did; Shift+Enter starts a new line. */
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    form.current?.requestSubmit();
  }

  function newConversation() {
    setMessages([]);
    historyRef.current = [];
    setError('');
    setInput('');
  }

  return (
    <div className="admin-manager assistant-panel">
      <div className="admin-manager__head">
        <div>
          <p className="admin-page__eyebrow">Board tools</p>
          <h1 className="admin-page__title">Document Assistant</h1>
        </div>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={newConversation}
          disabled={busy}
        >
          New conversation
        </button>
      </div>
      <p className="assistant-panel__notice">
        AI-generated from your documents and general knowledge — the answer
        labels which parts come from the documents. Verify important details
        before acting: general knowledge is not specific to this HOA, scanned or
        spreadsheet content may be incomplete, and answers can be wrong.
        Resident names and contact details are pseudonymized before the question
        is sent to the AI provider.
      </p>

      <div
        className="assistant-panel__log"
        role="log"
        aria-label="Conversation"
        aria-live="polite"
      >
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="assistant-panel__question">
              {m.content}
            </div>
          ) : (
            <div key={i} className="assistant-panel__answer">
              {m.noDocuments && (
                <span className="assistant-panel__no-docs">
                  No matching documents found — this answer is general knowledge
                  only.
                </span>
              )}
              <AnswerParts content={m.content} noDocuments={!!m.noDocuments} />
              {m.sources && m.sources.length > 0 && (
                <div className="assistant-panel__sources">
                  <span className="assistant-panel__label">Sources</span>
                  <ol>
                    {m.sources.map((s) => (
                      <li key={s.id}>
                        <a
                          href={s.href}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {s.title}
                        </a>
                        <span className="assistant-panel__category">
                          {' '}
                          · {s.category}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          ),
        )}
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      <form ref={form} className="assistant-panel__form" onSubmit={onSubmit}>
        <label htmlFor="assistant-question" className="sr-only">
          Your question
        </label>
        <textarea
          ref={field}
          id="assistant-question"
          className="assistant-panel__input"
          rows={2}
          value={input}
          placeholder="Ask a question about the documents…"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={busy}
        />
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Thinking…' : 'Send'}
        </button>
      </form>
    </div>
  );
}
