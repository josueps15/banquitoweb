import React, { useState } from "react";
import { agregarMovimiento } from "../services/movimientos";
import { getAuth } from "firebase/auth";

// Componente para registrar un nuevo movimiento de depósito
function NuevoMovimiento() {
  // --- Estados del formulario ---
  const [monto, setMonto] = useState("");           // Monto del movimiento
  const [descripcion, setDescripcion] = useState(""); // Descripción del movimiento

  // --- Función para guardar el movimiento en Firestore ---
  const guardarMovimiento = () => {
    const auth = getAuth();                         // Obtener instancia de Auth
    const usuarioId = auth.currentUser?.uid;        // ID del usuario actual

    // Crear objeto del movimiento
    const nuevoMovimiento = {
      tipo: "deposito",
      monto: Number(monto),
      usuarioId,
      descripcion
    };

    // Llamar servicio para agregar movimiento
    agregarMovimiento(nuevoMovimiento)
      .then(id => alert("Movimiento guardado con ID: " + id))   // Éxito
      .catch(error => alert("Error al guardar movimiento"));     // Error
  };

  return (
    <div>
      <h2>Registrar Movimiento</h2>

      {/* Input para monto */}
      <input
        type="number"
        placeholder="Monto"
        value={monto}
        onChange={(e) => setMonto(e.target.value)}
      />

      {/* Input para descripción */}
      <input
        type="text"
        placeholder="Descripción"
        value={descripcion}
        onChange={(e) => setDescripcion(e.target.value)}
      />

      {/* Botón para guardar */}
      <button onClick={guardarMovimiento}>Guardar Movimiento</button>
    </div>
  );
}

export default NuevoMovimiento;
