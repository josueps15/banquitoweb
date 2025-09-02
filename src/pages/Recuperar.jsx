import React, { useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../firebase/firebase";
import { useNavigate, Link } from "react-router-dom";
import "./recuperar.css";

function RecuperarContrasena() {
  const [email, setEmail] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMensaje("");
    setError("");

    try {
      await sendPasswordResetEmail(auth, email);
      setMensaje("Se ha enviado un enlace para restablecer tu contraseña. Revisa tu correo.");
      setEmail("");
    } catch (err) {
      console.error("Error al enviar email:", err);
      setError("Ocurrió un error. Verifica que el correo esté registrado.");
    }
  };

  return (
    <div className="recuperar-wrapper">
      <div className="form-container">
        <h2>Recuperar contraseña</h2>
        <form onSubmit={handleSubmit}>
          <label htmlFor="email">Correo electrónico:</label>
          <input
            id="email"
            type="email"
            placeholder="Ingresa tu correo"
            value={email}
            required
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit">Enviar enlace</button>
        </form>
        {mensaje && <p className="mensaje-verde">{mensaje}</p>}
        {error && <p className="mensaje-rojo">{error}</p>}

        <div className="volver-link">
          <Link to="/login">Volver al inicio de sesión</Link>
        </div>
      </div>
    </div>
  );
}

export default RecuperarContrasena;
