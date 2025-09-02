import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  addDoc,
  doc,
  updateDoc,
  getDoc,
  setDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { db } from "../firebase/firebase";
import "./SolicitudesSocios.css";


function SolicitudesSocios() {
  // --------------------------- STATE PRINCIPAL -----------------------------------------
  const [usuarios, setUsuarios] = useState([]);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState(null);
  const [seccionActiva, setSeccionActiva] = useState(null); // 'solicitudes', 'creditos', 'ahorros'

  const [solicitudes, setSolicitudes] = useState([]);
  const [creditosActivos, setCreditosActivos] = useState([]);
  const [ahorros, setAhorros] = useState([]);
  const [totalAhorros, setTotalAhorros] = useState(0);

  const [loading, setLoading] = useState(false);

  // --------------------------- STATE EDICIÓN USUARIO -----------------------------------
  const [editandoUsuario, setEditandoUsuario] = useState(false);
  const [formUsuario, setFormUsuario] = useState({
    nombres: "",
    apellidos: "",
    email: "",
    rol: "",
    telefono: "",
    residencia: "",
    fechaNacimiento: "",
  });
  const [guardandoUsuario, setGuardandoUsuario] = useState(false);

  const btnPrimario = {
  padding: "0.5rem 1rem",
  backgroundColor: "#2a9d8f",
  color: "#fff",
  border: "none",
  borderRadius: "8px",
  cursor: "pointer",
};

const actualizarEstadoconCuotas = async (solicitudId, nuevoEstado) => {
  try {
    const solicitudRef = doc(db, "solicitudes", solicitudId);

    if (nuevoEstado === "aprobada") {
      const solicitudSnap = await getDoc(solicitudRef);
      if (!solicitudSnap.exists()) throw new Error("Solicitud no encontrada");
      const solicitudData = solicitudSnap.data();

      // Crear crédito
      const creditoData = {
        uid: solicitudData.uid,
        monto: Number(solicitudData.monto),
        plazoMeses: Number(solicitudData.plazoMeses || solicitudData.plazo),
        cuotasRestantes: Number(solicitudData.plazoMeses || solicitudData.plazo),
        estado: "activo",
        fechaCreacion: new Date(),
      };
      const creditoRef = await addDoc(collection(db, "creditos"), creditoData);

      // Generar cuotas automáticas
      const fechaInicio = new Date();
      const plazoNum = creditoData.plazoMeses;
      const capitalPorCuota = creditoData.monto / plazoNum;
      let capitalRestante = creditoData.monto;

      for (let i = 1; i <= plazoNum; i++) {
        const interes = capitalRestante * 0.05;
        const total = capitalPorCuota + interes;

        const fechaVencimiento = new Date(fechaInicio.getTime());
        fechaVencimiento.setMonth(fechaInicio.getMonth() + i);

        await addDoc(
          collection(db, "creditos", creditoRef.id, "cuotas"),
          {
            numero: i,
            monto: capitalPorCuota,
            interes,
            total,
            estado: "pendiente",
            fechaVencimiento,
          }
        );

        capitalRestante -= capitalPorCuota;
      }
    }

    await updateDoc(solicitudRef, { estado: nuevoEstado });
    alert(`Solicitud ${nuevoEstado} correctamente`);
  } catch (err) {
    console.error("Error actualizando estado:", err);
    alert("Hubo un error al actualizar el estado: " + err.message);
  }
};




// --------------------------- CRUD CREDITOS (ADMIN) ---------------------------
const [mostrandoFormCredito, setMostrandoFormCredito] = useState(false);
const [nuevoCredito, setNuevoCredito] = useState({ monto: "", plazoMeses: "" });
const [cuotas, setCuotas] = useState([]);
const [creditoSeleccionado, setCreditoSeleccionado] = useState(null);
const [editandoCreditoId, setEditandoCreditoId] = useState(null);
const [procesandoCredito, setProcesandoCredito] = useState(false);

// --------------------------- Iniciar creación de crédito ---------------------------
const iniciarNuevoCredito = (usuario) => {
  setUsuarioSeleccionado(usuario);
  setNuevoCredito({ monto: "", plazoMeses: "" });
  setEditandoCreditoId(null);
  setMostrandoFormCredito(true);
};

// --------------------------- Guardar crédito + generar cuotas automáticas ---------------------------
const guardarCredito = async (usuarioId, monto, plazoMeses) => {
  if (!usuarioId) {
    alert("❌ El usuarioId es inválido o está vacío.");
    return;
  }

  setProcesandoCredito(true);

  try {
    const montoNum = parseFloat(monto);
    const plazoNum = parseInt(plazoMeses, 10);

    if (isNaN(montoNum) || montoNum <= 0) throw new Error("Monto debe ser un número mayor que 0.");
    if (isNaN(plazoNum) || plazoNum <= 0) throw new Error("Plazo debe ser un número mayor que 0.");

    // 1️⃣ Crear el crédito principal
    const creditoData = {
      uid: usuarioId,
      monto: montoNum,
      plazoMeses: plazoNum,
      cuotasRestantes: plazoNum,
      estado: "activo",
      fechaCreacion: new Date(),
    };

    const creditoRef = await addDoc(collection(db, "creditos"), creditoData);
    console.log("✅ Crédito creado con ID:", creditoRef.id);

    // 2️⃣ Generar cuotas automáticas con interés sobre capital restante
    const fechaInicio = new Date();
    const capitalPorCuota = montoNum / plazoNum;
    let capitalRestante = montoNum;

    for (let i = 1; i <= plazoNum; i++) {
      const interes = capitalRestante * 0.05; // 5% sobre capital restante
      const total = capitalPorCuota + interes;

      const fechaVencimiento = new Date(fechaInicio.getTime());
      fechaVencimiento.setMonth(fechaInicio.getMonth() + i);

      await addDoc(collection(db, "creditos", creditoRef.id, "cuotas"), {
        numero: i,
        monto: capitalPorCuota,
        interes,
        total,
        estado: "pendiente",
        fechaVencimiento,
      });

      capitalRestante -= capitalPorCuota;
    }

    // 3️⃣ Refrescar créditos en UI
    if (usuarioSeleccionado?.id) {
      await cargarCreditos(usuarioSeleccionado.id);
    }

    alert("✅ Crédito y cuotas generadas correctamente");
    setMostrandoFormCredito(false);
    setNuevoCredito({ monto: "", plazoMeses: "" });
  } catch (err) {
    console.error("❌ Error al guardar crédito:", err);
    alert("❌ Error al guardar crédito: " + err.message);
  } finally {
    setProcesandoCredito(false);
  }
};

// --------------------------- Iniciar edición de crédito ---------------------------
const iniciarEdicionCredito = (credito) => {
  setEditandoCreditoId(credito.id);
  setNuevoCredito({ monto: credito.monto, plazoMeses: credito.plazoMeses || credito.plazo });
  setMostrandoFormCredito(true);
};

// --------------------------- Guardar cambios de crédito editado ---------------------------
const guardarEdicionCredito = async (creditoId) => {
  if (!creditoId) return;

  setProcesandoCredito(true);

  try {
    const montoNum = parseFloat(nuevoCredito.monto);
    const plazoNum = parseInt(nuevoCredito.plazoMeses, 10);

    if (isNaN(montoNum) || montoNum <= 0) throw new Error("Monto debe ser mayor que 0");
    if (isNaN(plazoNum) || plazoNum <= 0) throw new Error("Plazo debe ser mayor que 0");

    const creditoRef = doc(db, "creditos", creditoId);

    await updateDoc(creditoRef, {
      monto: montoNum,
      plazoMeses: plazoNum,
    });

    // Actualizar UI local
    setCreditosActivos(prev => prev.map(c => c.id === creditoId ? { ...c, monto: montoNum, plazoMeses: plazoNum } : c));

    setEditandoCreditoId(null);
    setNuevoCredito({ monto: "", plazoMeses: "" });
    setMostrandoFormCredito(false);

    alert("✅ Crédito actualizado correctamente");
  } catch (err) {
    console.error("Error editando crédito:", err);
    alert("❌ Error al actualizar el crédito: " + err.message);
  } finally {
    setProcesandoCredito(false);
  }
};

// --------------------------- Cancelar edición de crédito ---------------------------
const cancelarEdicionCredito = () => {
  setEditandoCreditoId(null);
  setNuevoCredito({ monto: "", plazoMeses: "" });
  setMostrandoFormCredito(false);
};


// --------------------------- Aprobar solicitud y generar crédito automáticamente ---------------------------
const aprobarSolicitudconCuotas = async (solicitud) => {
  if (!solicitud?.uid || !solicitud?.monto || !solicitud?.plazo) {
    alert("Datos de la solicitud incompletos.");
    return;
  }

  setProcesandoCredito(true);

  try {
    // 1️⃣ Crear el crédito y sus cuotas usando la función existente
    await guardarCredito(solicitud.uid, solicitud.monto, Number(solicitud.plazo));

    // 2️⃣ Actualizar la solicitud como aprobada
    const solicitudRef = doc(db, "solicitudes", solicitud.id);
    await updateDoc(solicitudRef, { estado: "aprobada", fechaAprobacion: new Date() });

    alert("✅ Solicitud aprobada y crédito con cuotas generado correctamente");

    // 3️⃣ Recargar créditos del usuario seleccionado (si aplica)
    if (usuarioSeleccionado?.id) {
      await cargarCreditos(usuarioSeleccionado.id);
    }

  } catch (error) {
    console.error("Error al aprobar la solicitud:", error);
    alert("❌ Error al aprobar la solicitud: " + error.message);
  } finally {
    setProcesandoCredito(false);
  
  }
};



// --------------------------- Cargar créditos activos de un usuario ---------------------------
const cargarCreditos = async (usuarioId) => {
  try {
    const q = query(
      collection(db, "creditos"),
      where("uid", "==", usuarioId),
      where("estado", "==", "activo")
    );
    const snapshot = await getDocs(q);
    const lista = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    }));
    setCreditosActivos(lista);
  } catch (err) {
    console.error("Error cargando créditos:", err);
  }
};

