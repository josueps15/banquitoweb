// src/components/LogoutButton.jsx
import React from "react";
import { useNavigate } from "react-router-dom";
import { getAuth, signOut } from "firebase/auth";

// Componente para cerrar sesión del usuario
const LogoutButton = () => {
  const navigate = useNavigate(); // Hook para navegación
  const auth = getAuth();         // Instancia de Firebase Auth

  // --- Función para manejar logout ---
  const handleLogout = async () => {
    try {
      // Marcar en localStorage que se está realizando logout
      localStorage.setItem('isLoggingOut', 'true');
      
      // Cerrar sesión en Firebase
      await signOut(auth);

      // Redirección a la página principal
      // Se usa window.location.href para forzar recarga y limpiar estado protegido
      window.location.href = "/";
    } catch (error) {
      console.error("Error al cerrar sesión:", error);

      // Limpiar indicador de logout en caso de error
      localStorage.removeItem('isLoggingOut');
    }
  };

  return (
    // Botón de logout
    <button onClick={handleLogout} className="btn-logout">
      Cerrar sesión
    </button>
  );
};

export default LogoutButton;
