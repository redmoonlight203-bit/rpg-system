"use client";
import SelectorCreacionVisual from './SelectorCreacionVisual';
import {SelectorRegla} from './SelectorRegla';
import {useMemo} from "react";
import {CLASES_YUGEN} from "../lib/clases";
import {useEvaluacionInvocacion} from "./useEvaluacionInvocacion";
import {clasePermitida,type ClaseYugen,type ConfiguracionInvocacion} from "../lib/invocaciones";

export type InvocacionEditor=ConfiguracionInvocacion & {plantilla?:{nombre:string;stats:Record<string,number>;habilidades:string[]}};
type Opcion={id:string;nombre:string;clase?:string;tipo_creacion?:string;stats?:Record<string,number>;habilidades?:string[];pasivas?:string[]};
const campo="mt-1 w-full rounded-lg border border-neutral-700 bg-well px-3 py-2 text-sm text-neutral-100";
export default function EditorInvocacion({value,onChange,creaciones,atributos=[],crearDentro}:{value:InvocacionEditor|null;onChange:(v:InvocacionEditor|null)=>void;creaciones:Opcion[];atributos?:{clave:string;etiqueta:string;valor_defecto?:number}[];crearDentro:()=>void}){
 const personajes=creaciones.filter(c=>c.tipo_creacion==="personaje");
 const habilidades=useMemo(()=>creaciones.filter(c=>c.tipo_creacion==="habilidad"&&value&&clasePermitida(c.clase||"",value.claseMaxima)),[creaciones,value]);
 const v=value;
 const evaluacion=useEvaluacionInvocacion(v?.modo==='plantilla_temporal'?[v,{nombre:v.plantilla?.nombre||"",stats:v.plantilla?.stats||{},habilidades:v.plantilla?.habilidades||[],pasivas:[]},creaciones]:null);
 const patch=(p:Partial<InvocacionEditor>)=>v&&onChange({...v,...p});
 return <section className="rounded-xl border border-sky-900/60 bg-sky-950/10 p-4 space-y-4">
  <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={!!v} onChange={e=>onChange(e.target.checked?{claseMaxima:"C",maxHabilidades:1,modo:"jugador_en_combate",duracionTurnos:3}:null)}/>Esta habilidad permite invocar</label>
  {v&&<>
   <p className="text-xs text-neutral-400">La clase es un techo absoluto. Ni una tirada crítica puede superarlo. Las criaturas temporales no se publican en La Creación.</p>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-sm">Modo de invocación<select className={campo} value={v.modo} onChange={e=>patch({modo:e.target.value as InvocacionEditor["modo"]})}><option value="existente">Invocar creación existente</option><option value="plantilla_temporal">Diseñar criatura temporal aquí</option><option value="jugador_en_combate">Jugador crea durante combate</option><option value="gm_en_combate">GM crea durante combate</option></select></label>
    <label className="text-sm">Clase máxima<select className={campo} value={v.claseMaxima} onChange={e=>patch({claseMaxima:e.target.value as ClaseYugen})}>{CLASES_YUGEN.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
    <label className="text-sm">Habilidades que puede elegir<input className={campo} type="number" min={0} max={20} value={v.maxHabilidades} onChange={e=>patch({maxHabilidades:Number(e.target.value)})}/></label>
    <label className="text-sm">Duración (turnos)<input className={campo} type="number" min={1} value={v.duracionTurnos} onChange={e=>patch({duracionTurnos:Number(e.target.value)})}/></label>
   </div>
   <div className="grid gap-3 sm:grid-cols-3">{([['maxActivas','Máximo activas',1],['costePh','Coste PH',0],['costeFatiga','Coste Fatiga',0]] as const).map(([k,t,min])=><label key={k}>{t}<input className={campo} type="number" min={min} max={1000} value={v[k]??min} onChange={e=>patch({[k]:Number(e.target.value)})}/></label>)}</div>
   <details className="space-y-3"><summary>Fase y efectos de la criatura</summary>
    <label className="flex items-center gap-2"><input type="checkbox" checked={!!v.requisito_forma}
     onChange={e=>patch({requisito_forma:e.target.checked?{atributo:'fase_rei_gan',minimo:2}:undefined})}/> Requiere una fase activa</label>
    {v.requisito_forma&&<div className="grid gap-3 sm:grid-cols-2">
     <SelectorRegla tipo="atributo" etiqueta="Atributo de fase" valor={v.requisito_forma.atributo}
      onChange={atributo=>patch({requisito_forma:{...v.requisito_forma!,atributo}})}/>
     <label>Valor mínimo<input type="number" min={1} max={100} className={campo} value={v.requisito_forma.minimo}
      onChange={e=>patch({requisito_forma:{...v.requisito_forma!,minimo:Number(e.target.value)}})}/></label>
    </div>}
    <label className="flex items-center gap-2"><input type="checkbox" checked={!!v.reflejar_apariencia}
     onChange={e=>patch({reflejar_apariencia:e.target.checked||undefined})}/> Copiar el retrato y el nombre de quien invoca</label>
    <label className="block">Imagen de la criatura<input className={campo} value={v.imagen||''}
     onChange={e=>patch({imagen:e.target.value||undefined})}/></label>
    {v.acciones?.length&&<p className="text-xs text-neutral-400">Acciones de la plantilla: {v.acciones.map(a=>a.nombre).join(', ')}.</p>}
    <label className="flex items-center gap-2"><input type="checkbox" checked={!!v.al_caer}
     onChange={e=>patch({al_caer:e.target.checked?{radio:1,zona:{id:'zona_derrota',nombre:'Zona al caer',duracion:3,color:'violeta'}}:undefined})}/>
     Dejar una zona al ser destruida</label>
    {v.al_caer&&<div className="grid gap-3 sm:grid-cols-2">
     <label>Radio al caer<input className={campo} type="number" min={0} max={6} value={v.al_caer.radio}
      onChange={e=>patch({al_caer:{...v.al_caer!,radio:Number(e.target.value)}})}/></label>
     <label>Turnos en el suelo<input className={campo} type="number" min={1} max={20} value={v.al_caer.zona.duracion}
      onChange={e=>patch({al_caer:{...v.al_caer!,zona:{...v.al_caer!.zona,duracion:Number(e.target.value)}}})}/></label>
     {v.al_caer.zona.al_contacto&&<>
      <label>Fatiga por un turno adicional<input className={campo} type="number" min={1} max={20} value={v.al_caer.zona.al_contacto.coste_fatiga_sostener??''}
       onChange={e=>patch({al_caer:{...v.al_caer!,zona:{...v.al_caer!.zona,al_contacto:{...v.al_caer!.zona.al_contacto!,coste_fatiga_sostener:e.target.value?Number(e.target.value):undefined}}}})}/></label>
      {v.al_caer.zona.al_contacto.estado.duracion.tipo==='turnos'&&<label>Turnos adherida al objetivo
       <input className={campo} type="number" min={1} max={99} value={v.al_caer.zona.al_contacto.estado.duracion.turnos}
        onChange={e=>patch({al_caer:{...v.al_caer!,zona:{...v.al_caer!.zona,al_contacto:{...v.al_caer!.zona.al_contacto!,
          estado:{...v.al_caer!.zona.al_contacto!.estado,duracion:{tipo:'turnos',turnos:Number(e.target.value)}}}}}})}/>
      </label>}
     </>}
    </div>}
   </details>
   <details><summary>Rangos permitidos de estadísticas</summary><p className="text-xs text-neutral-400">Opcional: limita cada atributo además del presupuesto total de clase.</p>{atributos.map(a=><label className="block" key={a.clave}><input type="checkbox" checked={!!v.rangos?.[a.clave]} onChange={e=>{const rangos={...v.rangos};if(e.target.checked)rangos[a.clave]={min:0,max:Math.max(1,a.valor_defecto||10)};else delete rangos[a.clave];patch({rangos});}}/> {a.etiqueta}{v.rangos?.[a.clave]&&<span className="flex gap-2">{(['min','max'] as const).map(k=><input key={k} aria-label={`${a.etiqueta} ${k}`} className={campo} type="number" min={0} value={v.rangos![a.clave][k]} onChange={e=>patch({rangos:{...v.rangos,[a.clave]:{...v.rangos![a.clave],[k]:Number(e.target.value)}}})}/>)}</span>}</label>)}</details>
   {v.modo==="plantilla_temporal"&&<div>{atributos.map(a=><label className="block" key={a.clave}>{a.etiqueta}<input className={campo} type="number" min={["iniciativa","salvacion","bono_impacto","dano"].includes(a.clave)?undefined:0} value={v.plantilla?.stats[a.clave]??0} onChange={e=>patch({plantilla:{nombre:v.plantilla?.nombre||"",habilidades:v.plantilla?.habilidades||[],stats:{...v.plantilla?.stats,[a.clave]:Number(e.target.value)}}})}/></label>)}<p role="status">{evaluacion?.errores.join(' · ')||(evaluacion?'Plantilla dentro del límite de clase.':'Calculando clase…')}</p></div>}
   {v.modo==="existente"&&<SelectorCreacionVisual nombre="Personaje que aparecerá al invocar" multiple={false} items={personajes.filter(c=>clasePermitida(c.clase||"",v.claseMaxima))} value={v.origenId?[v.origenId]:[]} onChange={ids=>patch({origenId:ids[0]||''})}/>}

   {v.modo==="plantilla_temporal"&&<div className="space-y-3 rounded-lg border border-neutral-800 p-3"><label className="block text-sm">Nombre de la criatura<input className={campo} value={v.plantilla?.nombre||""} onChange={e=>patch({plantilla:{nombre:e.target.value,stats:v.plantilla?.stats||{},habilidades:v.plantilla?.habilidades||[]}})}/></label><p className="text-xs text-neutral-400">Puedes definir atributos iniciales y una habilidad de La Creación. La validación de clase se ejecutará antes de invocarla.</p><label className="block text-sm">Habilidad preseleccionada<select className={campo} value={v.plantilla?.habilidades?.[0]||""} onChange={e=>patch({plantilla:{nombre:v.plantilla?.nombre||"",stats:v.plantilla?.stats||{},habilidades:e.target.value?[e.target.value]:[]}})}><option value="">Ninguna</option>{habilidades.map(h=><option key={h.id} value={h.id}>{h.nombre} · {h.clase}</option>)}</select></label><button type="button" className="rounded-lg border border-sky-700 px-3 py-2 text-sm" onClick={crearDentro}>Crear personaje completo en El Yunque</button></div>}
   {(v.modo==="jugador_en_combate"||v.modo==="gm_en_combate")&&<div className="rounded-lg border border-neutral-800 p-3 text-sm"><p>{v.modo==="jugador_en_combate"?"El jugador":"El GM"} podrá nombrar y distribuir estadísticas durante el combate, con clase máxima {v.claseMaxima}.</p><p className="mt-2 text-neutral-400">Habilidades elegibles en La Creación: {habilidades.length}. El motor debe validar la clase combinada antes de confirmar.</p></div>}
  </>}
 </section>;
}