// --------------------------- Seleccionar crédito y cargar sus cuotas ---------------------------
const verCuotas = async (credito) => {
  setCreditoSeleccionado(credito);
  try {
    const snapshot = await getDocs(collection(db, "creditos", credito.id, "cuotas"));
    const listaCuotas = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    }));
    // Ordenar por número de cuota
    listaCuotas.sort((a, b) => a.numero - b.numero);
    setCuotas(listaCuotas);
  } catch (err) {
    console.error("Error cargando cuotas:", err);
  }
};

// --------------------------- Marcar cuota como pagada/pendiente ---------------------------
const togglePagoCuota = async (cuota) => {
  try {
    const cuotaRef = doc(db, "creditos", creditoSeleccionado.id, "cuotas", cuota.id);
    const nuevoEstado = cuota.estado === "pendiente" ? "pagada" : "pendiente";
    await updateDoc(cuotaRef, { estado: nuevoEstado });

    setCuotas((prev) =>
      prev.map((c) => (c.id === cuota.id ? { ...c, estado: nuevoEstado } : c))
    );
  } catch (err) {
    console.error("Error actualizando cuota:", err);
  }
};

// --------------------------- Eliminar crédito completo ---------------------------
const eliminarCredito = async (creditoId) => {
  if (!creditoId) return;
  const confirmar = window.confirm("¿Deseas eliminar este crédito y todas sus cuotas?");
  if (!confirmar) return;

  try {
    // 1️⃣ Eliminar todas las cuotas
    const cuotasRef = collection(db, "creditos", creditoId, "cuotas");
    const snapshot = await getDocs(cuotasRef);
    const batchDeletes = snapshot.docs.map(docSnap =>
      deleteDoc(doc(db, "creditos", creditoId, "cuotas", docSnap.id))
    );
    await Promise.all(batchDeletes);

    // 2️⃣ Eliminar crédito principal
    await deleteDoc(doc(db, "creditos", creditoId));

    // 3️⃣ Actualizar UI
    setCreditosActivos(prev => prev.filter(c => c.id !== creditoId));
    if (creditoSeleccionado?.id === creditoId) setCuotas([]);
    alert("✅ Crédito eliminado correctamente");
  } catch (err) {
    console.error("Error eliminando crédito:", err);
    alert("❌ No se pudo eliminar el crédito");
  }
};





