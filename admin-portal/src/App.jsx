import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Login } from './pages/Login';
import { AdminDashboard } from './pages/AdminDashboard';
import { SocietyManagerDashboard } from './pages/SocietyManagerDashboard';
import './styles/theme.css';
import './styles/layout.css';
import './styles/components.css';

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/admin" element={
            <ProtectedRoute requiredRole="admin">
              <AdminDashboard />
            </ProtectedRoute>
          } />
          <Route path="/society-manager" element={
            <ProtectedRoute requiredRole={["admin", "society_manager"]}>
              <SocietyManagerDashboard />
            </ProtectedRoute>
          } />
          <Route path="/" element={<Navigate to="/admin" replace />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
