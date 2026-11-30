'use client';

import {useRef} from 'react';
import {Check, Dices, X} from 'lucide-react';
import Dado3D from './Dado3D';
import {elegirEstiloDado, ESTILOS_DADO, useEstiloDado} from '../lib/estilos-dados';
import './modelos-dados.css';

export default function SelectorModelosDados({compacto=false}:{compacto?:boolean}) {
 const estilo=useEstiloDado();
 const dialogo=useRef<HTMLDialogElement>(null);
 return <>
  <button className={`selector-dados ${compacto?'selector-dados-compacto':''}`} type="button"
   aria-haspopup="dialog" aria-label="Modelos de dados" title="Modelos de dados" onClick={()=>dialogo.current?.showModal()}>
   <Dices size={17}/><span>Modelos de dados</span>
  </button>
  <dialog className="modelos-dados" ref={dialogo} aria-label="Modelos de dados" onClick={evento=>{
   if(evento.target===evento.currentTarget)dialogo.current?.close();
  }}>
   <section>
    <header><h2>Modelos de dados</h2><button type="button" className="modelos-cerrar" aria-label="Cerrar modelos de dados" onClick={()=>dialogo.current?.close()}><X size={19}/></button></header>
    <div className="modelos-cuadricula" role="group" aria-label="Estilo de los dados">
     {ESTILOS_DADO.map(m=><button type="button" key={m.id} className="modelo-dado" data-modelo={m.id}
      aria-label={m.nombre} aria-pressed={estilo===m.id} onClick={()=>elegirEstiloDado(m.id)}>
      {estilo===m.id&&<Check size={17} className="modelo-marcado" aria-hidden="true"/>}
      <div className="modelo-piezas"><Dado3D caras={20} valor={20} tamano="muestra" estilo={m.id}/><Dado3D caras={6} valor={5} tamano="mini" estilo={m.id}/></div>
      <strong>{m.nombre}</strong><small>{m.material}</small>
     </button>)}
    </div>
    <footer><button className="selector-dados" type="button" onClick={()=>dialogo.current?.close()}>Listo</button></footer>
   </section>
  </dialog>
 </>;
}
