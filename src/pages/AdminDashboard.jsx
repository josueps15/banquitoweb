import React, { useState } from 'react';
import InformacionGeneral from '../components/InformacionGeneral';
import GenerarCodigos from '../components/GenerarCodigos';
import UsuariosRegistrados from '../components/UsuariosRegistrados';
import IngresarAhorrosExcel from '../components/IngresarAhorrosExcel';
import LogoutButton from '../components/LogoutButton';
import './admin-dashboard.css';
import { motion, AnimatePresence } from 'framer-motion'; // ✅ Animaciones profesionales añadidas

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState("informacion");
  const [mensajeCodigo, setMensajeCodigo] = useState("");

  // Animación para transiciones de secciones
  const tabAnimation = {
    initial: { opacity: 0, x: 50 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -50 },
    transition: { duration: 0.4, ease: "easeInOut" }
  };

  const renderContent = () => {
    switch (activeTab) {
      case "informacion":
        return (
          <motion.div {...tabAnimation} key="informacion">
            <h1>Información General del Banquito Comunitario</h1>
            <InformacionGeneral />
          </motion.div>
        );

      case "codigos":
        return (
          <motion.div {...tabAnimation} key="codigos">
            <h1>Generar Códigos de Invitación</h1>
            <p>Administra los códigos para nuevos registros de socios.</p>
            <GenerarCodigos onCodigoGenerado={(mensaje) => setMensajeCodigo(mensaje)} />
            {mensajeCodigo && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
                className="codigo-exito"
              >
                <p style={{
                  backgroundColor: '#e6f7ff',
                  padding: '1rem',
                  borderRadius: '8px',
                  marginTop: '1rem',
                  border: '1px solid #91d5ff'
                }}> 
                  📩🎉 Comparte este código con el nuevo socio para que pueda crear su cuenta en la app.
                </p>
              </motion.div>
            )}
          </motion.div>
        );

      case "usuarios":
        return (
          <motion.div {...tabAnimation} key="usuarios">
            <h1>Gestión de Usuarios</h1>
            <p>Visualiza, edita y administra la información y ahorros de los socios.</p>
            <UsuariosRegistrados />
          </motion.div>
        );

      case "ingresarAhorros":
        return (
          <motion.div {...tabAnimation} key="ingresarAhorros">
            <h1>Ingresar Ahorros de Socios mediante Excel</h1>
            <p>Sube un archivo Excel con la información de los ahorros para actualizar la base de datos.</p>
            <IngresarAhorrosExcel />
          </motion.div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="dashboard-wrapper">
      <aside className="sidebar">
        <h2>Panel Admin</h2>

        <div className="panel-icon">
          <img 
            src="https://cdn-icons-png.freepik.com/512/10007/10007857.png" 
            alt="Icono Admin" 
          />
        </div>

        <ul className="nav-list">
          <li>
            <button
              className={activeTab === "informacion" ? "active" : ""}
              onClick={() => setActiveTab("informacion")}
            >
              Información General
            </button>
          </li>
          <li>
            <button
              className={activeTab === "codigos" ? "active" : ""}
              onClick={() => setActiveTab("codigos")}
            >
              Generar Códigos
            </button>
          </li>
          <li>
            <button
              className={activeTab === "usuarios" ? "active" : ""}
              onClick={() => setActiveTab("usuarios")}
            >
              Gestión de Usuarios
            </button>
          </li>
          <li>
            <button
              className={activeTab === "ingresarAhorros" ? "active" : ""}
              onClick={() => setActiveTab("ingresarAhorros")}
            >
              Ingresar Ahorros (Excel)
            </button>
          </li>
        </ul>

        <div className="logout-wrapper">
          <LogoutButton />
        </div>
      </aside>

      <main className="content-area">
        <AnimatePresence exitBeforeEnter>
          {renderContent()}
        </AnimatePresence>
      </main>
    </div>
  );
};

export default AdminDashboard;
