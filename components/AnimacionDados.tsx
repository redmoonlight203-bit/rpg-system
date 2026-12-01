"use client";
import BandejaDados from './BandejaDados';
import '../app/ficha/jugador.css';
import type {DadoCombate} from '../lib/combate';
export type TiradaVisual=DadoCombate;
export default function AnimacionDados({nombre,dados,detalle,onClose}:{nombre:string;dados:TiradaVisual[];detalle?:string;onClose:()=>void}){
 return <section className="initiative-toast battle-dice-toast" role="status" aria-live="polite" aria-label={`Tirada de ${nombre}`}><header><div><span>TIRADA DE DADOS</span><strong>{nombre}</strong></div><button type="button" aria-label="Cerrar resultado de dados" onClick={onClose}>×</button></header><BandejaDados dados={dados}/>{detalle&&<p>{detalle}</p>}</section>;
}
