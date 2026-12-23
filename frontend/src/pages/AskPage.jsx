import { useState } from 'react';
import { api } from '../services/api';
import Chat from '../components/Chat';

export default function AskPage() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  async function handleSend(question) {
    const addMessage = (message) => setMessages((list) => [...list, message]);
    addMessage({ question });
    setLoading(true);
    try {
      addMessage(await api.askDocuments(question));
    } catch (err) {
      addMessage({ error: err.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Chat
      messages={messages}
      loading={loading}
      loadingLabel="Reading your documents…"
      placeholder="Ask about your documents"
      onSend={handleSend}
    />
  );
}
