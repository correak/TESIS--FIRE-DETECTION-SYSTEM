import { useEffect, useState } from "react";
import API from "../services/api_fire";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell
} from "recharts";
import "../styles/dashboard.css";

export default function Dashboard() {

  const [stats, setStats] = useState({
    sensores: {
      humo: 0,
      gas: 0,
      temperatura: 0
    },
    historial: [],
    probabilidad_ia: 0
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data } = await API.get("/auth/dashboard/stats");

        console.log("DATA BACKEND:", data); // DEBUG

        setStats({
          sensores: data?.sensores || {
            humo: 0,
            gas: 0,
            temperatura: 0
          },
          historial: data?.historial || [],
          probabilidad_ia: data?.probabilidad_ia || 0
        });

      } catch (err) {
        console.error("❌ Error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    const interval = setInterval(fetchData, 5000); 
    return () => clearInterval(interval);
  }, []);

  if (loading) return <p>Cargando dashboard...</p>;

  const pieData = [
    { name: "Riesgo", value: stats.probabilidad_ia },
    { name: "Seguro", value: 100 - stats.probabilidad_ia }
  ];

  const barData = [
    { name: "Humo", val: stats.sensores.humo },
    { name: "Gas", val: stats.sensores.gas },
    { name: "Temp", val: stats.sensores.temperatura }
  ];

return (
    <div className="dashboard-wrapper">
      <h1 className="dashboard-title">🔥 Fire-AI Sentinel</h1>

      <div className="stats-container">
        <div className="stat-card">
          <div className="stat-icon">🌫</div>
          <div className="stat-info">
            <h4>Humo</h4>
            <p>{stats.sensores.humo} <small>%</small></p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">☣</div>
          <div className="stat-info">
            <h4>Gas</h4>
            <p>{stats.sensores.gas} <small>ppm</small></p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🌡</div>
          <div className="stat-info">
            <h4>Temperatura</h4>
            <p>{stats.sensores.temperatura} <small>°C</small></p>
          </div>
        </div>
      </div>

      <div className="charts-grid">
        {/* 📈 HISTORIAL / TENDENCIA */}
        <div className="chart-card">
          <h3>📈 Análisis Temporal de Riesgos</h3>
          <div style={{ width: '100%', height: 350 }}>
            <ResponsiveContainer>
              <AreaChart data={stats.historial}>
                <defs>
                  <linearGradient id="colorHumo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="fecha" stroke="#94a3b8" tick={{fontSize: 12}} />
                <YAxis stroke="#94a3b8" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '10px', color: '#fff' }}
                />
                <Area type="monotone" dataKey="humo" stroke="#3b82f6" strokeWidth={3} fill="url(#colorHumo)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 🧠 PREDICCIÓN IA */}
        <div className="chart-card">
          <h3>🧠 Predicción XGBoost</h3>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie 
                  data={pieData} 
                  innerRadius={70} 
                  outerRadius={90} 
                  dataKey="value" 
                  stroke="none"
                  paddingAngle={5}
                >
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={i === 0 ? "#ef4444" : "rgba(255,255,255,0.1)"} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="ia-badge">
              <span>{stats.probabilidad_ia}%</span>
              <p style={{color: '#94a3b8', fontSize: '0.8rem'}}>RIESGO DE IGNICIÓN</p>
            </div>
          </div>
        </div>
      </div>

      {/* 📊 COMPARATIVA INFERIOR */}
      <div className="chart-card" style={{marginTop: '25px'}}>
        <h3>📊 Distribución de Carga por Sensor</h3>
        <div style={{ width: '100%', height: 250 }}>
          <ResponsiveContainer>
            <BarChart data={barData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="name" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip cursor={{fill: 'rgba(255,255,255,0.05)'}} contentStyle={{ backgroundColor: '#1e293b', border: 'none' }} />
              <Bar dataKey="val" radius={[10, 10, 0, 0]}>
                {barData.map((entry, index) => (
                  <Cell key={index} fill={entry.val > 50 ? '#ef4444' : '#3b82f6'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}