'use client';

import {probabilidadEquipo} from '../../../lib/monstruos';

export default function ProbabilidadEquipo({valor,onChange}:{valor?:number;onChange:(n:number|undefined)=>void}){
 return <label className="yq-campo">
  <span>Probabilidad de aparecer con esta pieza (%)</span>
  <input type="number" min={0} max={100} step={1} placeholder={String(probabilidadEquipo())} value={valor??''}
    onChange={e=>onChange(e.target.value===''?undefined:Math.max(0,Math.min(100,Math.round(Number(e.target.value)))))}/>
 </label>;
}
