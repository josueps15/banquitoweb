import React from 'react';
import { Link } from 'react-router-dom';
import './bienvenida.css';

function Bienvenida() {
  return (
    <div className="welcome-fullscreen">
      <nav className="nav-bar">
        <div className="logo">💰 Asociación de Ahorro y Crédito Seguro</div>
        <div className="nav-links">
          <Link to="/login" className="nav-link">Ingresar</Link>
          <Link to="/registro" className="nav-btn">Crear Cuenta</Link>
        </div>
      </nav>

      <main className="welcome-content">
        <h1 className="fade-in">Tu Comunidad, Tu Dinero, Tu Control</h1>
        <p className="fade-in delay-1">
          Plataforma diseñada exclusivamente para socios del banquito, facilitando el control de ahorros, créditos y reportes con total transparencia y seguridad.
        </p>
        <div className="buttons fade-in delay-2">
          <Link to="/login" className="btn-primary">Acceder a mi cuenta</Link>
          <Link to="/registro" className="btn-outline">Quiero registrarme</Link>
        </div>

      
        <h2 className="section-title fade-in delay-3">¿Qué puedes hacer?</h2>
      </main>

      <section className="features" id="features">
        <div className="feature-card slide-in-left">
          <h3>📥 Ahorros Comunitarios</h3>
          <p>Registra depósitos y retiros con total claridad. Cada socio puede consultar sus movimientos en tiempo real.</p>
        </div>
        <div className="feature-card slide-in-right delay-1">
          <h3>💳 Control de Créditos</h3>
          <p>Otorga y gestiona préstamos con seguimiento detallado de cuotas, pagos y fechas de vencimiento.</p>
        </div>
        <div className="feature-card slide-in-left delay-2">
          <h3>📊 Reportes Automáticos</h3>
          <p>Genera informes financieros claros para rendir cuentas al grupo y tomar decisiones informadas.</p>
        </div>
      </section>

      <footer className="footer">
        <p>© 2025 Asociación de Ahorro y Crédito Seguro | Conectando comunidades con transparencia financiera.</p>
      </footer>
    </div>
  );
}

export default Bienvenida;
