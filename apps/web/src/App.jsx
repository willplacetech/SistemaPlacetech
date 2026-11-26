import React from 'react';
import { Route, Routes, BrowserRouter as Router } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext.jsx';
import { Toaster } from '@/components/ui/sonner';
import ScrollToTop from '@/components/ScrollToTop.jsx';
import ProtectedRoute from '@/components/ProtectedRoute.jsx';
import Header from '@/components/Header.jsx';
import LoginPage from '@/pages/LoginPage.jsx';
import DashboardPage from '@/pages/DashboardPage.jsx';
import PedidosPage from '@/pages/PedidosPage.jsx';
import ComprasPage from '@/pages/ComprasPage.jsx';
import FaturamentoPage from '@/pages/FaturamentoPage.jsx';
import ContasAReceberPage from '@/pages/ContasAReceberPage.jsx';
import ContasAPagarPage from '@/pages/ContasAPagarPage.jsx';
import RelatoriosPage from '@/pages/RelatoriosPage.jsx';
import OrcamentosPage from '@/pages/OrcamentosPage.jsx';
import CadastrosPage from '@/pages/CadastrosPage.jsx';
import UsuariosPage from '@/pages/UsuariosPage.jsx';
import BackupPage from '@/pages/BackupPage.jsx';

function App() {
  return (
    <Router>
      <AuthProvider>
        <ScrollToTop />
        <Toaster />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute route="/">
                <Header />
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pedidos"
            element={
              <ProtectedRoute route="/pedidos">
                <Header />
                <PedidosPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/compras"
            element={
              <ProtectedRoute route="/compras">
                <Header />
                <ComprasPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faturamento"
            element={
              <ProtectedRoute route="/faturamento">
                <Header />
                <FaturamentoPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/contas-a-receber"
            element={
              <ProtectedRoute route="/contas-a-receber">
                <Header />
                <ContasAReceberPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/contas-a-pagar"
            element={
              <ProtectedRoute route="/contas-a-pagar">
                <Header />
                <ContasAPagarPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/relatorios"
            element={
              <ProtectedRoute route="/relatorios">
                <Header />
                <RelatoriosPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orcamentos"
            element={
              <ProtectedRoute route="/orcamentos">
                <Header />
                <OrcamentosPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cadastros"
            element={
              <ProtectedRoute route="/cadastros">
                <Header />
                <CadastrosPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/usuarios"
            element={
              <ProtectedRoute route="/usuarios">
                <Header />
                <UsuariosPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/backup"
            element={
              <ProtectedRoute route="/backup">
                <Header />
                <BackupPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
