import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { auth, db } from "../firebase/firebase";
import {
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import "./login.css";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    setEmail("");
    setPassword("");
    localStorage.removeItem("savedEmail");
  }, []);

  const redirigirPorRol = async (uid) => {
    try {
      const userDoc = await getDoc(doc(db, "usuariosdb", uid));
      if (userDoc.exists()) {
        const rol = userDoc.data().rol;
        console.log("Rol detectado:", rol);
        if (rol === "admin") {
          navigate("/admin-dashboard", { replace: true });
        } else {
          navigate("/dashboard", { replace: true });
        }
      } else {
        setError("No se encontró información del usuario.");
        setLoading(false);
      }
    } catch (err) {
      setError("Error al obtener información del usuario: " + err.message);
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      await redirigirPorRol(user.uid);
    } catch (err) {
      console.error("Error al iniciar sesión:", err.message);
      setError("Correo o contraseña incorrectos");
      setLoading(false);
    }
  };

  // Inicio con Google
  const handleGoogleLogin = async () => {
    setError("");
    setLoading(true);

    const provider = new GoogleAuthProvider();

    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // Verificar si ya existe en Firestore
      const userDoc = await getDoc(doc(db, "usuariosdb", user.uid));
      if (!userDoc.exists()) {
        // Si no existe, crear registro
        await setDoc(doc(db, "usuariosdb", user.uid), {
          email: user.email,
          rol: "socio",
          creadoEn: new Date(),
        });
      }

      await redirigirPorRol(user.uid);
    } catch (err) {
      console.error("Error Google Login:", err.message);
      setError("Error al iniciar sesión con Google");
      setLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      {loading ? (
        <div className="spinner-container">
          <div className="spinner"></div>
          <p>Iniciando sesión...</p>
        </div>
      ) : (
        <div className="login-card">
          <Link to="/" className="back-link">← Volver a Inicio</Link>
          <h2>Iniciar Sesión</h2>

          <form onSubmit={handleSubmit} autoComplete="on">
            <input
              type="email"
              name="email"
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />
            <input
              type="password"
              name="password"
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button type="submit">Entrar</button>
          </form>

          <button
            type="button"
            className="google-login-btn"
            onClick={handleGoogleLogin}
          >
            Iniciar sesión con Google
          </button>

          {error && <p className="error-message">{error}</p>}

          <div className="links">
            <span>¿Olvidaste tu contraseña?
              <Link to="/recuperar"> Recupérala</Link>
            </span>
            <br />
            <span>¿No tienes cuenta?
              <Link to="/registro"> Regístrate</Link>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default Login;
