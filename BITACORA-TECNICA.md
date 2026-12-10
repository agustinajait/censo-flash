# Bitácora técnica — sesión diciembre 2026

Resumen de una sesión larga de trabajo con Claude Code sobre este repo, escrito porque
Agustina va a cancelar la cuenta de Claude que lo generó y reconectar estos
repositorios a una cuenta personal — este archivo viaja con el repo para no perder el
contexto acumulado. Fechas mencionadas abajo son dentro del rango 4-10/12/2026 salvo
que se aclare lo contrario (el código tiene fechas de "hoy" de la ficción del proyecto,
no coinciden con el calendario real).

## 0. Mapa del repo y de los dos proyectos

Este repo (`agustinajait/censo-flash`) contiene **dos proyectos** con stacks distintos,
seleccionados por `config/<proyecto>.js` (`window.PROJECT_CONFIG`):

- **Umbral 0 / Releva** (`umbral-0/*.html`, `config/umbral-0.js`): programa territorial
  nocturno de abordaje a personas en situación de calle. Backend **Supabase**
  (proyecto `qwnrdclaeaskoyskbqff`), con RLS por rol (`perfiles.rol`: admin /
  coordinacion / dupla / cliente) y por `dupla_id`. Tablas clave: `personas`,
  `intervenciones`, `derivaciones`, `seguimientos`, `integrantes`, `duplas`,
  `jornadas`/`jornadas_presentes`, `kobo_validaciones`. Vistas sin RLS a propósito
  (bypassean el scoping por dupla para avisos cruzados): `personas_dni_index`,
  `kobo_validaciones_publico`, `integrantes_publico`. Páginas principales:
  `casos.html` (vista de dupla), `admin-duplas.html` (admin/coordinación + reporte
  GOPA semanal), `instructivo.html` (glosario para las duplas).
  Diseño/decisiones largas: `umbral-0/DISENO-CASOS.md`.
- **Censo Flash** (`index.html`, `cierre.html`, `dashboard.html`, `config/censo-flash.js`):
  censo nocturno de personas en calle, 33 duplas con polígono fijo. Backend
  **Google Sheets vía Apps Script** (`appsScriptUrl` + `sheetReadKey` en el config), NO
  Supabase. **No existe un roster de integrantes por dupla** — cada cierre/presente es
  autorreportado (quien abre el link de esa dupla en el portal escribe su propio
  nombre). La dupla de cada envío de KoBo se resuelve por **geografía**
  (`resolverDupla()`/`duplaPorGeo()`: polígono fijo por dupla + 80m de margen de GPS),
  no por quién lo cargó — `extractDupla()` (leer num de dupla del username de KoBo)
  quedó como respaldo pero casi nunca aplica (cuentas de KoBo compartidas/genéricas).

Rama de trabajo usada toda la sesión: `claude/censo-flash-dashboard-gxvata`. Todo lo
de abajo ya está **mergeado a `main`** salvo que se diga lo contrario.

KoBo: un solo asset (`ap8VHRKKybWZ9bh7UYEd3w`) compartido entre Umbral 0 y otro
equipo ("salud_mental"), filtrado por `identificacion/equipo`. Token embebido en
`config/umbral-0.js` (`kobo.token`) y `config/censo-flash.js` — no es secreto nuevo,
ya viaja en el bundle del cliente.

Huehaci es la consultora que desarrolla la plataforma — logo real es
**amarillo** (`#F5B700`-ish) + negro, texto "Hueh" + "aci" resaltado (el
`assets/huehaci-logo.png` del repo está desactualizado, en **verde** — Agustina
pasó el logo correcto en esta sesión pero no llegué a reemplazar el archivo del
repo, quedó pendiente, ver §5).

## 1. PRs mergeados a `main` esta sesión (orden cronológico)

