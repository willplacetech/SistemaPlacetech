import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { canAccess, getDefaultRoute } from '@/lib/permissions.js';

const ProtectedRoute = ({ children, route }) => {
  const { isAuthenticated, currentUser, initialLoading } = useAuth();

  if (initialLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  const perfil = currentUser?.perfil;

  // If the route requires a specific perfil, enforce it
  if (route && !canAccess(perfil, route)) {
    return <Navigate to={getDefaultRoute(perfil)} replace />;
  }

  return children;
};

export default ProtectedRoute;
