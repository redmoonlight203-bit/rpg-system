import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderizar} from './helpers/render-tsx.mjs';
import {tsukikage,bioelectricidad,MANIFESTACION} from './helpers/matriarca.mjs';
const R='components/yunque/editores/EditorRemoto.tsx';

test('el editor de manifestación muestra sus campos y la frase en vivo',()=>{
 const html=renderizar(R,'EditorManifestacion',{valor:MANIFESTACION,onChange(){}});
 for(const t of ['Vuelve al portador','Sus técnicas las paga','Atraviesa criaturas','Si termina en una casilla ocupada','conserva los bonos'])assert.match(html,new RegExp(t));
 assert.doesNotMatch(html,/role="alert"/,'datos válidos: sin error');
});

test('vínculo remoto, cadena y conexión se editan con fichas y frases',()=>{
 assert.match(renderizar(R,'EditorAccionRemota',{valor:{reunir:'antes'},onChange(){}}),/teletransporta/);
 assert.match(renderizar(R,'EditorCadena',{valor:bioelectricidad.efectos[3].cadena,onChange(){}}),/nunca dos seguidos/);
 const conexion=renderizar(R,'EditorConexion',{valor:bioelectricidad.efectos[0].conexion,onChange(){}});
 assert.match(conexion,/PH por turno para mantenerlo/);
 assert.match(conexion,/tiende un cable/);
});

test('el alcance remoto dibuja la vista previa de los dos emisores y del corredor',()=>{
 const chispazo=bioelectricidad.efectos[2];
 const html=renderizar('components/yunque/editores/AlcanceRemoto.tsx','default',{efecto:chispazo,onChange(){}});
 assert.match(html,/Dos emisores alternos/);
 assert.ok((html.match(/rgba\(170,110,255/g)||[]).length>5,'casillas del portador');
 assert.ok((html.match(/rgba\(120,170,255/g)||[]).length>5,'casillas del paraguas');
 const corredor=renderizar('components/yunque/editores/AlcanceRemoto.tsx','default',{efecto:tsukikage.efectos[3],onChange(){}});
 assert.match(corredor,/Casillas a cada lado/);
});
