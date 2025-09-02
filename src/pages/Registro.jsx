import React, { useState, useEffect } from "react";
import { db, auth } from "../firebase/firebase";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { useNavigate, Link } from "react-router-dom";
import "./registro.css";

const Registro = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [codigoInvitacion, setCodigoInvitacion] = useState("");
  const [nombres, setNombres] = useState("");
  const [apellidos, setApellidos] = useState("");
  const [telefono, setTelefono] = useState("");
  const [fechaNacimiento, setFechaNacimiento] = useState("");
  const [residencia, setResidencia] = useState("");

  const [aceptarTerminos, setAceptarTerminos] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showGoogleCodeModal, setShowGoogleCodeModal] = useState(false);
  const [googleCodeInput, setGoogleCodeInput] = useState("");

  const navigate = useNavigate();

  
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    document.body.appendChild(script);

    script.onload = () => {
      if (window.google) {
        window.google.accounts.id.initialize({
          client_id:
            "166682053459-on0l5m6jod3ofsh5mu0miu7ko5lhlrg9.apps.googleusercontent.com",
          callback: (res) => {
          },
        });

        window.google.accounts.id.renderButton(
          document.getElementById("googleSignUpDiv"),
          { theme: "outline", size: "large" }
        );
      }
    };
  }, []);

  const traducirErrorFirebase = (code) => {
    switch (code) {
      case "auth/email-already-in-use":
        return "Este correo ya está registrado. ¿Quieres iniciar sesión?";
      case "auth/invalid-email":
        return "El correo ingresado no es válido.";
      case "auth/weak-password":
        return "La contraseña es muy débil. Usa al menos 6 caracteres.";
      default:
        return "Error: " + code;
    }
  };

  const validarFechaNacimiento = (fecha) => {
    if (!fecha) return false;
    const fechaObj = new Date(fecha);
    const hoy = new Date();
    if (isNaN(fechaObj.getTime())) return false;
    if (fechaObj > hoy) return false;
    return true;
  };

  const registrarUsuario = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!codigoInvitacion) {
      setError("Debes ingresar un código de invitación.");
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      setLoading(false);
      return;
    }

    if (!aceptarTerminos) {
      setError("Debes aceptar los términos y condiciones.");
      setLoading(false);
      return;
    }

    if (!validarFechaNacimiento(fechaNacimiento)) {
      setError("Por favor ingresa una fecha de nacimiento válida y no futura.");
      setLoading(false);
      return;
    }

    try {
      const q = query(
        collection(db, "codigos_invitacion"),
        where("codigo", "==", codigoInvitacion)
      );
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        setError("Código de invitación inválido.");
        setLoading(false);
        return;
      }

      const codigoDoc = querySnapshot.docs[0];
      const data = codigoDoc.data();

      if (data.usado) {
        setError("Código de invitación ya usado.");
        setLoading(false);
        return;
      }

      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await setDoc(doc(db, "usuariosdb", userCredential.user.uid), {
        email,
        rol: "socio",
        nombres,
        apellidos,
        telefono,
        fechaNacimiento,
        residencia,
        creadoEn: new Date(),
        codigoInvitacion,
      });

      await updateDoc(codigoDoc.ref, { usado: true });

      setLoading(false);
      navigate("/login", { replace: true });
    } catch (err) {
      const mensaje = traducirErrorFirebase(err.code || err.message);
      setError(mensaje);
      setLoading(false);
    }
  };

  // Registro con Google usando popup
  const registrarConGoogle = async () => {
    setError("");
    setLoading(true);

    if (!googleCodeInput) {
      setError("Debes ingresar un código de invitación.");
      setLoading(false);
      return;
    }

    try {
      const q = query(
        collection(db, "codigos_invitacion"),
        where("codigo", "==", googleCodeInput)
      );
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        setError("Código de invitación inválido.");
        setLoading(false);
        return;
      }

      const codigoDoc = querySnapshot.docs[0];
      const data = codigoDoc.data();

      if (data.usado) {
        setError("Código de invitación ya usado.");
        setLoading(false);
        return;
      }

      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);

      await setDoc(doc(db, "usuariosdb", result.user.uid), {
        email: result.user.email,
        rol: "socio",
        codigoInvitacion: googleCodeInput,
        creadoEn: new Date(),
      });

      await updateDoc(codigoDoc.ref, { usado: true });

      setLoading(false);
      setShowGoogleCodeModal(false);
      navigate("/login", { replace: true });
    } catch (err) {
      const mensaje = traducirErrorFirebase(err.code || err.message);
      setError(mensaje);
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-overlay">
        <div className="spinner"></div>
        <p>Creando tu cuenta, por favor espera...</p>
      </div>
    );
  }

  return (
    <div className="registro-wrapper slide-in-up">
      <form className="registro-card fade-in" onSubmit={registrarUsuario}>
        <Link to="/" className="back-link">
          ← Volver a inicio
        </Link>
        <h2>Registro de Socios</h2>

        <input
          type="text"
          placeholder="Nombres"
          value={nombres}
          onChange={(e) => setNombres(e.target.value)}
          required
        />
        <input
          type="text"
          placeholder="Apellidos"
          value={apellidos}
          onChange={(e) => setApellidos(e.target.value)}
          required
        />
        <input
          type="tel"
          placeholder="Teléfono"
          value={telefono}
          onChange={(e) => setTelefono(e.target.value)}
          required
        />
        <input
          type="date"
          placeholder="Fecha de nacimiento"
          value={fechaNacimiento}
          onChange={(e) => setFechaNacimiento(e.target.value)}
          required
        />
        <input
          type="text"
          placeholder="Lugar de residencia"
          value={residencia}
          onChange={(e) => setResidencia(e.target.value)}
          required
        />
        <input
          type="email"
          placeholder="Correo electrónico"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Confirmar contraseña"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />
        <input
          type="text"
          placeholder="Código de invitación"
          value={codigoInvitacion}
          onChange={(e) => setCodigoInvitacion(e.target.value)}
          required
        />

        <label className="terminos">
          <input
            type="checkbox"
            checked={aceptarTerminos}
            onChange={(e) => setAceptarTerminos(e.target.checked)}
            required
          />{" "}
          Acepto los{" "}
          <a href="/terminos" target="_blank" rel="noopener noreferrer">
            términos y condiciones
          </a>
        </label>

        <button type="submit">Crear cuenta</button>
        <button
          type="button"
          onClick={() => {
            setError("");
            setShowGoogleCodeModal(true);
          }}
        >
          Registrarse con Google
        </button>
        {error && <p className="error-message">{error}</p>}
        <div className="links">
          ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
        </div>
      </form>

      {showGoogleCodeModal && (
        <div className="modal-overlay fade-in">
          <div className="modal-content slide-in-up">
            <h3>Ingresa tu código de invitación</h3>
            <input
              type="text"
              placeholder="Código de invitación"
              value={googleCodeInput}
              onChange={(e) => setGoogleCodeInput(e.target.value)}
              required
            />
            <div id="googleSignUpDiv" style={{ marginTop: "1rem" }}></div>
            <button
              type="button"
              onClick={registrarConGoogle}
              style={{ marginTop: "1rem" }}
            >
              Confirmar y Registrar
            </button>
            <button
              type="button"
              onClick={() => {
                setShowGoogleCodeModal(false);
                setError("");
              }}
              style={{ marginTop: "1rem", backgroundColor: "#ccc" }}
            >
              Cancelar
            </button>
            {error && <p className="error-message">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
};

export default Registro;
