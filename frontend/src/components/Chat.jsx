import { useEffect, useRef, useState } from 'react';
import ChatAnswer from './ChatAnswer';
import Spinner from './Spinner';

// Chat layout used by the Playground and Ask AI tabs.
// A message is either { question } or an answer (see ChatAnswer).
export default function Chat({ messages, loading, loadingLabel, placeholder, onSend, onStop }) {
  const [text, setText] = useState('');
  const listRef = useRef(null);
  const waiting = loading && Boolean(messages[messages.length - 1]?.question);

  function scrollToEnd() {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }

  useEffect(scrollToEnd, [messages.length]);

  // While text is streaming, follow it only if the user has not scrolled up.
  useEffect(() => {
    const list = listRef.current;
    if (list && list.scrollHeight - list.scrollTop - list.clientHeight < 100) scrollToEnd();
  }, [messages]);

  function handleSubmit(e) {
    e.preventDefault();
    if (loading || !text.trim()) return;
    onSend(text.trim());
    setText('');
  }

  // Enter sends, Shift+Enter adds a new line.
  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) handleSubmit(e);
  }

  return (
    <div className={`chat${messages.length ? '' : ' chat-empty'}`}>
      {messages.length === 0 ? (
        <h2 className="chat-title">Ready when you are.</h2>
      ) : (
        <div className="chat-messages" ref={listRef}>
          <div className="chat-list">
            {messages.map((message, i) =>
              message.question ? (
                <div key={i} className="chat-question">{message.question}</div>
              ) : (
                <ChatAnswer key={i} message={message} />
              )
            )}
            {waiting && <div className="muted"><Spinner label={loadingLabel} /></div>}
          </div>
        </div>
      )}

      <form className="chat-input" onSubmit={handleSubmit}>
        <textarea
          rows={1}
          placeholder={placeholder}
          aria-label={placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        {loading && onStop ? (
          <button type="button" aria-label="Stop" title="Stop" onClick={onStop}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="3" />
            </svg>
          </button>
        ) : (
          <button type="submit" aria-label="Send" title="Send" disabled={loading || !text.trim()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        )}
      </form>
      {messages.length > 0 && <p className="chat-note">AI can make mistakes. Check important info.</p>}
    </div>
  );
}
