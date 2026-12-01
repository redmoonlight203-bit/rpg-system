"use client";

import {mensajeError} from '../lib/errores';
import {EditorFormas} from './yunque/editores/EditorFormas';
import {useRef,useState} from "react";
import {validarPortada} from "../lib/imagenes-creacion";
import {publicarArchivoImagen} from "../lib/imagenes-storage";
import {SelectorRegla} from './SelectorRegla';
import {EditorReglas} from "./EditorReglas";
import type {Efecto} from "../lib/creacion";
import EditorHuella from './EditorHuella';
import {BotonAnimacionEtapa} from './yunque/editores/BotonesAnimacion';
import EditorVision from './yunque/editores/EditorVision';
import {nuevaVision} from '../lib/vision';
import {ID_REALIDAD,quitarForma} from "../lib/transformaciones-grafo";
import {grafoADefinicion,migrarTransformacion} from "../lib/transformaciones-migracion";
import {EMPUJE_HUELLA_INICIAL,validarEmpujeHuella,type DefinicionTransformacion,type EtapaTransformacion,type TipoTransformacion} from "../lib/transformaciones";

const campo = "mt-1 w-full rounded-lg border border-neutral-700 bg-well p-2 text-neutral-100";
const boton = "rounded-lg border border-neutral-600 px-3 py-2 text-sm hover:border-violet-400 disabled:cursor-not-allowed disabled:opacity-40";
const atributos = [
  {clave:"vida", nombre:"Vida máxima", ayuda:"Solo para formas con barra de vida independiente."},
  {clave:"armadura", nombre:"Armadura", ayuda:"Protección total durante esta etapa."},
  {clave:"ph", nombre:"PH máximos", ayuda:"Capacidad de PH; no recupera PH al cambiar de etapa."},
  {clave:"fatiga", nombre:"Límite de Fatiga", ayuda:"Resistencia máxima a la Fatiga."},
  {clave:"movimiento", nombre:"Movimiento", ayuda:"Casillas que puede recorrer por turno."},
  {clave:"dano", nombre:"Daño adicional", ayuda:"Bono total de daño."},
  {clave:"bono_impacto", nombre:"Precisión", ayuda:"Bono total al impacto."},
  {clave:"salvacion", nombre:"Salvación", ayuda:"Bono total a salvaciones."},
  {clave:"iniciativa", nombre:"Iniciativa", ayuda:"Bono total de iniciativa."}
];
const nombreAtributo = Object.fromEntries(atributos.map(a=>[a.clave,a.nombre])) as Record<string,string>;

type PropEtapa = {
  etapa: EtapaTransformacion;
  numero: number;
  tipo: TipoTransformacion;
  acciones: Efecto[];
  total: number;
  alternativas:EtapaTransformacion[];
  onChange: (etapa:EtapaTransformacion)=>void;
  onEliminar: ()=>void;
  onAnimacion?:(id:string)=>void;
};

