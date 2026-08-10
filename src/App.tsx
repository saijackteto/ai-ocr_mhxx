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
