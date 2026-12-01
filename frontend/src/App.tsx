import { Navigate, Route, Routes } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import Layout from './components/Layout'
import SpaceLayout from './components/SpaceLayout'
import DownloadPage from './pages/DownloadPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import MySpacePage from './pages/MySpacePage'
import RegisterPage from './pages/RegisterPage'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/download/:token" element={<DownloadPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      {/* Espace personnel : mise en page dédiée (barre latérale), réservé aux connectés. */}
      <Route
        element={
          <RequireAuth>
            <SpaceLayout />
          </RequireAuth>
        }
      >
        <Route path="/mon-espace" element={<MySpacePage />} />
      </Route>
    </Routes>
  )
}
