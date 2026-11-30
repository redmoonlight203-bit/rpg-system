import {nuevaImitacionOcular,nuevoEfecto,type Efecto,type TipoCreacion} from "./creacion";
import {nuevaRegla,type Regla} from "./reglas";
import {PLANTILLAS_REACCION} from "./reacciones";
export {PLANTILLAS_REACCION};
import type {Fragmento} from "./yunque-operaciones";
import type {OrigenPlantilla} from "./yunque-origen";
/**
 * Plantillas del Grimorio del Yunque: subgrafos listos para usar. Salen de las 20 mecánicas del propietario que el
 * motor ya resuelve (el número entre paréntesis) y de las cinco defensas de Kion (`PLANTILLAS_REACCION`).
 * Los ids son fijos: `pegar` los regenera cada vez que una plantilla entra en un borrador.
 */
export type Plantilla={id:string;version:number;nombre:string;descripcion:string;fragmentos:Fragmento[];
 /** Icono del Grimorio. */
 icono:string;
 /** Tipo de creación para el que está pensada (y en el que el motor la hace actuar). */
 para:TipoCreacion};
const accion=(id:string,p:Partial<Efecto>&{nombre:string}):Fragmento=>({tipo:'accion',datos:{...nuevoEfecto(),...p,id:'plantilla-'+id}});
const regla=(id:string,p:Partial<Regla>&{nombre:string}):Fragmento=>({tipo:'cuando',datos:{...nuevaRegla(),...p,id:'plantilla-'+id}});
const NOMBRE_KION:Record<string,{nombre:string;descripcion:string}>={
 inercia:{nombre:'Inercia',descripcion:'Salvación CD 14: detiene la mitad y deja actuar a otra defensa'},
 absorcion:{nombre:'Absorción',descripcion:'Ante magia: detiene 6 y guarda energía'},
 reflejo:{nombre:'Reflejo',descripcion:'En forma Limitless: detiene 4 y lo devuelve'},
 reciproco:{nombre:'Recíproco',descripcion:'Devuelve hasta 6 de lo que otra defensa detuvo'},
 ancla:{nombre:'Ancla',descripcion:'Fuera de Limitless: detiene 4 de cada golpe físico'},
};
const KION:Plantilla[]=Object.keys(PLANTILLAS_REACCION).map(k=>({
 id:'kion-'+k,version:1,nombre:`${NOMBRE_KION[k].nombre} (plantilla)`,descripcion:NOMBRE_KION[k].descripcion,icono:'escudo',para:'habilidad',
 fragmentos:[accion('kion-'+k,{nombre:NOMBRE_KION[k].nombre,cantidad:0,coste_ph:2,ley_limitless:true,reaccion:JSON.parse(JSON.stringify(PLANTILLAS_REACCION[k]))})],
}));

