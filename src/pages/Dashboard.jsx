import React, { useState, useEffect } from "react";
import LogoutButton from "../components/LogoutButton";
import SolicitudPrestamo from '../components/SolicitudPrestamo';
import { 
  getSolicitudesByUser, 
  getCurrentUserData, 
  updatePhoneNumber, 
  eliminarSolicitudPorId,
  ocultarSolicitud,
  getTotalAhorro,
} from '../firebase/api'; 
import { FaUserCog, FaPiggyBank, FaFileSignature, FaReceipt, FaTimes } from "react-icons/fa";
import { onSnapshot, query, where, collection, orderBy } from "firebase/firestore";
import { db, auth } from "../firebase/firebase";  
import "./dashboard.css";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function Dashboard() {
  const [activeTab, setActiveTab] = useState("");
  const [solicitudes, setSolicitudes] = useState([]);
  const [solicitudActiva, setSolicitudActiva] = useState(null);
  const [userData, setUserData] = useState(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [totalAhorrado, setTotalAhorrado] = useState(0);
  const [creditosActivos, setCreditosActivos] = useState([]);
  const [historialAhorros, setHistorialAhorros] = useState([]);
  const [loading, setLoading] = useState(true);

  // Variables para edición del perfil
  const [editPerfil, setEditPerfil] = useState(false);
  const [formData, setFormData] = useState({
    nombres: "",
    apellidos: "",
    telefono: "",
    fechaNacimiento: "",
    residencia: ""
  });

  useEffect(() => {
    if (userData) {
      setFormData({
        nombres: userData.nombres || "",
        apellidos: userData.apellidos || "",
        telefono: userData.telefono || "",
        fechaNacimiento: userData.fechaNacimiento || "",
        residencia: userData.residencia || ""
      });
    }
  }, [userData]);

  // Carga inicial de datos
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        setLoading(true);
        try {
          const [data, userData] = await Promise.all([
            getSolicitudesByUser(),
            getCurrentUserData(),
          ]);

          setUserData(userData);

          const total = await getTotalAhorro();
          setTotalAhorrado(total);

          const solicitudesVisibles = data.filter(sol => {
            if (!userData?.solicitudesOcultadas) return true;
            return !userData.solicitudesOcultadas.includes(sol.id);
          });

          setSolicitudes(solicitudesVisibles);

          const pendiente = solicitudesVisibles.find(sol => sol.estado === "pendiente");
          setSolicitudActiva(pendiente || null);

          setShowWelcome(true);
        } catch (error) {
          console.error("Error cargando datos:", error);
        }
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const generarPDFHistorial = () => {
    const doc = new jsPDF();

    doc.text("Historial de Ahorros", 14, 15);

    const tabla = historialAhorros.map(({ cantidad, fecha }) => [
      fecha?.toDate ? fecha.toDate().toLocaleDateString() : fecha,
      `$${cantidad.toFixed(2)}`,
    ]);

    autoTable(doc, {
      head: [["Fecha", "Monto"]],
      body: tabla,
      startY: 25,
    });

    doc.save("historial_ahorros.pdf");
  };

  // Listener de créditos activos y sus cuotas
  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, "creditos"),
      where("uid", "==", auth.currentUser.uid),
      where("estado", "==", "activo")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docs.forEach((docCredito) => {
        const credito = { id: docCredito.id, ...docCredito.data() };

        const cuotasRef = collection(db, "creditos", docCredito.id, "cuotas");
        onSnapshot(cuotasRef, (cuotasSnap) => {
          const cuotas = cuotasSnap.docs
            .map(c => ({
              id: c.id,
              ...c.data(),
              estado: (c.data().estado ?? "pendiente").toLowerCase()
            }))
            .sort((a, b) => a.numero - b.numero);

          setCreditosActivos(prev => {
            const otros = prev.filter(c => c.id !== docCredito.id);
            return [...otros, { ...credito, cuotas }];
          });
        });
      });
    });

    return () => unsubscribe();
  }, []);

  // Listener historial de ahorros
  useEffect(() => {
    if (!auth.currentUser) return;

    const ahorrosRef = collection(db, "usuariosdb", auth.currentUser.uid, "historial_ahorros");
    const q = query(ahorrosRef, orderBy("fecha", "desc"));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const ahorros = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setHistorialAhorros(ahorros);
    });

    return () => unsubscribe();
  }, []);

  const handleEliminarSolicitud = async (id) => {
    if (!window.confirm("¿Estás seguro que quieres eliminar esta solicitud?")) return;
    const exito = await eliminarSolicitudPorId(id);
    if (exito) {
      setSolicitudes(prev => prev.filter(s => s.id !== id));
      if (solicitudActiva && solicitudActiva.id === id) setSolicitudActiva(null);
    } else {
      alert("Error al eliminar la solicitud. Intenta nuevamente.");
    }
  };

  const handleOcultarSolicitud = async (id) => {
    const exito = await ocultarSolicitud(id);
    if (exito) {
      setSolicitudes(prev => prev.filter(s => s.id !== id));
      setUserData(prev => {
        if (!prev) return prev;
        const nuevasOcultas = prev.solicitudesOcultadas ? [...prev.solicitudesOcultadas, id] : [id];
        return { ...prev, solicitudesOcultadas: nuevasOcultas };
      });
    } else {
      alert("Error al ocultar la solicitud. Intenta nuevamente.");
    }
  };

  const calcularCuotas = (monto, plazoMeses, fechaInicio = new Date(), cuotasFirestore = []) => {
    if (cuotasFirestore && cuotasFirestore.length > 0) {
      return cuotasFirestore
        .map(cuota => ({
          ...cuota,
          capitalMensual: cuota.capitalMensual ?? monto / plazoMeses,
          interes: cuota.interes ?? (monto - (monto / plazoMeses) * (cuota.numero - 1)) * 0.05,
          totalCuota: cuota.total ?? (cuota.capitalMensual + (cuota.interes ?? 0)),
          fechaVencimiento: cuota.fechaVencimiento?.toDate ? cuota.fechaVencimiento.toDate() : new Date(fechaInicio.setMonth(fechaInicio.getMonth() + cuota.numero)),
          estado: (cuota.estado ?? "pendiente").toLowerCase()
        }))
        .sort((a, b) => a.numero - b.numero);
    }

    const cuotas = [];
    const capitalMensual = monto / plazoMeses;
    for (let i = 1; i <= plazoMeses; i++) {
      const saldoPendiente = monto - capitalMensual * (i - 1);
      const interes = saldoPendiente * 0.05;
      const totalCuota = capitalMensual + interes;

      const fechaVencimiento = new Date(fechaInicio);
      fechaVencimiento.setMonth(fechaVencimiento.getMonth() + i);

      cuotas.push({
        numero: i,
        capitalMensual,
        interes,
        totalCuota,
        fechaVencimiento,
        estado: "pendiente",
      });
    }
    return cuotas;
  };

  // Función para guardar edición de perfil
  const handleSavePerfil = async () => {
    setUserData({ ...userData, ...formData });
    setEditPerfil(false);
  };

  // --- Renderizado de secciones ---
  const renderPerfil = () => (
    <div className="perfil-section contenido-animado" style={{ background: "#fff", padding: "20px", borderRadius: "8px", boxShadow: "0px 2px 8px rgba(0,0,0,0.1)" }}>
      <h2>Perfil del Socio</h2>
      {userData ? (
        <>
          {editPerfil ? (
            <>
              <p><strong>Nombres:</strong> <input value={formData.nombres} onChange={(e) => setFormData({...formData, nombres: e.target.value})} /></p>
              <p><strong>Apellidos:</strong> <input value={formData.apellidos} onChange={(e) => setFormData({...formData, apellidos: e.target.value})} /></p>
              <p><strong>Teléfono:</strong> <input value={formData.telefono} onChange={(e) => setFormData({...formData, telefono: e.target.value})} /></p>
              <p><strong>Fecha de nacimiento:</strong> <input type="date" value={formData.fechaNacimiento} onChange={(e) => setFormData({...formData, fechaNacimiento: e.target.value})} /></p>
                            <p><strong>Residencia:</strong> <input value={formData.residencia} onChange={(e) => setFormData({...formData, residencia: e.target.value})} /></p>
              <p><strong>Correo:</strong> {userData.email}</p>
              <p><strong>Rol:</strong> {userData.rol}</p>
              <button onClick={handleSavePerfil}>Guardar</button>
              <button onClick={() => { setEditPerfil(false); setFormData({
                nombres: userData.nombres || "",
                apellidos: userData.apellidos || "",
                telefono: userData.telefono || "",
                fechaNacimiento: userData.fechaNacimiento || "",
                residencia: userData.residencia || ""
              })}}>Cancelar</button>
            </>
          ) : (
            <>
              <p><strong>Nombres:</strong> {userData.nombres}</p>
              <p><strong>Apellidos:</strong> {userData.apellidos}</p>
              <p><strong>Teléfono:</strong> {userData.telefono || "No registrado"}</p>
              <p><strong>Fecha de nacimiento:</strong> {userData.fechaNacimiento}</p>
              <p><strong>Residencia:</strong> {userData.residencia}</p>
              <p><strong>Correo:</strong> {userData.email}</p>
              <p><strong>Rol:</strong> {userData.rol}</p>
              <button onClick={() => setEditPerfil(true)}>Editar Información</button>
            </>
          )}
        </>
      ) : (
        <p>Cargando datos del perfil...</p>
      )}
    </div>
  );

  const renderAhorros = () => (
    <div className="ahorros-section contenido-animado" style={{ background: "#fff", padding: "20px", borderRadius: "8px", boxShadow: "0px 2px 8px rgba(0,0,0,0.1)" }}>
      <h2>Historial de Ahorros</h2>
      <button onClick={generarPDFHistorial} className="btn-descargar-pdf">
        Descargar PDF
      </button>

      {historialAhorros.length === 0 ? (
        <p>No tienes ahorros registrados.</p>
      ) : (
        <table className="tabla-ahorros">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Monto</th>
            </tr>
          </thead>
          <tbody>
            {historialAhorros.map(({ id, cantidad, fecha }) => (
              <tr key={id}>
                <td>{fecha?.toDate ? fecha.toDate().toLocaleDateString() : fecha}</td>
                <td>${cantidad.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  const renderCreditos = () => (
    <div className="creditos-section contenido-animado" style={{ background: "#fff", padding: "20px", borderRadius: "8px", boxShadow: "0px 2px 8px rgba(0,0,0,0.1)" }}>
      <h2>Préstamos Activos</h2>
      {creditosActivos.length === 0 ? (
        <p>No tienes préstamos activos actualmente.</p>
      ) : (
        creditosActivos.map((prestamo, idx) => {
          const cuotasFirestore = prestamo.cuotas || [];
          const cuotas = calcularCuotas(
            prestamo.monto, 
            prestamo.plazoMeses, 
            prestamo.fechaCreacion?.toDate ? prestamo.fechaCreacion.toDate() : new Date(),
            cuotasFirestore
          );

          return (
            <div key={prestamo.id} className="tarjeta-prestamo" style={{ background: "#fff", padding: "15px", borderRadius: "8px", marginBottom: "15px", boxShadow: "0px 2px 8px rgba(0,0,0,0.1)" }}>
              <h3>Préstamo #{idx + 1}</h3>
              <p><strong>Monto:</strong> ${prestamo.monto.toLocaleString("es-EC", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              <p><strong>Plazo:</strong> {prestamo.plazoMeses} meses</p>
              <p><strong>Cuotas Restantes:</strong> {prestamo.cuotasRestantes ?? "No disponible"}</p>
              <table className="tabla-cuotas">
                <thead>
                  <tr>
                    <th>Mes</th>
                    <th>Pago Capital</th>
                    <th>Interés (5%)</th>
                    <th>Total Cuota</th>
                    <th>Fecha Vencimiento</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {cuotas
                    .slice()
                    .sort((a, b) => a.numero - b.numero)
                    .map(({ numero, capitalMensual, interes, totalCuota, fechaVencimiento, estado }) => (
                      <tr key={numero}>
                        <td>{numero}</td>
                        <td>${capitalMensual.toFixed(2)}</td>
                        <td>${interes.toFixed(2)}</td>
                        <td>${totalCuota.toFixed(2)}</td>
                        <td>{fechaVencimiento.toLocaleDateString()}</td>
                        <td className={estado === "pagada" ? "estado-pagada" : "estado-pendiente"}>{estado}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          );
        })
      )}
    </div>
  );

  const renderSolicitud = () => (
    <div className="solicitud-section contenido-animado" style={{ background: "#fff", padding: "20px", borderRadius: "8px", boxShadow: "0px 2px 8px rgba(0,0,0,0.1)" }}>
      <h2>Solicitud de Préstamo</h2>
      {solicitudes.length > 0 && (
        <div className="tarjeta-solicitud-flotante">
          {solicitudes
            .filter(sol => sol.estado !== "pendiente")
            .map((sol, idx) => (
              <div key={sol.id} className="tarjeta-solicitud" style={{ background: "#fff", padding: "15px", borderRadius: "8px", marginBottom: "10px", boxShadow: "0px 2px 8px rgba(0,0,0,0.1)" }}>
                <h3>Solicitud #{idx + 1}</h3>
                <p><strong>Monto:</strong> ${sol.monto.toLocaleString("es-EC", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                <p><strong>Motivo:</strong> {sol.motivo}</p>
                <p><strong>Plazo:</strong> {sol.plazoMeses} meses</p>
                <p><strong>Estado:</strong> <span className={`estado-${sol.estado}`}>{sol.estado}</span></p>
                <div className="acciones-solicitud">
                  {sol.estado === "pendiente" ? (
                    <>
                      <button onClick={() => setSolicitudActiva(sol)}>Editar</button>
                      <button onClick={() => handleEliminarSolicitud(sol.id)}>Eliminar</button>
                      <input
                        type="date"
                        value={sol.fechaEditada || (sol.fecha?.toDate ? sol.fecha.toDate().toISOString().split("T")[0] : "")}
                        onChange={(e) => {
                          const nuevasSolicitudes = solicitudes.map(sItem =>
                            sItem.id === sol.id ? { ...sItem, fechaEditada: new Date(e.target.value) } : sItem
                          );
                          setSolicitudes(nuevasSolicitudes);
                        }}
                      />
                    </>
                  ) : (
                    <button onClick={() => handleOcultarSolicitud(sol.id)} title="Ocultar solicitud">
                      <FaTimes />
                    </button>
                  )}
                </div>
              </div>
            ))}
        </div>
      )}
      {(!solicitudActiva || solicitudActiva.estado !== "pendiente") && (
        <p>Llena el siguiente formulario para solicitar un préstamo.</p>
      )}
      <SolicitudPrestamo
        solicitudPendiente={solicitudActiva}
        setSolicitudPendiente={setSolicitudActiva}
        setSolicitudes={setSolicitudes}
        creditosActivos={creditosActivos}
      />
    </div>
  );

  const renderContenido = () => {
    switch (activeTab) {
      case "perfil":
        return renderPerfil();
      case "ahorros":
        return renderAhorros();
      case "creditos":
        return renderCreditos();
      case "solicitud":
        return renderSolicitud();
      default:
        return <p className="contenido-animado">Selecciona una opción del menú para comenzar.</p>;
    }
  };

  return (
    <div className="dashboard-fullscreen">
      <h1 className={`bienvenida-nombre ${showWelcome ? "visible" : ""}`}>
        ¡Bienvenido, {userData?.nombres || "socio"}!
      </h1>
      <p className="dashboard-subtitle">Selecciona una opción para continuar</p>

      <div className="saldo-container">
        <div className="saldo-card">
          <div className="saldo-info">
            <span className="saldo-label">Total Ahorrado</span>
            <span className="saldo-monto">
              ${totalAhorrado.toLocaleString("es-EC", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <span className="saldo-icono">💰</span>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-card card-perfil" onClick={() => setActiveTab("perfil")} tabIndex={0}>
          <FaUserCog className="card-icon" />
          <h3>Perfil</h3>
          <p>Configuración personal</p>
        </div>
        <div className="dashboard-card card-ahorros" onClick={() => setActiveTab("ahorros")} tabIndex={0}>
          <FaPiggyBank className="card-icon" />
          <h3>Ahorros</h3>
          <p>Saldo y utilidades</p>
        </div>
        <div
          className="dashboard-card card-solicitud"
          onClick={() => creditosActivos.length === 0 && setActiveTab("solicitud")}
          tabIndex={0}
          title={creditosActivos.length > 0 ? "Debes terminar tu crédito activo para solicitar otro" : ""}
        >
          <FaFileSignature className="card-icon" />
          <h3>Solicitar Préstamo</h3>
          <p>Formulario fácil</p>
        </div>
        <div className="dashboard-card card-creditos" onClick={() => setActiveTab("creditos")} tabIndex={0}>
          <FaReceipt className="card-icon" />
          <h3>Préstamos</h3>
          <p>Estado de créditos</p>
        </div>
      </div>

      <div className="contenido-dashboard">{renderContenido()}</div>

      <div className="logout-container">
        <LogoutButton />
      </div>

      {loading && <div className="loading-overlay">Cargando datos...</div>}
    </div>
  );
}

export default Dashboard;
