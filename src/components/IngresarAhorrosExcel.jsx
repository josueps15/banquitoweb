import React, { useState } from "react";
import * as XLSX from "xlsx";
import { db } from "../firebase/firebase";
import { collection, doc, setDoc, getDocs, query, where } from "firebase/firestore";

// Componente para subir ahorros mediante un archivo Excel
const IngresarAhorrosExcel = () => {
  // --- Estados ---
  const [archivo, setArchivo] = useState(null);           // Archivo Excel seleccionado
  const [mensaje, setMensaje] = useState("");             // Mensaje de status o error
  const [procesando, setProcesando] = useState(false);    // Estado de procesamiento
  const [resumen, setResumen] = useState({ subidos: 0, errores: [] }); // Resumen de importación

  // --- Helper: parsear fecha desde Excel ---
  const parseFecha = (valor) => {
    if (!valor) return new Date();
    if (typeof valor === "number") {
      // Excel serial date
      return new Date(Math.round((valor - 25569) * 86400 * 1000));
    }
    const fecha = new Date(valor);
    if (!isNaN(fecha)) return fecha;
    return new Date();
  };

  // --- Manejar selección de archivo ---
  const handleArchivo = (e) => {
    setArchivo(e.target.files[0]);
    setMensaje("");
    setResumen({ subidos: 0, errores: [] });
  };

  // --- Subir y procesar el archivo Excel ---
  const subirAhorros = async () => {
    if (!archivo) {
      setMensaje("Por favor selecciona un archivo Excel.");
      return;
    }

    setProcesando(true);
    setMensaje("");
    setResumen({ subidos: 0, errores: [] });

    try {
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const hoja = workbook.Sheets[workbook.SheetNames[0]];
        const datos = XLSX.utils.sheet_to_json(hoja);

        let subidos = 0;
        let errores = [];

        // --- Procesar cada fila del Excel ---
        for (let fila of datos) {
          const { email, cantidad, fecha } = fila;
          if (!email || !cantidad) {
            errores.push(fila);
            continue;
          }

          // Buscar usuario por email
          const q = query(collection(db, "usuariosdb"), where("email", "==", email));
          const snapshot = await getDocs(q);

          if (!snapshot.empty) {
            const usuarioDoc = snapshot.docs[0];
            const usuarioId = usuarioDoc.id;

            // Crear documento en subcolección historial_ahorros
            const ahorrosRef = collection(db, "usuariosdb", usuarioId, "historial_ahorros");
            const docRef = doc(ahorrosRef);

            await setDoc(docRef, {
              cantidad: Number(cantidad),
              fecha: parseFecha(fecha),
              creadoPorExcel: true,
              registradoEn: new Date()
            });

            subidos++;
          } else {
            errores.push(fila);
          }
        }

        setResumen({ subidos, errores });
        setMensaje("Importación finalizada correctamente.");
      };

      reader.readAsArrayBuffer(archivo);
    } catch (error) {
      console.error("Error importando Excel:", error);
      setMensaje("Ocurrió un error al procesar el archivo.");
    } finally {
      setProcesando(false);
      setArchivo(null);
    }
  };

  return (
    <div style={{
      padding: "1rem",
      borderRadius: "12px",
      backgroundColor: "#f9f9f9",
      boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
      maxWidth: "600px"
    }}>
      <h2>Subir archivo Excel con ahorros</h2>
      <p>El archivo debe contener al menos las columnas: <strong>email, cantidad, fecha</strong> (fecha opcional).</p>
      
      {/* Input para seleccionar archivo */}
      <input type="file" accept=".xlsx, .xls" onChange={handleArchivo} style={{ margin: "1rem 0" }} />

      {/* Botón para subir */}
      <button
        onClick={subirAhorros}
        disabled={procesando}
        style={{
          padding: "0.6rem 1.2rem",
          borderRadius: "8px",
          border: "none",
          backgroundColor: "#2a9d8f",
          color: "white",
          fontWeight: "600",
          cursor: "pointer"
        }}
      >
        {procesando ? "Procesando..." : "Subir ahorros"}
      </button>

      {/* Indicador de procesamiento */}
      {procesando && (
        <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginTop: "1rem" }}>
          <p>📤 Subiendo y actualizando datos...</p>
          <div style={{
            width: "20px",
            height: "20px",
            border: "3px solid #2a9d8f",
            borderTop: "3px solid transparent",
            borderRadius: "50%",
            animation: "girar 1s linear infinite"
          }} />
        </div>
      )}

      {/* Mensaje de status */}
      {!procesando && mensaje && (
        <p style={{
          marginTop: "1rem",
          padding: "0.8rem",
          borderRadius: "8px",
          backgroundColor: "#e6f7ff",
          border: "1px solid #91d5ff"
        }}>
          {mensaje}
        </p>
      )}

      {/* Resumen de filas subidas y errores */}
      {!procesando && resumen.subidos > 0 && (
        <div style={{ marginTop: "1rem" }}>
          <p>✅ Filas subidas: {resumen.subidos}</p>
          {resumen.errores.length > 0 && <p>⚠ Filas con errores o usuarios no encontrados: {resumen.errores.length}</p>}
        </div>
      )}

      {/* Animación girar */}
      <style>{`
        @keyframes girar {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default IngresarAhorrosExcel;
