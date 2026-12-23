import { useEffect, useState } from 'react';
import { api } from './services/api';
import TabNav from './components/TabNav';
import PlaygroundPage from './pages/PlaygroundPage';
import DashboardPage from './pages/DashboardPage';
import LogsPage from './pages/LogsPage';
import DocumentsPage from './pages/DocumentsPage';
import AskPage from './pages/AskPage';

const TABS = [
  { id: 'playground', label: 'Playground' },
  { id: 'dashboard', label: 'Usage Dashboard' },
  { id: 'logs', label: 'Request Logs' },
  { id: 'documents', label: 'Document Upload' },
  { id: 'ask', label: 'Ask AI' },
];

function HealthIndicator() {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    const check = () =>
      api.getHealth().then(setHealth).catch(() => setHealth({ api: 'down', database: 'unknown', ollama: 'unknown' }));
    check();
    const id = setInterval(check, 15000);
    return () => clearInterval(id);
  }, []);

  if (!health) return null;
  const items = [
    ['API', health.api === 'ok'],
    ['Ollama', health.ollama === 'reachable'],
    ['MongoDB', health.database === 'connected'],
  ];
  return (
    <div className="health">
      {items.map(([name, ok]) => (
        <span key={name} className={`health-item ${ok ? 'ok' : 'down'}`} title={ok ? 'Connected' : 'Not reachable'}>
          <span className="dot" /> {name}
        </span>
      ))}
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState('playground');

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Local LLM Playground</h1>
          <p className="subtitle">Chat with your local Ollama models and track usage</p>
        </div>
        <HealthIndicator />
      </header>

      <TabNav tabs={TABS} active={tab} onChange={setTab} />

      <main>
        {/* The playground stays mounted so your prompt and response survive tab switches. */}
        <div hidden={tab !== 'playground'}>
          <PlaygroundPage />
        </div>
        {/* Ask AI also stays mounted, so an answer is not lost while it is being written. */}
        <div hidden={tab !== 'ask'}>
          <AskPage />
        </div>
        {/* Dashboard and logs re-mount on each visit so they always show fresh data. */}
        {tab === 'dashboard' && <DashboardPage />}
        {tab === 'logs' && <LogsPage />}
        {tab === 'documents' && <DocumentsPage />}
      </main>
    </div>
  );
}
