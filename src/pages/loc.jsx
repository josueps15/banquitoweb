import { setDoc, doc } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { v4 as uuidv4 } from "uuid";

const generarCodigo = async () => {
  const codigo = uuidv4().slice(0, 8);
  await setDoc(doc(db, "codigos", codigo), {
    creadoEn: new Date(),
    usado: false,
  });
  return codigo;
};
