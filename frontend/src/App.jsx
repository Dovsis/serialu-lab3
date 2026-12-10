import { BrowserRouter, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import RequireAuth from "./components/RequireAuth.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import HomePage from "./pages/HomePage.jsx";
import SeriesListPage from "./pages/SeriesListPage.jsx";
import SeriesDetailPage from "./pages/SeriesDetailPage.jsx";
import EpisodePage from "./pages/EpisodePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import AdminUsersPage from "./pages/AdminUsersPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

// Maršrutai (kliento pusės routing'as - puslapis neperkraunamas).
// Providers: Toast -> Auth (Auth naudoja toast pranešimus).
export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="serialai" element={<SeriesListPage />} />
              <Route path="serialai/:seriesId" element={<SeriesDetailPage />} />
              <Route path="serialai/:seriesId/epizodai/:episodeId" element={<EpisodePage />} />
              <Route path="prisijungti" element={<LoginPage />} />
              <Route path="registruotis" element={<RegisterPage />} />

              {/* Tik prisijungusiems */}
              <Route element={<RequireAuth />}>
                <Route path="profilis" element={<ProfilePage />} />
              </Route>
              {/* Tik administratoriui */}
              <Route element={<RequireAuth role="admin" />}>
                <Route path="admin/naudotojai" element={<AdminUsersPage />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
