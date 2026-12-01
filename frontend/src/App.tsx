import { Navigate, Route, Routes } from 'react-router'
import { RequireAuth } from './auth/RequireAuth'
import Layout from './components/Layout'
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
        <Route
          path="/mon-espace"
          element={
            <RequireAuth>
              <MySpacePage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