// Estados para edición de solicitud
const [editandoSolicitudId, setEditandoSolicitudId] = useState(null);
const [montoSolicitudEdit, setMontoSolicitudEdit] = useState("");
const [plazoSolicitudEdit, setPlazoSolicitudEdit] = useState("");
const [fechaSolicitudEdit, setFechaSolicitudEdit] = useState("");

// Iniciar edición
const iniciarEdicionSolicitud = (s) => {
  setEditandoSolicitudId(s.id);
  setMontoSolicitudEdit(s.monto);
  setPlazoSolicitudEdit(s.plazoMeses || s.plazo);
  const fechaStr = s.fecha ? new Date(s.fecha.seconds * 1000).toISOString().slice(0,10) : "";
  setFechaSolicitudEdit(fechaStr);
};

// Guardar cambios
const guardarEdicionSolicitud = async (solicitudId) => {
  if (!solicitudId) return;

  try {
    const montoNum = parseFloat(montoSolicitudEdit);
    const plazoNum = parseInt(plazoSolicitudEdit, 10);

    if (isNaN(montoNum) || montoNum <= 0) throw new Error("Monto inválido");
    if (isNaN(plazoNum) || plazoNum <= 0) throw new Error("Plazo inválido");

    const fechaTimestamp = fechaSolicitudEdit ? Timestamp.fromDate(new Date(fechaSolicitudEdit)) : null;

    const solicitudRef = doc(db, "solicitudes", solicitudId);
    await updateDoc(solicitudRef, { 
      monto: montoNum, 
      plazo: plazoNum,
      fecha: fechaTimestamp,
    });

    setSolicitudes((prev) =>
      prev.map((s) =>
        s.id === solicitudId
          ? { ...s, monto: montoNum, plazo: plazoNum, fecha: fechaTimestamp }
          : s
      )
    );

    setEditandoSolicitudId(null);
    setMontoSolicitudEdit("");
    setPlazoSolicitudEdit("");
    setFechaSolicitudEdit("");
    alert("✅ Solicitud actualizada correctamente");
  } catch (err) {
    console.error(err);
    alert("❌ Error al actualizar solicitud: " + err.message);
  }
};

// Cancelar edición
const cancelarEdicionSolicitud = () => {
  setEditandoSolicitudId(null);
  setMontoSolicitudEdit("");
  setPlazoSolicitudEdit("");
  setFechaSolicitudEdit("");
};

