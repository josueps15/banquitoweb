// src/App.jsx
import { Routes, Route } from "react-router-dom";
import Bienvenida from "./pages/Bienvenida";
import Login from "./pages/Login";
import Registro from "./pages/Registro";
import Recuperar from "./pages/Recuperar";
import Dashboard from "./pages/Dashboard";
import AdminDashboard from "./pages/AdminDashboard";
import NoAutorizado from "./pages/NoAutorizado";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import Terminos from "./pages/Terminos";

function App() {
  return (
    <Routes>
      {/* Rutas públicas */}
      <Route path="/" element={<Bienvenida />} />
      <Route path="/login" element={<Login />} />
      <Route path="/registro" element={<Registro />} />
      <Route path="/recuperar" element={<Recuperar />} />
      <Route path="/no-autorizado" element={<NoAutorizado />} />
      <Route path="/terminos" element={<Terminos />} />

      {/* Rutas protegidas para socios */}
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
      </Route>

      {/* Rutas protegidas para administradores */}
      <Route element={<AdminRoute />}>
        <Route path="/admin-dashboard" element={<AdminDashboard />} />
      </Route>
    </Routes>
  );
}

export default App;
