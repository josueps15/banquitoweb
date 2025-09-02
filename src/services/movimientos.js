import { getFirestore, collection, addDoc, Timestamp } from "firebase/firestore";

const db = getFirestore();

export const agregarMovimiento = async (movimiento) => {
  const nuevo = {
    ...movimiento,
    fecha: Timestamp.now()
  };

  const docRef = await addDoc(collection(db, "movimientos"), nuevo);
  return docRef.id;
};
