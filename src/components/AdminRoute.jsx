
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import LoadingSpinner from "./ui/LoadingSpinner";

// Componente de ruta protegida solo para administradores
const AdminRoute = () => {
  const location = useLocation(); // Obtenemos la ruta actual
  const { user, role, isLoading } = useAuth(); // Estado de autenticación y rol

  // Mostrar spinner mientras se verifica el estado de autenticación
  if (isLoading) {
    return (
      <div className="admin-route-loading">
        <LoadingSpinner message="Verificando permisos..." />
      </div>
    );
  }

  // Si el usuario no está autenticado, redirigir al login
  if (!user) {
    return (
      <Navigate
        to="/login"
        state={{ from: location, reason: "auth" }} // Guardamos la ruta original
        replace
      />
    );
  }

  // Si el usuario no tiene rol de administrador, redirigir a "no autorizado"
  if (role !== "admin") {
    return (
      <Navigate
        to="/no-autorizado"
        state={{
          attemptedRole: "admin", // Rol requerido
          currentRole: role,       // Rol actual del usuario
          from: location,          // Ruta desde la que intentó acceder
        }}
        replace
      />
    );
  }

  // Usuario autenticado y con rol admin, permitir acceso a rutas hijas
  return <Outlet />; 
};

export default AdminRoute;
