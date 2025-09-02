import React, { useState } from "react";
import { db } from "../firebase/firebase"; 
import { collection, addDoc, serverTimestamp } from "firebase/firestore";

// Componente para generar códigos de invitación para nuevos socios
const GenerarCodigos = ({ onCodigoGenerado }) => {
  // --- Estados locales ---
  const [codigo, setCodigo] = useState("");   // Código generado
  const [mensaje, setMensaje] = useState(""); // Mensaje de éxito
  const [error, setError] = useState("");     // Mensaje de error

  // Correo del administrador que genera el código
  const correoAdmin = "admin@gmail.com";

  // --- Función para generar código aleatorio de 8 caracteres ---
  const generarCodigoAleatorio = () => {
    const caracteres = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let result = "";
    for (let i = 0; i < 8; i++) {
      result += caracteres.charAt(Math.floor(Math.random() * caracteres.length));
    }
    return result;
  };

  // --- Manejar generación de código ---
  const handleGenerar = async () => {
    const nuevoCodigo = generarCodigoAleatorio();
    setMensaje("");
    setError("");

    try {
      // Guardar nuevo código en Firestore
      await addDoc(collection(db, "codigos_invitacion"), {
        codigo: nuevoCodigo,
        creadoEn: serverTimestamp(),
        usado: false,
        activo: true,
        creadoPor: correoAdmin,
        rol: "socio",
      });

      // Actualizar estado y mensaje de éxito
      setCodigo(nuevoCodigo);
      const mensajeExito = `✅ Código generado: ${nuevoCodigo}`;
      setMensaje(mensajeExito);

      // Ejecutar callback opcional
      if (onCodigoGenerado) {
        onCodigoGenerado(mensajeExito);
      }
    } catch (err) {
      console.error("Error al guardar el código:", err);
      const errorMsg = "❌ Hubo un error al guardar el código. Intenta nuevamente.";
      setError(errorMsg);

      // Ejecutar callback opcional en caso de error
      if (onCodigoGenerado) {
        onCodigoGenerado(errorMsg);
      }
    }
  };

  return (
    <div style={{ padding: "1rem", border: "1px solid #ccc", borderRadius: "8px" }}>
      {/* Botón para generar nuevo código */}
      <button onClick={handleGenerar} className="btn-generar">
        Generar nuevo código
      </button>

      {/* Mostrar código generado */}
      {codigo && (
        <p style={{ marginTop: "1rem" }}>
          <strong>Código generado:</strong> <code>{codigo}</code>
        </p>
      )}

      {/* Mensajes de éxito y error */}
      {mensaje && <p style={{ color: "green" }}>{mensaje}</p>}
      {error && <p style={{ color: "red" }}>{error}</p>}
    </div>
  );
};

export default GenerarCodigos;
