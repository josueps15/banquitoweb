import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  getDoc,
  deleteDoc,
  orderBy,
  setDoc
} from "firebase/firestore";

import { auth } from "./firebase";
import { db } from "./firebase";

// --- FUNCIONES EXISTENTES ---
// (Todas tus funciones originales se mantienen sin cambios)
export async function getSolicitudesByUser() {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Usuario no autenticado");

    const q = query(
      collection(db, "solicitudes"),
      where("uid", "==", user.uid)
    );

    const querySnapshot = await getDocs(q);
    const solicitudes = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    const userRef = doc(db, "usuariosdb", user.uid);
    const userSnap = await getDoc(userRef);
    const data = userSnap.exists() ? userSnap.data() : {};
    const ocultadas = Array.isArray(data.solicitudesOcultadas) ? data.solicitudesOcultadas : [];

    return solicitudes.filter(sol => !ocultadas.includes(sol.id));
  } catch (error) {
    console.error("Error obteniendo solicitudes:", error);
    return [];
  }
}

export async function getCreditosByUser() {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Usuario no autenticado");

    const q = query(
      collection(db, "creditos"),
      where("uid", "==", user.uid),
      where("estado", "==", "activo")
    );

    const querySnapshot = await getDocs(q);
    const creditos = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    return creditos;
  } catch (error) {
    console.error("Error obteniendo créditos:", error);
    return [];
  }
}

export async function tieneCreditoActivo() {
  try {
    const creditos = await getCreditosByUser();
    return creditos.length > 0;
  } catch (error) {
    console.error("Error verificando crédito activo:", error);
    return false;
  }
}

export async function getCurrentUserData() {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Usuario no autenticado");

    const userRef = doc(db, "usuariosdb", user.uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      return {
        uid: user.uid,
        ...userSnap.data()
      };
    } else {
      console.warn("No existe el documento del usuario");
      return null;
    }
  } catch (error) {
    console.error("Error obteniendo datos del usuario:", error);
    return null;
  }
}

export async function actualizarSolicitud(idSolicitud, nuevosDatos) {
  try {
    const ref = doc(db, "solicitudes", idSolicitud);
    await updateDoc(ref, {
      ...nuevosDatos,
      estado: "pendiente",
      ultimaModificacion: new Date()
    });
    return true;
  } catch (error) {
    console.error("Error actualizando solicitud:", error);
    return false;
  }
}

export async function cancelarSolicitud(idSolicitud) {
  try {
    const ref = doc(db, "solicitudes", idSolicitud);
    await updateDoc(ref, {
      estado: "cancelada",
      ultimaModificacion: new Date()
    });
    return true;
  } catch (error) {
    console.error("Error cancelando solicitud:", error);
    return false;
  }
}

export async function updatePhoneNumber(nuevoTelefono) {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Usuario no autenticado");

    const userRef = doc(db, "usuariosdb", user.uid);
    await updateDoc(userRef, {
      telefono: nuevoTelefono
    });

    return true;
  } catch (error) {
    console.error("Error actualizando teléfono:", error);
    return false;
  }
}

export async function eliminarSolicitudPorId(idSolicitud) {
  try {
    const ref = doc(db, "solicitudes", idSolicitud);
    await deleteDoc(ref);
    console.log("Solicitud eliminada correctamente");
    return true;
  } catch (error) {
    console.error("Error al eliminar la solicitud:", error);
    return false;
  }
}

export async function ocultarSolicitud(idSolicitud) {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Usuario no autenticado");

    const userRef = doc(db, "usuariosdb", user.uid);
    const userSnap = await getDoc(userRef);
    const data = userSnap.exists() ? userSnap.data() : {};
    const ocultadas = Array.isArray(data.solicitudesOcultadas) ? data.solicitudesOcultadas : [];

    if (!ocultadas.includes(idSolicitud)) {
      await updateDoc(userRef, {
        solicitudesOcultadas: [...ocultadas, idSolicitud]
      });
    }

    return true;
  } catch (error) {
    console.error("Error ocultando solicitud:", error);
    return false;
  }
}

export async function getTotalAhorro() {
  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Usuario no autenticado");

    const ahorrosRef = collection(db, "usuariosdb", user.uid, "historial_ahorros");
    const q = query(ahorrosRef);
    const querySnapshot = await getDocs(q);

    let suma = 0;
    querySnapshot.forEach(doc => {
      const cantidad = doc.data().cantidad;
      if (typeof cantidad === "number") suma += cantidad;
    });

    return suma;
  } catch (error) {
    console.error("Error obteniendo total de ahorros:", error);
    return 0;
  }
}

// --- NUEVAS FUNCIONES PARA CUOTAS AUTOMÁTICAS ---

// Crear subcolección de cuotas para un crédito
export async function crearCuotasCredito(creditoId, monto, plazoMeses, fechaInicio = new Date()) {
  try {
    const cuotasRef = collection(db, "creditos", creditoId, "cuotas");

    for (let i = 1; i <= plazoMeses; i++) {
      const capitalMensual = monto / plazoMeses;
      const saldoPendiente = monto - capitalMensual * (i - 1);
      const interes = saldoPendiente * 0.05;
      const totalCuota = capitalMensual + interes;

      const fechaVencimiento = new Date(fechaInicio);
      fechaVencimiento.setMonth(fechaVencimiento.getMonth() + i);

      await setDoc(doc(cuotasRef), {
        mes: i,
        capitalMensual,
        interes,
        totalCuota,
        fechaVencimiento,
        estado: "pendiente"
      });
    }

    console.log("Cuotas creadas correctamente para el crédito:", creditoId);
    return true;
  } catch (error) {
    console.error("Error creando cuotas:", error);
    return false;
  }
}

// Aprobar solicitud y crear crédito con cuotas automáticamente
export async function aprobarSolicitudYCrearCredito(solicitudId, creditoData) {
  try {
    // 1. Actualizar solicitud a "aprobada"
    const solicitudRef = doc(db, "solicitudes", solicitudId);
    await updateDoc(solicitudRef, { estado: "aprobada", fechaAprobacion: new Date() });

    // 2. Crear crédito en "creditos"
    const creditoRef = doc(collection(db, "creditos")); // ID automático
    await setDoc(creditoRef, { ...creditoData, uid: creditoData.uid, estado: "activo" });

    // 3. Crear subcolección de cuotas automáticamente
    await crearCuotasCredito(
      creditoRef.id,
      creditoData.monto,
      creditoData.plazoMeses,
      creditoData.fechaInicio?.toDate ? creditoData.fechaInicio.toDate() : new Date()
    );

    console.log("Crédito aprobado y cuotas creadas correctamente");
    return true;
  } catch (error) {
    console.error("Error aprobando solicitud y creando crédito:", error);
    return false;
  }
}
