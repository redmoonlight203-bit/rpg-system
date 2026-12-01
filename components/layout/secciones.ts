// Una sola lista de secciones por rol: el riel de escritorio y la navegación móvil leen de aquí,
// así nunca vuelven a tener nombres, iconos u orden distintos.
import {Home,Hammer,Users,UsersRound,Shield,Swords,Trophy,TrendingUp,GitBranch,Sliders,Sparkles,Store,Gem,Handshake,Dices,Package,Orbit} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

export type Seccion={href:string;nombre:string;icono:LucideIcon;
 /** «pestaña»: barra inferior del móvil; «mas»: menú «Más» del móvil. */
 movil:'pestaña'|'mas'};

// Orden del recorrido del GM (docs/ciclo-juego.md): preparar → sesión → recompensas; después mundo y ajustes.
export const SECCIONES_GM:Seccion[]=[
 {href:'/dm',nombre:'Mesa de Kuroi',icono:Home,movil:'pestaña'},
 {href:'/dm/forja',nombre:'La Forja',icono:Hammer,movil:'mas'},
 {href:'/dm/personajes',nombre:'Jugadores y personajes',icono:Users,movil:'pestaña'},
 {href:'/dm/party',nombre:'Parties de jugadores',icono:UsersRound,movil:'mas'},
 {href:'/dm/clanes',nombre:'Clanes y linajes',icono:Shield,movil:'mas'},
 {href:'/dm/combate',nombre:'Combate',icono:Swords,movil:'pestaña'},
 {href:'/dm/recompensas',nombre:'Botín, logros y títulos',icono:Trophy,movil:'mas'},
 {href:'/dm/experiencia',nombre:'Experiencia',icono:TrendingUp,movil:'mas'},
 {href:'/dm/arbol',nombre:'Árboles de habilidades',icono:GitBranch,movil:'mas'},
 {href:'/dm/reglas',nombre:'Estadísticas y reglas',icono:Sliders,movil:'mas'},
 {href:'/dm/estados',nombre:'Grimorio de estados y elementos',icono:Sparkles,movil:'mas'},
 {href:'/dm/dimensiones',nombre:'Dimensiones de bolsillo',icono:Orbit,movil:'mas'},
 {href:'/dm/mercado',nombre:'Tiendas',icono:Store,movil:'pestaña'},
 {href:'/dm/tienda-almas',nombre:'Tienda de almas',icono:Gem,movil:'mas'},
 {href:'/dm/deudas',nombre:'Pactos y deudas',icono:Handshake,movil:'mas'},
];

// Orden del recorrido del jugador: entrar → personaje → sesión → recompensas → tienda.
export const SECCIONES_JUGADOR:Seccion[]=[
 {href:'/ficha',nombre:'El Nexo',icono:Home,movil:'pestaña'},
 {href:'/ficha/personajes',nombre:'Personajes',icono:Users,movil:'pestaña'},
 {href:'/ficha/party',nombre:'Mi party',icono:UsersRound,movil:'mas'},
 {href:'/ficha/combate',nombre:'Combates',icono:Swords,movil:'pestaña'},
 {href:'/ficha/tiradas',nombre:'Mesa de dados',icono:Dices,movil:'mas'},
 {href:'/ficha/experiencia',nombre:'Árbol de habilidades',icono:GitBranch,movil:'mas'},
 {href:'/ficha/alma',nombre:'Baúl del alma',icono:Package,movil:'mas'},
 {href:'/ficha/dimensiones',nombre:'Dimensiones de bolsillo',icono:Orbit,movil:'mas'},
 {href:'/ficha/tienda',nombre:'Tienda',icono:Store,movil:'pestaña'},
 {href:'/ficha/deudas',nombre:'Pactos con Kuroi',icono:Handshake,movil:'mas'},
 {href:'/ficha/logros',nombre:'Logros y títulos',icono:Trophy,movil:'mas'},
 {href:'/ficha/arena',nombre:'Arena',icono:Swords,movil:'mas'},
 {href:'/ficha/tienda-almas',nombre:'Tienda de almas',icono:Gem,movil:'mas'},
];
