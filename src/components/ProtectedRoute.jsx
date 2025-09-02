import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Componente para rutas protegidas que requieren sesión activa
const ProtectedRoute = () => {
  const { user, loading, isAuthenticated } = useAuth(); // Contexto de autenticación
  const location = useLocation();                        // Ubicación actual para redirección

  // --- Mostrar pantalla de carga mientras se verifica sesión ---
  if (loading) {
    return (
      <div className="loading-screen">
        <p>Verificando sesión...</p>
        {/* Aquí podrías incluir un spinner animado */}
      </div>
    );
  }

  // --- Redireccionar a login si no está autenticado ---
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // --- Usuario autenticado: renderizar rutas hijas ---
  return <Outlet />; // Outlet permite renderizar componentes hijos de la ruta
};

export default ProtectedRoute;
