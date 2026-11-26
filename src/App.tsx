import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import Header from './components/Header';
import Home from './pages/Home';
import Classifica from './pages/Classifica';
import Squadra from './pages/Squadra';
import Confronta from './pages/Confronta';
import Partite from './pages/Partite';
import Preferiti from './pages/Preferiti';
import Guida from './pages/Guida';
import { getJSON, type ApiStatus } from './lib/api';

export default function App(){
  const [status,setStatus]=useState<ApiStatus|null>(null);
  const refresh=()=>{ getJSON<ApiStatus>('/api/status').then(setStatus).catch(()=>{}); };
  useEffect(refresh,[]);
  return <BrowserRouter><div className="min-h-screen flex flex-col"><Header status={status}/><main className="flex-1 max-w-7xl w-full mx-auto px-4 py-5 sm:py-7"><Routes>
    <Route path="/" element={<Home status={status} refreshStatus={refresh}/>}/>
    <Route path="/classifica" element={<Classifica/>}/>
    <Route path="/squadra/:id" element={<Squadra/>}/>
    <Route path="/confronta" element={<Confronta/>}/>
    <Route path="/partite" element={<Partite/>}/>
    <Route path="/preferiti" element={<Preferiti/>}/>
    <Route path="/guida" element={<Guida status={status}/>}/>
    <Route path="*" element={<div className="card p-10 text-center"><h1 className="font-display font-black text-2xl">Pagina non trovata</h1><Link className="underline text-emerald-700 font-semibold" to="/">Torna alla Panoramica</Link></div>}/>
  </Routes></main><footer className="bg-[#07301f] text-emerald-50 mt-4"><div className="max-w-7xl mx-auto px-4 py-7 grid sm:grid-cols-3 gap-5 text-[12.5px] leading-relaxed"><div><span className="font-display font-black text-white text-base">PrimoTempo.stats</span><p className="mt-2 text-emerald-100/80">Statistiche sui gol nel 1° tempo ricalcolate dai dati API-Football (api-sports.io) con cache su database. Progetto indipendente: non affiliato ad API-Football né a siti di pronostici.</p></div><div><span className="font-bold text-white">Fonti e onestà dei dati</span><p className="mt-2 text-emerald-100/80">Ogni numero indica la sua fonte: <strong>api-football</strong> (dati reali in cache) oppure <strong>demo</strong> (dati illustrativi). I dati non coperti dal piano/copertura sono segnalati come “non disponibili”, mai inventati.</p></div><div><span className="font-bold text-white">Uso responsabile</span><p className="mt-2 text-emerald-100/80">Le statistiche descrivono il passato e non garantiscono risultati futuri. Nessun consiglio di scommessa viene fornito. Rispetta i termini e i limiti del tuo piano API-Football.</p><Link to="/guida" className="underline font-semibold text-[#c8f04a]">Guida chiave API →</Link></div></div></footer></div></BrowserRouter>;
}
