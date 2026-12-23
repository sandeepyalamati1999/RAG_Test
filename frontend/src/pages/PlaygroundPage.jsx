import { useRef, useState } from 'react';
import { api } from '../services/api';
import Chat from '../components/Chat';

export default function PlaygroundPage() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef(null);

  async function handleSend(question) {
    const history = [...messages, { question }];
    const showAnswer = (answer) => setMessages([...history, answer]);
    const controller = new AbortController();
    abortRef.current = controller;
    let text = '';

    setMessages(history);
    setLoading(true);
    try {
      // No model is sent, so the backend uses DEFAULT_MODEL.
      const data = await api.generateStream(question, undefined, {
        signal: controller.signal,
        onChunk: (piece) => {
          text += piece;
          showAnswer({ answer: text, status: 'streaming' });
        },
      });
      showAnswer({ answer: data.response || '(The model returned an empty response.)', warnings: data.warnings });
    } catch (err) {
      if (err.name === 'AbortError') showAnswer({ answer: text, status: 'stopped' });
      else showAnswer({ answer: text, error: err.message });
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  }

  return (
    <Chat
      messages={messages}
      loading={loading}
      loadingLabel="Thinking…"
      placeholder="Ask anything"
      onSend={handleSend}
      onStop={() => abortRef.current?.abort()}
    />
  );
}
