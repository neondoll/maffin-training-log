import { useEffect, useState } from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";

import Auth from "./components/Auth";
import Layout from "./components/Layout";
import ExercisesPage from './pages/ExercisesPage'
import SessionsPage from "./pages/SessionsPage";
import StatsPage from "./pages/StatsPage";
import { supabase } from "./utils/supabase";

export default function App() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));

    return () => subscription.unsubscribe();
  }, []);

  if (session === undefined) {
    return (
      <div className="flex justify-center items-center min-h-screen text-stone-500 bg-stone-50">
        Загрузка…
      </div>
    );
  }
  if (!session) return <Auth />;

  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/sessions" replace />} />
          <Route path="/sessions" element={<SessionsPage />} />
          <Route path="/exercises" element={<ExercisesPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="*" element={<Navigate to="/sessions" replace />} />
        </Routes>
      </Layout>
    </HashRouter>
  );
}
