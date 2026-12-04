import React from "react";
import { useEffect, useState } from "react";
import { NavLink, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { createVillain, getVillains, removeVillain, updateVillain } from "./api";
import ThreatMap from "./ThreatMap";

function Layout({ children }) {
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">🔥</span><div><b>FLAME</b><small>THREAT DATABASE</small></div></div>
      <p className="nav-label">WORKSPACE</p>
      <nav>
        <NavLink to="/">▦ <span>Dashboard</span></NavLink>
        <NavLink to="/villains">◈ <span>Villain directory</span></NavLink>
        <NavLink to="/add">＋ <span>Add villain</span></NavLink>
        <NavLink to="/map">⌖ <span>Threat map</span></NavLink>
      </nav>
      <div className="sidebar-bottom"><span className="status-dot"></span> SYSTEM ONLINE<small>TESLA TRIBE · PROJECT</small></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><span>INTELLIGENCE / <b>THREAT MONITORING</b></span><span className="top-pill">● DEVELOPMENT BUILD</span></header>
      {children}
      <footer>FLAME THREAT DATABASE <span>FICTIONAL PROJECT · TESLA TRIBE</span></footer>
    </main>
  </div>;
}

function useRecords() {
  const [villains, setVillains] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const refresh = async () => {
    try { setError(""); setVillains(await getVillains()); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);
  return { villains, refresh, error, loading, setVillains };
}

function Dashboard() {
  const { villains, error, loading } = useRecords();
  const critical = villains.filter(v => v.threat === "Critical").length;
  const active = villains.filter(v => ["High", "Critical"].includes(v.threat)).length;
  return <Layout><section className="page">
    <div className="eyebrow">OVERVIEW / 01</div><div className="page-heading"><div><h1>Command dashboard</h1><p>Live overview of registered fictional threat records.</p></div><NavLink className="primary-btn" to="/add">＋ New record</NavLink></div>
    {error && <div className="notice">{error} Add your MongoDB connection string to <code>server/.env</code> and start the API.</div>}
    <div className="stats">
      <Stat label="TOTAL RECORDS" value={loading ? "—" : villains.length} note="All registered entries" icon="◈"/>
      <Stat label="CRITICAL THREATS" value={loading ? "—" : critical} note="Critical classification" icon="⚑"/>
      <Stat label="ACTIVE THREATS" value={loading ? "—" : active} note="High + Critical records" icon="⌁"/>
    </div>
    <div className="content-grid">
      <div className="panel"><div className="panel-head"><div><span className="eyebrow">RECENT ACTIVITY</span><h2>Latest records</h2></div><NavLink to="/villains">View directory →</NavLink></div>
        {villains.slice(0,5).map(v=><div className="record-row" key={v._id}><div className="avatar">♟</div><div className="record-name"><b>{v.name}</b><small>{v.location || "Location not specified"}</small></div><Threat value={v.threat}/></div>)}
        {!loading && villains.length===0 && <Empty text="No records yet. Add your first fictional villain."/>}
      </div>
      <div className="panel callout"><span className="eyebrow">PROJECT STATUS</span><h2>Intelligence<br/>at a glance.</h2><p>Manage fictional villain profiles, classify threat levels and explore locations on an interactive map.</p><NavLink className="outline-btn" to="/map">Explore threat map ↗</NavLink><div className="watermark">🔥</div></div>
    </div>
  </section></Layout>;
}
function Stat({label,value,note,icon}) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><small>{note}</small></div>; }
function Threat({value}) { return <span className={`threat ${value?.toLowerCase()}`}>{value || "Low"}</span>; }
function Empty({text}) { return <div className="empty">{text}</div>; }

function Directory() {
  const { villains, refresh, error, loading } = useRecords();
  const [query,setQuery] = useState(""); const [level,setLevel] = useState("All");
  const navigate=useNavigate();
  const shown=villains.filter(v=>(`${v.name} ${v.ability} ${v.location}`.toLowerCase().includes(query.toLowerCase()))&&(level==="All"||v.threat===level));
  const del=async id=>{if(confirm("Delete this record?")){try{await removeVillain(id);refresh();}catch(e){alert(e.message);}}};
  return <Layout><section className="page"><div className="eyebrow">INTELLIGENCE / 02</div><div className="page-heading"><div><h1>Villain directory</h1><p>Search, review and manage registered profiles.</p></div><button className="primary-btn" onClick={()=>navigate("/add")}>＋ Add villain</button></div>
    {error&&<div className="notice">{error}</div>}
    <div className="panel"><div className="toolbar"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, ability or location..."/><select value={level} onChange={e=>setLevel(e.target.value)}><option>All</option>{["Low","Medium","High","Critical"].map(x=><option key={x}>{x}</option>)}</select></div>
    <div className="table-wrap"><table><thead><tr><th>NAME</th><th>ABILITY</th><th>LOCATION</th><th>THREAT LEVEL</th><th>ACTIONS</th></tr></thead><tbody>
    {shown.map(v=><tr key={v._id}><td><b>{v.name}</b></td><td>{v.ability}</td><td>{v.location||"—"}</td><td><Threat value={v.threat}/></td><td><button className="text-btn" onClick={()=>navigate(`/edit/${v._id}`)}>Edit</button><button className="text-btn danger" onClick={()=>del(v._id)}>Delete</button></td></tr>)}
    </tbody></table>{!loading&&shown.length===0&&<Empty text="No matching records found."/>}</div></div>
  </section></Layout>;
}

function VillainForm() {
  const { id }=useParams(); const editing=Boolean(id); const navigate=useNavigate();
  const [form,setForm]=useState({name:"",ability:"",location:"",threat:"Low",latitude:"",longitude:"",notes:""});
  const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  useEffect(()=>{if(editing)getVillains().then(rows=>{const v=rows.find(x=>x._id===id);if(v)setForm({...v,latitude:v.latitude??"",longitude:v.longitude??""});else setError("Record not found");}).catch(e=>setError(e.message));},[id]);
  const change=e=>setForm({...form,[e.target.name]:e.target.value});
  const submit=async e=>{e.preventDefault();setBusy(true);setError("");const data={...form,latitude:form.latitude===""?null:Number(form.latitude),longitude:form.longitude===""?null:Number(form.longitude)};
    try{if(editing)await updateVillain(id,data);else await createVillain(data);navigate("/villains");}catch(e){setError(e.message);}finally{setBusy(false);}
  };
  return <Layout><section className="page narrow"><div className="eyebrow">INTELLIGENCE / 03</div><div className="page-heading"><div><h1>{editing?"Update profile":"New villain record"}</h1><p>Enter details for a fictional threat profile.</p></div></div>
    <form className="panel form-panel" onSubmit={submit}>{error&&<div className="notice">{error}</div>}
      <label>Villain name *<input name="name" value={form.name} onChange={change} required placeholder="e.g. Shadow"/></label>
      <label>Special ability *<input name="ability" value={form.ability} onChange={change} required placeholder="e.g. Invisibility"/></label>
      <label>Last known location<input name="location" value={form.location} onChange={change} placeholder="City or region"/></label>
      <label>Threat classification<select name="threat" value={form.threat} onChange={change}>{["Low","Medium","High","Critical"].map(x=><option key={x}>{x}</option>)}</select></label>
      <div className="form-two"><label>Latitude<input type="number" step="any" name="latitude" value={form.latitude} onChange={change} placeholder="e.g. 19.0760"/></label><label>Longitude<input type="number" step="any" name="longitude" value={form.longitude} onChange={change} placeholder="e.g. 72.8777"/></label></div>
      <label>Additional notes<textarea name="notes" rows="3" value={form.notes} onChange={change} placeholder="Optional profile notes"/></label>
      <div className="form-actions"><button type="button" className="secondary-btn" onClick={()=>navigate("/villains")}>Cancel</button><button className="primary-btn" disabled={busy}>{busy?"Saving...":editing?"Save changes":"Create record"}</button></div>
      <small className="helper">Coordinates are optional. Add both to show this record on the map.</small>
    </form>
  </section></Layout>;
}

function MapPage() {
  const {villains,error,loading}=useRecords();
  return <Layout><section className="page"><div className="eyebrow">GEOSPATIAL INTELLIGENCE / 04</div><div className="page-heading"><div><h1>Threat map</h1><p>Explore records with saved latitude and longitude coordinates.</p></div></div>{error&&<div className="notice">{error}</div>}<ThreatMap villains={villains}/>{!loading&&<p className="map-hint">{villains.filter(v=>v.latitude!=null&&v.longitude!=null).length} of {villains.length} records have coordinates.</p>}</section></Layout>;
}

export default function App() {
  return <Routes><Route path="/" element={<Dashboard/>}/><Route path="/villains" element={<Directory/>}/><Route path="/add" element={<VillainForm/>}/><Route path="/edit/:id" element={<VillainForm/>}/><Route path="/map" element={<MapPage/>}/><Route path="*" element={<Dashboard/>}/></Routes>;
}