// ---- Habilidades oculares (primitiva «Visión»). Ejemplos originales: cualquier ojo se construye igual. ----
const OJOS:Plantilla[]=[
 {id:'ojo-lectura',version:1,nombre:'Ojo de lectura e imitación',descripcion:'Anticipa golpes, observa técnicas y permite aprenderlas con una acción.',icono:'ojo',para:'habilidad',
  fragmentos:[accion('ojo-lectura',{nombre:'Ojo de lectura',efecto:'estado',cantidad:0,coste_ph:2,naturaleza:'magica',
   vision:{nombre:'Ojo de lectura',modo:'abrir',sin_accion:true,duracion:3,alcance:6,campo:'frontal',observar:'tecnicas',
    apariencia:{color:'#b3517a',secundario:'#f3c89b',patron:'rejilla',marcas:4,velo:1},anticipar:{armadura:2},amenazas:true}}),
   accion('imitacion-ocular',nuevaImitacionOcular())]},
 {id:'ojo-eclipse',version:1,nombre:'Ojo del Eclipse',descripcion:'Ojo que se abre: ve puntos débiles, anticipa y revela',icono:'ojo',para:'habilidad',
  fragmentos:[accion('ojo-eclipse',{nombre:'Despertar el Ojo del Eclipse',efecto:'estado',estado:'Ojo del Eclipse',estado_tipo:'narrativo',cantidad:0,caras:4,coste_ph:3,naturaleza:'magica',
   descripcion:'Una luna negra se dibuja en el iris. Mientras esté abierto ves dónde se quiebra la guardia de cada enemigo.',
   vision:{nombre:'Ojo del Eclipse',modo:'abrir',sin_accion:true,duracion:0,mantenimiento_ph:1,alcance:7,
    apariencia:{color:'#7b3fe4',secundario:'#f2c14e',patron:'luna',marcas:3,velo:2},
    revelar:{vida:true,acciones:true,estados:true},
    puntos_debiles:{cantidad:1,cambia:'ronda',recompensa:{ventaja:true,dados:1,caras:6}},
    anticipar:{armadura:2},amenazas:true,bonos:{iniciativa:2}}})]},
 {id:'mirada-cazador',version:1,nombre:'Mirada del cazador',descripcion:'Un ataque que abre el ojo y busca el crítico',icono:'arco',para:'habilidad',
  fragmentos:[accion('mirada-cazador',{nombre:'Mirada del cazador',cantidad:1,caras:8,naturaleza:'fisica',tablero:{alcance:5,forma:'individual',tamano:0,afecta:'enemigos'},
   vision:{nombre:'Ojo de cazador',modo:'con_accion',duracion:2,alcance:8,apariencia:{color:'#e0a21a',secundario:'#2a1400',patron:'rendija',marcas:1,velo:1},
    revelar:{vida:true},puntos_debiles:{cantidad:2,cambia:'ronda',recompensa:{critico:true,perforar:50}}}})]},
 {id:'ojo-verdad',version:1,nombre:'Ojo de la verdad',descripcion:'Siempre abierto: revela todo, incluso lo oculto',icono:'ojo',para:'habilidad',
  fragmentos:[accion('ojo-verdad',{nombre:'Ojo de la verdad',efecto:'estado',estado:'Ojo de la verdad',estado_tipo:'narrativo',cantidad:0,caras:4,
   vision:{nombre:'Ojo de la verdad',modo:'permanente',duracion:0,alcance:0,atraviesa_muros:true,apariencia:{color:'#d8e6f0',secundario:'#1b2a38',patron:'estrella',marcas:6,velo:1},
    revelar:{vida:true,atributos:true,acciones:true,pasivas:true,estados:true,ocultos:true}}})]},
 // Ojo de clan por fases: la herencia (Requisitos → clan o linaje + «Se hereda») lo da a todo el clan.
 // La fase despertada sube «fase_ojo» a 2: los poderes personales de cada miembro exigen esa fase.
 {id:'ojo-clan-fases',version:1,nombre:'Ojo de clan con fases',descripcion:'Hereditario: fase 1 común, fase 2 con poder propio de cada miembro',icono:'ojo',para:'habilidad',
  fragmentos:[
   accion('ojo-clan',{nombre:'Despertar el ojo del clan',efecto:'transformacion',cantidad:0,caras:4,coste_ph:2,naturaleza:'magica',
    descripcion:'Fase 1: el ojo común del clan. Fase 2: el ojo pleno, distinto en cada miembro. Avanzar de fase consume una acción.',
    transformacion:{id:'plantilla-ojo-clan',nombre:'Ojo del clan',tipo:'poder',etapas:[
     {id:'fase-1',nombre:'Ojo despierto',stats:{fase_ojo:1,iniciativa:1},descripcion:'Los puntos débiles se vuelven visibles.',
      vision:{nombre:'Ojo despierto',modo:'permanente',duracion:0,alcance:6,apariencia:{color:'#b3122e',secundario:'#12060a',patron:'aspas',marcas:2,velo:1},
       revelar:{vida:true,estados:true},puntos_debiles:{cantidad:1,cambia:'ronda',recompensa:{ventaja:true}}}},
     {id:'fase-2',nombre:'Ojo pleno',stats:{fase_ojo:2,iniciativa:2},descripcion:'El ojo cambia de forma y despierta el poder propio de quien lo porta.',
      vision:{nombre:'Ojo pleno',modo:'permanente',duracion:0,alcance:9,atraviesa_muros:true,apariencia:{color:'#d4142f',secundario:'#050203',patron:'estrella',marcas:6,velo:3},
       revelar:{vida:true,estados:true,acciones:true,pasivas:true},puntos_debiles:{cantidad:2,cambia:'ronda',recompensa:{ventaja:true,dados:1,caras:8}},anticipar:{armadura:3},amenazas:true}},
    ]}}),
   accion('ojo-clan-poder',{nombre:'Poder propio del ojo pleno',cantidad:3,caras:8,coste_ph:4,naturaleza:'magica',tipo_dano:'mirada',
    descripcion:'Ejemplo de poder personal: duplica esta acción para cada miembro y cámbiala. Solo se puede usar en la fase 2.',
    requisito_forma:{atributo:'fase_ojo',minimo:2},tablero:{alcance:6,forma:'individual',tamano:0,afecta:'enemigos'}}),
  ]},
];
const MOVIMIENTO:Plantilla[]=[
 {id:'embestida',version:1,nombre:'Ataque con dash / embestida',descripcion:'Se acerca al objetivo y lo golpea en una sola acción. También permite salto o teletransporte.',icono:'espada',para:'habilidad',
  fragmentos:[accion('embestida',{efecto:'dano',nombre:'Embestida',animacion:'desplazamiento',naturaleza:'natural',coste_fatiga:2,descripcion:'Te lanzas hacia una criatura y la golpeas tras desplazarte.',tablero:{alcance:5,forma:'individual',tamano:0,afecta:'enemigos',color:'rojo',movimiento_lanzador:{tipo:'dash',casillas:4,alcance_golpe:1}}})]},
 {id:'salto-impacto',version:1,nombre:'Salto de impacto en área',descripcion:'Salta, aterriza en una casilla libre y golpea alrededor. Una sola acción.',icono:'espada',para:'habilidad',
  fragmentos:[accion('salto-impacto',{efecto:'dano',nombre:'Salto de impacto',animacion:'desplazamiento',naturaleza:'natural',coste_fatiga:3,cantidad:2,caras:6,descripcion:'Saltas hacia una casilla libre y causas daño en área al aterrizar.',tablero:{alcance:6,forma:'circulo',tamano:1,afecta:'enemigos',color:'rojo',origen_area:'aterrizaje',afecta_lanzador:false,movimiento_lanzador:{tipo:'salto',casillas:6,alcance_golpe:1}}})]},
 {id:'carrera-arrasadora',version:1,nombre:'Carrera arrasadora',descripcion:'Recorre casillas y golpea a todas las criaturas que cruce, sin atravesar muros.',icono:'espada',para:'habilidad',
  fragmentos:[accion('carrera-arrasadora',{efecto:'dano',nombre:'Carrera arrasadora',animacion:'desplazamiento',naturaleza:'natural',coste_fatiga:3,cantidad:2,caras:6,descripcion:'Corres en línea hacia la casilla indicada y golpeas una vez a cada criatura del recorrido.',tablero:{alcance:6,forma:'linea',tamano:6,afecta:'enemigos',color:'rojo',origen_area:'recorrido',afecta_lanzador:false,movimiento_lanzador:{tipo:'carrera',casillas:6,alcance_golpe:0,ancho:0}}})]},
 {id:'rugido',version:1,nombre:'Rugido / onda alrededor',descripcion:'El área nace del atacante; no necesita seleccionar un punto lejano.',icono:'fuego',para:'habilidad',
  fragmentos:[accion('rugido',{efecto:'dano',nombre:'Rugido devastador',animacion:'aura',naturaleza:'natural',coste_fatiga:3,cantidad:2,caras:6,descripcion:'Emites un rugido de energía que nace en tu posición e impacta en los objetivos a tu alrededor.',tablero:{alcance:0,forma:'circulo',tamano:2,afecta:'enemigos',color:'violeta',origen_area:'lanzador',afecta_lanzador:false}})]},
];
export const PLANTILLAS:Plantilla[]=[
 ...OJOS,
 // 01 · Fuego de luz: el fuego deja una quemadura que arde cada turno hasta superar una salvación CD 12.
 {id:'golpe-quemadura',version:1,nombre:'Golpe con quemadura',descripcion:'Golpe de fuego que deja una quemadura persistente',icono:'fuego',para:'habilidad',
  fragmentos:[accion('fuego-de-luz',{nombre:'Fuego de luz',cantidad:1,caras:8,elemento:'fuego',naturaleza:'magica',coste_ph:2,tipo_dano:'fuego',
   tablero:{alcance:4,forma:'individual',tamano:0,afecta:'enemigos'}})]},
 // 07 · Escudo Astral: detiene la mitad, guarda esa energía y devuelve parte al atacante.
 {id:'escudo-astral',version:1,nombre:'Escudo que absorbe y devuelve',descripcion:'Detiene la mitad, guarda la energía y la devuelve',icono:'escudo',para:'habilidad',
  fragmentos:[accion('escudo-astral',{nombre:'Escudo Astral',cantidad:0,coste_ph:2,naturaleza:'magica',
   reaccion:{prioridad:5,principal:{reducir:{modo:'mitad'},reservar:{recurso:'Energía astral',proporcion:1,maximo:20},devolver:{maximo:8},animacion:'axioma-conservacion'}}})]},
 // 06 · Protección de rey: una barrera que solo se alza ante hechizos.
 {id:'barrera-hechizos',version:1,nombre:'Barrera contra hechizos',descripcion:'Detiene 8 de cada golpe mágico',icono:'corona',para:'habilidad',
  fragmentos:[accion('proteccion-de-rey',{nombre:'Protección de rey',cantidad:0,coste_ph:2,naturaleza:'magica',
   reaccion:{naturaleza:'magica',prioridad:5,principal:{reducir:{modo:'fijo',valor:8},animacion:'axioma-defensa'}}})]},
 // 08 · Transferencia de energía: la vida del caído pasa al portador.
 {id:'curar-al-matar',version:1,nombre:'Curar al matar',descripcion:'Al matar a un enemigo recupera 2d6 de vida',icono:'pocion',para:'habilidad',
  fragmentos:[regla('transferencia',{nombre:'Transferencia de energía',evento:'matar',efectos:[{tipo:'curar',destino:'yo',valor:{dados:2,caras:6}}]})]},
 // 09 · Miasma: más daño y puntería durante tres turnos; al disiparse, el cuerpo se cansa.
 {id:'furia-temporal',version:1,nombre:'Furia temporal',descripcion:'+4 daño y +2 impacto 3 turnos; después, fatiga',icono:'alma',para:'habilidad',
  fragmentos:[
   regla('miasma',{nombre:'Miasma',evento:'usar',coste_ph:2,enfriamiento:3,efectos:[{tipo:'transformar',destino:'yo',clave:'miasma',nombre:'Miasma',duracion:3,
    cambios:[{atributo:'dano',operacion:'sumar',valor:4},{atributo:'bono_impacto',operacion:'sumar',valor:2}]}]}),
   regla('miasma-fin',{nombre:'Se disipa el miasma',evento:'fin_efecto',condicion:{tipo:'estado_terminado',clave:'miasma'},efectos:[{tipo:'fatiga',destino:'yo',valor:1}]}),
  ]},
 // 17 · Despertar del Ojo Muerto: con poca vida, una vez por combate, más iniciativa y salvación.
 {id:'despertar',version:1,nombre:'Despertar con poca vida',descripcion:'Bajo el 30 % de vida: +5 iniciativa y +3 salvación',icono:'ojo',para:'habilidad',
  fragmentos:[regla('ojo-muerto',{nombre:'Despertar del Ojo Muerto',evento:'recibir_dano',usos:1,
   condicion:{tipo:'comparar',sujeto:'yo',atributo:'vida_actual',operador:'<',valor:30,porcentaje:true},
   efectos:[{tipo:'transformar',destino:'yo',clave:'ojo_muerto',nombre:'Ojo Muerto',duracion:0,cambios:[{atributo:'iniciativa',operacion:'sumar',valor:5},{atributo:'salvacion',operacion:'sumar',valor:3}]},
    {tipo:'mensaje',destino:'yo',nombre:'¡El Ojo Muerto despierta!'}]})]},
 // 13 · Teletransportación: aparece junto al objetivo (hasta 6 casillas) y golpea.
 {id:'teletransporte',version:1,nombre:'Teletransporte',descripcion:'Aparece junto al objetivo y golpea',icono:'rayo',para:'habilidad',
  fragmentos:[accion('paso-etereo',{nombre:'Paso etéreo',cantidad:1,caras:6,naturaleza:'magica',coste_ph:3,
   tablero:{alcance:7,forma:'individual',tamano:0,afecta:'enemigos',movimiento_lanzador:{tipo:'teletransporte',casillas:6,alcance_golpe:1}}})]},
 ...MOVIMIENTO,
 ...KION,
];
/** Plantillas de un solo fragmento `accion`: el selector de `EditorDados`. */
export const PLANTILLAS_ACCION:Plantilla[]=PLANTILLAS.filter(p=>p.fragmentos.length===1&&p.fragmentos[0].tipo==='accion');

export function plantillaPorId(id:string,lista:Plantilla[]=PLANTILLAS):Plantilla|undefined{return lista.find(p=>p.id===id);}
/** Copias de los fragmentos con `datos.origen={plantilla:p.id,fragmento:<datos.id>,version:p.version,editados:[]}`. Ids sin regenerar. */
export function desplegar(p:Plantilla):Fragmento[]{
 return p.fragmentos.map(f=>{
  const datos=structuredClone(f.datos) as Record<string,unknown>;
  const origen:OrigenPlantilla={plantilla:p.id,fragmento:String(datos.id),version:p.version,editados:[]};
  datos.origen=origen;
  return {tipo:f.tipo,datos};
 });
}
