import { AppProvider } from './context/AppContext';
import { ClientPage } from './pages/ClientPage';
import { DeveloperPage } from './pages/DeveloperPage';

function isDevRoute(): boolean {
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  return path.endsWith('/dev');
}

export default function App() {
  const isDev = isDevRoute();

  return (
    <AppProvider>
      {isDev ? <DeveloperPage /> : <ClientPage />}
    </AppProvider>
  );
}
