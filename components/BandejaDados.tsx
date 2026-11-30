'use client';

import Dado3D from './Dado3D';
import type {TiradaVisual} from './AnimacionDados';
import {useEstiloDado} from '../lib/estilos-dados';
import './bandeja-dados.css';

export default function BandejaDados({dados}:{dados:readonly TiradaVisual[]}) {
 const estilo=useEstiloDado();
 return <ul className="bandeja-dados" tabIndex={dados.length>4?0:undefined}
  aria-label={`Resultado de ${dados.length} ${dados.length===1?'dado':'dados'}`}>
  {dados.map(({caras,valor},i)=><li key={i}>
   <Dado3D caras={caras} valor={valor} indice={i} estilo={estilo} tamano="bandeja" animar={i<8}/>
  </li>)}
 </ul>;
}
