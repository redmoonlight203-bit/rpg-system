import {nuevoEfecto,type Efecto} from './creacion';
import {definicionBase} from './estados';
import type {Vision} from './vision';
import type {Plantilla} from './yunque-plantillas';
import type {ConfiguracionInvocacion} from './invocaciones';
import type {DefinicionTransformacion} from './transformaciones';

const icono=(id:string)=>`/arte/rei-gan/iconos/${id}.png`;
const vfx=(id:string)=>`rei-gan-${id}`;
// Entrada compartida y aprobada de la Forja. La técnica solo configura su propia animación.
const BIOELECTRICIDAD_KURO='cbdc9356-cf83-4d4f-8f6d-8e9007a6f67c';
const CLAVOS='cuatro-clavos-bioelectricos';
const fase=(minimo:number)=>({atributo:'fase_rei_gan',minimo});
const objetivo={alcance:8,forma:'individual',tamano:0,afecta:'enemigos'} as const;
const trance:NonNullable<DefinicionTransformacion['etapas'][number]['al_cruzar_miradas']>={
 cd:12,alcance:8,estado:{id:'asustado',nombre:'Asustado',icono:'miedo',categoria:'mental',subcategoria:'miedo',
  duracion:{tipo:'turnos',turnos:2},efectos:[{tipo:'movimiento_forzado',sentido:'alejar',min:1,max:2,no_ataca_fuente:true}],
  animacion:{id:vfx('trance-ocular')}},
};
const tecnica=(id:string,datos:Partial<Efecto>&{nombre:string}):Efecto=>({
 ...nuevoEfecto(),id,imagen:icono(id),...datos,
});
const accion=(id:string,datos:Partial<Efecto>&{nombre:string})=>({
 tipo:'accion' as const,datos:tecnica(id,datos),
});

function vision(fase:'despertado'|'cristalizado'|'marchitado',nombre:string):Vision{
 const marchita=fase==='marchitado';
 return {nombre,omnidireccional:marchita,modo:'permanente',duracion:0,alcance:marchita?0:8,amenazas:true,
  apariencia:{color:marchita?'#89808d':'#9e1732',secundario:'#180a11',marcas:3,patron:'aspas',velo:1,
   imagen_url:icono(fase),imagen_ajuste:'completa'},
  revelar:{vida:true,acciones:true,estados:true,ocultos:marchita},
  puntos_debiles:{cantidad:2,cambia:'ronda',recompensa:{ventaja:true}},
 };
}

export const FASES_REI_GAN:DefinicionTransformacion={
 id:'rei_gan',familia:'rei_gan',nombre:'Rei-Gan',tipo:'poder',descenso_libre:true,
 etapas:[
  {id:'despertado',nombre:'Despertado',nivel_creacion_minimo:5,stats:{fase_rei_gan:1},bonos:{armadura:3,memoria_ocular:1},
   al_cruzar_miradas:trance,vision:vision('despertado','Rei-Gan despertado'),vfx:{entrada:vfx('despertado')},
   mantenimiento:{ph:1,ph_gratis_desde:7}},
  {id:'cristalizado',nombre:'Cristalizado',nivel_creacion_minimo:8,stats:{fase_rei_gan:2},bonos:{armadura:6,perforacion_fisica:3,memoria_ocular:3},
   al_cruzar_miradas:trance,vision:vision('cristalizado','Rei-Gan cristalizado'),vfx:{entrada:vfx('cristalizado')},
   mantenimiento:{vida_pct:5,fatiga:1,umbral_vida_pct:20,fase_anterior:'despertado'}},
  {id:'marchitado',nombre:'Marchitado',nivel_creacion_minimo:10,stats:{fase_rei_gan:3},bonos:{armadura:15,perforacion_fisica:3,acciones_principal:2,memoria_ocular:5,ventaja_fisica:1},
   dominio:{ancho:16,alto:16,cd:18,atributo:'salvacion',animacion:{id:vfx('dominio-marchito')}},
   al_cruzar_miradas:trance,vision:vision('marchitado','Rei-Gan marchitado'),vfx:{entrada:vfx('marchitado')},
   mantenimiento:{merma_maxima_pct_por_turno:5,merma_maxima_tope_pct:30,fatiga_por_turno:2}},
 ],
 transiciones:[
  {id:'abrir',desde:'_realidad',hasta:'despertado',sentido:'ambos'},
  {id:'cristalizar',desde:'despertado',hasta:'cristalizado',sentido:'ambos'},
  {id:'marchitar',desde:'cristalizado',hasta:'marchitado',sentido:'ambos'},
  {id:'bajar',desde:'marchitado',hasta:'despertado',sentido:'uno'},
 ],
};

const clavo=tecnica('clavo-impulsado',{nombre:'Clavo impulsado',cantidad:1,caras:6,coste_ph:0,
 coste_fatiga:1,naturaleza:'fisica',tipo_dano:'perforante',tablero:{...objetivo,alcance:6},omitir_ataque_basico:true,
 vfx:{lanzamiento:vfx('clavos-bioelectricos'),recorrido:vfx('clavo-impulsado'),
  impacto_potenciado:{'bioelectricidad:estatica':vfx('descarga-conductora')}},
 descripcion:'Proyecta un clavo de hierro. Estática, de Bioelectricidad Kuro, puede añadir daño eléctrico al impacto.',
});

