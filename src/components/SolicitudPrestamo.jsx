import React, { useState, useEffect } from "react";
import { addDoc, collection, updateDoc, doc, query, where, getDocs, onSnapshot } from "firebase/firestore";
import { db } from "../firebase/firebase";
import { useAuth } from "../context/AuthContext";
import styled, { keyframes, css } from "styled-components";

/* --- Animación para el estado "enviando" --- */
const pulse = keyframes`
  0% { transform: scale(1); }
  50% { transform: scale(1.05); }
  100% { transform: scale(1); }
`;

/* --- Styled Button con animaciones --- */
const BotonEnviar = styled.button`
  padding: 1rem 1.8rem;
  font-size: 1.15rem;
  background-color: var(--color-accent);
  color: var(--color-text-light);
  border: none;
  border-radius: 12px;
  cursor: pointer;
  font-weight: 700;
  align-self: center;
  max-width: 240px;
  transition: background-color 0.3s ease, transform 0.2s ease, box-shadow 0.3s ease;
  box-shadow: 0 6px 18px rgba(231, 111, 81, 0.35);
  user-select: none;

  &:hover {
    background-color: var(--color-accent-light);
    transform: scale(1.05);
    box-shadow: 0 8px 22px rgba(231, 111, 81, 0.45);
  }

  &:active {
    background-color: #d94f3f;
    transform: scale(0.97);
    box-shadow: 0 4px 12px rgba(231, 111, 81, 0.35);
  }

  &:disabled {
    cursor: not-allowed;
    box-shadow: none;
    transform: none;
  }

  ${(props) =>
    props.$enviando &&
    css`
      background-color: black;
      color: white;
      animation: ${pulse} 1s infinite;
    `}
`;

function SolicitudPrestamo({ setSolicitudes }) {
  const { user } = useAuth();
  const [monto, setMonto] = useState("");
  const [motivo, setMotivo] = useState("");
  const [plazo, setPlazo] = useState("1");
  const [editando, setEditando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [solicitudPendiente, setSolicitudPendiente] = useState(null);
  const [solicitudesUsuario, setSolicitudesUsuario] = useState([]);
  const [creditosActivos, setCreditosActivos] = useState([]);

  /* --- Listener en tiempo real para solicitudes del usuario --- */
  useEffect(() => {
    if (!user?.uid) return;
    const q = query(collection(db, "solicitudes"), where("uid", "==", user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setSolicitudesUsuario(data);
      setSolicitudes(data);
      setSolicitudPendiente(data.find((s) => s.estado === "pendiente") || null);
    });
    return () => unsubscribe();
  }, [user, setSolicitudes]);

  /* --- Cargar créditos activos --- */
  useEffect(() => {
    const cargarCreditosActivos = async () => {
      if (!user?.uid) return;
      try {
        const q = query(collection(db, "creditos"), where("uid", "==", user.uid), where("estado", "==", "activo"));
        const snapshot = await getDocs(q);
        const creditos = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setCreditosActivos(creditos);
      } catch (error) {
        console.error("Error cargando créditos activos:", error);
      }
    };
    cargarCreditosActivos();
  }, [user]);

  const tieneSolicitudPendiente = solicitudesUsuario.some((s) => s.estado === "pendiente");
  const tieneCreditoActivo = creditosActivos.length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const montoNum = Number(monto);

    if (isNaN(montoNum) || montoNum <= 0) {
      alert("El monto debe ser un número positivo mayor que cero.");
      return;
    }

    if (!solicitudPendiente && tieneCreditoActivo) {
      alert("Tienes un crédito activo. Debes terminarlo para poder solicitar uno nuevo.");
      return;
    }

    if (!solicitudPendiente && tieneSolicitudPendiente) {
      alert("Ya tienes una solicitud pendiente. Espera su revisión antes de enviar otra.");
      return;
    }

    setEnviando(true);

    try {
      if (solicitudPendiente?.id) {
        const docRef = doc(db, "solicitudes", solicitudPendiente.id);
        await updateDoc(docRef, {
          monto: montoNum,
          motivo,
          plazo,
          estado: "pendiente",
          fecha: new Date(),
        });
      } else {
        const nueva = {
          uid: user.uid,
          nombre: user.displayName || "Usuario",
          monto: montoNum,
          motivo,
          plazo,
          estado: "pendiente",
          fecha: new Date(),
        };
        const docRef = await addDoc(collection(db, "solicitudes"), nueva);
        nueva.id = docRef.id;
        setSolicitudPendiente(nueva);
      }

      setEditando(false);
      setMonto("");
      setMotivo("");
      setPlazo("1");
    } catch (error) {
      console.error("Error al guardar solicitud:", error);
      alert("Hubo un error al enviar la solicitud. Intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  };

  /* --- Render --- */
  if (solicitudPendiente && !editando) {
    return (
      <div className="solicitud-pendiente">
        <h3>Solicitud actual</h3>
        <p>
          <strong>Monto:</strong> ${solicitudPendiente.monto}
        </p>
        <p>
          <strong>Motivo:</strong> {solicitudPendiente.motivo}
        </p>
        <p>
          <strong>Plazo:</strong> {solicitudPendiente.plazo} {solicitudPendiente.plazo === "1" ? "mes" : "meses"}
        </p>
        <p>
          <strong>Estado:</strong> {solicitudPendiente.estado}
        </p>
        {solicitudPendiente.estado !== "aprobada" && (
          <BotonEnviar onClick={() => setEditando(true)}>Editar y reenviar</BotonEnviar>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="formulario-solicitud">
      <label>Monto del préstamo:</label>
      <input type="number" min="1" value={monto} onChange={(e) => setMonto(e.target.value)} required />
      <label>Motivo:</label>
      <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} required />
      <label>Plazo en meses:</label>
      <select value={plazo} onChange={(e) => setPlazo(e.target.value)} required>
        {[1, 2, 3, 4, 5, 6].map((m) => (
          <option key={m} value={m}>
            {m} {m === 1 ? "mes" : "meses"}
          </option>
        ))}
      </select>
      <BotonEnviar type="submit" disabled={enviando} $enviando={enviando}>
        {enviando ? "Enviando..." : solicitudPendiente ? "Reenviar solicitud" : "Enviar solicitud"}
      </BotonEnviar>
    </form>
  );
}

export default SolicitudPrestamo;

