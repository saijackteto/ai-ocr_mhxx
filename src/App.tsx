import { StoreProvider } from './store/StoreContext';
import { APP_TITLE } from './constants';
import { BatchImageUploader } from './components/BatchImageUploader';
import { ResultsTable } from './components/ResultsTable';
import { PagePreviewPanel } from './components/PagePreviewPanel';
import './App.css';

const AppContent = () => {
  return (
    <div className="app-container">
      <header className="app-header">
        <h1>{APP_TITLE}</h1>
      </header>

      <main className="app-main">
        <BatchImageUploader />
        <div className="results-section">
          <ResultsTable />
          <PagePreviewPanel />
        </div>
      </main>

      <footer className="app-footer">
        <a
          href="https://x.com/s_jack_tet"
          target="_blank"
          rel="noopener noreferrer"
        >
          作成者への連絡先(X)
        </a>
      </footer>
    </div>
  );
};

function App() {
  return (
    <StoreProvider>
      <AppContent />
    </StoreProvider>
  );
}

export default App;
