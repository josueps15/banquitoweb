// src/pages/Terminos.jsx
import React from "react";
import { Link } from "react-router-dom";
import "./terminos.css"; // 
const Terminos = () => {
  return (
    <div className="terminos-page">
      <div className="terminos-card">
        <h1 className="terminos-title">Términos y Condiciones</h1>

        <p className="terminos-intro">
          Bienvenido a la <b>Asociación de Ahorro y Crédito Seguro</b>. Antes de
          registrarte y usar esta aplicación, es importante que leas y aceptes
          los siguientes términos. Aquí se detalla el uso de la plataforma, el
          tratamiento de tus datos personales y las medidas de privacidad.
        </p>

        <div className="notice">
          Al continuar, declaras haber leído y aceptado estos términos.
        </div>

        <section className="terminos-section">
          <h2>1. Uso de la aplicación</h2>
          <p>
            Esta aplicación está diseñada para socios de la Asociación de Ahorro
            y Crédito Seguro. El acceso requiere un <b>código de invitación</b>.
            El usuario se compromete a brindar información veraz y a no
            utilizar la aplicación para fines ilegales o no autorizados.
          </p>
        </section>

        <section className="terminos-section">
          <h2>2. Responsabilidad del usuario</h2>
          <p>
            Eres responsable de mantener la confidencialidad de tus credenciales
            y de toda actividad realizada desde tu cuenta. Notifícanos ante
            cualquier uso no autorizado.
          </p>
        </section>

        <section className="terminos-section">
          <h2>3. Tratamiento de datos personales</h2>
          <p>
            Recopilamos datos necesarios para la gestión de tu cuenta (nombre,
            correo, teléfono, fecha de nacimiento y residencia). Se usan para
            gestionar ahorros, créditos y comunicaciones del servicio.
          </p>
          <ul>
            <li>No compartimos tus datos con terceros sin tu consentimiento.</li>
            <li>Podremos tratarlos por obligación legal o requerimiento de autoridad.</li>
            <li>Puedes ejercer tus derechos de acceso, rectificación y eliminación.</li>
          </ul>
        </section>

        <section className="terminos-section">
          <h2>4. Privacidad y seguridad</h2>
          <p>
            Implementamos medidas de seguridad razonables para proteger tu
            información. Aun así, reconoces que ningún sistema es 100% seguro y
            existe riesgo inherente en la transmisión de datos por internet.
          </p>
        </section>

        <section className="terminos-section">
          <h2>5. Invitaciones y registro</h2>
          <p>
            El registro se realiza mediante códigos de invitación únicos, no
            transferibles, generados por administradores autorizados.
          </p>
        </section>

        <section className="terminos-section">
          <h2>6. Modificaciones</h2>
          <p>
            Podemos actualizar estos términos. Te avisaremos ante cambios
            relevantes a través de la aplicación o correo registrado.
          </p>
        </section>

        <section className="terminos-section">
          <h2>7. Contacto</h2>
          <p>
            ¿Dudas sobre estos términos o el uso de tus datos? Escríbenos a{" "}
            <a className="terminos-link" href="mailto:soporte@ahorroseguro.com">
              soporte@ahorroseguro.com
            </a>.
          </p>
        </section>

        <div className="terminos-footer">
          <Link to="/registro" className="terminos-back">
            ← Volver al registro
          </Link>
          <p className="terminos-updated">Última actualización: Agosto 2025</p>
        </div>
      </div>
    </div>
  );
};

export default Terminos;