const clon:ConfiguracionInvocacion={
 modo:'plantilla_temporal',claseMaxima:'C',maxHabilidades:0,duracionTurnos:3,maxActivas:2,costeFatiga:2,
 requisito_forma:fase(2),reflejar_apariencia:true,imagen:icono('clon-intacto'),
 plantilla:{nombre:'Copia de Cuatro Kuro',stats:{vida:12,armadura:2,fatiga:4,movimiento:4,bono_impacto:2},habilidades:[]},
 reflejar_vinculos:{habilidades:[BIOELECTRICIDAD_KURO],plantillas_equipo:[CLAVOS]},entrada:{id:vfx('espejo-de-obsidiana')},
 al_caer:{
  radio:1,animacion:{id:vfx('derretimiento')},zona:{
   id:'llama_negra',nombre:'Llama negra',color:'violeta',aspecto:'llamas',duracion:3,
   animacion:{id:vfx('extincion')},al_contacto:{
    coste_fatiga_sostener:1,animacion_sostener:{id:vfx('sostener-llama')},
    estado:{id:'llama_negra',nombre:'Llama negra adherida',categoria:'elemental',origen:'fuego',icono:'fuego',
     duracion:{tipo:'turnos',turnos:3},animacion:{id:vfx('llama-objetivo')},
     efectos:[{tipo:'dano_periodico',cantidad:1,caras:4,tipo_dano:'fuego',momento:'inicio'}]},
   },
  },
 },
};

const cerbero:ConfiguracionInvocacion={
 modo:'plantilla_temporal',claseMaxima:'B',maxHabilidades:0,duracionTurnos:3,maxActivas:1,costeFatiga:4,
 requisito_forma:fase(3),imagen:icono('cerbero-de-luto'),entrada:{id:vfx('cerbero-de-luto')},
 plantilla:{nombre:'Cerbero de Luto',stats:{vida:28,armadura:4,fatiga:5,movimiento:5,bono_impacto:4},habilidades:[]},
 acciones:[tecnica('mordida-del-umbral',{nombre:'Mordida del Umbral',naturaleza:'natural',cantidad:2,caras:6,
  tipo_dano:'perforante',tablero:{...objetivo,alcance:1},vfx:{impacto:vfx('mordida-del-umbral')}})],
};

