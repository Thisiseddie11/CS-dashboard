import { useEffect } from 'react';
import { useStore } from './store/useStore';
import AppLayout from './components/AppLayout';

export default function App() {
  const theme = useStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  return <AppLayout />;
}
