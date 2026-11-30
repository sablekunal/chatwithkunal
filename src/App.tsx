import { AppProvider, useAppContext } from './context/AppContext';
import { ClientPage } from './pages/ClientPage';
import { DeveloperPage } from './pages/DeveloperPage';

function AppInner() {
  const { mode } = useAppContext();

  if (mode === 'developer') {
    return <DeveloperPage />;
  }

  return <ClientPage onDeveloperAuth={() => {}} />;
}

export default function App() {
  return (
    <AppProvider>
      <AppInner />
    </AppProvider>
  );
}
