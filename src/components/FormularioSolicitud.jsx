import React, { useState, useEffect } from "react";
import { addDoc, collection, doc, updateDoc, Timestamp } from "firebase/firestore";
import { db, auth } from "../firebase/firebase";

// Componente de formulario para crear o editar solicitudes de préstamo
function FormularioSolicitud({ solicitudExistente = null, onSuccess }) {
  // --- Estados locales ---
  const [monto, setMonto] = useState("");   // Monto del préstamo
  const [meses, setMeses] = useState("1");  // Plazo en meses

  // --- Cargar datos si es edición ---
  useEffect(() => {
    if (solicitudExistente) {
      const data = solicitudExistente.data();
      setMonto(data.monto);
      setMeses(data.meses.toString());
    }
  }, [solicitudExistente]);

  // --- Función para enviar o actualizar solicitud ---
  const enviarSolicitud = async (e) => {
    e.preventDefault();

    const user = auth.currentUser;
    if (!user) return alert("No estás autenticado.");

    const nuevaSolicitud = {
      usuarioId: user.uid,
      monto: parseFloat(monto),
      meses: parseInt(meses),
      estado: "pendiente",
      fecha: Timestamp.now(),
      ultimaModificacion: Timestamp.now(),
    };

    try {
      if (solicitudExistente) {
        // Modo edición
        await updateDoc(doc(db, "solicitudes", solicitudExistente.id), nuevaSolicitud);
        alert("Solicitud actualizada.");
      } else {
        // Nueva solicitud
        await addDoc(collection(db, "solicitudes"), nuevaSolicitud);
        alert("Solicitud enviada.");
      }

      // Callback opcional para actualizar lista o cerrar formulario
      onSuccess && onSuccess();

      // Limpiar formulario
      setMonto("");
      setMeses("1");
    } catch (error) {
      console.error("Error al enviar solicitud:", error);
      alert("Ocurrió un error.");
    }
  };

  return (
    <form className="formulario-solicitud" onSubmit={enviarSolicitud}>
      {/* Campo para monto del préstamo */}
      <label>Monto del préstamo:</label>
      <input
        type="number"
        value={monto}
        onChange={(e) => setMonto(e.target.value)}
        required
        min={10}
      />

      {/* Selección de plazo en meses */}
      <label>Plazo en meses:</label>
      <select value={meses} onChange={(e) => setMeses(e.target.value)} required>
        {[1, 2, 3, 4, 5, 6].map(num => (
          <option key={num} value={num}>
            {num} mes{num > 1 ? "es" : ""}
          </option>
        ))}
      </select>

      {/* Botón enviar/actualizar */}
      <button type="submit">
        {solicitudExistente ? "Actualizar solicitud" : "Enviar solicitud"}
      </button>
    </form>
  );
}

export default FormularioSolicitud;