export const PLANTILLAS_REI_GAN:Plantilla[]=[
 {id:'rei-gan-fases',version:3,nombre:'Rei-Gan · Fases oculares',icono:'ojo',para:'habilidad',
  imagen:icono('despertado'),descripcion:'Habilidad ocular que heredan los Kuros. Incluye las técnicas comunes de las tres fases.',
  requisitos_uso:{razas:['kuro'],herencia:true},
  niveles:{inicial:0,visible_desde:5,evento:'fin_combate',eventos:[
   {evento:'fin_combate',puntos:3,maximo:1},{evento:'recibir_dano',puntos:1,maximo:3},
   {evento:'reaccion',puntos:2,maximo:2,nivel_minimo:5},
   {evento:'sobrevivir_impacto',puntos:4,maximo:1},
  ],tope_encuentro:15,niveles:[0,4,10,20,35,60,140,400,1800,7500,40000].map((meta,nivel)=>({nivel,meta}))},
  fragmentos:[
   accion('despertado',{nombre:'Abrir Rei-Gan',efecto:'transformacion',cantidad:0,transformacion:FASES_REI_GAN,
    descripcion:'Abre el ojo del linaje Kuro y habilita sus fases según la maestría del Rei-Gan. Cada cristalización desarrolla su propio poder en una habilidad personal.'}),
   accion('ilusion-ocular',{nombre:'Ilusión ocular',efecto:'estado',cantidad:0,requisito_forma:fase(1),estado:'Hipnotizado',
    estado_def:definicionBase('hipnotizado'),contacto_visual:true,inmunidad_ocular:'rei_gan',coste_ph:2,duracion:2,salvacion:{cd:12,atributo:'salvacion',exito:'anula'},tablero:objetivo,vfx:{impacto:vfx('ilusion-ocular')}}),
   accion('falsa-percepcion',{nombre:'Falsa percepción',efecto:'estado',cantidad:0,requisito_forma:fase(2),
    estado:'Disonancia perceptiva',contacto_visual:true,inmunidad_ocular:'rei_gan',coste_ph:2,duracion:2,
    estado_def:{id:'disonancia_perceptiva',nombre:'Disonancia perceptiva',categoria:'mental',subcategoria:'ilusion',
     duracion:{tipo:'turnos',turnos:2},efectos:[],descripcion:'Desvía el siguiente ataque válido hacia otra casilla.'},
    salvacion:{cd:15,atributo:'salvacion',exito:'anula'},tablero:objetivo,vfx:{impacto:vfx('falsa-percepcion')}}),
   accion('dominacion-ocular',{nombre:'Dominación ocular',efecto:'estado',cantidad:0,requisito_forma:fase(2),estado:'Control mental',
    estado_def:definicionBase('control_mental'),sostiene_estado_en_forma:true,contacto_visual:true,inmunidad_ocular:'rei_gan',coste_ph:4,duracion:2,salvacion:{cd:16,atributo:'salvacion',exito:'anula'},tablero:objetivo,vfx:{impacto:vfx('dominacion-ocular')}}),
   accion('comprension-energetica',{nombre:'Comprensión energética',cantidad:0,requisito_forma:fase(1),
    reaccion:{disparador:'declaracion_energetica',alcance:8,prioridad:1,una_por_ronda:true,observar_tecnica:true,
     principal:{animacion:vfx('comprension-energetica')}}}),
   accion('ruptura-energetica',{nombre:'Ruptura energética',naturaleza:'fisica',cantidad:1,caras:6,coste_fatiga:1,
    requisito_forma:fase(1),requiere_punto_debil:true,drenaje_impacto:{cantidad:1,caras:4,cd:12},
    tablero:objetivo,vfx:{impacto:vfx('ruptura-energetica')}}),
   accion('colapso-energetico',{nombre:'Colapso energético',naturaleza:'fisica',cantidad:1,caras:6,coste_fatiga:2,
    requisito_forma:fase(2),salvacion_estado_impacto:{cd:15,atributo:'salvacion'},tablero:objetivo,
    estado_impacto:{id:'colapso_energetico',nombre:'Colapso energético',categoria:'fisico',duracion:{tipo:'turnos',turnos:1},
     efectos:[{tipo:'bonos',bonos:{bloqueo_magico:1}}]},vfx:{impacto:vfx('colapso-energetico')}}),
   accion('disrupcion-ocular',{nombre:'Disrupción ocular',cantidad:0,requisito_forma:fase(2),coste_fatiga:1,
    reaccion:{disparador:'declaracion_energetica',alcance:8,prioridad:10,una_por_ronda:true,interrumpir_oposicion:true,
     principal:{animacion:vfx('disrupcion-ocular')}}}),
   accion('prediccion-fracaso',{nombre:'Predicción del fracaso',cantidad:0,requisito_forma:fase(2),coste_fatiga:1,
    reaccion:{naturaleza:'fisica',una_por_ronda:true,dado_menor:true,principal:{animacion:vfx('prediccion-fracaso')}}}),
   accion('devoracion-energetica',{nombre:'Devoración energética',efecto:'recuperar_ph',cantidad:2,caras:6,
    requisito_forma:fase(3),requiere_control_fuente:true,transfiere_ph:true,
    tablero:{...objetivo,alcance:16,afecta:'todos'},vfx:{impacto:vfx('devoracion-energetica')}}),
   accion('sueno-eterno',{nombre:'Sueño eterno',efecto:'estado',cantidad:0,requisito_forma:fase(3),requiere_control_fuente:true,
    estado:'Sueño eterno',estado_def:{id:'sueno_eterno',nombre:'Sueño eterno',categoria:'mental',subcategoria:'control',
     duracion:{tipo:'combate'},efectos:[{tipo:'perder_turno',permite_reacciones:false},{tipo:'modificador_movimiento',modo:'cero'}]},
    tablero:{...objetivo,alcance:16,afecta:'todos'},vfx:{impacto:vfx('sueno-eterno')}}),
   accion('anticipacion-absoluta',{nombre:'Anticipación absoluta',cantidad:0,requisito_forma:fase(2),coste_fatiga:1,
    reaccion:{naturaleza:'fisica',una_por_ronda:true,principal:{animacion:vfx('anticipacion-absoluta')},
     esquiva_opuesta:{caras:20,contra_caras:4,empate:'completo',al_fallar:'completo',contra_solo_adyacente:true}}}),
  ]},
 {id:'cuatro-espejo-obsidiana',version:2,nombre:'Cuatro Kuro · Espejo de Obsidiana',icono:'fuego',para:'habilidad',
  imagen:icono('espejo-de-obsidiana'),descripcion:'Poder personal de la cristalización de Cuatro. Su clon revela fuego negro al caer.',
  fragmentos:[{tipo:'invocacion',datos:{...clon,id:'espejo-de-obsidiana'}}]},
 {id:'cuatro-cerbero-luto',version:1,nombre:'Cuatro Kuro · Cerbero de Luto',icono:'fuego',para:'habilidad',
  imagen:icono('cerbero-de-luto'),descripcion:'Evolución marchitada del Espejo de Obsidiana. Crea una criatura viva de tres cabezas.',
  fragmentos:[{tipo:'invocacion',datos:{...cerbero,id:'cerbero-de-luto'}}]},
 {id:CLAVOS,version:2,nombre:'Cuatro Kuro · Clavos bioeléctricos',icono:'rayo',para:'objeto',slot:'mano',
  imagen:icono('clavos-bioelectricos'),descripcion:'Arma de mano que concede Clavo impulsado al equiparla. Conduce la carga existente de Bioelectricidad Kuro.',
  fragmentos:[{tipo:'accion',datos:clavo}]},
];
