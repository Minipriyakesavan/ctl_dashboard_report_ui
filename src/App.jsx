import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import ProtectedRoute from './auth/ProtectedRoute';
import Layout from './components/layout/Layout';
import OverviewPage from './pages/OverviewPage';
import PerformersPage from './pages/PerformersPage';
import DepartmentsPage from './pages/DepartmentsPage';
import ResourcesPage from './pages/ResourcesPage';
import UploadPage from './pages/UploadPage';
import AdminPage from './pages/AdminPage';
import ChatPage from './pages/ChatPage';

// All login redirection logic has been removed.

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.VITE_APP_BASE_URL || '/'}>
        <Routes>
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/" element={<OverviewPage />} />
              <Route path="/performers" element={<PerformersPage />} />
              <Route path="/departments" element={<DepartmentsPage />} />
              <Route path="/resources" element={<ResourcesPage />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route element={<ProtectedRoute requiredRole="admin" />}>
                <Route path="/upload" element={<UploadPage />} />
                <Route path="/admin" element={<AdminPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
