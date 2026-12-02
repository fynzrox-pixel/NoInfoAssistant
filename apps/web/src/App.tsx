import { AnimatePresence } from 'framer-motion';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Splash } from './components/Brand';
import { Layout } from './components/Layout';
import { AuthPage } from './pages/AuthPage';
import { HomePage } from './pages/HomePage';
import { ChatPage } from './pages/ChatPage';
import { ProvidersPage } from './pages/ProvidersPage';
import { HistoryPage } from './pages/HistoryPage';
import { FilesPage } from './pages/FilesPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ToolsPage } from './pages/ToolsPage';
import { AgentsPage } from './pages/AgentsPage';
import { ImagesPage } from './pages/ImagesPage';
import { SearchPage } from './pages/SearchPage';
import { MemoryPage } from './pages/MemoryPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';
import { SubscriptionsPage } from './pages/SubscriptionsPage';
import { useStore } from './store';

export default function App() {
  const { user, loading, init } = useStore();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => { void init(); }, [init]);
  useEffect(() => {
    const t = setTimeout(() => setSplashDone(true), 1900);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <AnimatePresence>{!splashDone && <Splash onDone={() => setSplashDone(true)} />}</AnimatePresence>
      <Routes>
        <Route path="/auth" element={user ? <Navigate to="/app/new" replace /> : <AuthPage />} />
        <Route path="/app" element={loading ? <div className="grid h-screen place-items-center bg-bg"><div className="loading-shimmer h-1 w-40 rounded-full" /></div> : user ? <Layout /> : <Navigate to="/auth" replace />}>
          <Route index element={<Navigate to="new" replace />} />
          <Route path="new" element={<HomePage />} />
          <Route path="chat/:id" element={<ChatPage />} />
          <Route path="models" element={<ProvidersPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="favorites" element={<HistoryPage favorites />} />
          <Route path="files" element={<FilesPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="tools" element={<ToolsPage />} />
          <Route path="agents" element={<AgentsPage />} />
          <Route path="images" element={<ImagesPage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="memory" element={<MemoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="admin" element={user?.role === 'ADMIN' ? <AdminPage /> : <Navigate to="/app/new" replace />} />
          <Route path="subscriptions" element={<SubscriptionsPage />} />
        </Route>
        <Route path="*" element={<Navigate to={user ? '/app/new' : '/auth'} replace />} />
      </Routes>
    </>
  );
}
