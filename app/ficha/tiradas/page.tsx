'use client';

import {useEffect, useRef, useState} from 'react';
import {Dices, Plus, RotateCcw, Trash2} from 'lucide-react';
import Dado3D, {DURACION_DADO, retrasoDado} from '../../../components/Dado3D';
import SelectorModelosDados from '../../../components/SelectorModelosDados';
import {useEstiloDado} from '../../../lib/estilos-dados';
import {dadoSeguro} from '../../../lib/combate';
import './mesa-dados.css';

const carasComunes = [4, 6, 8, 10, 12, 20];
const MAX_DADOS = 30;
type Dado = {id: number; caras: number; valor?: number};
type Tirada = {id: number; formula: string; valores: string; total: number};

export default function LanzadorDados() {
 const [dados, setDados] = useState<Dado[]>([]);
 const [girando, setGirando] = useState(false);
 const [historial, setHistorial] = useState<Tirada[]>([]);
 const [personalizado, setPersonalizado] = useState('100');
 const [error, setError] = useState('');
 const estilo = useEstiloDado();
 const secuencia = useRef(0);
 const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
 const bloqueo = useRef(false);
 useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

 function agregar(caras: number) {
  if (bloqueo.current) return;
  if (!Number.isInteger(caras) || caras < 2 || caras > 1000) { setError('Elige entre 2 y 1000 caras.'); return; }
  if (dados.length >= MAX_DADOS) return;
  setError('');
  const id = ++secuencia.current;
  setDados(prev => [...prev.map(d => ({...d, valor: undefined})), {id, caras}]);
 }

 function tirar() {
  if (!dados.length || bloqueo.current) return;
  bloqueo.current = true;
  setGirando(true);
  let resultados: (Dado & {valor: number})[];
  try {
   resultados = dados.map(d => ({...d, valor: dadoSeguro(d.caras)}));
   setError('');
  } catch {
   setGirando(false);
   bloqueo.current = false;
   setError('No se pudo generar la tirada. Inténtalo de nuevo.');
   return;
  }
  setDados(resultados);
  const pausa = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 100 : DURACION_DADO + retrasoDado(resultados.length - 1);
  timer.current = setTimeout(() => {
   setGirando(false);
   bloqueo.current = false;
   const grupos = new Map<number, number>();
   resultados.forEach(d => grupos.set(d.caras, (grupos.get(d.caras) || 0) + 1));
   const tirada = {
    id: ++secuencia.current,
    formula: [...grupos].map(([caras,n]) => `${n}d${caras}`).join(' + '),
    valores: resultados.map(d => `d${d.caras} · ${d.valor}`).join('  ·  '),
    total: resultados.reduce((n,d) => n + d.valor, 0),
   };
   setHistorial(h => [tirada, ...h].slice(0, 8));
  }, pausa);
 }

 const completa = dados.length > 0 && dados.every(d => d.valor !== undefined);
 const llena = dados.length >= MAX_DADOS;
 return <main className="y-page mesa-dados">
  <header className="y-page-heading">
   <div><h1>Mesa de dados</h1><p>Añade los dados que quieras lanzar o elige un modelo.</p></div>
   <SelectorModelosDados/>
  </header>
  <div className="y-dice-layout">
   <aside className="y-panel">
    <h2 className="y-panel-title"><Dices size={17}/> Elige tus dados</h2>
    <div className="y-dice-palette">
     {carasComunes.map(c => <button key={c} className="y-dice-add" disabled={girando || llena} onClick={() => agregar(c)} aria-label={`Añadir d${c}`}>
      <b>{dados.filter(d => d.caras === c).length || ''}</b><Dado3D caras={c} estilo={estilo} tamano="mini"/><span>d{c}</span>
     </button>)}
    </div>
    <label htmlFor="caras-libres">Dado personalizado</label>
    <div className="mesa-personalizado">
     <input id="caras-libres" type="number" min="2" max="1000" value={personalizado} disabled={girando} onChange={e => setPersonalizado(e.target.value)}/>
     <button className="y-button" disabled={girando || llena} onClick={() => agregar(Number(personalizado))} aria-label="Añadir dado de caras personalizadas"><Plus size={16}/></button>
    </div>
    {error && <p role="alert" className="y-error">{error}</p>}
    <div className="mesa-controles">
     <button className="y-button" onClick={tirar} disabled={girando || !dados.length}><Dices size={17}/>{girando ? 'Rodando…' : 'Tirar dados'}</button>
     <button className="y-button is-quiet" disabled={girando || !dados.length} onClick={() => { setDados([]); setError(''); }}><Trash2 size={14}/> Vaciar mesa</button>
    </div>
   </aside>
   <section>
    <div className="y-dice-tray">
     <header className="y-dice-tray-header"><span>Bandeja</span><span>{dados.length} / {MAX_DADOS} dados</span></header>
     <div className="y-dice-pool">
      {!dados.length ? <div className="mesa-vacia"><Dado3D caras={20} estilo={estilo}/><p>Añade un dado para empezar.</p></div> :
       dados.map((d,i) => <div key={d.id} className="y-die-token">
        <Dado3D caras={d.caras} valor={d.valor} girando={girando} indice={i} estilo={estilo}/>
        <button className="y-die-remove" aria-label={`Quitar dado d${d.caras} número ${i+1}`} disabled={girando}
         onClick={() => setDados(prev => prev.filter(x => x.id !== d.id).map(x => ({...x, valor: undefined})))}>×</button>
       </div>)}
     </div>
     <footer className="y-dice-total" aria-live="polite">
      <span>Suma total</span>
      <strong>{girando ? '…' : completa ? dados.reduce((n,d) => n + (d.valor || 0), 0) : '—'}</strong>
     </footer>
    </div>
    {!!historial.length && <section className="y-panel mesa-historial">
     <h2 className="y-panel-title"><RotateCcw size={14}/> Últimas tiradas</h2>
     <div className="y-dice-history">{historial.map(h => <div key={h.id}><span>{h.formula}<small>{h.valores}</small></span><b>{h.total}</b></div>)}</div>
    </section>}
   </section>
  </div>
 </main>;
}