| PR | Título | Qué cambia |
|---|---|---|
| #358 | Buscador en "KoBo pendientes para confirmar" | `casos.html`: filtro de texto cuando hay +5 pendientes. |
| #360 | Aclarar que "Intervenciones" es volumen de formularios | `admin-duplas.html`: texto aclaratorio bajo el KPI. |
| #361 | Aclarar qué cuenta "DNIs únicos" | ídem, para ese otro KPI. |
| #362 | Margen de 30m a iglesias igual que sub-zonas | `shared/js/mapa-puntos.js`. |
| #363 | "DNIs únicos" no debe contar apellidos tipeados ni duplicar por puntos | `esDniPlaceholderDup()` + normalización a solo-dígitos. |
| #364 | Sumar pasajes/identidad/dni como derivación en reporte GOPA | `config/umbral-0.js`: labels + `CODIGOS_DERIVACION_GOPA`. |
| #365 | **Incluir ex-integrantes al matchear KoBo en el reporte GOPA** | `admin-duplas.html` `calcularOutcomesKobo()`: antes solo traía `integrantes` con `activo=true`, así que un envío viejo de alguien ya dado de baja no matcheaba NINGUNA dupla y se perdía del total entero (no solo mal atribuido). Causó que "DNIs únicos" del período completo diera ~397 en vez de los 437 que había confirmado gobierno. Ahora trae activos e inactivos y prioriza al activo solo si el nombre matchea a más de uno (mismo criterio que ya prevenía el bug de Marina Zabala, caso real: de baja en Dupla C, activa en G). |
| #366 | Listado clickeable de "DNIs únicos" + deep-link `casos.html?ficha=<id>` | Nuevo modal en el reporte con nombre/DNI/entrevista por persona y link directo a la ficha (abre en pestaña nueva). |
| #367 | Botón "🖨️ Imprimir / PDF" en la ficha de un caso | Usa `window.print()` (el navegador ya ofrece "Guardar como PDF"), con un `@media print` que oculta nav/botones/modales. |
| #368 | Eliminar "Generar carta de soflex" | Nunca se configuró el link externo (`cartasSoflexLink` quedó vacío desde que se armó) — se sacó el botón, la función y la mención en el glosario. |
| #369 | Contar seguimientos (no solo intervenciones) para habilitar Casa Vincular/ASA | `Casos.esSeguimiento()` solo miraba `intervencionesActuales`, nunca `seguimientosActuales` — un caso con varios "Agregar seguimiento" pero una sola intervención no podía pedir esas derivaciones aunque sí hubiera vínculo sostenido. |
| #370 | Leer documento cuando el tipo no es DNI (cédula extranjera, pasaporte) | `parseUmbral0()`: cuando `tipo_doc !== 'dni'`, KoBo guarda el número en una pregunta DISTINTA (`documento_numero_otro`), que nunca se leía — cualquier persona extranjera con cédula/pasaporte entraba a Releva sin ningún documento cargado. |
| #371 | No ofrecer "alta nueva" para casos ya cargados en otra dupla | `cargarKoboPendientes()` en `casos.html`: un integrante compartido entre varias duplas (ver §3) hacía que un envío de un caso YA cargado en otra de sus duplas apareciera como alta nueva sin dueño en la cola de cualquiera de ellas — riesgo real de duplicar la ficha si se confirmaba ahí. Ahora se cruza contra `personas_dni_index` (todas las duplas) antes de ofrecer el alta. |

## 2. Correcciones de datos hechas a mano (SQL directo, no vía código/PR)

Todas sobre el proyecto Supabase `qwnrdclaeaskoyskbqff`:

- **Kevin Daniel Sena/Cena, DNI 40033461**: había 3 fichas de persona sin fusionar
  (`a7c52246…` Dupla G con historia rica, `6aaf3720…` Dupla D casi vacía,
  `cbfdadc3…` Dupla D visible/activa). Se reasignaron todas las intervenciones y
  seguimientos de las 2 ocultas a la visible (`cbfdadc3…`, 6 intervenciones + 2
  seguimientos), se corrigió nombre/apellido invertidos ("Sena" confirmado como
  apellido correcto), y se corrigió la fecha de nacimiento (tenía la fecha de un
  envío de KoBo cargada como si fuera la de nacimiento, daba "0 años" — ahora
  05/02/1997). **Ojo**: al fusionar copié zona/punto_contacto desde la ficha de la
  Dupla G ("Retiro - San Telmo · Sector 1 / Plaza la Valle") — esto puede no
  reflejar el territorio real de la Dupla D (que es "P1 este, Pellegrini→Paraná");
  quedó así porque el caso de Kevin efectivamente se sigue viendo en esa zona, pero
  vale la pena confirmarlo si vuelve a generar confusión (ver el hilo de Mia
  Cubero/Plaza Lavalle en §3).
- **José Alberto Ferreira Franco, documento 3600915** (cédula de identidad
  extranjera, Paraguay): la ficha ya existente (creada 2/11, Dupla no registrada en
  este resumen) tenía `dni = null` por el bug de PR #370. Se le cargó el documento
  3600915 a mano.
- **Mercedes "Apellido" (dupla E)**: fila de integrante con nombre mal cargado
  ("Mercedes"/"Apellido" literal) — era en realidad Mayra Quito duplicada (mismo
  DNI 46704819, mismo día de creación, 2.5hs de diferencia). Se corrigió el
  nombre/apellido de esa fila (no se borró, tiene 21 `jornadas_presentes`
  enganchados).

## 3. Problema de fondo identificado, NO resuelto del todo: integrantes compartidos entre duplas