function EditorEtapa({etapa,numero,tipo,acciones,total,alternativas,onChange,onEliminar,onAnimacion}:PropEtapa) {
  const [nuevoAtributo,setNuevoAtributo]=useState("");
  const [error,setError]=useState("");
  const [procesandoImagen,setProcesandoImagen]=useState(false);
  const [errorImagen,setErrorImagen]=useState("");
  const etapaVigente=useRef(etapa);
  const cambiarEtapaVigente=useRef(onChange);
  etapaVigente.current=etapa;
  cambiarEtapaVigente.current=onChange;
  const valorDe=(clave:string)=>clave==="vida"?(etapa.stats.vida??etapa.stats.hp):etapa.stats[clave];
  const cambiarValor=(clave:string,valor?:number)=>{
    const stats={...etapa.stats};
    if(clave==="vida")delete stats.hp;
    if(valor===undefined)delete stats[clave];
    else stats[clave]=valor;
    onChange({...etapa,stats});
  };
  const agregarAtributo=()=>{
    const clave=nuevoAtributo.trim().toLowerCase();
    if(!/^[a-z_][a-z0-9_]{0,63}$/.test(clave)){setError("Usa letras minúsculas, números o guiones bajos; empieza con una letra.");return;}
    if(clave==="hp"){setError("Usa vida en lugar de hp.");return;}
    if(clave==="vida"&&tipo==="poder"){setError("La vida real no se modifica en una transformación de poder.");return;}
    if(valorDe(clave)!==undefined){setError("Ese atributo ya está configurado.");return;}
    cambiarValor(clave,0);
    setNuevoAtributo("");
    setError("");
  };
  const claves = [
    ...atributos.filter(a=>tipo==="forma"||a.clave!=="vida").map(a=>a.clave),
    ...Object.keys(etapa.stats).filter(k=>k!=="hp"&&(tipo==="forma"||k!=="vida")&&!Object.hasOwn(nombreAtributo,k))
  ];
  const empuje=etapa.empuje_huella;
  const errorEmpuje=validarEmpujeHuella(empuje);
  const mantenimiento=etapa.mantenimiento;
  const costes=[
    ['ph','PH por turno'],['ph_gratis_desde','PH gratuito desde nivel'],['vida_pct','HP por turno (%)'],
    ['fatiga','Fatiga por turno'],['umbral_vida_pct','Retroceso con HP igual o menor a (%)'],
    ['merma_maxima_pct_por_turno','Incremento de la merma por turno (%)'],
    ['merma_maxima_tope_pct','Tope de merma por turno (%)'],['fatiga_por_turno','Incremento de Fatiga por turno'],
  ] as const;
  const poderes = acciones.filter(a=>a.efecto!=="transformacion");
  return (
    <fieldset className="min-w-0 space-y-4 rounded-xl border border-neutral-700 bg-black/20 p-3 sm:p-4">
      <legend className="px-2 font-semibold text-violet-200">Forma {numero}</legend>
      <label className="block text-sm">Nombre de la forma
        <input className={campo} value={etapa.nombre} maxLength={120} onChange={e=>onChange({...etapa,nombre:e.target.value})} placeholder="Ej.: Manifestación parcial"/>
      </label>
      <label className="block text-sm">Descripción de esta etapa para el jugador
       <textarea className={campo} rows={3} maxLength={2000} value={etapa.descripcion||''} placeholder="Explica cómo cambia el cuerpo, el poder y la voluntad del personaje." onChange={e=>onChange({...etapa,descripcion:e.target.value})}/>
      </label>
      <fieldset className="space-y-3 rounded-lg border border-violet-900/70 bg-neutral-900/50 p-3">
        <legend className="px-1 font-semibold text-violet-200">Apariencia durante esta etapa</legend>
        <p className="text-xs text-neutral-400">Esta imagen reemplaza temporalmente el retrato del personaje al transformarse. Cada etapa puede tener una distinta. Al regresar a su forma original, reaparece su retrato normal.</p>
        {etapa.imagen_url&& !validarPortada(etapa.imagen_url)?
          <div className="flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={etapa.imagen_url} alt={"Vista previa: "+etapa.nombre} className="h-28 w-24 shrink-0 rounded-lg border border-neutral-700 object-cover" referrerPolicy="no-referrer"/>
            <div className="flex flex-1 flex-col gap-2"><p className="text-xs text-neutral-300">Retrato propio de {etapa.nombre}.</p><button type="button" className={boton+" self-start"} onClick={()=>onChange({...etapa,imagen_url:undefined})}>Quitar imagen de esta etapa</button></div>
          </div>:
          <p className="rounded-lg border border-dashed border-neutral-700 px-3 py-5 text-center text-sm text-neutral-400">Sin imagen propia: se mostrará el retrato original.</p>}
        <label className="block text-sm">Subir imagen pública desde tu dispositivo (PNG, JPG o WebP)
          <input type="file" accept="image/png,image/jpeg,image/webp" disabled={procesandoImagen} className={campo+" text-sm"} onChange={async e=>{
            const input=e.currentTarget,archivo=input.files?.[0];if(!archivo)return;
            setProcesandoImagen(true);setErrorImagen("");
            try {const imagen=await publicarArchivoImagen(archivo);cambiarEtapaVigente.current({...etapaVigente.current,imagen_url:imagen});}
            catch(error){setErrorImagen(mensajeError(error,"No se pudo procesar la imagen."));}
            finally{input.value="";setProcesandoImagen(false);}
          }}/>
        </label>
        {procesandoImagen&&<p role="status" className="text-xs text-violet-200">Preparando imagen para guardarla...</p>}
        <label className="block text-sm">O usar una URL pública
          <input className={campo} type="url" value={etapa.imagen_url?.startsWith("data:")?"":etapa.imagen_url||""} placeholder="https://ejemplo.com/transformacion.webp" onChange={e=>{setErrorImagen("");onChange({...etapa,imagen_url:e.target.value||undefined});}}/>
        </label>
        {(errorImagen||(etapa.imagen_url&&validarPortada(etapa.imagen_url)))&&<p role="alert" className="text-xs text-red-300">{errorImagen||validarPortada(etapa.imagen_url||"")}</p>}
      </fieldset>

      {tipo==='poder'&&<details className="rounded-lg border border-violet-900/50 p-3">
       <summary className="cursor-pointer font-semibold">Nivel, bonos y mantenimiento</summary>
       <div className="my-3 grid gap-2 sm:grid-cols-2">
        <label className="text-sm">Nivel mínimo de la creación
         <input className={campo} type="number" min={0} max={100} value={etapa.nivel_creacion_minimo??''}
          onChange={e=>onChange({...etapa,nivel_creacion_minimo:e.target.value?Number(e.target.value):undefined})}/>
        </label>
        <label className="text-sm">Bono de armadura
         <input className={campo} type="number" min={-1000} max={1000} value={etapa.bonos?.armadura??0}
          onChange={e=>onChange({...etapa,bonos:{...etapa.bonos,armadura:Number(e.target.value)}})}/>
        </label>
       </div>
       <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!mantenimiento} onChange={e=>onChange({...etapa,mantenimiento:e.target.checked?{}:undefined})}/>
        Pagar al inicio de cada turno propio
       </label>
       {mantenimiento&&<div className="my-3 grid gap-3 sm:grid-cols-2">
        {costes.map(([k,nombre])=><label className="text-sm" key={k}>{nombre}
         <input className={campo} type="number" min={0} max={100} value={mantenimiento[k]??''}
          onChange={e=>onChange({...etapa,mantenimiento:{...mantenimiento,[k]:e.target.value?Number(e.target.value):undefined}})}/>
        </label>)}
        <label className="text-sm">Fase de regreso
         <select className={campo} value={mantenimiento.fase_anterior??''}
          onChange={e=>onChange({...etapa,mantenimiento:{...mantenimiento,fase_anterior:e.target.value||undefined}})}>
          <option value="">Forma base</option>
          {alternativas.map(f=><option key={f.id} value={f.id}>{f.nombre}</option>)}
         </select>
        </label>
       </div>}
       <label className="mt-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!etapa.dominio} onChange={e=>onChange({...etapa,dominio:e.target.checked?
          {ancho:16,alto:16,cd:18,atributo:'salvacion'}:undefined})}/>
        Dominio alrededor del portador
       </label>
       {etapa.dominio&&<div className="my-3 grid grid-cols-3 gap-2">
        {([['ancho','Ancho',24],['alto','Alto',24],['cd','CD',100]] as const).map(([k,nombre,max])=><label className="text-sm" key={k}>{nombre}
         <input className={campo} type="number" min={1} max={max} value={etapa.dominio![k]}
          onChange={e=>onChange({...etapa,dominio:{...etapa.dominio!,[k]:Number(e.target.value)}})}/>
        </label>)}
       </div>}
      </details>}

      <EditorHuella titulo="Tamaño durante esta etapa" valor={etapa.huella} defecto="Conservar el tamaño base del combatiente" onChange={huella=>onChange({...etapa,huella})}/>
      <fieldset className="space-y-3 rounded-lg border border-violet-900/70 bg-neutral-900/50 p-3">
        <legend className="px-1 font-semibold text-violet-200">Empuje al crecer</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={!!empuje} onChange={e=>onChange({...etapa,empuje_huella:e.target.checked?{...EMPUJE_HUELLA_INICIAL}:undefined})}/>
          Empujar a las fichas que bloqueen el crecimiento
        </label>
        <p className="text-xs text-neutral-400">Solo se activa si esta etapa ocupa casillas nuevas. No atraviesa obstáculos ni bordes del mapa.</p>
        {empuje&&<>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm">Dados de daño
              <input className={campo} type="number" min={0} max={20} step={1} value={empuje.cantidad} onChange={e=>onChange({...etapa,empuje_huella:{...empuje,cantidad:Number(e.target.value)}})}/>
            </label>
            <label className="block text-sm">Caras por dado
              <input className={campo} type="number" min={2} max={100} step={1} value={empuje.caras} onChange={e=>onChange({...etapa,empuje_huella:{...empuje,caras:Number(e.target.value)}})}/>
            </label>
          </div>
          <p className="text-xs text-neutral-400">Con 0 dados, las fichas se desplazan sin recibir daño.</p>
          {errorEmpuje&&<p role="alert" className="text-xs text-red-300">{errorEmpuje}</p>}
        </>}
      </fieldset>
      {onAnimacion?<button type="button" className={boton} onClick={()=>onAnimacion(etapa.id)}>Editar animaciones de la etapa</button>:<BotonAnimacionEtapa etapa={etapa} titulo={etapa.nombre} onChange={vfx=>onChange({...etapa,vfx})} onRegla={(id,animacion)=>onChange({...etapa,reglas:etapa.reglas?.map(r=>r.id===id?{...r,animacion}:r)})}/>}
      <div className="space-y-2">
        <h4 className="font-semibold">Estadísticas de esta etapa</h4>
        <p className="text-xs text-neutral-400">
          Pulsa Modificar para establecer el valor total de un atributo. Si dice Se conserva, seguirá usando el valor original del personaje.
          Para deshacer un cambio, pulsa Conservar. Un valor de 0 es un cambio real, no significa conservar.
        </p>
        <div className="overflow-x-auto rounded-lg border border-neutral-700">
          <table className="w-full min-w-[360px] text-left text-sm">
            <thead className="bg-neutral-900 text-neutral-300">
              <tr><th className="px-3 py-2">Atributo</th><th className="px-3 py-2">Valor durante la etapa</th><th className="px-3 py-2">Control</th></tr>
            </thead>
            <tbody>
              {claves.map(clave=>{
                const valor=valorDe(clave);
                const definido=valor!==undefined;
                return (
                  <tr key={clave} className="border-t border-neutral-800">
                    <th scope="row" className="px-3 py-2 font-medium">
                      {nombreAtributo[clave]||clave.replaceAll("_"," ")}
                    </th>
                    <td className="px-3 py-2">
                      {definido?
                        <input aria-label={"Valor de "+(nombreAtributo[clave]||clave)} className={campo+" mt-0 min-w-[90px]"} type="number" min={0} max={1000000} step={1} value={valor} onChange={e=>cambiarValor(clave,Math.max(0,Math.min(1000000,Number(e.target.value))))}/>
                        :<span className="text-neutral-400">Se conserva</span>}
                    </td>
                    <td className="px-3 py-2">
                      <button type="button" className={boton} onClick={()=>cambiarValor(clave,definido?undefined:clave==="vida"?20:0)}>{definido?"Conservar":"Modificar"}</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {tipo==="forma"&&!((valorDe("vida")??0)>0)&&<p className="text-sm text-amber-300">Para una forma necesitas definir Vida máxima con un valor mayor que 0.</p>}
        {tipo==="poder"&&<p className="text-xs text-neutral-400">Las transformaciones de poder conservan los HP actuales y el máximo de vida del cuerpo original.</p>}
        <div className="rounded-lg border border-dashed border-neutral-700 p-3">
          <div className="mt-2 flex flex-wrap gap-2">
            <SelectorRegla tipo="atributo" etiqueta="Añadir otro atributo de Estadísticas y reglas" valor={nuevoAtributo} onChange={v=>{setNuevoAtributo(v);setError("");}}/>
            <button type="button" className={boton} onClick={agregarAtributo}>+ Añadir atributo</button>
          </div>
          {error&&<p className="mt-2 text-xs text-red-300">{error}</p>}
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-rose-800/60 p-3">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={!!etapa.descontrolada} onChange={e=>onChange({...etapa,descontrolada:e.target.checked,...(e.target.checked?{vida_maxima_posesion:etapa.vida_maxima_posesion??40,curacion_entrada:etapa.curacion_entrada??15}:{})})}/>
          Etapa descontrolada: el jugador pierde el control
        </label>
        {etapa.descontrolada&&<>
          <p className="text-xs text-neutral-400">El motor activará esta fase solo al fallar la salvación de posesión; nunca pulsando «avanzar de etapa». Atacará automáticamente a cualquier criatura cercana, incluso aliados.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Vida máxima durante la posesión
              <input type="number" min={1} max={1000000} className={campo} value={etapa.vida_maxima_posesion??40} onChange={e=>onChange({...etapa,vida_maxima_posesion:Number(e.target.value)})}/>
            </label>
            <label className="text-sm">HP que cura al manifestarse
              <input type="number" min={0} max={1000000} className={campo} value={etapa.curacion_entrada??15} onChange={e=>onChange({...etapa,curacion_entrada:Number(e.target.value)})}/>
            </label>
          </div>
        </>}
      </div>
      <details className="rounded-lg border border-violet-900/50 p-3" open={!!etapa.vision}>
       <summary className="cursor-pointer font-semibold">Ojo de esta fase {etapa.vision?`· ${etapa.vision.nombre}`:'(sin ojo)'}</summary>
       <p className="my-2 text-xs text-neutral-400">Cada fase puede tener su propio ojo: otra apariencia, otro alcance, otros puntos débiles y más revelación. Está abierto mientras dure la etapa.</p>
       <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!etapa.vision} onChange={e=>onChange({...etapa,vision:e.target.checked?{...nuevaVision(),nombre:`Ojo · ${etapa.nombre}`,modo:'permanente',duracion:0}:undefined})}/>Esta fase tiene un ojo</label>
       {etapa.vision&&<div className="yq-taller yq-taller-anidado mt-3"><EditorVision fase vision={etapa.vision} onChange={vision=>onChange({...etapa,vision})}/></div>}
      </details>
      <details className="rounded-lg border border-violet-900/50 p-3">
       <summary className="cursor-pointer font-semibold">Pasivas exclusivas de esta etapa ({etapa.reglas?.length||0})</summary>
       <p className="my-2 text-xs text-neutral-400">Estas reglas solo se ejecutan mientras esta etapa esté activa. Se editan visualmente y no requieren JSON.</p>
       <EditorReglas value={etapa.reglas||[]} onChange={reglas=>onChange({...etapa,reglas})}/>
      </details>
      <fieldset className="space-y-2 rounded-lg border border-neutral-700 p-3">
        <legend className="px-2 font-semibold">Poderes exclusivos de esta etapa</legend>
        {poderes.length? poderes.map(accion=>
          <label key={accion.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-neutral-900">
            <input type="checkbox" checked={etapa.habilidades?.includes(accion.id)||false} onChange={e=>onChange({...etapa,habilidades:e.target.checked?[...new Set([...(etapa.habilidades||[]),accion.id])]:(etapa.habilidades||[]).filter(id=>id!==accion.id)})}/>
            {accion.nombre}
          </label>
        ):<p className="text-sm text-neutral-400">Añade otras acciones a esta habilidad para seleccionarlas aquí. Las que marques solo estarán disponibles en las etapas elegidas.</p>}
      </fieldset>
      <div className="flex justify-end">
        <button type="button" className={boton+" text-red-200"} disabled={total===1} onClick={onEliminar}>Eliminar forma</button>
      </div>
    </fieldset>
  );
}

/** Una forma nueva copia los atributos de la seleccionada (o de la última), como hacía «añadir etapa». */
function plantillaForma(d:DefinicionTransformacion,elegida?:EtapaTransformacion):Record<string,number>{
  const stats={...(elegida??d.etapas[d.etapas.length-1])?.stats};
  if(d.tipo==="forma"&&stats.vida===undefined&&stats.hp===undefined)stats.vida=20;
  if(!Object.keys(stats).length)stats.armadura=0;
  return stats;
}

export function EditorTransformacion({efecto,acciones,onChange,onAnimacion}:{efecto:Efecto;acciones:Efecto[];onAnimacion?:(id:string)=>void;onChange:(d:DefinicionTransformacion)=>void}) {
  const d=efecto.transformacion!;
  const tipo=(nuevo:TipoTransformacion)=>{
    onChange({...d,tipo:nuevo,etapas:d.etapas.map(et=>{
      const stats={...et.stats};
      if(nuevo==="poder"){delete stats.hp;delete stats.vida;}
      else if(stats.vida===undefined&&stats.hp===undefined)stats.vida=20;
      return {...et,stats,...(nuevo==='forma'?{mantenimiento:undefined}:{} )};
    })});
  };
  const grafo=migrarTransformacion(d);
  // Las formas se editan sobre la definición normalizada por el grafo: datos antiguos con ids de etapa
  // repetidos reciben sufijo (x, x_2) y así cada forma se puede seleccionar; al editar se guardan así.
  const normal=grafoADefinicion(grafo,d);
  const actualizar=(id:string,etapa:EtapaTransformacion)=>onChange({...normal,etapas:normal.etapas.map(e=>e.id===id?{...etapa,id}:e)});
  const [seleccion,setSeleccion]=useState<string>(normal.etapas[0]?.id??ID_REALIDAD);
  const elegida=normal.etapas.find(e=>e.id===seleccion);
  const indice=elegida?normal.etapas.indexOf(elegida):-1;
  return (
    <div className="space-y-4 rounded-xl border border-violet-700 p-3 sm:p-4">
      <div className="space-y-2">
        <label className="block text-sm font-semibold">Tipo de transformación
          <select className={campo} value={d.tipo} onChange={e=>tipo(e.target.value as TipoTransformacion)}>
            <option value="forma">Forma: barra de vida independiente</option>
            <option value="poder">Poder: conserva su vida real</option>
          </select>
        </label>
        {d.tipo==='poder'&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!d.descenso_libre}
         onChange={e=>onChange({...d,descenso_libre:e.target.checked||undefined})}/> Bajar de fase o cerrar sin gastar una acción</label>}
        <p className="text-xs text-neutral-400">Forma: al agotar sus HP vuelve al cuerpo original. Poder: los HP no se restauran y puede morir. Cambiar de forma consume una acción. Las cadenas (solo hacia delante) se activan una vez por encuentro; el cambio libre con la forma base se puede repetir.</p>
      </div>
      <EditorFormas grafo={grafo} seleccionada={seleccion} onSeleccionar={setSeleccion}
        plantilla={plantillaForma(d,elegida)} onCambiar={g=>onChange(grafoADefinicion(g,d))}/>
      {elegida?<EditorEtapa key={elegida.id} etapa={elegida} numero={indice+1} tipo={d.tipo} acciones={acciones} total={normal.etapas.length} alternativas={normal.etapas.filter(f=>f.id!==elegida.id)} onAnimacion={onAnimacion}
          onChange={siguiente=>actualizar(elegida.id,siguiente)}
          onEliminar={()=>{const r=quitarForma(grafo,elegida.id);if(r.ok){onChange(grafoADefinicion(r.grafo,d));setSeleccion(ID_REALIDAD);}}}/>
        :<p className="text-sm text-neutral-400">La forma base es el cuerpo original del personaje, con sus propias estadísticas y poderes. Selecciona otra forma para editarla, o crea una nueva.</p>}
      <div className="space-y-3 rounded-xl border border-rose-800/70 bg-rose-950/10 p-3">
       <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" checked={!!d.posesion} onChange={e=>onChange({...d,posesion:e.target.checked?{umbral_pct:25,cd:12,etapa_id:d.etapas.find(et=>et.descontrolada)?.id||d.etapas[d.etapas.length-1].id}:undefined})}/>
        Posesión involuntaria cuando su vida está baja
       </label>
       {d.posesion&&<>
        <p className="text-xs text-neutral-400">Al comenzar cada turno por debajo del porcentaje elegido, el personaje tira una salvación. Si falla, el motor activa inmediatamente la fase descontrolada y deja de aceptar órdenes del jugador.</p>
        <div className="grid gap-3 sm:grid-cols-3">
         <label className="text-sm">Vida crítica (%)
          <input className={campo} type="number" min={1} max={99} value={d.posesion.umbral_pct} onChange={e=>onChange({...d,posesion:{...d.posesion!,umbral_pct:Number(e.target.value)}})}/>
         </label>
         <label className="text-sm">Dificultad de salvación (CD)
          <input className={campo} type="number" min={1} max={100} value={d.posesion.cd} onChange={e=>onChange({...d,posesion:{...d.posesion!,cd:Number(e.target.value)}})}/>
         </label>
         <label className="text-sm">Etapa que toma el control
          <select className={campo} value={d.posesion.etapa_id} onChange={e=>onChange({...d,posesion:{...d.posesion!,etapa_id:e.target.value}})}>
           {d.etapas.map(et=><option key={et.id} value={et.id}>{et.nombre}{et.descontrolada?' · descontrolada':''}</option>)}
          </select>
         </label>
        </div>
        {!d.etapas.some(et=>et.id===d.posesion!.etapa_id&&et.descontrolada)&&<p className="text-xs text-amber-300">Activa «Etapa descontrolada» en la etapa seleccionada para guardar.</p>}
       </>}
      </div>
      <p className="text-xs text-neutral-400">Máximo 12 formas. Cada una tiene sus propios atributos y poderes; al cambiar de forma solo se aplican los de la forma actual.</p>
    </div>
  );
}
