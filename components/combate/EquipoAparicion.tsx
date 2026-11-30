'use client';

import {useId,useState} from 'react';
import {SLOTS} from '../../lib/creacion';
import {
 EQUIPO_BASE,EQUIPO_GENERADO,SIN_EQUIPO,probabilidadEquipo,type ConfiguracionMonstruo,type EquipoForzado,type EquipoMonstruo,
} from '../../lib/monstruos';

type Props={
 nombre:string;original?:Record<string,string>;config?:ConfiguracionMonstruo|null;
 variante:string;nombres:Record<string,string>;seleccion:Record<string,EquipoForzado>;
 onChange:(perfil:string,equipo:EquipoForzado)=>void;
};

export default function EquipoAparicion({nombre,original,config,variante,nombres,seleccion,onChange}:Props){
 const [perfilElegido,setPerfil]=useState('');
 const id=useId();
 const variantes=config?.variantes||[];
 const base=Object.fromEntries(Object.entries(original||{}).filter(([,item])=>item).map(([slot,item])=>[
  slot,{modo:'catalogo',opciones:[item],probabilidad:config?.probabilidades_equipo?.[slot]} satisfies EquipoMonstruo,
 ]));
 const perfiles=(!variantes.length||variante===EQUIPO_BASE
  ?[{id:EQUIPO_BASE,nombre:'Especie base',equipamiento:base}]
  :variantes.filter(v=>['aleatorio','una_de_cada'].includes(variante)||v.id===variante)).filter(v=>Object.keys(v.equipamiento).length);
 if(!perfiles.length)return null;
 const perfil=perfiles.find(p=>p.id===perfilElegido)||perfiles[0];
 const elegido=seleccion[perfil.id]||{};
 const personalizado=perfiles.some(p=>Object.keys(seleccion[p.id]||{}).length);
 const campo='w-full rounded border border-neutral-700 bg-well p-2';
 return <details className="rounded border border-neutral-700 p-2 text-xs">
  <summary className="cursor-pointer">Equipo al aparecer · {personalizado?'Selección del GM':'Sorteo'}</summary>
  <div className="mt-2 space-y-2">
   {perfiles.length>1&&<label className="block">Configurar para
    <select aria-label={`Equipo de aparición de ${nombre}`} className={campo} value={perfil.id} onChange={e=>setPerfil(e.target.value)}>
     {perfiles.map(p=><option key={p.id} value={p.id}>{p.nombre}{Object.keys(seleccion[p.id]||{}).length?' · Personalizado':''}</option>)}
    </select>
   </label>}
   {SLOTS.flatMap(s=>{
    const pieza=perfil.equipamiento[s.clave];
    if(!pieza)return [];
    return <label className="block" key={s.clave} htmlFor={`${id}-${s.clave}`}>{s.nombre}
      <select id={`${id}-${s.clave}`} aria-label={s.nombre} className={campo} value={elegido[s.clave]||''} onChange={e=>{
       const siguiente={...elegido};
       if(e.target.value)siguiente[s.clave]=e.target.value;else delete siguiente[s.clave];
       onChange(perfil.id,siguiente);
      }}>
       <option value="">Sortear · {probabilidadEquipo(pieza.probabilidad)} %</option>
       <option value={SIN_EQUIPO}>Aparecer sin pieza</option>
       {pieza.modo==='generado'
        ?<option value={EQUIPO_GENERADO}>Equipar {pieza.nombre||'pieza generada'}</option>
        :pieza.opciones.map(ref=><option value={ref} key={ref}>Equipar {nombres[ref]||'pieza de la plantilla'}</option>)}
      </select>
    </label>;
   })}
   {Object.keys(elegido).length>0&&<button type="button" className="battle-button" onClick={()=>onChange(perfil.id,{})}>Restablecer sorteo</button>}
  </div>
 </details>;
}
