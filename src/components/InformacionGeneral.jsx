import React, { useEffect, useState } from "react";
import { db } from "../firebase/firebase";
import { collection, getDocs, query, where } from "firebase/firestore";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

// Componente que muestra información general del banquito: ahorros, créditos, socios e intereses
const InformacionGeneral = () => {
  // --- Estados ---
  const [totalAhorros, setTotalAhorros] = useState(0);
  const [totalIntereses, setTotalIntereses] = useState(0);
  const [totalSocios, setTotalSocios] = useState(0);
  const [totalCreditos, setTotalCreditos] = useState(0);
  const [chartOption, setChartOption] = useState("ahorros");
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(true);

  // --- Helper: convertir fechas de Firestore Timestamp o string a Date ---
  const convertirFecha = (fecha) => {
    if (!fecha) return null;
    if (fecha.seconds) return new Date(fecha.seconds * 1000); // Timestamp Firestore
    if (typeof fecha === "string") return new Date(fecha);     // String tipo "YYYY-MM-DD"
    return null;
  };

  // --- Cargar datos desde Firestore al montar el componente ---
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // 🔹 Traer usuarios
        const usuariosSnap = await getDocs(collection(db, "usuariosdb"));
        const usuarios = usuariosSnap.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setTotalSocios(usuarios.length);

        // 🔹 Traer todos los ahorros de todos los usuarios
        let todosAhorros = [];
        for (const usuario of usuarios) {
          const ahorrosSnap = await getDocs(
            collection(db, "usuariosdb", usuario.id, "historial_ahorros")
          );
          const ahorrosUsuario = ahorrosSnap.docs.map((doc) => ({
            usuarioId: usuario.id,
            ...doc.data(),
          }));
          todosAhorros = [...todosAhorros, ...ahorrosUsuario];
        }
        const sumaAhorros = todosAhorros.reduce((acc, a) => acc + (a.cantidad || 0), 0);
        setTotalAhorros(sumaAhorros);

        //  Créditos activos
        const creditosSnap = await getDocs(
          query(collection(db, "creditos"), where("estado", "==", "activo"))
        );
        const creditos = creditosSnap.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setTotalCreditos(creditos.length);

        //  Calcular intereses totales
        let interesesTotales = 0;
        creditos.forEach((credito) => {
          let saldo = credito.monto || 0;
          let interes = 0;
          for (let i = 0; i < (credito.plazoMeses || 0); i++) {
            interes += saldo * 0.05; // 5% mensual
            saldo -= (credito.monto || 0) / (credito.plazoMeses || 1);
          }
          interesesTotales += interes;
        });
        setTotalIntereses(parseFloat(interesesTotales.toFixed(2)));

        //  Preparar datos para gráfica (últimos 6 meses)
        const data = [];
        const meses = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
        const hoy = new Date();

        for (let i = 5; i >= 0; i--) {
          const mes = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
          const mesLabel = meses[mes.getMonth()];

          // Ahorros del mes
          const ahorrosMes = todosAhorros
            .filter((a) => {
              const fecha = convertirFecha(a.fecha);
              return fecha && fecha.getMonth() === mes.getMonth() && fecha.getFullYear() === mes.getFullYear();
            })
            .reduce((acc, a) => acc + (a.cantidad || 0), 0);

          // Créditos del mes
          const creditosMes = creditos.filter((c) => {
            const fecha = convertirFecha(c.fechaCreacion);
            return fecha && fecha.getMonth() === mes.getMonth() && fecha.getFullYear() === mes.getFullYear();
          }).length;

          // Socios del mes
          const sociosMes = usuarios.filter((u) => {
            const fecha = convertirFecha(u.creadoEn);
            return fecha && fecha.getMonth() === mes.getMonth() && fecha.getFullYear() === mes.getFullYear();
          }).length;

          // Intereses del mes
          const interesesMes = creditos
            .filter((c) => {
              const fecha = convertirFecha(c.fechaCreacion);
              return fecha && fecha.getMonth() === mes.getMonth() && fecha.getFullYear() === mes.getFullYear();
            })
            .reduce((acc, c) => {
              let saldo = c.monto || 0;
              let interes = 0;
              for (let j = 0; j < (c.plazoMeses || 0); j++) {
                interes += saldo * 0.05;
                saldo -= (c.monto || 0) / (c.plazoMeses || 1);
              }
              return acc + interes;
            }, 0);

          data.push({
            mes: mesLabel,
            ahorros: ahorrosMes,
            creditos: creditosMes,
            socios: sociosMes,
            intereses: parseFloat(interesesMes.toFixed(2)),
          });
        }

        setChartData(data);
        setLoading(false);
      } catch (error) {
        console.error("Error cargando la información general:", error);
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // --- Estilo de cuadros grandes como botones ---
  const cuadroStyle = (color) => ({
    padding: "1.5rem",
    color: "white",
    borderRadius: "12px",
    boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
    cursor: "pointer",
    transition: "all 0.3s ease",
    backgroundColor: color,
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
  });

  const cuadroHover = {
    transform: "scale(1.05)",
    boxShadow: "0 6px 16px rgba(0,0,0,0.2)",
  };

  return (
    <div style={{ padding: "1rem" }}>
      {/* Cuadros resumen */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "1rem",
          marginBottom: "2rem",
        }}
      >
        {[
          { title: "Total Ahorros", value: totalAhorros, color: "#2a9d8f", key: "ahorros" },
          { title: "Total Intereses", value: totalIntereses, color: "#e76f51", key: "intereses" },
          { title: "Total Créditos Activos", value: totalCreditos, color: "#f4a261", key: "creditos" },
          { title: "Total Socios", value: totalSocios, color: "#264653", key: "socios" },
        ].map((item) => (
          <div
            key={item.key}
            style={cuadroStyle(item.color)}
            onMouseEnter={(e) => Object.assign(e.currentTarget.style, cuadroHover)}
            onMouseLeave={(e) =>
              Object.assign(e.currentTarget.style, {
                transform: "scale(1)",
                boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
              })
            }
            onClick={() => setChartOption(item.key)}
          >
            <h3>{item.title}</h3>
            {loading ? (
              <div
                style={{
                  fontSize: "1.5rem",
                  fontWeight: "700",
                  animation: "pulse 1s infinite",
                }}
              >
                Cargando...
              </div>
            ) : (
              <p style={{ fontSize: "1.5rem", fontWeight: "700" }}>
                {item.key === "intereses" ? `$${totalIntereses}` : item.value}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Gráfica */}
      <div style={{ marginTop: "2rem" }}>
        {loading ? (
          <p>Cargando gráfica...</p>
        ) : (
          <ResponsiveContainer width="100%" height={400}>
            <LineChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="mes" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey={chartOption}
                stroke="#2a9d8f"
                activeDot={{ r: 8 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/*  Animación pulse para carga */}
      <style>{`
        @keyframes pulse {
          0% { opacity: 0.6; }
          50% { opacity: 1; }
          100% { opacity: 0.6; }
        }
      `}</style>
    </div>
  );
};

export default InformacionGeneral;
