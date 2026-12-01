'use client';

import Dado3D from './Dado3D';
import type {TiradaVisual} from './AnimacionDados';
import {useEstiloDado} from '../lib/estilos-dados';
import './bandeja-dados.css';

export default function BandejaDados({dados,descriptiva=false}:{dados:readonly TiradaVisual[];descriptiva?:boolean}) {
 const estilo=useEstiloDado();
 return <ul className={`bandeja-dados ${descriptiva?'bandeja-descriptiva':''}`} tabIndex={dados.length>4?0:undefined}
  aria-label={`Resultado de ${dados.length} ${dados.length===1?'dado':'dados'}`}>
  {dados.map(({caras,valor,motivo},i)=><li key={i}>
   <Dado3D caras={caras} valor={valor} indice={i} estilo={estilo} tamano="bandeja" animar={i<8}/>
   {descriptiva&&<><span>{motivo||'Dado'}</span><strong>d{caras} → {valor}</strong></>}
  </li>)}
 </ul>;
}