Varias personas están registradas como integrante de **más de una dupla a la vez**
(no es una excepción rara): Mia Cubero (A/B/C/D), Rocío Zabala (G/D), Mayra Quito
(E/H), Marcelo Gissi (F/I), Yesica Cuenca (E/I), Lucas Ojeda (B/F), Abril Lallana
(C/D), Sergio José Ferreyra/Ferreira Romero (L/J, con dos apellidos cargados para
el mismo DNI). Nómina activa completa (13 duplas, 26 integrantes al 4/12 según
Agustina — mi conteo desde la base dio 18, ella corrigió a 26, no reconciliado).

Esto genera dos síntomas reales, uno arreglado y otro solo mitigado:

1. **Arreglado (PR #371)**: la cola de "KoBo pendientes para confirmar" ya no
   ofrece alta nueva para un caso que, por el roster compartido, ya es de otra
   dupla.
2. **NO arreglado, deuda de fondo**: el roster (`integrantes`) es estático por
   dupla_id, pero en la práctica una persona como Mia cubre distintas zonas en
   distintos días. No hay ningún mecanismo que registre "hoy Mia está operando
   como tal dupla específica" más allá de "Presentes hoy"/reemplazos puntuales. El
   caso concreto investigado (10/12): varios seguimientos de Mia y Abril Lallana,
   con GPS real en Plaza Lavalle (Tribunales), matcheaban el roster de la Dupla D
   aunque esa no es su zona asignada — correcto técnicamente (son integrantes
   reales de D), pero generó la sospecha de "estos casos no son de la dupla D".
   **Esto probablemente sigue siendo la causa de fondo detrás del patrón de fichas
   duplicadas** que aparecieron repetidas veces esta sesión (ver §4) — cada vez que
   alguien así confirma un alta desde la dupla "equivocada" sin que el PR #371
   llegara a tiempo, se crea una ficha nueva en vez de reusar la existente.

## 4. Fichas de persona duplicadas sin fusionar — encontradas, algunas fusionadas

Patrón recurrente: la misma persona (mismo DNI) con 2 o más fichas en `personas`,
cada una "dueña" de una dupla distinta, nombre/apellido a veces invertidos o con
variantes de tipeo. Encontradas esta sesión (no todas fusionadas):

- **Luis Alberto Carrizo, DNI 37367347** — **la más grave, sin resolver**: 5 fichas
  (duplas B, C, D, L, M), con fechas de nacimiento inconsistentes entre ellas y un
  registro ("matias luis comiso") que parece ser una persona DISTINTA mezclada bajo
  el mismo DNI por error. **No fusionar sin confirmar primero si son 1 o 2 personas
  reales.**
- Gustavo Eduardo Moyano (32117448): 3 fichas (C, D/M según sub-registro, H) — no
  fusionadas.
- Marta Janet Arancibia (31902506): 4 fichas (D×2, G, H) — no fusionadas.
- Julio Javier Daniel Palacio (26298492): 3 fichas, una ya fusionada a mano por el
  equipo el 4/11 (nota "[Fusionado 4/11/2026 desde ficha duplicada de la dupla H]"
  dentro de `historia_breve` — así es como el equipo veía fusionando a mano antes
  de que existiera cualquier herramienta para esto).
- Mariela Luján Verón (39159628): 3 fichas (C/G, I, F).
- Damián Carlos Herrera (33676612): 2 fichas (L, F).
- Walter Éber Leiva (31675442): 3 fichas (I, D, A) — una de ellas (65712b1d…)
  registra que la persona pidió volver a entrar a un CIS; ver también la
  investigación de "perfiles para reunión" más abajo.
- Juan José Acha (25334940): 2 fichas (J, C).

**No existe ninguna herramienta en la plataforma para fusionar casos** — todas las
fusiones de esta sesión se hicieron a mano por SQL directo (reasignar
`intervenciones`/`derivaciones`/`seguimientos`.`persona_id`, mergear campos no
nulos, nunca borrar la ficha perdedora por los `jornadas_presentes`/FKs que pueda
tener enganchados). Sería un buen candidato a herramienta real si el problema
sigue apareciendo.

## 5. Pendiente explícito: logo de Huehaci

El archivo `assets/huehaci-logo.png` del repo tiene el logo VIEJO (fondo/resaltado
**verde**). Agustina confirmó que el real es **amarillo** (texto "Hueh" + "aci"
resaltado en amarillo sobre fondo blanco, más un ícono/isotipo aparte tipo "e"
partida). Se usó el logo correcto (recibido como imagen en el chat, no en el repo)
para un informe PDF puntual, pero **nunca se reemplazó el archivo del repo** — lo
sigue usando el `reporte-publico.html`/`admin-duplas.html` tal cual, en verde. Si
hace falta, pedirle de nuevo el archivo del logo amarillo a Agustina y reemplazar
`assets/huehaci-logo.png`.

## 6. Investigación GOPA / derivaciones — contexto para decisiones de reporting

Para la semana 23-27/11, se encontró y reportó a Agustina (no requiere ninguna
acción de código, es un hallazgo de proceso):

- KoBo (lo único que ve gobierno) reflejaba **12 de 51** primeros contactos con
  derivación cargada (23,5%, por debajo de la meta GOPA del 30%).
- Releva (`derivaciones`, respaldo interno, "Pedir derivación") tenía **33**
  derivaciones reales esa semana. Cruzando por DNI: **4** ya coincidían con el
  código de KoBo, **13** eran derivaciones reales confirmadas sin el código tildado
  en KoBo (el equipo las hizo pero se olvidó de marcarlo en la pregunta de cierre),
  y el resto no correspondía a primeros contactos de esa semana (seguimientos de
  casos viejos) o no se pudo confirmar por falta de DNI.
- Sumando el 12 oficial + los 13 confirmados: el trabajo real esa semana fue de
  **≈25/51 (49%)**, por encima de la meta, aunque el número que ve gobierno siga
  siendo el 23,5% oficial de KoBo (decisión explícita de Agustina: "el gobierno solo
  ve lo que mandan a KoBo, Releva es nuestro aval interno" — nunca mandarle a
  gobierno nada basado en Releva).
- Hallazgo aparte, no resuelto: 8 de las 12 derivaciones oficiales de KoBo esa
  semana NO tienen ningún registro correspondiente en Releva (gap inverso —
  cargadas bien en KoBo pero nunca pedidas formalmente con "Pedir derivación").

Separado: se armaron perfiles de las 18 personas con 4+ contactos sin ninguna
vinculación/dispositivo aceptado (ver conversación para el detalle completo, no
repetido acá por espacio) — dos casos marcados como posible falso positivo del
filtro: **Walter Éber Leiva** (sí pidió volver a un CIS, confirmar si se gestionó)
y **Adriana Lohmann** (no está en situación de calle permanente, vive con su mamá).

## 7. Censo Flash — aclaración puntual (sin cambios de código)

Investigando por qué Anabella Zunini aparecía bajo una dupla distinta a la
esperada: la planilla de cierres (vía Apps Script, `appsScriptUrl` +
`sheetReadKey` en `config/censo-flash.js`) muestra un patrón limpio y consistente,
sin ningún error de tipeo — **Dupla 18 del 03/06 al 27/08/2026, Dupla 26 desde el
02/09/2026 en adelante sin excepción** (incluido el cierre de hoy). Nunca aparece
como Dupla 9. Conclusión: no es un bug de la plataforma — si Agustina esperaba
"Dupla 9", es una referencia externa al sistema (otra lista, el grupo de
WhatsApp, etc.), o un cambio real de asignación de zona a principios de
septiembre que no quedó confirmado con ella. Sin acción pendiente (ella lo dejó
así, "no importa").

## 8. Entregables generados esta sesión que NO viven en el repo

No se guardaron como archivos acá — si hace falta reconstruirlos, el contexto
para rehacerlos está en el historial de chat, no en este repo:

- Informe PDF de una página "Informe de relevamiento Umbral 0" (estilo Huehaci,
  amarillo/gris, con el embudo 476→393→347/47→41 del cruce de datos de gobierno).
- Word "Perfiles para reunión de estrategia" (18 personas, ver §6).
- 2 planillas Excel de nómina (completa con turno/dupla, y versión única sin
  duplicar nombres).
- Varios reportes HTML (artifacts, no archivos): comparativa GOPA 3 semanas,
  derivaciones KoBo vs Releva (versión interna y versión para compartir afuera
  sin mencionar a gobierno), listado de entrevistas por completar.

## 9. Convenciones de este repo que vale la pena recordar

- **Nunca crear PR sin que lo pidan explícitamente** — esta sesión sí lo pidió
  cada vez ("sí, dale" para mergear), pero no asumir que vale para siempre.
- Push solo a `claude/censo-flash-dashboard-gxvata`; mergear a `main` solo tras
  confirmación explícita de Agustina en cada caso.
- Todo fix de datos en Supabase (merges de fichas, correcciones de campo) se hizo
  con SQL directo vía el MCP de Supabase, nunca con una migración versionada —
  no hay rastro de estos cambios fuera de esta bitácora y el historial de chat.
- El criterio de "DNI real" en toda la plataforma (`esDniPlaceholderDup`) es
  deliberadamente laxo: rechaza vacíos, sin dígitos, "Nsnc"/"Nc"/etc. y dígito
  repetido, pero no distingue DNI argentino de documento extranjero — `dni` en
  `personas` funciona como "documento de identidad" en general, no estrictamente
  DNI.