// Eliminar solicitud (rechazada visualmente)
const eliminarSolicitud = async (solicitudId) => {
  if (!window.confirm("¿Deseas rechazar y eliminar visualmente esta solicitud?")) return;

  try {
    const solicitudRef = doc(db, "solicitudes", solicitudId);
    await updateDoc(solicitudRef, { estado: "rechazada" });

    // Luego actualizas el estado local
    setSolicitudes((prev) => prev.filter((s) => s.id !== solicitudId));
  } catch (error) {
    console.error("Error al eliminar solicitud:", error);
    alert("❌ Error al eliminar solicitud");
  }
};



  // --------------------------- STATE AHORROS (CRUD) ------------------------------------
  const [nuevoAhorro, setNuevoAhorro] = useState({
    cantidad: "",
    fecha: "",
  });
  const [editandoAhorroId, setEditandoAhorroId] = useState(null);
  const [formAhorroEdicion, setFormAhorroEdicion] = useState({
    cantidad: "",
    fecha: "",
  });
  const [procesandoAhorro, setProcesandoAhorro] = useState(false);

  // =====================================================================================
  // Cargar USUARIOS
  // =====================================================================================
  useEffect(() => {
    const fetchUsuarios = async () => {
      console.log("Cargando usuarios...");
      const q = query(collection(db, "usuariosdb"));
      const snapshot = await getDocs(q);
      const listaUsuarios = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      console.log("Usuarios cargados:", listaUsuarios.length);
      setUsuarios(listaUsuarios);
    };
    fetchUsuarios();
  }, []);

  // =====================================================================================
  // Cargar datos SEGÚN USUARIO + SECCIÓN
  // =====================================================================================
  useEffect(() => {
    if (!usuarioSeleccionado || !seccionActiva) return;

    console.log("Cargando datos para usuario:", usuarioSeleccionado.id);
    console.log("Sección activa:", seccionActiva);

    const fetchSolicitudes = async () => {
      setLoading(true);
      try {
        console.log("Consultando solicitudes en Firestore...");
        console.log("UID para consulta:", usuarioSeleccionado.id);
        const qSolic = query(
          collection(db, "solicitudes"),
          where("uid", "==", usuarioSeleccionado.id),
          orderBy("fecha", "desc")
        );
        const snapshot = await getDocs(qSolic);
        console.log("Solicitudes encontradas:", snapshot.size);
        const lista = snapshot.docs.map((docItem) => {
          const solicitud = { id: docItem.id, ...docItem.data() };
          solicitud.nombreCompleto =
            ((usuarioSeleccionado.nombres || "") +
              " " +
              (usuarioSeleccionado.apellidos || ""))?.trim() ||
            usuarioSeleccionado.email ||
            "Usuario";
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
        const qCred = query(
          collection(db, "creditos"),
          where("uid", "==", usuarioSeleccionado.id),
          where("estado", "==", "activo")
        );
        const snapshot = await getDocs(qCred);
        console.log("Créditos activos encontrados:", snapshot.size);
        const lista = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));
        setCreditosActivos(lista);
      } catch (error) {
        console.error("Error cargando créditos:", error);
      } finally {
        setLoading(false);
      }
    };

    // Cargar AHORROS desde subcolección usuariosdb/{uid}/historial_ahorros
    const fetchAhorros = async () => {
      setLoading(true);
      try {
        console.log("Consultando ahorros en subcolección historial_ahorros...");
        const ahorrosRef = collection(
          db,
          "usuariosdb",
          usuarioSeleccionado.id,
          "historial_ahorros"
        );
        const qAho = query(ahorrosRef, orderBy("fecha", "desc")); // tus docs tienen 'fecha'
        const snapshot = await getDocs(qAho);
        console.log("Ahorros encontrados:", snapshot.size);
        const lista = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));
        setAhorros(lista);
        // Sumar por 'cantidad' (no 'monto')
        const total = lista.reduce(
          (acc, ahorro) => acc + (Number(ahorro.cantidad) || 0),
          0
        );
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

  // =====================================================================================
  // Crear CRÉDITO al aprobar solicitud (mantiene tu lógica)
  // =====================================================================================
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

      const plazoMeses = Number(solicitud.plazo) || Number(solicitud.plazoMeses) || 1;
      const monto = Number(solicitud.monto) || 0;
      const interesMensual = monto * 0.05; // 5%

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

  // =====================================================================================
  // Actualizar ESTADO de solicitud (mantiene tu lógica)
  // =====================================================================================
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

  // =====================================================================================
  // HANDLERS EDICIÓN USUARIO
  // =====================================================================================
  const iniciarEdicionUsuario = () => {
    if (!usuarioSeleccionado) return;
    setFormUsuario({
      nombres: usuarioSeleccionado.nombres || "",
      apellidos: usuarioSeleccionado.apellidos || "",
      email: usuarioSeleccionado.email || "",
      rol: usuarioSeleccionado.rol || "",
      telefono: usuarioSeleccionado.telefono || "",
      residencia: usuarioSeleccionado.residencia || "",
      fechaNacimiento: usuarioSeleccionado.fechaNacimiento || "",
    });
    setEditandoUsuario(true);
  };

  const cancelarEdicionUsuario = () => {
    setEditandoUsuario(false);
  };

  const onFormUsuarioChange = (e) => {
    const { name, value } = e.target;
    setFormUsuario((prev) => ({ ...prev, [name]: value }));
  };

  const guardarUsuario = async () => {
    if (!usuarioSeleccionado) return;
    setGuardandoUsuario(true);
    try {
      await updateDoc(doc(db, "usuariosdb", usuarioSeleccionado.id), {
        ...formUsuario,
      });

      // reflejar cambios en UI sin volver a pedir toda la lista
      setUsuarioSeleccionado((prev) => (prev ? { ...prev, ...formUsuario } : prev));
      // actualizar lista (por si el botón muestra nombres)
      setUsuarios((prev) =>
        prev.map((u) => (u.id === usuarioSeleccionado.id ? { ...u, ...formUsuario } : u))
      );

      setEditandoUsuario(false);
    } catch (err) {
      console.error("Error guardando datos de usuario:", err);
      alert("No se pudo guardar los datos del usuario");
    } finally {
      setGuardandoUsuario(false);
    }
  };

  // =====================================================================================
  // AHORROS: CREATE / UPDATE / DELETE
  // =====================================================================================
  const resetNuevoAhorro = () => setNuevoAhorro({ cantidad: "", fecha: "" });

  const crearAhorro = async () => {
    if (!usuarioSeleccionado) return;
    const cantidadNum = Number(nuevoAhorro.cantidad);
    if (!cantidadNum || !nuevoAhorro.fecha) {
      alert("Completa la cantidad y la fecha.");
      return;
    }
    setProcesandoAhorro(true);
    try {
      const fechaDate = new Date(nuevoAhorro.fecha);
      const fechaTs = Timestamp.fromDate(fechaDate);
      const ref = collection(
        db,
        "usuariosdb",
        usuarioSeleccionado.id,
        "historial_ahorros"
      );
      await addDoc(ref, {
        cantidad: cantidadNum,
        fecha: fechaTs,
        registradoEn: new Date(),
      });

      // Refrescar lista local
      setAhorros((prev) => [
        { id: "temp-" + Math.random().toString(36).slice(2), cantidad: cantidadNum, fecha: fechaTs },
        ...prev,
      ]);
      setTotalAhorros((prev) => prev + cantidadNum);
      resetNuevoAhorro();
      // Forzar recarga si quieres consistencia exacta con el servidor:
      setSeccionActiva(null);
      setTimeout(() => setSeccionActiva("ahorros"), 100);
    } catch (err) {
      console.error("Error creando ahorro:", err);
      alert("No se pudo crear el ahorro.");
    } finally {
      setProcesandoAhorro(false);
    }
  };

  const iniciarEdicionAhorro = (ahorro) => {
    setEditandoAhorroId(ahorro.id);
    // Normalizar fecha -> yyyy-mm-dd
    const fechaISO = ahorro.fecha?.toDate
      ? ahorro.fecha.toDate().toISOString().slice(0, 10)
      : new Date(ahorro.fecha).toISOString().slice(0, 10);
    setFormAhorroEdicion({
      cantidad: String(ahorro.cantidad ?? ""),
      fecha: fechaISO,
    });
  };

  const cancelarEdicionAhorro = () => {
    setEditandoAhorroId(null);
    setFormAhorroEdicion({ cantidad: "", fecha: "" });
  };

  const guardarEdicionAhorro = async (ahorroId) => {
    if (!usuarioSeleccionado) return;
    const cantidadNum = Number(formAhorroEdicion.cantidad);
    if (!cantidadNum || !formAhorroEdicion.fecha) {
      alert("Completa la cantidad y la fecha.");
      return;
    }
    setProcesandoAhorro(true);
    try {
      const fechaTs = Timestamp.fromDate(new Date(formAhorroEdicion.fecha));
      const ref = doc(
        db,
        "usuariosdb",
        usuarioSeleccionado.id,
        "historial_ahorros",
        ahorroId
      );
      await updateDoc(ref, {
        cantidad: cantidadNum,
        fecha: fechaTs,
      });

      // Actualizar en UI
      setAhorros((prev) =>
        prev.map((a) =>
          a.id === ahorroId ? { ...a, cantidad: cantidadNum, fecha: fechaTs } : a
        )
      );
      // Recalcular total
      const nuevoTotal = ahorros.reduce((acc, a) => {
        if (a.id === ahorroId) return acc + cantidadNum;
        return acc + (Number(a.cantidad) || 0);
      }, 0);
      setTotalAhorros(nuevoTotal);

      cancelarEdicionAhorro();
    } catch (err) {
      console.error("Error actualizando ahorro:", err);
      alert("No se pudo actualizar el ahorro.");
    } finally {
      setProcesandoAhorro(false);
    }
  };

  const eliminarAhorro = async (ahorroId, cantidad) => {
    if (!usuarioSeleccionado) return;
    const confirmar = window.confirm("¿Eliminar este registro de ahorro?");
    if (!confirmar) return;

    setProcesandoAhorro(true);
    try {
      const ref = doc(
        db,
        "usuariosdb",
        usuarioSeleccionado.id,
        "historial_ahorros",
        ahorroId
      );
      await deleteDoc(ref);

      // Actualizar UI
      setAhorros((prev) => prev.filter((a) => a.id !== ahorroId));
      setTotalAhorros((prev) => prev - (Number(cantidad) || 0));
    } catch (err) {
      console.error("Error eliminando ahorro:", err);
      alert("No se pudo eliminar el ahorro.");
    } finally {
      setProcesandoAhorro(false);
    }
  };

  // =====================================================================================
  // RENDER
  // =====================================================================================
  if (loading) return <p>Cargando datos...</p>;

  return (
    <div style={{ padding: "1rem" }}>
      {/* ------------------------------------ Selección de usuario ------------------------------------ */}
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
              setEditandoUsuario(false);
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

      {/* ------------------------------------ Panel del usuario seleccionado ------------------------------------ */}
      {usuarioSeleccionado && (
        <div
          style={{
            marginTop: "2rem",
            padding: "1.5rem",
            borderRadius: "16px",
            boxShadow: "0 12px 28px rgba(0, 0, 0, 0.1)",
            backgroundColor: "white",
            maxWidth: "980px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
            <h3>Detalles de Usuario</h3>
            {!editandoUsuario ? (
              <button
                onClick={iniciarEdicionUsuario}
                style={{
                  padding: "0.5rem 0.9rem",
                  borderRadius: 8,
                  border: "1px solid #2a9d8f",
                  background: "#2a9d8f",
                  color: "white",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Editar usuario
              </button>
            ) : (
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={guardarUsuario}
                  disabled={guardandoUsuario}
                  style={{
                    padding: "0.5rem 0.9rem",
                    borderRadius: 8,
                    border: "1px solid #2a9d8f",
                    background: "#2a9d8f",
                    color: "white",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {guardandoUsuario ? "Guardando..." : "Guardar cambios"}
                </button>
                <button
                  onClick={cancelarEdicionUsuario}
                  style={{
                    padding: "0.5rem 0.9rem",
                    borderRadius: 8,
                    border: "1px solid #e76f51",
                    background: "white",
                    color: "#e76f51",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>

          {/* Vista/Edición de datos de usuario */}
          {!editandoUsuario ? (
            <>
              <p>
                <strong>Nombres:</strong>{" "}
                {usuarioSeleccionado.nombres || "No disponible"}
              </p>
              <p>
                <strong>Apellidos:</strong>{" "}
                {usuarioSeleccionado.apellidos || "No disponible"}
              </p>
              <p>
                <strong>Email:</strong>{" "}
                {usuarioSeleccionado.email || "No disponible"}
              </p>
              <p>
                <strong>Rol:</strong> {usuarioSeleccionado.rol || "No disponible"}
              </p>
              <p>
                <strong>Teléfono:</strong>{" "}
                {usuarioSeleccionado.telefono || "No disponible"}
              </p>
              <p>
                <strong>Residencia:</strong>{" "}
                {usuarioSeleccionado.residencia || "No disponible"}
              </p>
              <p>
                <strong>Fecha de nacimiento:</strong>{" "}
                {usuarioSeleccionado.fechaNacimiento || "No disponible"}
              </p>
            </>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(220px, 1fr))",
                gap: 12,
                marginTop: 12,
                marginBottom: 12,
              }}
            >
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Nombres</label>
                <input
                  name="nombres"
                  value={formUsuario.nombres}
                  onChange={onFormUsuarioChange}
                  placeholder="Nombres"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Apellidos</label>
                <input
                  name="apellidos"
                  value={formUsuario.apellidos}
                  onChange={onFormUsuarioChange}
                  placeholder="Apellidos"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Email</label>
                <input
                  name="email"
                  value={formUsuario.email}
                  onChange={onFormUsuarioChange}
                  placeholder="Email"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Rol</label>
                <input
                  name="rol"
                  value={formUsuario.rol}
                  onChange={onFormUsuarioChange}
                  placeholder="Rol"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Teléfono</label>
                <input
                  name="telefono"
                  value={formUsuario.telefono}
                  onChange={onFormUsuarioChange}
                  placeholder="Teléfono"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>Residencia</label>
                <input
                  name="residencia"
                  value={formUsuario.residencia}
                  onChange={onFormUsuarioChange}
                  placeholder="Residencia"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600 }}>
                  Fecha de nacimiento
                </label>
                <input
                  type="date"
                  name="fechaNacimiento"
                  value={formUsuario.fechaNacimiento}
                  onChange={onFormUsuarioChange}
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          {/* --------------------------- Botones de secciones --------------------------- */}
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
                backgroundColor:
                  seccionActiva === "solicitudes" ? "#2a9d8f" : "#1f6f64",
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
              Solicitudes
            </button>
            <button
              onClick={() => setSeccionActiva("creditos")}
              style={{
                padding: "0.6rem 1rem",
                borderRadius: "8px",
                cursor: "pointer",
                backgroundColor:
                  seccionActiva === "creditos" ? "#2a9d8f" : "#1f6f64",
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
                backgroundColor:
                  seccionActiva === "ahorros" ? "#2a9d8f" : "#1f6f64",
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

         {/* --------------------------- Sección: SOLICITUDES --------------------------- */}

{seccionActiva === "solicitudes" && (
  <>
    {solicitudes.length === 0 ? (
      <p>No hay solicitudes registradas.</p>
    ) : (
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={thStyle}>Socio</th>
            <th style={thStyle}>Monto</th>
            <th style={thStyle}>Plazo (meses)</th>
            <th style={thStyle}>Fecha</th>
            <th style={thStyle}>Estado</th>
            <th style={thStyle}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {solicitudes.map((s) => {
            const isEditing = editandoSolicitudId === s.id;
            const fechaActual = s.fecha ? new Date(s.fecha.seconds * 1000).toISOString().slice(0,10) : "";
            return (
              <tr key={s.id}>
                <td style={tdStyle}>{s.nombreCompleto || s.uid}</td>
                <td style={tdStyle}>
                  {isEditing ? (
                    <input
                      type="number"
                      value={montoSolicitudEdit}
                      onChange={(e) => setMontoSolicitudEdit(e.target.value)}
                    />
                  ) : (
                    `$${Number(s.monto).toFixed(2)}`
                  )}
                </td>
                <td style={tdStyle}>
                  {isEditing ? (
                    <input
                      type="number"
                      value={plazoSolicitudEdit}
                      onChange={(e) => setPlazoSolicitudEdit(e.target.value)}
                    />
                  ) : (
                    s.plazoMeses || s.plazo || "N/A"
                  )}
                </td>
                <td style={tdStyle}>
                  {isEditing ? (
                    <input
                      type="date"
                      value={fechaSolicitudEdit}
                      onChange={(e) => setFechaSolicitudEdit(e.target.value)}
                    />
                  ) : (
                    fechaActual || "N/A"
                  )}
                </td>
                <td style={tdStyle}>{s.estado}</td>
                <td style={tdStyle}>
                  {s.estado === "pendiente" ? (
                    <>
                      {isEditing ? (
                        <>
                          <button
                            onClick={() =>
                              guardarEdicionSolicitud(s.id)
                            }
                            style={btnPrimario}
                          >
                            Guardar
                          </button>
                          <button
                            onClick={cancelarEdicionSolicitud}
                            style={{ ...btnRechazar, marginLeft: 8 }}
                          >
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => iniciarEdicionSolicitud(s)}
                            style={btnPrimario}
                          >
                            Editar
                          </button>
                          <button
                            onClick={() =>
                              actualizarEstadoconCuotas(s.id, "aprobada")
                            }
                            style={{ ...btnAprobar, marginLeft: 8 }}
                          >
                            Aprobar
                          </button>
                          <button
                            onClick={() =>
                              eliminarSolicitud(s.id)
                            }
                            style={{ ...btnRechazar, marginLeft: 8 }}
                          >
                            Rechazar
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    <em>Revisada</em>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    )}
  </>
)}


{/* --------------------------- Sección: CRÉDITOS (5%) --------------------------- */}
{seccionActiva === "creditos" && (
  <>
    {/* Botón para iniciar nuevo crédito */}
    {!editandoCreditoId && (
      <button onClick={() => iniciarNuevoCredito(usuarioSeleccionado)} style={btnPrimario}>
        Crear nuevo crédito
      </button>
    )}

    {/* Formulario de nuevo crédito o edición */}
    {mostrandoFormCredito && (
      <div className="form-credito">
        <input
          type="number"
          placeholder="Monto"
          value={nuevoCredito.monto}
          onChange={(e) =>
            setNuevoCredito({ ...nuevoCredito, monto: e.target.value })
          }
        />
        <input
          type="number"
          placeholder="Plazo (meses)"
          value={nuevoCredito.plazoMeses}
          onChange={(e) =>
            setNuevoCredito({ ...nuevoCredito, plazoMeses: e.target.value })
          }
        />
        {editandoCreditoId && (
          <input
            type="date"
            value={
              nuevoCredito.fechaCreacion
                ? new Date(nuevoCredito.fechaCreacion).toISOString().substr(0, 10)
                : ""
            }
            onChange={(e) =>
              setNuevoCredito({
                ...nuevoCredito,
                fechaCreacion: new Date(e.target.value),
              })
            }
          />
        )}
        {editandoCreditoId ? (
          <>
            <button
              onClick={() => guardarEdicionCredito(editandoCreditoId)}
              style={btnPrimario}
            >
              Guardar cambios
            </button>
            <button
              onClick={cancelarEdicionCredito}
              style={{ ...btnPrimario, backgroundColor: "#e76f51", marginLeft: 8 }}
            >
              Cancelar
            </button>
          </>
        ) : (
          <button
            onClick={() =>
              guardarCredito(
                usuarioSeleccionado.id,
                nuevoCredito.monto,
                nuevoCredito.plazoMeses
              )
            }
            style={btnPrimario}
          >
            Guardar
          </button>
        )}
      </div>
    )}

    {/* Lista de créditos activos */}
    {creditosActivos.map((credito) => (
      <div
        key={credito.id}
        style={{ marginTop: 12, border: "1px solid #ccc", padding: 8 }}
      >
        <p>
          <strong>Crédito ID:</strong> {credito.id} | <strong>Monto:</strong> $
          {credito.monto} | <strong>Cuotas restantes:</strong>{" "}
          {credito.cuotasRestantes}
        </p>

        <button
          onClick={() => verCuotas(credito)}
          style={{ ...btnPrimario, marginRight: 8 }}
        >
          Ver cuotas
        </button>

        <button
          onClick={() => eliminarCredito(credito.id)}
          style={{ ...btnPrimario, backgroundColor: "#e76f51", marginRight: 8 }}
        >
          Eliminar crédito
        </button>

        <button
          onClick={() => iniciarEdicionCredito(credito)}
          style={{ ...btnPrimario, backgroundColor: "#f4a261" }}
        >
          Editar crédito
        </button>

        {/* Tabla de cuotas */}
        {creditoSeleccionado?.id === credito.id && cuotas.length > 0 && (
          <table style={{ width: "100%", marginTop: 8 }}>
            <thead>
              <tr>
                <th>#</th>
                <th>Monto</th>
                <th>Interés</th>
                <th>Total</th>
                <th>Vencimiento</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {cuotas.map((cuota) => (
                <tr key={cuota.id}>
                  <td>{cuota.numero}</td>
                  <td>${cuota.monto.toFixed(2)}</td>
                  <td>${(cuota.interes || 0).toFixed(2)}</td>
                  <td>${(cuota.total || cuota.monto).toFixed(2)}</td>
                  <td>
                    {cuota.fechaVencimiento.toDate
                      ? cuota.fechaVencimiento.toDate().toLocaleDateString()
                      : new Date(cuota.fechaVencimiento).toLocaleDateString()}
                  </td>
                  <td>{cuota.estado}</td>
                  <td>
                    <button
                      onClick={() => togglePagoCuota(cuota)}
                      style={{
                        ...btnPrimario,
                        backgroundColor:
                          cuota.estado === "pendiente" ? "#2a9d8f" : "#e76f51",
                      }}
                    >
                      {cuota.estado === "pendiente"
                        ? "Marcar pagada"
                        : "Marcar pendiente"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    ))}
  </>
)}



          {/* --------------------------- Sección: AHORROS (CRUD) --------------------------- */}
          {seccionActiva === "ahorros" && (
            <>
              {/* Formulario para crear ahorro */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(200px, 1fr))",
                  gap: 12,
                  margin: "10px 0 18px 0",
                  alignItems: "end",
                }}
              >
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>
                    Cantidad (USD)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={nuevoAhorro.cantidad}
                    onChange={(e) =>
                      setNuevoAhorro((p) => ({ ...p, cantidad: e.target.value }))
                    }
                    placeholder="0.00"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>Fecha</label>
                  <input
                    type="date"
                    value={nuevoAhorro.fecha}
                    onChange={(e) =>
                      setNuevoAhorro((p) => ({ ...p, fecha: e.target.value }))
                    }
                    style={inputStyle}
                  />
                </div>
                <div>
                  <button
                    onClick={crearAhorro}
                    disabled={procesandoAhorro}
                    style={{
                      padding: "0.7rem 1rem",
                      borderRadius: 8,
                      border: "1px solid #2a9d8f",
                      background: "#2a9d8f",
                      color: "white",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {procesandoAhorro ? "Guardando..." : "Agregar ahorro"}
                  </button>
                </div>
              </div>

              {/* Tabla de ahorros */}
              {ahorros.length === 0 ? (
                <p>No hay ahorros registrados para este usuario.</p>
              ) : (
                <>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Fecha</th>
                        <th style={thStyle}>Cantidad</th>
                        <th style={thStyle}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ahorros.map((ahorro) => {
                        const fechaISO = ahorro.fecha?.toDate
                          ? ahorro.fecha.toDate().toISOString().slice(0, 10)
                          : new Date(ahorro.fecha).toISOString().slice(0, 10);
                        const enEdicion = editandoAhorroId === ahorro.id;

                        return (
                          <tr key={ahorro.id}>
                            <td style={tdStyle}>
                              {!enEdicion ? (
                                ahorro.fecha
                                  ? new Date(
                                      (ahorro.fecha.seconds ?? 0) * 1000
                                    ).toLocaleDateString()
                                  : "N/A"
                              ) : (
                                <input
                                  type="date"
                                  value={formAhorroEdicion.fecha}
                                  onChange={(e) =>
                                    setFormAhorroEdicion((p) => ({
                                      ...p,
                                      fecha: e.target.value,
                                    }))
                                  }
                                  style={inputStyle}
                                />
                              )}
                            </td>
                            <td style={tdStyle}>
                              {!enEdicion ? (
                                <>${Number(ahorro.cantidad).toFixed(2)}</>
                              ) : (
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={formAhorroEdicion.cantidad}
                                  onChange={(e) =>
                                    setFormAhorroEdicion((p) => ({
                                      ...p,
                                      cantidad: e.target.value,
                                    }))
                                  }
                                  style={inputStyle}
                                />
                              )}
                            </td>
                            <td style={tdStyle}>
                              {!enEdicion ? (
                                <div style={{ display: "flex", gap: 8 }}>
                                  <button
                                    onClick={() => iniciarEdicionAhorro(ahorro)}
                                    style={miniBtnPrimario}
                                  >
                                    Editar
                                  </button>
                                  <button
                                    onClick={() =>
                                      eliminarAhorro(ahorro.id, ahorro.cantidad)
                                    }
                                    style={miniBtnPeligro}
                                  >
                                    Eliminar
                                  </button>
                                </div>
                              ) : (
                                <div style={{ display: "flex", gap: 8 }}>
                                  <button
                                    disabled={procesandoAhorro}
                                    onClick={() =>
                                      guardarEdicionAhorro(ahorro.id)
                                    }
                                    style={miniBtnPrimario}
                                  >
                                    {procesandoAhorro ? "Guardando..." : "Guardar"}
                                  </button>
                                  <button
                                    onClick={cancelarEdicionAhorro}
                                    style={miniBtnSecundario}
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  <p style={{ fontWeight: "600", marginTop: "1rem" }}>
                    Total ahorrado: ${Number(totalAhorros).toFixed(2)}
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

// ------------------------------------ ESTILOS EN-LÍNEA REUTILIZABLES ------------------------------------
const thStyle = { borderBottom: "1px solid #ddd", padding: "8px", textAlign: "left" };
const tdStyle = { borderBottom: "1px solid #eee", padding: "8px" };

const btnAprobar = {
  marginRight: "0.5rem",
  padding: "0.3rem 0.6rem",
  borderRadius: "5px",
  border: "none",
  backgroundColor: "#2a9d8f",
  color: "white",
  cursor: "pointer",
};

const btnRechazar = {
  padding: "0.3rem 0.6rem",
  borderRadius: "5px",
  border: "none",
  backgroundColor: "#e76f51",
  color: "white",
  cursor: "pointer",
};

const inputStyle = {
  width: "100%",
  padding: "0.55rem 0.65rem",
  borderRadius: 8,
  border: "1px solid #d1d5db",
  outline: "none",
  fontSize: 14,
};

const miniBtnPrimario = {
  padding: "0.35rem 0.6rem",
  borderRadius: 6,
  border: "1px solid #2a9d8f",
  background: "#2a9d8f",
  color: "white",
  fontWeight: 600,
  cursor: "pointer",
};

const miniBtnSecundario = {
  padding: "0.35rem 0.6rem",
  borderRadius: 6,
  border: "1px solid #9aa0a6",
  background: "white",
  color: "#444",
  fontWeight: 600,
  cursor: "pointer",
};

const miniBtnPeligro = {
  padding: "0.35rem 0.6rem",
  borderRadius: 6,
  border: "1px solid #e76f51",
  background: "white",
  color: "#e76f51",
  fontWeight: 700,
  cursor: "pointer",
};

export default SolicitudesSocios;

/* --------------------------------------------------------------------------------------
  NOTAS:
  - Se mantiene toda tu lógica original de carga y de cambio de estado de solicitudes.
  - Se añadieron: edición completa de usuario, CRUD de ahorros (subcolección historial_ahorros)
    y tabla de créditos con cálculo de interés del 5% mensual y total mensual.
  - Para evitar errores con fechas:
      * Se usa Timestamp.fromDate(new Date(valor)) al guardar/editar.
      * Para inputs date se normaliza a YYYY-MM-DD con toISOString().slice(0,10).
  - Si tu colección de créditos usa otros nombres de campos, ajústalos en las filas.
  - Si deseas que el TOTAL A PAGAR del crédito sea (capital + 5% * plazoMeses) en vez de
    "total mensual", cambia la columna y calcula:
      const totalPagar = capital + interesMensual * (credito.plazoMeses || 0);
    y muéstralo en vez de totalMensual.
--------------------------------------------------------------------------------------- */