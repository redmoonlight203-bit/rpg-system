import Dado3D from './Dado3D';
import type {TiradaVisual} from './AnimacionDados';
import './bandeja-dados.css';

export default function BandejaDados({dados}:{dados:readonly TiradaVisual[]}){
 return <ul className="bandeja-dados" aria-label={`Resultado de ${dados.length} ${dados.length===1?'dado':'dados'}`}>
  {dados.map(({caras,valor},i)=><li key={i} className={i<4?'bandeja-dado-animado':'bandeja-dado-compacto'}>
   {i<4?<Dado3D caras={caras} valor={valor} indice={i} animar/>:<span aria-label={`Dado de ${caras} caras: ${valor}`}><strong>{valor}</strong><small>d{caras}</small></span>}
  </li>)}
 </ul>;
}
