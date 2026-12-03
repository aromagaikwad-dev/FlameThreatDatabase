import React from "react";
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
export default function ThreatMap({ villains }) {
  const mapContainer=useRef(null); const map=useRef(null); const markers=useRef([]);
  const [message,setMessage]=useState("");
  const token=import.meta.env.VITE_MAPBOX_TOKEN;

  useEffect(()=>{
    if(!token){setMessage("Add your Mapbox public token to client/.env to activate the interactive map.");return;}
    if(!mapContainer.current||map.current)return;
    mapboxgl.accessToken=token;
    map.current=new mapboxgl.Map({container:mapContainer.current,style:"mapbox://styles/mapbox/dark-v11",center:[-74.0060,40.7128],zoom:10});
    map.current.addControl(new mapboxgl.NavigationControl(),"top-right");
    return ()=>{markers.current.forEach(m=>m.remove());map.current?.remove();map.current=null;};
  },[token]);

  useEffect(()=>{
    if(!map.current)return;
    markers.current.forEach(m=>m.remove());markers.current=[];
    villains.filter(v=>Number.isFinite(Number(v.latitude))&&Number.isFinite(Number(v.longitude))&&v.latitude!==null&&v.longitude!==null).forEach(v=>{
      const el=document.createElement("div");el.className=`map-marker ${String(v.threat).toLowerCase()}`;
      const popup=new mapboxgl.Popup({offset:18}).setHTML(`<strong>${escapeHtml(v.name)}</strong><br/>${escapeHtml(v.location||"Location not specified")}<br/>Threat: ${escapeHtml(v.threat)}`);
      const marker=new mapboxgl.Marker(el).setLngLat([Number(v.longitude),Number(v.latitude)]).setPopup(popup).addTo(map.current);
      markers.current.push(marker);
    });
  },[villains,token]);

  return <div className="map-shell"><div className="map-legend"><span><i className="legend-dot critical-dot"/> Critical</span><span><i className="legend-dot high-dot"/> High</span><span><i className="legend-dot medium-dot"/> Medium</span><span><i className="legend-dot low-dot"/> Low</span></div>{message&&<div className="map-message">{message}</div>}<div ref={mapContainer} className="map-canvas"/><div className="map-disclaimer">Map markers are illustrative fictional project data.</div></div>;
}
function escapeHtml(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
