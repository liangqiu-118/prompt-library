import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { ToastProvider } from './components/Toast';
import { LoginPage } from './components/LoginPage';
import { GalleryPage } from './components/GalleryPage';
import { PromptDetail } from './components/PromptDetail';
import { PromptEditor } from './components/PromptEditor';
import { LibraryProvider } from './lib/library';
import { supabase } from './lib/supabase';

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg text-sm text-muted">加载中…</div>
  );
}

function RequireAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!ready) return <Splash />;
  if (!session) return <Navigate to="/login" replace />;

  return (
    <LibraryProvider>
      <Outlet />
    </LibraryProvider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireAuth />}>
            <Route path="/" element={<GalleryPage />} />
            <Route path="/new" element={<PromptEditor />} />
            <Route path="/prompt/:id" element={<PromptDetail />} />
            <Route path="/prompt/:id/edit" element={<PromptEditor />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
