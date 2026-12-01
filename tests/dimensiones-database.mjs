import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.FORJA_PGLITE_MODULE||'@electric-sql/pglite');const db=new PGlite();
const gm='00000000-0000-0000-0000-00000000000a',jugador='00000000-0000-0000-0000-00000000000b',otro='00000000-0000-0000-0000-00000000000c';
const pj='10000000-0000-0000-0000-000000000001';
const como=async u=>{await db.exec('reset role');await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[u]);};
const falla=async(sql,params,patron)=>{let error;try{await db.query(sql,params);}catch(e){error=e;}assert.ok(error,`debía fallar: ${sql}`);if(patron)assert.match(error.message,patron);};
try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create schema private;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth,private to authenticated;grant execute on function auth.uid() to authenticated;
 create table public.perfiles(id uuid primary key,rol text);
 create table public.personajes(id uuid primary key,user_id uuid,nombre text);
 create table public.combates_yugen(id uuid primary key,datos jsonb not null);
 grant select on public.perfiles,public.personajes to authenticated;
 create function private.tienda_es_gm() returns boolean language sql stable security definer as $$select exists(select 1 from public.perfiles where id=auth.uid() and rol='KUROI')$$;
 grant execute on function private.tienda_es_gm() to authenticated;
 create function private.avisar_actualizacion() returns trigger language plpgsql as $$begin return null;end$$;
 insert into perfiles values('${gm}','KUROI'),('${jugador}','JUGADOR'),('${otro}','JUGADOR');
 insert into personajes values('${pj}','${jugador}','Obito');`);
 await db.exec(readFileSync(new URL('../supabase/migrations/20261201120000_dimensiones_bolsillo.sql',import.meta.url),'utf8'));
 const mapa={id:'k',version:1,nombre:'Kamui',columnas:10,filas:10,celdas:{}};
 const reglas={salida:{tipo:'sin_rastro'},entrada:{quien:'cualquiera',arrastrar:true,capacidad:4},curacion:{cantidad:3,a:'dueno'},oxigeno:{turnos:3,dano:2,afecta:'no_dueno'}};

 // El GM crea y asigna.
 await como(gm);
 const {rows:[{id}]}=await db.query(`insert into dimensiones_bolsillo(nombre,personaje_id,mapa,reglas,permisos) values('Kamui',$1,$2,$3,$4) returning id`,[pj,mapa,reglas,{mapa:true,reglas:true,limites:{curacion_max:5,oxigeno_min:2}}]);
 await falla(`insert into dimensiones_bolsillo(nombre,mapa,reglas) values('Mala',$1,$2)`,[{...mapa,columnas:40},reglas]);
 await falla(`insert into dimensiones_bolsillo(nombre,mapa,reglas) values('Con pisos',$1,$2)`,[{...mapa,pisos:{}},reglas]);

 // Lectura: dueño sí, otro jugador no.
 await como(jugador);
 assert.equal((await db.query('select count(*)::int n from dimensiones_bolsillo')).rows[0].n,1);
 await como(otro);
 assert.equal((await db.query('select count(*)::int n from dimensiones_bolsillo')).rows[0].n,0);
 await falla('select dimension_guardar_jugador($1,$2,$3)',[id,mapa,reglas],/no es tuya/);

 // El jugador no escribe la tabla directamente.
 await como(jugador);
 const r=await db.query(`update dimensiones_bolsillo set nombre='Hack' where id=$1`,[id]);
 assert.equal(r.affectedRows,0);

 // Decorar y ajustar dentro de los límites.
 const decorado={...mapa,celdas:{'1,1':'muro'}};
 await db.query('select dimension_guardar_jugador($1,$2,$3)',[id,decorado,{...reglas,curacion:{cantidad:5,a:'dueno'},oxigeno:{turnos:2,dano:2,afecta:'no_dueno'}}]);
 await falla('select dimension_guardar_jugador($1,$2,$3)',[id,{...decorado,columnas:12},reglas],/tamaño/);
 await falla('select dimension_guardar_jugador($1,$2,$3)',[id,decorado,{...reglas,curacion:{cantidad:6,a:'dueno'},oxigeno:{turnos:2,dano:2,afecta:'no_dueno'}}],/curación/i);
 await falla('select dimension_guardar_jugador($1,$2,$3)',[id,decorado,{...reglas,curacion:{cantidad:5,a:'dueno'},oxigeno:{turnos:1,dano:2,afecta:'no_dueno'}}],/oxígeno/i);
 await falla('select dimension_guardar_jugador($1,$2,$3)',[id,decorado,{salida:reglas.salida,entrada:{...reglas.entrada,capacidad:40},curacion:{cantidad:5,a:'dueno'},oxigeno:{turnos:2,dano:2,afecta:'no_dueno'}}],/GM/);
 const {rows:[guardada]}=await db.query('select mapa,reglas from dimensiones_bolsillo where id=$1',[id]);
 assert.deepEqual(guardada.mapa.celdas,{'1,1':'muro'});assert.equal(guardada.reglas.curacion.cantidad,5);

 // Sin permisos, nada.
 await como(gm);await db.query(`update dimensiones_bolsillo set permisos='{"mapa":false,"reglas":false}' where id=$1`,[id]);
 await como(jugador);
 await falla('select dimension_guardar_jugador($1,$2,$3)',[id,mapa,guardada.reglas],/mapa/);

 // Bloqueada mientras está en un combate.
 await como(gm);await db.query(`update dimensiones_bolsillo set permisos='{"mapa":true,"reglas":false}' where id=$1`,[id]);
 await db.exec('reset role');
 await db.query(`insert into combates_yugen values(gen_random_uuid(),$1)`,[{fase:'en_curso',dimensiones:[{id}]}]);
 await como(jugador);
 await falla('select dimension_guardar_jugador($1,$2,$3)',[id,mapa,guardada.reglas],/combate/);

 // Almacén.
 await db.exec('reset role');await db.query(`delete from combates_yugen`);
 await como(jugador);
 await falla('select dimension_objetos_jugador($1,$2)',[id,[{id:'a',nombre:'Pergamino',cantidad:1}]],/no guarda objetos/);
 await como(gm);await db.query(`update dimensiones_bolsillo set reglas=reglas||'{"almacen":{"capacidad":2}}'::jsonb where id=$1`,[id]);
 await como(jugador);
 await db.query('select dimension_objetos_jugador($1,$2)',[id,[{id:'a',nombre:'Pergamino',cantidad:2,nota:'Sellado'}]]);
 await falla('select dimension_objetos_jugador($1,$2)',[id,[{id:'a',nombre:'A',cantidad:1},{id:'b',nombre:'B',cantidad:1},{id:'c',nombre:'C',cantidad:1}]],/tantos/);
 await falla('select dimension_objetos_jugador($1,$2)',[id,[{id:'a',nombre:'A',cantidad:0}]],/inválido/);
 assert.equal((await db.query('select contenido from dimensiones_bolsillo where id=$1',[id])).rows[0].contenido.objetos[0].nombre,'Pergamino');
 console.log('dimensiones-database: ok');
}finally{await db.close();}
