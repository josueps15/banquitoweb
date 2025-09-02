import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  getDoc,
  setDoc,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { db } from "../firebase/firebase";
import "./SolicitudesSocios.css";

function SolicitudesSocios() {
  const [usuarios, setUsuarios] = useState([]);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState(null);
  const [seccionActiva, setSeccionActiva] = useState(null); // 'solicitudes', 'creditos', 'ahorros'

  const [solicitudes, setSolicitudes] = useState([]);
  const [creditosActivos, setCreditosActivos] = useState([]);
  const [ahorros, setAhorros] = useState([]);
  const [totalAhorros, setTotalAhorros] = useState(0);

  const [loading, setLoading] = useState(false);

  // Cargar usuarios
  useEffect(() => {
    const fetchUsuarios = async () => {
      console.log("Cargando usuarios...");
      const q = query(collection(db, "usuariosdb"));
      const snapshot = await getDocs(q);
      const listaUsuarios = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      console.log("Usuarios cargados:", listaUsuarios.length);
      setUsuarios(listaUsuarios);
    };
    fetchUsuarios();
  }, []);

  // Cargar datos según usuario y sección
  useEffect(() => {
    if (!usuarioSeleccionado || !seccionActiva) return;

    console.log("Cargando datos para usuario:", usuarioSeleccionado.id);
    console.log("Sección activa:", seccionActiva);

    const fetchSolicitudes = async () => {
      setLoading(true);
      try {
        console.log("Consultando solicitudes en Firestore...");
        console.log("UID para consulta:", usuarioSeleccionado.id);
        const q = query(
          collection(db, "solicitudes"),
          where("uid", "==", usuarioSeleccionado.id),
          orderBy("fecha", "desc")
        );
        const snapshot = await getDocs(q);
        console.log("Solicitudes encontradas:", snapshot.size);
        const lista = snapshot.docs.map((docItem) => {
          const solicitud = { id: docItem.id, ...docItem.data() };
          solicitud.nombreCompleto =
            ((usuarioSeleccionado.nombres || "") + " " + (usuarioSeleccionado.apellidos || ""))
              .trim() || usuarioSeleccionado.email || "Usuario";
          return solicitud;
        });
        console.log("Solicitudes procesadas para mostrar:", lista.length);
        setSolicitudes(lista);
      } catch (error) {
        console.error("Error cargando solicitudes:", error);
      } finally {
        setLoading(false);
      }
    };

    const fetchCreditos = async () => {
      setLoading(true);
      try {
        console.log("Consultando créditos activos en Firestore...");
        const q = query(
          collection(db, "creditos"),
          where("uid", "==", usuarioSeleccionado.id),
          where("estado", "==", "activo")
        );
        const snapshot = await getDocs(q);
        console.log("Créditos activos encontrados:", snapshot.size);
        const lista = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setCreditosActivos(lista);
      } catch (error) {
        console.error("Error cargando créditos:", error);
      } finally {
        setLoading(false);
      }
    };

    const fetchAhorros = async () => {
      setLoading(true);
      try {
        console.log("Consultando ahorros en subcolección historial_ahorros...");
        const ahorrosRef = collection(db, "usuariosdb", usuarioSeleccionado.id, "historial_ahorros");
        const q = query(ahorrosRef, orderBy("fecha", "desc")); 
        const snapshot = await getDocs(q);
        console.log("Ahorros encontrados:", snapshot.size);
        const lista = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setAhorros(lista);
        // Sumar campo 'cantidad', no 'monto'
        const total = lista.reduce((acc, ahorro) => acc + (ahorro.cantidad || 0), 0);
        setTotalAhorros(total);
      } catch (error) {
        console.error("Error cargando ahorros:", error);
      } finally {
        setLoading(false);
      }
    };

    if (seccionActiva === "solicitudes") fetchSolicitudes();
    else if (seccionActiva === "creditos") fetchCreditos();
    else if (seccionActiva === "ahorros") fetchAhorros();
  }, [usuarioSeleccionado, seccionActiva]);

  // Función para crear crédito al aprobar la solicitud 
  const crearCredito = async (solicitud) => {
    try {
      if (!solicitud.usuarioData) {
        const usuarioRef = doc(db, "usuariosdb", solicitud.uid);
        const usuarioSnap = await getDoc(usuarioRef);
        if (usuarioSnap.exists()) {
          solicitud.usuarioData = usuarioSnap.data();
        } else {
          console.warn("No se encontró usuario para crear crédito");
          return;
        }
      }

      const plazoMeses = Number(solicitud.plazo) || 1;
      const monto = solicitud.monto || 0;
      const interesMensual = monto * 0.05;

      const creditoDocRef = doc(collection(db, "creditos"));
      await setDoc(creditoDocRef, {
        uid: solicitud.uid,
        nombres: solicitud.usuarioData.nombres || "",
        apellidos: solicitud.usuarioData.apellidos || "",
        monto: monto,
        plazoMeses: plazoMeses,
        interesMensual: interesMensual,
        cuotasRestantes: plazoMeses,
        fechaCreacion: new Date(),
        estado: "activo",
      });

      console.log("Crédito creado para la solicitud:", solicitud.id);
    } catch (error) {
      console.error("Error creando crédito:", error);
    }
  };

  // Función para actualizar estado de solicitud (igual que antes)
  const actualizarEstado = async (id, nuevoEstado) => {
    try {
      console.log(`Actualizando estado de solicitud ${id} a '${nuevoEstado}'`);
      await updateDoc(doc(db, "solicitudes", id), {
        estado: nuevoEstado,
        ultimaRevision: new Date(),
      });

      if (nuevoEstado === "aprobada") {
        const solicitudAprobada = solicitudes.find((s) => s.id === id);
        if (solicitudAprobada) {
          await crearCredito(solicitudAprobada);
        }
      }

      // Refrescar la sección de solicitudes para mostrar el cambio
      if (seccionActiva === "solicitudes" && usuarioSeleccionado) {
        console.log("Refrescando solicitudes después de actualizar estado...");
        setSeccionActiva(null);
        setTimeout(() => setSeccionActiva("solicitudes"), 100);
      }
    } catch (error) {
      console.error("Error actualizando estado:", error);
      alert("No se pudo actualizar el estado. Intenta de nuevo.");
    }
  };

  if (loading) return <p>Cargando datos...</p>;

  return (
    <div style={{ padding: "1rem" }}>
      <h3>Selecciona un usuario</h3>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        {usuarios.map((usuario) => (
          <button
            key={usuario.id}
            onClick={() => {
              console.log("Usuario seleccionado:", usuario.id);
              setUsuarioSeleccionado(usuario);
              setSeccionActiva(null);
              setSolicitudes([]);
              setCreditosActivos([]);
              setAhorros([]);
              setTotalAhorros(0);
            }}
            style={{
              minWidth: "180px",
              padding: "1rem",
              borderRadius: "12px",
              border: "1.5px solid #2a9d8f",
              backgroundColor:
                usuarioSeleccionado?.id === usuario.id ? "#e0f7f4" : "white",
              cursor: "pointer",
              boxShadow: "0 4px 8px rgba(42, 157, 143, 0.15)",
              color: "#1e1e1e",
              fontWeight: "600",
              textAlign: "center",
              transition: "background-color 0.3s ease",
              userSelect: "none",
            }}
          >
            {usuario.nombres || usuario.email || "Sin nombre"}
          </button>
        ))}
      </div>

      {usuarioSeleccionado && (
        <div
          style={{
            marginTop: "2rem",
            padding: "1.5rem",
            borderRadius: "16px",
            boxShadow: "0 12px 28px rgba(0, 0, 0, 0.1)",
            backgroundColor: "white",
            maxWidth: "600px",
          }}
        >
          <h3>Detalles de Usuario</h3>
          <p>
            <strong>Nombres:</strong> {usuarioSeleccionado.nombres || "No disponible"}
          </p>
          <p>
            <strong>Apellidos:</strong> {usuarioSeleccionado.apellidos || "No disponible"}
          </p>
          <p>
            <strong>Email:</strong> {usuarioSeleccionado.email || "No disponible"}
          </p>
          <p>
            <strong>Rol:</strong> {usuarioSeleccionado.rol || "No disponible"}
          </p>
          <p>
            <strong>Teléfono:</strong> {usuarioSeleccionado.telefono || "No disponible"}
          </p>
          <p>
            <strong>Residencia:</strong> {usuarioSeleccionado.residencia || "No disponible"}
          </p>

          <div
            style={{
              display: "flex",
              gap: "1rem",
              marginTop: "1rem",
              marginBottom: "1rem",
            }}
          >
            <button
              onClick={() => setSeccionActiva("solicitudes")}
              style={{
                padding: "0.6rem 1rem",
                borderRadius: "8px",
                cursor: "pointer",
                backgroundColor: seccionActiva === "solicitudes" ? "#2a9d8f" : "#1f6f64",
                color: "white",
                border: "none",
                fontWeight: "600",
                flex: 1,
                userSelect: "none",
                transition: "background-color 0.3s ease",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = "#24726d")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.backgroundColor =
                  seccionActiva === "solicitudes" ? "#2a9d8f" : "#1f6f64")
              }
            >
              Solicitudes realizadas
            </button>
            <button
              onClick={() => setSeccionActiva("creditos")}
              style={{
                padding: "0.6rem 1rem",
                borderRadius: "8px",
                cursor: "pointer",
                backgroundColor: seccionActiva === "creditos" ? "#2a9d8f" : "#1f6f64",
                color: "white",
                border: "none",
                fontWeight: "600",
                flex: 1,
                userSelect: "none",
                transition: "background-color 0.3s ease",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = "#24726d")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.backgroundColor =
                  seccionActiva === "creditos" ? "#2a9d8f" : "#1f6f64")
              }
            >
              Créditos
            </button>
            <button
              onClick={() => setSeccionActiva("ahorros")}
              style={{
                padding: "0.6rem 1rem",
                borderRadius: "8px",
                cursor: "pointer",
                backgroundColor: seccionActiva === "ahorros" ? "#2a9d8f" : "#1f6f64",
                color: "white",
                border: "none",
                fontWeight: "600",
                flex: 1,
                userSelect: "none",
                transition: "background-color 0.3s ease",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.backgroundColor = "#24726d")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.backgroundColor =
                  seccionActiva === "ahorros" ? "#2a9d8f" : "#1f6f64")
              }
            >
              Ahorros
            </button>
          </div>

          {/* Contenido según sección activa */}
          {seccionActiva === "solicitudes" && (
            <>
              {solicitudes.length === 0 ? (
                <p>No hay solicitudes registradas.</p>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                        Socio
                      </th>
                      <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                        Monto
                      </th>
                      <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                        Plazo (meses)
                      </th>
                      <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                        Fecha
                      </th>
                      <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                        Estado
                      </th>
                      <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {solicitudes.map((s) => (
                      <tr key={s.id}>
                        <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                          {s.nombreCompleto || s.uid}
                        </td>
                        <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                          ${s.monto}
                        </td>
                        <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                          {s.plazoMeses || s.plazo || "N/A"}
                        </td>
                        <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                          {s.fecha
                            ? new Date(s.fecha.seconds * 1000).toLocaleDateString()
                            : "N/A"}
                        </td>
                        <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                          {s.estado}
                        </td>
                        <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                          {s.estado === "pendiente" ? (
                            <>
                              <button
                                className="btn-aprobar"
                                onClick={() => actualizarEstado(s.id, "aprobada")}
                                style={{
                                  marginRight: "0.5rem",
                                  padding: "0.3rem 0.6rem",
                                  borderRadius: "5px",
                                  border: "none",
                                  backgroundColor: "#2a9d8f",
                                  color: "white",
                                  cursor: "pointer",
                                }}
                              >
                                Aprobar
                              </button>
                              <button
                                className="btn-rechazar"
                                onClick={() => actualizarEstado(s.id, "rechazada")}
                                style={{
                                  padding: "0.3rem 0.6rem",
                                  borderRadius: "5px",
                                  border: "none",
                                  backgroundColor: "#e76f51",
                                  color: "white",
                                  cursor: "pointer",
                                }}
                              >
                                Rechazar
                              </button>
                            </>
                          ) : (
                            <em>Revisada</em>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}

          {seccionActiva === "creditos" && (
            <>
              {creditosActivos.length === 0 ? (
                <p>No hay créditos activos para este usuario.</p>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                        ID
                      </th>
                      <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                        Monto
                      </th>
                      <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                        Fecha Inicio
                      </th>
                      <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                        Estado
                      </th>
                      <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                        Cuotas
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {creditosActivos.map((credito) => (
                      <tr key={credito.id}>
                        <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                          {credito.id}
                        </td>
                        <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                          ${credito.monto}
                        </td>
                        <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                                                    {credito.fechaCreacion
                            ? new Date(credito.fechaCreacion.seconds * 1000).toLocaleDateString()
                            : "N/A"}
                        </td>
                        <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                          {credito.estado}
                        </td>
                        <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                          {credito.cuotasRestantes}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}

          {seccionActiva === "ahorros" && (
            <>
              {ahorros.length === 0 ? (
                <p>No hay ahorros registrados para este usuario.</p>
              ) : (
                <>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                          Fecha
                        </th>
                        <th style={{ borderBottom: "1px solid #ddd", padding: "8px" }}>
                          Cantidad
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {ahorros.map((ahorro) => (
                        <tr key={ahorro.id}>
                          <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                            {ahorro.fecha
                              ? new Date(ahorro.fecha.seconds * 1000).toLocaleDateString()
                              : "N/A"}
                          </td>
                          <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                            ${ahorro.cantidad}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p style={{ fontWeight: "600", marginTop: "1rem" }}>
                    Total ahorrado: ${totalAhorros}
                  </p>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default SolicitudesSocios;

