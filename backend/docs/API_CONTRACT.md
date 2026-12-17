# Contrato de la API — Sistema de Gestión y Generación Automática de Menús Nutricionales

Versión 1.2 · 9 de diciembre de 2026 · Equipo RAM + L²
Ubicación en el repositorio: `backend/docs/API_CONTRACT.md`

Este documento fija **cómo queda la API completa**: qué rutas existen, qué reciben, qué devuelven y qué reglas aplican. Es la referencia común de backend y frontend. Se ha escrito a partir de:

- el informe de diseño de la base de datos (requisitos RF-01 a RF-17, RI-01 a RI-08 y restricciones de integridad),
- el enunciado del proyecto y sus seis demandas informacionales,
- el esquema de PostgreSQL (`backend/database/postgres/`) y la ficha nutricional en MongoDB,
- las funciones de `frontend/src/services/*`.

La documentación interactiva generada por FastAPI está en `http://localhost:8000/docs` cuando el backend está en marcha; este documento es la especificación que ambos equipos acuerdan.

---

## 1. Lo que necesita saber el equipo de frontend

1. **Todos los servicios llaman a esta API.** Cada función de `frontend/src/services/` hace una petición HTTP con `axios` (el cliente común está en `services/api.js`). Los nombres de las funciones se mantienen para no tocar las páginas; como son asíncronas, las páginas muestran estados de «cargando» y de error.
2. **URL base:** `http://localhost:8000/api/v1`, definida en la variable de entorno `VITE_API_URL`.
3. **Autenticación con JWT.** `POST /auth/login` devuelve un `access_token` que se envía en cada petición: `Authorization: Bearer <token>`. En `localStorage` solo se guardan el token y el objeto `usuario` (sin contraseña).
   - `401` → sesión caducada o token inválido: ir a `/login`.
   - `403` → el rol no tiene permiso: mostrar «sin permiso», no el login.
4. **El rol llega calculado.** La base de datos no guarda `rol`; el backend lo deduce de la especialización y lo devuelve en `usuario.rol`: `paciente`, `nutricionista`, `jefe`, `admin`. **El jefe tiene todos los permisos del nutricionista.**
5. **Inicio de sesión por correo o por id.** `login` acepta cualquiera de los dos en el campo `identificador`. Si al registrar un usuario no se envía correo, el servidor genera `{rol}{id}@menus.local` (por ejemplo `paciente16@menus.local`), así que el correo nunca es nulo. El correo se puede cambiar después (6.1 y 6.2).
6. **Activación de pacientes.** Un paciente registrado por un nutricionista o por el administrador queda con `estado_cuenta: "pendiente"` y sin contraseña. No puede iniciar sesión (`CUENTA_PENDIENTE`), inscribirse en dietas ni recibir menús. **Solo el administrador lo activa** (`POST /pacientes/{id}/activar`), indicando la contraseña inicial. No hay contraseñas por defecto ni activación por parte del propio paciente.
7. **Identificadores:** siempre números enteros en el JSON. En las consultas (`?id_dieta=1`) van como texto numérico.
8. **Nombres de campo en `snake_case`.**
9. **Fechas:** `fecha` → `"2026-10-05"`; fecha y hora → `"2026-10-05T13:00:00"` (ISO 8601, sin zona horaria).
10. **Errores.** Todos tienen el mismo cuerpo (4.2). Se muestra `mensaje` al usuario y se usa `codigo` para decidir qué hacer. Los errores de formulario (`422`) traen `campos` con el texto por campo.
11. **Listas sin paginación.** Cada `GET` de listado devuelve el arreglo completo. El **ordenamiento por columnas** (RI-08) y la **exportación a PDF** (RI-07) se hacen en el frontend (`useSortableData`, `exportToPdf`): la API solo entrega los datos.
12. **La ficha nutricional es flexible**, pero tiene un contenido mínimo obligatorio (5.3). Todo lo demás es libre: se pinta lo que exista sin depender de que estén todos los campos.
13. **Orden de las operaciones.** Algunas acciones solo son válidas en cierto estado (por ejemplo, solo se asigna un menú **aprobado** y solo se registra consumo de alimentos **que están en el menú**). Cuando no se cumple, la API responde `409` con un `codigo` explicativo (4.3).
14. **Habilitar o deshabilitar botones.** Las listas traen lo necesario para decidirlo sin probar y fallar: `cantidad_alimentos` en los grupos, `cantidad_menus` en las dietas. Aun así, el backend siempre valida y responde `409` si la acción no procede.

---

## 2. Equivalencias con `mockData.js`

`mockData.js` se hizo con un diseño anterior al modelo final. La API sigue la base de datos final:

| Concepto | `mockData.js` (anterior) | API |
|---|---|---|
| Usuario: nombre | `nombre` + `apellidos` | solo `nombre` (completo) |
| Usuario: correo | `correo` / `email` | `email` |
| Usuario: rol / estado | `rol`, `estado_usuario` | `rol` (calculado); `estado_cuenta` solo en pacientes (`pendiente`/`activa`) |
| Usuario: contraseña | `contrasena` (texto plano) | nunca viaja de vuelta |
| Dieta: estado | `estado_dieta` | `estado` (`borrador`/`guardado`) |
| Dieta: calorías | `calorias_minimas`, `calorias_maximas` | no existen; se ofrece `disponibilidad-calorica` (5.4) |
| Grupo: estado | `estado_grupo` | `estado` (`borrador`/`guardado`) |
| Alimento: estado | `estado_alimento` | `estado` (`borrador`/`guardado`) |
| Alimento: tipo | `tipo_alimento` / `tipo_plato` | `tipo_alimento`: `simple` o `compuesto` |
| Alimento: grupo | varios grupos | **un solo** grupo (`id_grupo_nutricional`) |
| Alimento: autor | `id_usuario_creador` | `id_creador` |
| Alimento: preparación | `"plato fuerte"` | `"plato_fuerte"` |
| Ingrediente de un plato | `{ id, cantidad }` | `{ id_alimento, cantidad }`, con `cantidad` > 0 en gramos |
| Menú: estado | `estado_menu` | `estado`: `borrador`, `pendiente`, `aprobado`, `rechazado` |
| Menú: validación | `fecha_validacion`, `observaciones` en el menú | lista `revisiones` (historial) |
| Menú: parámetros | `proporcion_preparacion` (texto) | `cantidad_total_alimentos`, `proporciones` y `grupos_requeridos` dentro del menú (5.1) |
| Menú: `tipo_comida` | `desayuno`/`almuerzo`/`cena` | no existe |
| Asignación: id | `id_asignacion` | `id_menu_asignado` |
| Asignación: estado | `estado_asignacion` | no existe |
| Consumo | uno por asignación | **uno por alimento** (`aceptado`/`rechazado`) con `fecha_hora` |
| Valoración | `peso`, `altura`, `fecha_valoracion` | `puntuacion` (1–100), `tipo`, `fecha` |
| Solicitud: estado | `pendiente`/`aprobada` | `pendiente`/`atendida` |
| Solicitud: tipo | `revaloracion`, `cambio_dieta` | `revalorizacion` y `nutricionista` (subtipo `menu`/`alimento`) |

---

## 3. Decisiones de diseño

Estas decisiones están tomadas y todo el documento las aplica.

| Tema | Decisión |
|---|---|
| Nombre de usuario | Solo `nombre` (completo); no hay `apellidos`. |
| Cantidades | Cada ingrediente de un plato compuesto lleva `cantidad` mayor que cero, en gramos (restricción del informe). Los menús no guardan cantidades: sus alimentos se cuentan, y las restricciones de una dieta fijan un mínimo y un máximo de unidades. |
| Grupos de un alimento | Exactamente uno. El formulario usa un selector, no una selección múltiple. |
| Consumo | Un registro por alimento y ocasión, con resultado `aceptado` o `rechazado`. |
| Ficha nutricional | Documento en MongoDB, único por alimento, con un nodo mínimo obligatorio (`calorias_totales` y `macronutrientes`) y el resto libre (5.3). Su vida va unida a la del alimento: se elimina con él. |
| `tipo_comida` | No existe en el modelo; no se usa. |
| PDF y ordenamiento | En el frontend; la API solo entrega datos. |
| Disponibilidad calórica | Para cada dieta, el aporte calórico de sus menús aprobados (mínimo, promedio y máximo por menú), calculado con las calorías de las fichas y servido desde Redis (5.4 y 8). |
| Menú manual | Solo lo crea el jefe, que queda como creador e `id_jefe_indica`. |
| Menú rechazado | Se puede corregir (`PUT`); al guardar las correcciones vuelve a `pendiente` para una nueva revisión. También se puede reenviar sin cambios con `enviar-revision`. |
| Revalorización | La solicitud no apunta a una asignación: el paciente elige al nutricionista y explica el motivo. Al atenderla, el nutricionista elige la asignación del paciente que revalora y pone la puntuación; la valoración queda enlazada a la solicitud (6.9). |
| Activación de cuentas | Exclusiva del administrador. |
| Borrado de alimentos | Solo su creador, y solo si no está en uso. |
| Reglas de integridad | Se validan en la API, en la capa de servicios (sección 10); la base de datos añade claves, únicos y comprobaciones básicas. |

---

## 4. Convenciones generales

### 4.1 Peticiones

- Base: `/api/v1` · Tipo: `application/json` · Codificación: UTF-8.
- Cabecera de autenticación en todas las rutas salvo `POST /auth/login`: `Authorization: Bearer <token>`.
- Métodos: `GET` (leer), `POST` (crear o ejecutar una acción), `PUT` (reemplazar campos editables), `DELETE` (borrar; responde `204` sin cuerpo).

### 4.2 Errores

Todos los errores tienen esta forma:

```json
{
  "codigo": "MENU_NO_PENDIENTE",
  "mensaje": "Solo se pueden revisar menús en estado pendiente.",
  "campos": null
}
```

Para `422` (datos inválidos), `campos` lleva el error por campo:

```json
{
  "codigo": "DATOS_INVALIDOS",
  "mensaje": "Revise los campos marcados.",
  "campos": { "observaciones": "Obligatorias al rechazar un menú." }
}
```

| HTTP | Cuándo |
|---|---|
| 400 | Petición mal formada |
| 401 | Sin token, token inválido o caducado, o credenciales incorrectas en el login |
| 403 | El rol no tiene permiso, o el recurso es de otro usuario |
| 404 | No existe el recurso |
| 409 | La acción no es válida en el estado actual (reglas de negocio) |
| 422 | Datos inválidos |
| 500 | Error inesperado |

### 4.3 Códigos de error

Códigos generales, válidos en cualquier ruta:

| Código | HTTP | Significado |
|---|---|---|
| `NO_AUTENTICADO` | 401 | Falta la cabecera `Authorization` |
| `TOKEN_INVALIDO` | 401 | Token inválido, caducado o de un usuario que ya no existe |
| `SIN_PERMISO` | 403 | El rol no puede hacer esto, o el recurso es de otro usuario |
| `NO_ENCONTRADO` | 404 | No existe el recurso |
| `DATOS_INVALIDOS` | 422 | Datos inválidos: `campos` trae el error por campo (con la clave `_` si el error afecta a todo el cuerpo) |

Códigos de negocio:

| Código | HTTP | Significado |
|---|---|---|
| `CREDENCIALES_INVALIDAS` | 401 | Identificador o contraseña incorrectos |
| `LIMITE_LOGIN` | 429 | Se superó el límite de cinco intentos consecutivos por identificador y dirección IP |
| `LIMITADOR_NO_DISPONIBLE` | 503 | No se pudo aplicar el límite de intentos porque Redis no responde |
| `CUENTA_PENDIENTE` | 403 | La cuenta aún no está activada |
| `CUENTA_NO_PENDIENTE` | 409 | La cuenta no está pendiente de activación |
| `EMAIL_EN_USO` | 409 | Ya existe un usuario con ese correo |
| `USUARIO_EN_USO` | 409 | El usuario tiene datos asociados (menús, alimentos, asignaciones, valoraciones o solicitudes), o es el jefe, y no se puede eliminar |
| `GRUPO_DUPLICADO` | 409 | Ya existe un grupo con ese nombre |
| `GRUPO_CON_ALIMENTOS` | 409 | El grupo tiene alimentos y no se puede editar ni eliminar |
| `GRUPO_EN_USO` | 409 | El grupo lo usan dietas o menús y no se puede eliminar |
| `DIETA_DUPLICADA` | 409 | Ya existe una dieta con ese nombre |
| `DIETA_CON_MENUS` | 409 | La dieta tiene menús: no se pueden cambiar sus grupos ni restricciones, ni eliminarla |
| `DIETA_EN_USO` | 409 | La dieta tiene pacientes inscritos o nutricionistas asignados y no se puede eliminar |
| `ALIMENTO_DUPLICADO` | 409 | Ya existe un alimento con ese nombre (sin distinguir mayúsculas ni espacios) |
| `ALIMENTO_EN_USO` | 409 | El alimento está en uso (menús, dietas, platos o consumos) y no se puede eliminar |
| `FICHA_SIN_ALIMENTO` | 409 | El `id_alimento` de la ficha no existe |
| `PACIENTE_PENDIENTE` | 409 | Un paciente pendiente no puede inscribirse ni recibir menús |
| `PACIENTE_NO_INSCRITO` | 409 | El paciente no está inscrito en la dieta del menú |
| `NUTRICIONISTA_NO_AUTORIZADO` | 403 | El nutricionista no atiende la dieta (del menú que asigna, de la asignación que valora o revalora, o de la que consulta) |
| `MENU_NO_APROBADO` | 409 | Solo se asignan menús aprobados |
| `ASIGNACION_DUPLICADA` | 409 | Ya existe esa asignación (paciente, menú y fecha) |
| `ALIMENTO_NO_EN_MENU` | 409 | El alimento no pertenece al menú asignado |
| `CONSUMO_DUPLICADO` | 409 | Ya hay un consumo de ese alimento en esa asignación con la misma fecha y hora |
| `MENU_NO_PENDIENTE` | 409 | Solo se revisan menús pendientes |
| `MENU_NO_EDITABLE` | 409 | Solo se editan menús en borrador o rechazados |
| `MENU_NO_BORRADOR` | 409 | Solo se eliminan los menús en borrador |
| `MENU_NO_REENVIABLE` | 409 | Solo se envía a revisión un menú en borrador o rechazado |
| `MENU_DUPLICADO` | 409 | No se pudo crear el menú por una restricción de la base de datos |
| `PARAMETROS_MENU_INVALIDOS` | 422 | El generador rechaza los parámetros de generación |
| `ALIMENTOS_INSUFICIENTES` | 422 | No hay alimentos suficientes para cumplir los parámetros |
| `RESTRICCION_DIETA_VIOLADA` | 422 | El menú no cumple las restricciones de su dieta (por ejemplo, un alimento restringido o un conteo fuera de rango) |
| `ERROR_GENERACION_MENU` | 500 | Fallo interno del generador |
| `REVALORIZACION_DUPLICADA` | 409 | Ya hay una solicitud de revalorización pendiente de ese paciente a ese nutricionista |
| `SOLICITUD_YA_ATENDIDA` | 409 | La solicitud ya fue atendida |
| `FICHAS_NO_DISPONIBLES` | 503 | No se pudieron leer las fichas nutricionales (MongoDB no responde); se puede reintentar |

Las reglas básicas de los parámetros de un menú automático (cuatro proporciones que suman 100, grupos sin repetir) se validan antes y responden `DATOS_INVALIDOS`; `PARAMETROS_MENU_INVALIDOS` lo lanza el generador. Rechazar un menú sin observaciones también responde `DATOS_INVALIDOS`.

### 4.4 Permisos por rol

`jefe` incluye todo lo de `nutricionista`. En las tablas: «N» = nutricionista (y jefe), «J» = solo jefe, «P» = paciente, «A» = administrador, «todos» = cualquier usuario autenticado.

---

## 5. Objetos compartidos

Se reutilizan en las respuestas de la sección 6.

```jsonc
// UsuarioResumen
{ "id_usuario": 3, "nombre": "Lic. Elena Torres" }

// Usuario
{
  "id_usuario": 6, "nombre": "Ana Pérez", "email": "ana.perez@menus.local",
  "rol": "paciente",
  "especialidad": null,            // solo nutricionista/jefe
  "edad": 34, "sala": "Sala A",    // solo paciente
  "estado_cuenta": "activa"        // solo paciente: pendiente | activa
}

// Dieta (elemento de los listados)
{ "id_dieta": 1, "nombre_dieta": "Hipocalórica", "programa": "Control de peso",
  "estado": "guardado", "fecha_creacion": "2026-08-10T10:00:00", "cantidad_menus": 3 }

// GrupoNutricional
{ "id_grupo_nutricional": 2, "nombre_grupo": "Verduras y hortalizas",
  "descripcion": "Vegetales frescos o cocidos", "estado": "guardado",
  "fecha_creacion": "2026-08-08T09:00:00" }

// Alimento
{ "id_alimento": 5, "nombre_alimento": "Pechuga de pollo a la plancha",
  "tipo_alimento": "simple",                 // simple | compuesto
  "tipo_preparacion": "plato_fuerte",        // entrante | plato_fuerte | postre | bebida
  "nivel_calorico": "bajo",                  // bajo | medio | alto
  "estado": "guardado", "fecha_creacion": "2026-08-12T10:20:00",
  "id_grupo_nutricional": 5, "id_creador": 4 }

// Menu (elemento de los listados)
{ "id_menu": 1, "nombre_menu": "Hipocalórico - Semana 1", "id_dieta": 1,
  "id_creador": 3,
  "creador": { "id_usuario": 3, "nombre": "Lic. Elena Torres", "especialidad": "Control de peso" },
  "fecha_creacion": "2026-09-14T09:00:00",
  "estado": "aprobado",                      // borrador | pendiente | aprobado | rechazado
  "origen": "automatico" }                   // automatico | manual

// Asignacion
{ "id_menu_asignado": 12, "id_menu": 1, "id_paciente": 6, "id_nutricionista": 3,
  "fecha_asignacion": "2026-10-05" }

// Consumo
{ "id_consumo": 40, "id_menu_asignado": 12, "id_alimento": 5,
  "fecha_hora": "2026-10-05T13:00:00", "resultado": "aceptado" }  // aceptado | rechazado

// Valoracion
{ "id_valoracion": 7, "id_menu_asignado": 12, "id_nutricionista": 3,
  "fecha": "2026-10-07T18:00:00", "puntuacion": 78,   // entero entre 1 y 100
  "observaciones": null, "tipo": "ordinaria" }        // ordinaria | revalorizacion
```

### 5.1 Parámetros de generación

En la **petición** (`POST /menus/automatico` y `PUT /menus/{id}` de un menú automático), `proporciones` es un objeto:

```json
{
  "cantidad_total_alimentos": 8,
  "proporciones": { "entrante": 25, "plato_fuerte": 40, "postre": 20, "bebida": 15 },
  "grupos_requeridos": [2, 3, 5]
}
```

En la **respuesta** (`MenuDetalle`), los parámetros vienen dentro del propio menú y `proporciones` y `grupos_requeridos` son listas (los parámetros se guardan junto al menú, RF-11):

```json
{
  "cantidad_total_alimentos": 8,
  "proporciones": [
    { "tipo_preparacion": "entrante",     "proporcion": 25 },
    { "tipo_preparacion": "plato_fuerte", "proporcion": 40 },
    { "tipo_preparacion": "postre",       "proporcion": 20 },
    { "tipo_preparacion": "bebida",       "proporcion": 15 }
  ],
  "grupos_requeridos": [ { "id_grupo_nutricional": 2, "nombre_grupo": "Verduras y hortalizas" } ]
}
```

Reglas: las cuatro proporciones son obligatorias, cada una entre 0 y 100, y suman exactamente 100. `cantidad_total_alimentos` es mayor que 0. Los grupos pertenecen a los que cubre la dieta, no se repiten y no son más que `cantidad_total_alimentos`; si `grupos_requeridos` no se envía o va vacío, se usan todos los grupos de la dieta (en un `PUT`, si no se envía se conservan los que ya tenía el menú). En un menú **manual**, `cantidad_total_alimentos` es `null` y las dos listas vienen vacías.

### 5.2 Revisión de menú

```json
{ "id_menu": 1, "num_revision": 2, "id_jefe": 2,
  "jefe": { "id_usuario": 2, "nombre": "Dr. Alberto Cabrera", "especialidad": null },
  "fecha_revision": "2026-09-17T11:00:00",
  "resultado": "aprobado",                   // aprobado | rechazado
  "observaciones": "Corregido: se añadió fruta y yogur." }
```

Las revisiones de un menú se numeran desde 1, de forma consecutiva.

### 5.3 Ficha nutricional (MongoDB)

Una ficha por alimento, enlazada por `id_alimento` (único). Todo el contenido nutricional vive dentro de `informacion_nutricional`. Cada alimento guarda solo los atributos que le corresponden: un alimento simple, pocos campos; un plato compuesto, una ficha más extensa y anidada.

**Contenido mínimo obligatorio** de `informacion_nutricional`:

| Campo | Tipo | Regla |
|---|---|---|
| `calorias_totales` | número | mayor o igual que 0 |
| `macronutrientes` | objeto | con `proteinas`, `carbohidratos` y `grasas`, números mayores o iguales que 0 (gramos) |

Todo lo demás es opcional y libre (micronutrientes, alérgenos, modo de preparación, ingredientes, etc.). Campos conocidos con tipo validado si aparecen: `descripcion` (texto), `porcion` (número), `unidad` (texto) y `alergenos` (lista de textos).

```json
{
  "id_alimento": 15,
  "informacion_nutricional": {
    "calorias_totales": 75,
    "macronutrientes": { "proteinas": 6, "carbohidratos": 9, "grasas": 1.8 },
    "descripcion": "Yogur natural", "porcion": 125, "unidad": "g",
    "alergenos": ["leche"],
    "micronutrientes": { "calcio_mg": 150 }
  }
}
```

La ficha se valida en la API (si falta el contenido mínimo, `422 DATOS_INVALIDOS` con la ruta del campo en `campos`) y se guarda solo si el alimento existe en PostgreSQL. Se elimina automáticamente cuando se elimina el alimento.

### 5.4 Disponibilidad calórica de una dieta

Resume el aporte calórico de los **menús aprobados** de la dieta. Las calorías de un menú son la suma de `calorias_totales` de las fichas de sus alimentos.

```json
{ "id_dieta": 1, "menus_aprobados": 3,
  "kcal_promedio_por_menu": 1850.0, "kcal_minimo": 1720.0, "kcal_maximo": 2010.0,
  "alimentos_sin_ficha": 2,
  "alimentos_por_nivel": [
    { "nivel_calorico": "bajo", "alimentos": 9 },
    { "nivel_calorico": "medio", "alimentos": 6 },
    { "nivel_calorico": "alto", "alimentos": 1 } ],
  "calculado_en": "2026-12-09T10:00:00", "desde_cache": true }
```

- `alimentos_sin_ficha` cuenta los alimentos distintos de esos menús que no tienen ficha, o cuya ficha no trae calorías: no suman calorías.
- Un menú en el que ningún alimento tiene calorías cuenta en `menus_aprobados`, pero no entra en el promedio, el mínimo ni el máximo. Si ningún menú tiene calorías, o la dieta no tiene menús aprobados, esas tres cifras son `null`; sin menús aprobados, además, `menus_aprobados` es 0.
- `alimentos_por_nivel` trae siempre los tres niveles, en el orden `bajo`, `medio`, `alto`, con los alimentos distintos de los menús aprobados según su `nivel_calorico` (uno que esté en varios menús cuenta una vez).
- `calculado_en` es la hora, sin zona horaria, a la que se calcularon las cifras (la de la base de datos); con caché es la del primer cálculo. `desde_cache` indica si la respuesta salió de Redis.
- `404 NO_ENCONTRADO` si la dieta no existe; `503 FICHAS_NO_DISPONIBLES` si MongoDB no responde (en ese caso no se guarda nada en la caché).

---

## 6. Endpoints

Para cada módulo se indica el rol y qué recibe y devuelve. «Servicio actual» es la función de `frontend/src/services/` que se sustituye.

### 6.1 Autenticación

| Método y ruta | Rol | Descripción |
|---|---|---|
| `POST /auth/login` | público | Inicia sesión |
| `GET /auth/me` | todos | Usuario actual |

**`POST /auth/login`**

```json
// Petición
{ "identificador": "ana.perez@menus.local", "contrasena": "••••••" }   // también puede ser el id
// Respuesta 200
{ "access_token": "<jwt>", "token_type": "bearer",
  "usuario": { "id_usuario": 6, "nombre": "Ana Pérez", "email": "ana.perez@menus.local", "rol": "paciente",
               "edad": 34, "sala": "Sala A", "estado_cuenta": "activa" } }
```

Errores: `CREDENCIALES_INVALIDAS` (401), `CUENTA_PENDIENTE` (403), `LIMITE_LOGIN` (429),
`LIMITADOR_NO_DISPONIBLE` (503).
Tras cinco intentos fallidos para el mismo identificador y dirección IP, nuevos intentos se bloquean
durante 15 minutos desde el último intento. Un inicio de sesión correcto limpia el contador. Si Redis
no responde, el inicio de sesión falla temporalmente en lugar de omitir el control de intentos.

### 6.2 Usuarios y pacientes

| Método y ruta | Rol | Descripción |
|---|---|---|
| `GET /usuarios?rol=&estado_cuenta=` | A | Lista de usuarios, con filtros por `rol` y `estado_cuenta` |
| `POST /usuarios` | A | Crea un nutricionista o un administrador |
| `PUT /usuarios/{id}` | A | Edita los datos de un usuario |
| `DELETE /usuarios/{id}` | A | Elimina un usuario |
| `GET /nutricionistas` | todos | Nutricionistas y jefe (`Usuario[]`) |
| `POST /pacientes` | N, A | Registra un paciente en estado `pendiente` |
| `POST /pacientes/{id}/activar` | A | Activa la cuenta de un paciente pendiente |
| `GET /pacientes/{id}/dietas` | P (propio), N | Dietas en las que está inscrito |
| `PUT /pacientes/{id}/dietas` | N, A | Inscribe al paciente en dietas |

Un paciente solo consulta sus propios datos (`403` en otro caso).

**`POST /usuarios`**

```json
{ "nombre": "Lic. Marta Díaz", "email": "marta.diaz@menus.local", "rol": "nutricionista",
  "especialidad": "Nutrición clínica", "contrasena": "una-clave-segura" }
```

`rol` es `nutricionista` (con `especialidad` obligatoria) o `admin` (sin `especialidad`). `email` es opcional: si falta, se genera. Respuesta 201: `Usuario`. Existe un **único jefe**, que se crea al desplegar la base de datos; no hay ruta para crear otro.

**`PUT /usuarios/{id}`**

```json
{ "nombre": "Lic. Marta Díaz Pérez", "email": "marta@menus.local", "especialidad": "Nutrición deportiva" }
```

Campos opcionales, al menos uno: `nombre`, `email`, `especialidad` (nutricionista y jefe), `edad` y `sala` (paciente). El rol no se cambia. Respuesta 200: `Usuario`. Errores: `EMAIL_EN_USO` (409), `DATOS_INVALIDOS` (422), `NO_ENCONTRADO`.

**`DELETE /usuarios/{id}`** responde `204`. `409 USUARIO_EN_USO` si el usuario tiene datos asociados (menús, alimentos, asignaciones, valoraciones o solicitudes) o es el jefe. Eliminar un paciente sin datos asociados borra también sus inscripciones.

**`POST /pacientes`**

```json
{ "nombre": "Karina Soto", "edad": 41, "sala": "Sala B", "email": "karina@correo.com" }   // email opcional
```

Respuesta 201: `Usuario` con `estado_cuenta: "pendiente"`. Si lo registra un nutricionista, se guardan quién y cuándo. Es la «solicitud para crear cuenta» (RF-16): el administrador consulta los pendientes con `GET /usuarios?rol=paciente&estado_cuenta=pendiente`.

**`POST /pacientes/{id}/activar`**

```json
{ "contrasena": "clave-inicial-1", "email": "karina@correo.com" }   // email opcional
// Respuesta 200: Usuario con estado_cuenta "activa"
```

La contraseña tiene al menos 6 caracteres; el administrador se la entrega al paciente. Errores: `CUENTA_NO_PENDIENTE` (409), `EMAIL_EN_USO` (409), `DATOS_INVALIDOS` (422), `NO_ENCONTRADO`.

**Otros detalles**

- `GET /usuarios?rol=jefe` filtra por rol exacto; `GET /nutricionistas` devuelve nutricionistas **y** jefe.
- `GET /pacientes/{id}/dietas`: el paciente solo ve las suyas, cualquier nutricionista (o el jefe) ve las de cualquiera y el administrador recibe `403`. `404` si el id no es de un paciente.
- `PUT /pacientes/{id}/dietas` **reemplaza** la lista completa (`{ "ids_dieta": [1, 3] }`; `[]` quita al paciente de todas) y devuelve las dietas resultantes. `422` si algún `id_dieta` no existe (no cambia nada); `409 PACIENTE_PENDIENTE` si la cuenta no está activa.

### 6.3 Grupos nutricionales

| Método y ruta | Rol | Descripción | Servicio actual |
|---|---|---|---|
| `GET /grupos?estado=guardado` | todos | `GrupoNutricional[]` con `cantidad_alimentos` | `obtenerGruposNutricionales`, `obtenerGruposConCantidadAlimentos` |
| `GET /grupos/{id}` | todos | Grupo con `alimentos: Alimento[]` | `obtenerGrupoPorId`, `obtenerAlimentosDeGrupo` |
| `POST /grupos` | J | Crea. Petición: `{ nombre_grupo, descripcion, estado }` | `GroupForm` |
| `PUT /grupos/{id}` | J | Edita los mismos campos, solo si el grupo **no tiene alimentos** (`409 GRUPO_CON_ALIMENTOS`) | `GroupForm` |
| `DELETE /grupos/{id}` | J | Elimina un grupo. `204`; `409 GRUPO_CON_ALIMENTOS` si tiene alimentos; `409 GRUPO_EN_USO` si alguna dieta o menú lo usa | — |

`estado` es `borrador` o `guardado` (por defecto, `borrador`): el formulario debe enviarlo siempre, también al editar. El frontend deshabilita «Editar» y «Eliminar» cuando `cantidad_alimentos > 0`.

### 6.4 Dietas

| Método y ruta | Rol | Descripción | Servicio actual |
|---|---|---|---|
| `GET /dietas?estado=&autorizadas=true` | todos | `Dieta[]`. Con `autorizadas=true`, solo las dietas guardadas que atiende el usuario actual (el jefe atiende todas); el administrador recibe todas las dietas guardadas | `obtenerTodasLasDietas`, `obtenerDietasAutorizadas` |
| `GET /dietas/{id}` | todos | `DietaDetalle` (abajo) | `obtenerDietaPorId`, `obtenerGruposDeDieta`, `obtenerRestriccionesDeDieta` |
| `POST /dietas` | J | Crea una dieta con sus grupos y restricciones | `DietForm` |
| `PUT /dietas/{id}` | J | Edita los mismos campos. Si la dieta **tiene menús**, nombre, programa y estado se pueden cambiar, pero `ids_grupos` y `restricciones` deben ser iguales a los actuales (`409 DIETA_CON_MENUS`) | `DietForm` |
| `DELETE /dietas/{id}` | J | Elimina una dieta. `204`; `409 DIETA_CON_MENUS` si tiene menús; `409 DIETA_EN_USO` si tiene pacientes inscritos o nutricionistas asignados | — |
| `PUT /dietas/{id}/nutricionistas` | J | Define quién atiende la dieta (reemplaza la lista). Petición: `{ "ids_nutricionista": [3, 4] }` | — |
| `GET /dietas/{id}/pacientes` | N (atiende la dieta) | Pacientes **activos** inscritos en la dieta (`Usuario[]`), para asignarles menús | — |
| `GET /dietas/{id}/disponibilidad-calorica` | todos | Disponibilidad calórica (5.4), servida desde Redis (sección 8). `404` si la dieta no existe; `503 FICHAS_NO_DISPONIBLES` si MongoDB no responde | — |

Los menús de una dieta se piden con `GET /menus?id_dieta=` (6.6).

**`DietaDetalle`**: `Dieta` más:

```json
{ "id_dieta": 1, "nombre_dieta": "Hipocalórica", "programa": "Control de peso",
  "estado": "guardado", "fecha_creacion": "2026-08-10T10:00:00", "cantidad_menus": 3,
  "grupos": [ { "id_grupo_nutricional": 2, "nombre_grupo": "Verduras y hortalizas" } ],
  "restricciones": [
    { "alimento": { "id_alimento": 16, "nombre_alimento": "Flan" }, "cantidad_minima": 0, "cantidad_maxima": 0 } ],
  "nutricionistas": [ { "id_usuario": 3, "nombre": "Elena Torres" } ] }
```

Una restricción fija cuántas unidades del alimento puede tener un menú de la dieta: con `cantidad_maxima: 0` el alimento queda excluido, y con `cantidad_minima > 0` es obligatorio.

**Petición de `POST` / `PUT /dietas`**

```json
{ "nombre_dieta": "Hipocalórica", "programa": "Control de peso", "estado": "guardado",
  "ids_grupos": [2, 3, 4],
  "restricciones": [ { "id_alimento": 16, "cantidad_minima": 0, "cantidad_maxima": 0 } ] }
```

### 6.5 Alimentos y ficha nutricional

| Método y ruta | Rol | Descripción | Servicio actual |
|---|---|---|---|
| `GET /alimentos?estado=&id_grupo=&tipo_preparacion=&nivel_calorico=` | todos | `Alimento[]` | `obtenerAlimentos` |
| `GET /alimentos/{id}` | todos | `AlimentoDetalle` (abajo) | `obtenerAlimentoPorId`, `obtenerGruposDeAlimento`, `obtenerIngredientesDeAlimento` |
| `POST /alimentos` | N | Crea un alimento; el creador es el usuario actual | `FoodForm` |
| `PUT /alimentos/{id}` | N (creador) | Edita | `FoodForm` |
| `DELETE /alimentos/{id}` | N (creador) | Elimina un alimento que no esté en uso; su ficha se elimina con él | — |
| `GET /alimentos/{id}/ficha` | todos | Ficha (5.3), o `404` si no existe | — |
| `PUT /alimentos/{id}/ficha` | N (creador) | Crea o reemplaza la ficha completa (5.3) | pantalla «Fichas nutricionales» |

**`AlimentoDetalle`**: `Alimento` más:

```jsonc
{ "grupo": { "id_grupo_nutricional": 5, "nombre_grupo": "Carnes, pescados y huevos" },
  "creador": { "id_usuario": 4, "nombre": "Lic. Raimundo Peña" },
  "ingredientes": [ { "id_alimento": 4, "nombre_alimento": "Arroz blanco", "cantidad": 150 } ],   // vacía si es simple
  "ficha": { "id_alimento": 5, "informacion_nutricional": { "calorias_totales": 165, "macronutrientes": { "proteinas": 31, "carbohidratos": 0, "grasas": 3.6 } } } }   // null si no existe
```

**Petición de `POST` / `PUT /alimentos`**

```jsonc
{ "nombre_alimento": "Arroz con pollo", "tipo_preparacion": "plato_fuerte", "nivel_calorico": "alto",
  "tipo_alimento": "compuesto", "id_grupo_nutricional": 1, "estado": "guardado",
  "ingredientes": [ { "id_alimento": 4, "cantidad": 150 }, { "id_alimento": 5, "cantidad": 120 } ] }
  // ingredientes: obligatorio y no vacío si es compuesto; solo alimentos simples; cantidad mayor que cero (gramos)
```

Reglas:

- El nombre es único en el banco (sin distinguir mayúsculas ni espacios): `409 ALIMENTO_DUPLICADO`.
- No se puede **cambiar el tipo** (simple o compuesto) de un alimento existente: `422`.
- Solo el creador edita o elimina su alimento (`403 SIN_PERMISO` en otro caso).
- `DELETE`: `409 ALIMENTO_EN_USO` si algún menú, dieta, plato o consumo lo usa.
- Un alimento nuevo no tiene ficha hasta que el creador la guarda con `PUT /alimentos/{id}/ficha`.

### 6.6 Menús y revisión

| Método y ruta | Rol | Descripción | Servicio actual |
|---|---|---|---|
| `GET /menus?id_dieta=&estado=` | N, A (consulta) | `Menu[]`, del más reciente al más antiguo. Con `id_dieta`: los menús de esa dieta, incluidos los de otros nutricionistas que la atienden (`403` si el nutricionista no la atiende). Sin `id_dieta`: el nutricionista ve los menús de sus dietas y los que creó; el jefe y el administrador ven todos | `obtenerMenus`, `obtenerMenusDeDieta`, `obtenerMenusPendientes` (con `estado=pendiente`) |
| `GET /menus/{id}` | N, A (consulta) | `MenuDetalle` (abajo). Un nutricionista solo ve menús de dietas que atiende; el jefe y el administrador ven todos | `obtenerMenuPorId`, `obtenerAlimentosDeMenu` |
| `POST /menus/automatico` | N (atiende la dieta) | Genera un menú **automático** en `borrador` | «Crear menú» |
| `POST /menus/manual` | J | Crea un menú **manual** en `borrador` | «Crear menú» |
| `PUT /menus/{id}` | N (creador) o J | Edita un menú en `borrador` o `rechazado` | — |
| `DELETE /menus/{id}` | N (creador) o J | Elimina un menú en `borrador`, con sus parámetros y composición | — |
| `POST /menus/{id}/enviar-revision` | N (creador) o J | Pasa de `borrador` o `rechazado` a `pendiente` | — |
| `POST /menus/{id}/revision` | J | Aprueba o rechaza un menú `pendiente` | `validarMenu` |

El paciente no accede a estas rutas: `GET /menus` le devuelve una lista vacía (o `403` si pide una `id_dieta`) y `GET /menus/{id}`, un `403`; ve sus menús desde las asignaciones (6.7). El administrador puede consultar todos los menús, pero no crear, editar, eliminar ni revisar menús.

**`MenuDetalle`**: `Menu` más:

```jsonc
{ "id_jefe_indica": null,                    // solo menús manuales: el id del jefe
  "cantidad_total_alimentos": 8,             // null en menús manuales
  "proporciones": [ { "tipo_preparacion": "entrante", "proporcion": 25 } ],          // 5.1; vacía si es manual
  "grupos_requeridos": [ { "id_grupo_nutricional": 2, "nombre_grupo": "Verduras y hortalizas" } ],   // vacía si es manual
  "alimentos": [ { "id_alimento": 1, "nombre_alimento": "Ensalada de lechuga y tomate",
                   "tipo_preparacion": "entrante", "nivel_calorico": "bajo" } ],
  "revisiones": [ { "id_menu": 1, "num_revision": 1, "id_jefe": 2,                    // ordenadas por num_revision
                    "jefe": { "id_usuario": 2, "nombre": "Dr. Alberto Cabrera", "especialidad": null },
                    "fecha_revision": "2026-09-15T11:00:00", "resultado": "rechazado",
                    "observaciones": "Falta variedad en los postres." } ] }
```

El menú no trae el nombre de su dieta ni el grupo de cada alimento: el frontend los resuelve con `GET /dietas/{id}` y con `GET /alimentos` y `GET /grupos`. No hay filtros por `origen` ni `id_creador`: se filtra en el cliente.

**`POST /menus/automatico`**

```json
// Petición
{ "nombre_menu": "Hipocalórico - Semana 3", "id_dieta": 1,
  "cantidad_total_alimentos": 8,
  "proporciones": { "entrante": 25, "plato_fuerte": 40, "postre": 20, "bebida": 15 },
  "grupos_requeridos": [2, 3, 5] }
// Respuesta 201: MenuDetalle con estado "borrador" y los alimentos elegidos por el algoritmo
```

Las reglas de los parámetros están en 5.1. El algoritmo solo usa alimentos `guardado` de los grupos que cubre la dieta y respeta sus restricciones. Errores: `NO_ENCONTRADO` (la dieta), `SIN_PERMISO` (el usuario no atiende la dieta), `DATOS_INVALIDOS`, `PARAMETROS_MENU_INVALIDOS`, `ALIMENTOS_INSUFICIENTES`, `RESTRICCION_DIETA_VIOLADA` y `ERROR_GENERACION_MENU`.

**`POST /menus/manual`**

```json
// Petición
{ "nombre_menu": "Proteica indicada por el jefe", "id_dieta": 4, "ids_alimentos": [3, 13, 5, 22, 15, 20] }
// Respuesta 201: MenuDetalle (origen "manual", estado "borrador"); el jefe queda como creador y como id_jefe_indica
```

`ids_alimentos` no puede ir vacío ni repetir ids. El menú debe cumplir las restricciones de su dieta (conteos dentro de los rangos y sin alimentos excluidos). Errores: `SIN_PERMISO` (no es jefe), `NO_ENCONTRADO` (la dieta), `DATOS_INVALIDOS` (algún alimento no existe; lo indica `campos.ids_alimentos`) y `RESTRICCION_DIETA_VIOLADA`.

**`PUT /menus/{id}`**: todos los campos son opcionales, pero hace falta al menos uno.

- `nombre_menu`: en cualquier menú.
- Menú **manual**: `ids_alimentos` reemplaza la composición (debe cumplir las restricciones de la dieta).
- Menú **automático**: `cantidad_total_alimentos` y `proporciones` van siempre juntos (con `grupos_requeridos` opcional) y regeneran la composición. Si no se envía `grupos_requeridos`, se conservan los del menú; si se envía vacío, se usan todos los de la dieta (5.1).

Enviar campos que no corresponden al origen del menú responde `422 DATOS_INVALIDOS`. Si el menú estaba `rechazado`, al guardar las correcciones **vuelve a `pendiente`** y queda listo para una nueva revisión. Otros errores: `MENU_NO_EDITABLE` (409), `SIN_PERMISO` (el menú es de otro nutricionista) y `NO_ENCONTRADO`; en un menú automático, también los de generación.

`DELETE /menus/{id}` y `POST /menus/{id}/enviar-revision` responden `NO_ENCONTRADO` y `SIN_PERMISO` (el menú es de otro nutricionista); además, el primero responde `MENU_NO_BORRADOR` (409) y el segundo `MENU_NO_REENVIABLE` (409). `enviar-revision` no lleva cuerpo, responde 200 con `MenuDetalle` y valida otra vez las restricciones de la dieta.

**`POST /menus/{id}/revision`**

```json
// Petición
{ "resultado": "rechazado", "observaciones": "Falta variedad en los postres." }   // resultado: aprobado | rechazado
// Respuesta 200: la revisión (5.2). El estado del menú pasa a "aprobado" o "rechazado".
```

`observaciones` es obligatoria al rechazar: si falta, `422 DATOS_INVALIDOS`. Otros errores: `MENU_NO_PENDIENTE` (409), `SIN_PERMISO` (no es jefe) y `NO_ENCONTRADO`. Cada revisión recibe el siguiente `num_revision`.

### 6.7 Asignaciones y consumos

| Método y ruta | Rol | Descripción | Servicio actual |
|---|---|---|---|
| `POST /asignaciones` | N (atiende la dieta) | Asigna un menú aprobado a un paciente | — |
| `GET /pacientes/{id}/asignaciones?id_dieta=` | P (propio), N | `AsignacionResumen[]`, más recientes primero; `id_dieta` filtra por la dieta del menú | `obtenerMenusAsignados` |
| `GET /asignaciones/{id}` | P (propio), N | `AsignacionDetalle`: la asignación con su menú, los alimentos del menú y los consumos ya registrados | `RegistroConsumo` |
| `POST /asignaciones/{id}/consumos` | P (propio) | Registra el consumo de un alimento | `registrarConsumo` |
| `GET /pacientes/{id}/consumos` | P (propio), N | `ConsumoDetalle[]`, más recientes primero | `obtenerConsumosDePaciente` |

**Quién ve qué.** El paciente solo accede a lo suyo (`403 SIN_PERMISO` si pide lo de otro); el nutricionista y el jefe, a lo de cualquier paciente; el administrador no accede a datos clínicos (`403 SIN_PERMISO`). Un paciente o una asignación que no existe responde `404 NO_ENCONTRADO`.

```jsonc
// AsignacionResumen: Asignacion más el menú y la dieta
{ "id_menu_asignado": 12, "id_menu": 1, "id_paciente": 6, "id_nutricionista": 3,
  "fecha_asignacion": "2026-10-05",
  "menu":  { "id_menu": 1, "nombre_menu": "Hipocalórico - Semana 1", "estado": "aprobado", "origen": "automatico" },
  "dieta": { "id_dieta": 1, "nombre_dieta": "Hipocalórica", "programa": "Control de peso" } }

// AsignacionDetalle: AsignacionResumen más
{ "alimentos": [ { "id_alimento": 1, "nombre_alimento": "Ensalada de lechuga y tomate",
                   "tipo_preparacion": "entrante", "nivel_calorico": "bajo" } ],      // ordenados por id
  "consumos":  [ { "id_consumo": 40, "id_menu_asignado": 12, "id_alimento": 5,
                   "fecha_hora": "2026-10-05T13:00:00", "resultado": "aceptado" } ] } // del más antiguo al más reciente
```

**`POST /asignaciones`**

```json
{ "id_menu": 1, "id_paciente": 6, "fecha_asignacion": "2026-10-05" }   // fecha_asignacion opcional (por defecto, hoy)
// Respuesta 201: Asignacion
```

Solo se asignan menús **aprobados** a pacientes **activos** inscritos en la dieta del menú, y solo lo hace un nutricionista que atienda esa dieta (el jefe atiende todas). Un mismo menú no se asigna dos veces al mismo paciente en la misma fecha. Errores, en el orden en que se comprueban: `NO_ENCONTRADO` (el menú o el paciente), `NUTRICIONISTA_NO_AUTORIZADO`, `MENU_NO_APROBADO`, `PACIENTE_PENDIENTE`, `PACIENTE_NO_INSCRITO`, `ASIGNACION_DUPLICADA`.

**`POST /asignaciones/{id}/consumos`**

```json
// Petición
{ "id_alimento": 5, "resultado": "aceptado", "fecha_hora": "2026-10-05T13:00:00" }   // fecha_hora opcional (por defecto, ahora)
// Respuesta 201: Consumo
```

El alimento debe pertenecer al menú asignado (`ALIMENTO_NO_EN_MENU`) y `fecha_hora` no puede ser de un día anterior a la `fecha_asignacion` (`422 DATOS_INVALIDOS`, `campos.fecha_hora`). Un mismo alimento puede registrarse varias veces, con distinta fecha y hora; repetir exactamente la misma fecha y hora responde `409 CONSUMO_DUPLICADO`. Otros errores: `NO_ENCONTRADO` (la asignación) y `SIN_PERMISO` (la asignación es de otro paciente).

**`GET /pacientes/{id}/consumos`** devuelve cada consumo con el nombre del alimento y del menú:

```json
[ { "id_consumo": 40, "id_menu_asignado": 12, "fecha_hora": "2026-10-05T13:00:00", "resultado": "aceptado",
    "alimento": { "id_alimento": 5, "nombre_alimento": "Pechuga de pollo a la plancha", "nivel_calorico": "bajo" },
    "menu": { "id_menu": 1, "nombre_menu": "Hipocalórico - Semana 1" } } ]
```

### 6.8 Valoraciones

| Método y ruta | Rol | Descripción | Servicio actual |
|---|---|---|---|
| `GET /pacientes/{id}/valoraciones?id_dieta=&recientes=` | P (propio), N | `ValoracionDetalle[]`, más recientes primero. Con `recientes=true`, las 10 más recientes; si no lleva `id_dieta`, se sirven desde Redis (sección 8) | `obtenerValoracionesDePaciente` |
| `GET /valoraciones?id_paciente=&id_dieta=` | N | `ValoracionDetalle[]` de los pacientes de las dietas que atiende el nutricionista (el jefe ve todas), más recientes primero. Con una `id_dieta` que no atiende: `403 NUTRICIONISTA_NO_AUTORIZADO`; si no existe: `404` | pantalla «Valoraciones» |
| `POST /valoraciones` | N (atiende la dieta) | Crea una valoración **ordinaria** | pantalla «Valoraciones» |

El acceso a los datos de un paciente sigue las mismas reglas que en 6.7.

```jsonc
// ValoracionDetalle: Valoracion más quién, qué menú y qué dieta
{ "id_valoracion": 7, "id_menu_asignado": 12, "id_nutricionista": 3,
  "fecha": "2026-10-07T18:00:00", "puntuacion": 78, "observaciones": null, "tipo": "ordinaria",
  "paciente":      { "id_usuario": 6, "nombre": "Ana Pérez" },
  "nutricionista": { "id_usuario": 3, "nombre": "Lic. Elena Torres" },
  "menu":  { "id_menu": 1, "nombre_menu": "Hipocalórico - Semana 1" },
  "dieta": { "id_dieta": 1, "nombre_dieta": "Hipocalórica" } }
```

**`POST /valoraciones`**

```json
{ "id_menu_asignado": 12, "puntuacion": 78, "observaciones": "Buena adherencia." }
// Respuesta 201: Valoracion (tipo "ordinaria"; nutricionista = usuario actual)
```

`puntuacion` es un entero entre 1 y 100 (`422 DATOS_INVALIDOS` si no). `observaciones` es opcional: si va vacía o con solo espacios se guarda como `null`. Otros errores: `NO_ENCONTRADO` (la asignación) y `NUTRICIONISTA_NO_AUTORIZADO` (el nutricionista no atiende la dieta del menú). Las valoraciones de tipo `revalorizacion` no se crean aquí: nacen al atender una solicitud de revalorización (6.9).

### 6.9 Solicitudes

| Método y ruta | Rol | Descripción | Servicio actual |
|---|---|---|---|
| `POST /solicitudes/revalorizacion` | P | El paciente pide una revalorización al nutricionista que elija | `SolicitarRevalorizacion` |
| `POST /solicitudes/nutricionista` | N | Un nutricionista pide a otro (o al jefe) que cree un menú o un alimento | pantalla «Solicitudes» |
| `GET /solicitudes?tipo=&estado=&recibidas=` | todos | Solicitudes del usuario actual (enviadas y recibidas); el administrador puede ver todas. Más recientes primero; con `recibidas=true`, solo las dirigidas al usuario actual | pantalla «Solicitudes» |
| `POST /solicitudes/{id}/atender` | N (destinatario) | Atiende una solicitud | — |

La solicitud para crear la cuenta de un paciente no es una ruta aparte: es `POST /pacientes` (6.2).

**`POST /solicitudes/revalorizacion`**

```json
{ "id_destinatario": 3, "descripcion": "No estoy de acuerdo con la valoración de mi menú del 5 de octubre." }
// Respuesta 201: Solicitud
```

El destinatario debe ser un nutricionista o el jefe (`422`, `campos.id_destinatario`). `descripcion` es obligatoria (no puede ir en blanco) y tiene hasta 2000 caracteres. La solicitud **no indica qué asignación** se revalora: el paciente explica el caso en la descripción y el nutricionista elige la asignación al atenderla. Un paciente no puede tener dos solicitudes de revalorización pendientes al mismo nutricionista (`409 REVALORIZACION_DUPLICADA`).

**`POST /solicitudes/nutricionista`**

```json
{ "id_destinatario": 2, "tipo": "menu", "descripcion": "Necesito un menú proteico." }   // tipo: menu | alimento
// Respuesta 201: Solicitud
```

El destinatario debe ser un nutricionista o el jefe y no puede ser el propio remitente (`422`, `campos.id_destinatario`). `descripcion` es obligatoria y tiene hasta 2000 caracteres.

**`POST /solicitudes/{id}/atender`**

- Si es de nutricionista: sin cuerpo; pasa a `atendida`.
- Si es de revalorización: el nutricionista destinatario indica la asignación del paciente que revalora y la puntuación; se crea la valoración (tipo `revalorizacion`), y la solicitud pasa a `atendida` y queda vinculada a ella.

```json
// Petición (revalorización)
{ "id_menu_asignado": 12, "puntuacion": 82, "observaciones": "Revalorización manual: mejora clara." }   // observaciones, opcional
// Respuesta 200: { "solicitud": Solicitud, "valoracion": Valoracion }   // "valoracion" es null si la solicitud era de nutricionista
```

La asignación debe ser del paciente que pidió la revalorización y de una dieta que atienda el nutricionista; para elegirla, este usa `GET /pacientes/{id}/asignaciones` (6.7). Errores, en el orden en que se comprueban: `NO_ENCONTRADO`, `SIN_PERMISO` (no es el destinatario), `SOLICITUD_YA_ATENDIDA`, `DATOS_INVALIDOS` (faltan `id_menu_asignado` o `puntuacion`, o la asignación no existe o no es de ese paciente; `campos` dice cuál) y `NUTRICIONISTA_NO_AUTORIZADO`. Si falla algo, la solicitud sigue pendiente.

**`Solicitud`**

```json
{ "id_solicitud": 1, "tipo": "revalorizacion",      // revalorizacion | nutricionista
  "subtipo": null,                                   // menu | alimento, solo en tipo nutricionista
  "remitente": { "id_usuario": 6, "nombre": "Ana Pérez" },
  "destinatario": { "id_usuario": 3, "nombre": "Lic. Elena Torres" },
  "fecha_solicitud": "2026-10-14T09:00:00", "estado": "pendiente",   // pendiente | atendida
  "descripcion": "No estoy de acuerdo con la valoración.",
  "id_valoracion": null }                            // se rellena al atender una revalorización
```

---

## 7. Reportes

Los seis reportes son `GET`, de solo lectura, para N, J y A (un paciente recibe `403 SIN_PERMISO`). Devuelven datos para tablas y gráficos; el PDF y el ordenamiento los resuelve el frontend. «Menús finales» son los menús en estado `aprobado`. Una consulta con un id que no existe responde `404 NO_ENCONTRADO`; si falta un parámetro obligatorio, `422 DATOS_INVALIDOS` con el nombre del parámetro en `campos`; una dieta sin datos devuelve listas vacías.

Los porcentajes y promedios van redondeados a un decimal (`58.3`). Una tasa o un promedio que no se puede calcular (por ejemplo, la aceptación de un menú sin consumos) es `null`, no `0`. Las calorías y los macronutrientes salen de las fichas (MongoDB): un alimento sin ficha no aporta calorías y las cifras que dependen de ella salen `null` si no hay datos.

Los selectores se llenan con `GET /dietas?estado=guardado` (dietas) y `GET /nutricionistas` (el revisor es el usuario con `rol: "jefe"`).

| # | Demanda | Ruta |
|---|---|---|
| 1 | Menús automáticos de una dieta | `GET /reportes/menus-automaticos?id_dieta=` |
| 2 | Alimentos más utilizados de una dieta | `GET /reportes/alimentos-mas-utilizados?id_dieta=&limite=&nivel_calorico=&id_grupo=` |
| 3 | Menús validados por un revisor | `GET /reportes/menus-validados?id_revisor=` |
| 4 | Desempeño de los pacientes ante un menú | `GET /reportes/desempeno-menu?id_menu=&id_paciente=` |
| 5 | Comparación de menús entre dietas | `GET /reportes/comparacion-dietas?ids_dieta=1,2,3&tolerancia=` |
| 6 | Correlación calórica, rechazos y revalorizaciones | `GET /reportes/correlacion-calorica?id_dieta=&min_consumos=` |

Son obligatorios `id_dieta` (reportes 1 y 2), `id_revisor`, `id_menu` e `ids_dieta`; los demás parámetros son opcionales.

**Reporte 1** (`getGeneratedMenusByDiet`): menús de origen `automatico` de la dieta, en cualquier estado, del más reciente al más antiguo, con su creador, su fecha de creación y los parámetros usados.

```json
[ { "id_menu": 1, "nombre_menu": "Hipocalórico - Semana 1", "estado": "aprobado",
    "creador": { "id_usuario": 3, "nombre": "Lic. Elena Torres" },
    "fecha_creacion": "2026-09-14T09:00:00",
    "parametros": { "cantidad_total_alimentos": 8,
                    "proporciones": [ { "tipo_preparacion": "entrante", "proporcion": 25 } ],
                    "grupos_requeridos": [ { "id_grupo_nutricional": 2, "nombre_grupo": "Verduras y hortalizas" } ] } } ]
```

**Reporte 2** (`getMostUsedFoodsByDiet`): cuántos menús finales de la dieta contienen cada alimento, de mayor a menor (a igual cifra, por nombre). `limite` (por defecto 10, entre 1 y 100) acota la lista; `nivel_calorico` (`bajo`, `medio` o `alto`) e `id_grupo` filtran.

```json
[ { "id_alimento": 12, "nombre_alimento": "Vegetales salteados", "nivel_calorico": "bajo",
    "grupo": { "id_grupo_nutricional": 2, "nombre_grupo": "Verduras y hortalizas" },
    "veces_en_menus": 3 } ]
```

**Reporte 3** (`getMenusValidatedByReviewer`): revisiones resolutivas (`aprobado` o `rechazado`) que hizo el revisor, de la más reciente a la más antigua. `id_revisor` debe ser un nutricionista (el jefe lo es). Un menú rechazado y luego aprobado aparece dos veces, una por revisión.

```json
[ { "id_menu": 4, "nombre_menu": "Diabética - Plan base",
    "dieta": { "id_dieta": 2, "nombre_dieta": "Diabética" },
    "num_revision": 2, "fecha_revision": "2026-09-17T11:00:00", "resultado": "aprobado",
    "observaciones": "Corregido: se añadió fruta y yogur." } ]
```

**Reporte 4**: desempeño nutricional ante un menú. La **tasa de aceptación** es `consumos aceptados / total de consumos × 100`. Se agrupa por nivel calórico (solo los niveles que tiene el menú) y se desglosa por alimento (todos los del menú, por nombre, aunque no se hayan consumido). Con `id_paciente`, solo cuentan los consumos de ese paciente; si no, los de todos.

```json
{ "id_menu": 1, "nombre_menu": "Hipocalórico - Semana 1", "id_paciente": null,
  "consumos": 120, "tasa_aceptacion": 73.3,
  "por_nivel_calorico": [
    { "nivel_calorico": "bajo",  "consumos": 80, "aceptados": 64, "rechazados": 16, "tasa_aceptacion": 80.0 },
    { "nivel_calorico": "medio", "consumos": 40, "aceptados": 24, "rechazados": 16, "tasa_aceptacion": 60.0 } ],
  "por_alimento": [ { "id_alimento": 5, "nombre_alimento": "Pechuga de pollo a la plancha",
                      "nivel_calorico": "bajo", "calorias_totales": 165.0,   // null si no tiene ficha
                      "consumos": 10, "aceptados": 9, "tasa_aceptacion": 90.0 } ] }
```

**Reporte 5**: compara los menús finales de las dietas indicadas (`ids_dieta`, ids separados por comas; el orden de la respuesta es el pedido y los repetidos se ignoran). Para cada dieta:

- `menus_analizados`: cuántos menús finales tiene.
- `distribucion_por_grupo` y `distribucion_por_nivel`: cantidad de alimentos por grupo nutricional y por nivel calórico, contando una vez cada aparición en un menú.
- `kcal_promedio_por_menu`: promedio del aporte calórico de sus menús (suma de `calorias_totales` de las fichas), contando solo los menús cuyos alimentos tienen todos ficha; `null` si no hay ninguno.
- `macronutrientes_pct`: distribución porcentual real de las calorías entre proteínas, carbohidratos y grasas (4, 4 y 9 kcal por gramo), con los alimentos que tienen macronutrientes en su ficha; `null` si no hay ninguno.
- `ide`: **Índice de Desviación de Equilibrio**, la media de las diferencias absolutas, en puntos porcentuales, entre la proporción real de cada tipo de preparación y la proporción de los parámetros guardados con el menú; se promedia entre los menús automáticos de la dieta (los manuales no guardan parámetros). `null` si no hay menús automáticos.
- `cumple_equilibrio`: `true` si `ide` es menor o igual que `tolerancia` (por defecto, 5 puntos; entre 0 y 100) y cada menú automático contiene alimentos de todos sus grupos requeridos; `null` si `ide` es `null`.

```json
[ { "id_dieta": 1, "nombre_dieta": "Hipocalórica", "menus_analizados": 3,
    "distribucion_por_grupo": [ { "grupo": "Verduras y hortalizas", "alimentos": 6 } ],
    "distribucion_por_nivel": [ { "nivel_calorico": "bajo", "alimentos": 12 } ],
    "kcal_promedio_por_menu": 1850.0,
    "macronutrientes_pct": { "proteinas": 22.4, "carbohidratos": 48.1, "grasas": 29.5 },
    "ide": 3.2, "cumple_equilibrio": true } ]
```

**Reporte 6**: correlación entre el nivel calórico de los menús y su resultado nutricional, alimentos más rechazados y pacientes que pidieron una revalorización. Sin `id_dieta` analiza todas las dietas; con `id_dieta`, solo esa. `min_consumos` (por defecto 1) es el mínimo de consumos que debe tener un alimento para entrar en `top_rechazados`.

- `por_dieta`: una entrada por dieta, aunque no tenga datos. `coeficiente` es el de Pearson (de −1 a 1) entre el **nivel calórico medio** de cada menú final (bajo = 1, medio = 2, alto = 3, promediado entre sus alimentos) y su **puntuación promedio** de valoraciones; solo entran los menús con al menos una valoración (`puntos`), y `coeficiente` es `null` con menos de 2 menús o si no hay variación. `por_nivel_calorico` agrupa esos menús según su nivel medio redondeado (bajo, medio o alto) y da la valoración promedio de cada grupo.
- `top_rechazados`: hasta 10 alimentos con mayor tasa de rechazo (`rechazos / consumos × 100`), con su creador. Con `id_dieta` solo cuentan los consumos de menús de esa dieta; sin ella cuentan todos, y `dieta` es aquella donde el alimento se rechaza más. A igual tasa, primero el que tiene más rechazos y luego por nombre.
- `revalorizaciones`: pacientes que han solicitado alguna revalorización (pendiente o atendida) y están inscritos en alguna dieta (con `id_dieta`, en esa), con las dietas que se tienen en cuenta. Cada uno se compara con la media del resto de pacientes de su misma sala (cada compañero cuenta una vez; solo entran los que tienen datos en esas dietas) en dos medidas: `aceptacion`, la tasa de aceptación de sus consumos, y `valoracion`, la puntuación promedio de sus valoraciones. `diferencia` es paciente − sala y `pacientes_sala`, cuántos compañeros entraron en la media.

```json
{ "id_dieta": null,
  "por_dieta": [ { "id_dieta": 1, "nombre_dieta": "Hipocalórica", "menus": 3, "valoraciones": 9,
                   "coeficiente": -0.62,
                   "puntos": [ { "id_menu": 1, "nivel_calorico_medio": 1.4, "puntuacion_promedio": 81.5, "valoraciones": 4 } ],
                   "por_nivel_calorico": [ { "nivel_calorico": "bajo", "menus": 2, "valoraciones": 6, "valoracion_promedio": 80.2 } ] } ],
  "top_rechazados": [ { "id_alimento": 16, "nombre_alimento": "Flan", "nivel_calorico": "alto",
                        "creador": { "id_usuario": 5, "nombre": "Lic. Sofía Valdés" },
                        "dieta": { "id_dieta": 4, "nombre_dieta": "Proteica" },
                        "consumos": 12, "rechazos": 8, "tasa_rechazo": 66.7 } ],
  "revalorizaciones": [ { "id_paciente": 6, "nombre": "Ana Pérez", "sala": "Sala A",
                          "dietas": [ { "id_dieta": 1, "nombre_dieta": "Hipocalórica" } ],
                          "aceptacion": { "paciente": 48.0, "sala": 71.4, "diferencia": -23.4, "pacientes_sala": 3 },
                          "valoracion": { "paciente": 62.5, "sala": 74.0, "diferencia": -11.5, "pacientes_sala": 3 } } ] }
```

---

## 8. Caché (Redis)

El enunciado exige respuestas prácticamente inmediatas, incluso con mucha concurrencia, para dos consultas repetidas. Se sirven desde Redis con el esquema *cache-aside*: se consulta la caché; si no está, se calcula en la base de datos y se guarda.

| Consulta | Clave | Caduca | Se invalida cuando |
|---|---|---|---|
| `GET /dietas/{id}/disponibilidad-calorica` | `dieta:{id}:disponibilidad_calorica` | 15 min | un menú de la dieta pasa a `aprobado` (`POST /menus/{id}/revision`), o, en un alimento de sus menús aprobados, se guarda su ficha (`PUT /alimentos/{id}/ficha`) o se edita el alimento (`PUT /alimentos/{id}`: su nivel calórico cuenta en `alimentos_por_nivel`) |
| `GET /pacientes/{id}/valoraciones?recientes=true` (sin `id_dieta`) | `paciente:{id}:valoraciones_recientes` | 5 min | se crea una valoración del paciente (`POST /valoraciones` o al atender una revalorización) |

Un menú aprobado no se puede editar ni eliminar, y un alimento que está en un menú aprobado no se puede eliminar, así que solo tres cambios alteran la disponibilidad calórica: aprobar un menú, guardar la ficha de un alimento y editar un alimento. Rechazar un menú no invalida nada.

Reglas comunes:

- **Redis caído.** Si Redis no responde (o lo guardado no se puede leer), la API calcula el resultado en la base de datos y lo devuelve igual (más lento, pero correcto). Cada operación con Redis tiene un máximo de 0,5 s, para que una caída no deje colgada a la API. Una invalidación que falla nunca hace fallar la operación que la provoca.
- **Mismo formato.** Las respuestas tienen el mismo formato con o sin caché; la disponibilidad calórica incluye `desde_cache`. Las valoraciones recientes con `id_dieta` no pasan por la caché.
- **Avalancha.** La disponibilidad calórica cruza PostgreSQL con MongoDB. Cuando su clave se invalida y llegan muchas peticiones a la vez, solo una la calcula (con un candado `lock:{clave}` en Redis, de 15 s como máximo) y las demás esperan su resultado (hasta 5 s; pasado ese tiempo calculan por su cuenta).
- **MongoDB caído.** Si MongoDB no responde al calcular la disponibilidad, se responde `503 FICHAS_NO_DISPONIBLES` y no se guarda nada: unas cifras a medias se servirían durante 15 minutos.
- **Límite conocido.** Un cambio en las fichas hecho directamente en MongoDB, sin pasar por la API, no invalida la caché: se corrige al caducar (15 min).

---

## 9. Matriz de pantallas

Qué rutas usa cada pantalla del frontend, para repartir y comprobar el trabajo.

| Pantalla (ruta del frontend) | Endpoints |
|---|---|
| `/login` | `POST /auth/login` |
| `/paciente` (inicio) | `GET /pacientes/{id}/dietas`, `…/asignaciones`, `…/valoraciones?recientes=true` |
| `/paciente/consumo` | `GET /asignaciones/{id}`, `POST /asignaciones/{id}/consumos`, `GET /pacientes/{id}/consumos` |
| `/paciente/revaloracion` | `GET /nutricionistas`, `POST /solicitudes/revalorizacion` |
| `/paciente/valoraciones` | `GET /pacientes/{id}/valoraciones` |
| `/nutricionista/alimentos`, `/alimentos/nuevo`, `/alimentos/:id` | `GET/POST/PUT/DELETE /alimentos`, `GET /grupos` |
| `/nutricionista/ficha-nutricional` | `GET/PUT /alimentos/{id}/ficha` |
| `/nutricionista/menus`, `/menus/:id` | `GET /menus`, `GET /menus/{id}`, `PUT/DELETE /menus/{id}` |
| `/nutricionista/menus/nuevo` | `POST /menus/automatico`, `POST /menus/manual`, `POST /menus/{id}/enviar-revision` |
| `/nutricionista/dietas/:id` | `GET /dietas/{id}`, `GET /menus?id_dieta=`, `GET /dietas/{id}/disponibilidad-calorica` |
| Asignar menú | `GET /dietas/{id}/pacientes`, `POST /asignaciones` |
| `/nutricionista/pacientes` (registro) | `POST /pacientes` |
| `/nutricionista/valoraciones` | `GET/POST /valoraciones` |
| `/nutricionista/solicitudes` | `GET /solicitudes`, `POST /solicitudes/nutricionista`, `GET /pacientes/{id}/asignaciones` (para elegir la asignación al atender una revalorización), `POST /solicitudes/{id}/atender` |
| `/jefe` (inicio) | `GET /menus?estado=pendiente`, `POST /menus/{id}/revision` |
| `/jefe/dietas`, `/dietas/nueva` | `GET/POST/PUT/DELETE /dietas`, `PUT /dietas/{id}/nutricionistas` |
| `/jefe/grupos`, `/grupos/:id`, `/grupos/nuevo` | `GET/POST/PUT/DELETE /grupos` |
| `/admin/usuarios` | `GET/POST/PUT/DELETE /usuarios`, `POST /pacientes`, `POST /pacientes/{id}/activar` |
| `/admin/solicitudes` | `GET /solicitudes` |
| `/reportes/*` | `GET /reportes/*`, `GET /dietas?estado=guardado`, `GET /nutricionistas`; los reportes son de solo lectura y también están disponibles para el administrador |

---

## 10. Reglas de integridad y dónde se validan

Las reglas del informe de diseño se validan **en la capa de servicios de la API** (no se usan triggers). La base de datos añade claves, únicos y comprobaciones básicas. Cada regla tiene su prueba automática.

| Regla | Dónde | Error |
|---|---|---|
| Existe un único jefe; el jefe tiene los permisos del nutricionista | seed + API (no hay ruta para crear jefes) | — |
| Correo único; si falta, se genera `{rol}{id}@menus.local` | base (único) + API | `EMAIL_EN_USO` |
| Contraseña obligatoria salvo en pacientes pendientes | API | `DATOS_INVALIDOS` |
| Solo el administrador activa pacientes; un pendiente no inicia sesión, no se inscribe ni recibe menús | API | `CUENTA_PENDIENTE`, `PACIENTE_PENDIENTE` |
| Nombre de alimento único en el banco | base (único) + API | `ALIMENTO_DUPLICADO` |
| Cada alimento pertenece exactamente a un grupo | base (clave foránea) | `DATOS_INVALIDOS` |
| Un plato compuesto tiene al menos un alimento simple, con cantidad mayor que cero | base (`CHECK`) + API | `DATOS_INVALIDOS` |
| Un alimento solo lo edita y elimina su creador, y no se elimina si está en uso | API + base (clave foránea) | `SIN_PERMISO`, `ALIMENTO_EN_USO` |
| La ficha tiene el contenido mínimo y su alimento existe; se elimina con él | API | `DATOS_INVALIDOS`, `FICHA_SIN_ALIMENTO` |
| Un grupo solo se edita y elimina sin alimentos | API | `GRUPO_CON_ALIMENTOS` |
| Las restricciones y grupos de una dieta solo cambian si no tiene menús | API | `DIETA_CON_MENUS` |
| Un nutricionista solo genera menús, asigna menús y valora de dietas que atiende | API | `SIN_PERMISO`, `NUTRICIONISTA_NO_AUTORIZADO` |
| Todo menú cumple las restricciones de su dieta | API | `RESTRICCION_DIETA_VIOLADA` |
| Menús automáticos: proporciones suman 100, cada una entre 0 y 100, total mayor que 0; los manuales los crea solo el jefe | base (`CHECK`) + API | `DATOS_INVALIDOS`, `SIN_PERMISO` |
| Solo se elimina un menú en borrador, con sus parámetros y composición | API + base (cascada) | `MENU_NO_BORRADOR` |
| Las revisiones se numeran desde 1, solo sobre menús pendientes; un menú rechazado corregido vuelve a pendiente | API + base (clave) | `MENU_NO_PENDIENTE`, `MENU_NO_EDITABLE` |
| Solo se asignan menús aprobados a pacientes activos inscritos en la dieta | API | `MENU_NO_APROBADO`, `PACIENTE_NO_INSCRITO`, `PACIENTE_PENDIENTE` |
| Un menú no se asigna dos veces al mismo paciente en la misma fecha | base (único) + API | `ASIGNACION_DUPLICADA` |
| El alimento de un consumo pertenece al menú asignado y su fecha no es anterior a la asignación | API | `ALIMENTO_NO_EN_MENU`, `DATOS_INVALIDOS` |
| Un consumo no se repite (misma asignación, alimento, fecha y hora) | base (único) + API | `CONSUMO_DUPLICADO` |
| La puntuación de una valoración es un entero entre 1 y 100 | base (`CHECK`) + API | `DATOS_INVALIDOS` |
| Una revalorización nace de una solicitud pendiente del paciente al nutricionista destinatario, sobre una asignación de ese paciente y de una dieta que el nutricionista atiende; la solicitud pasa a atendida | API | `REVALORIZACION_DUPLICADA`, `SOLICITUD_YA_ATENDIDA`, `SIN_PERMISO`, `NUTRICIONISTA_NO_AUTORIZADO`, `DATOS_INVALIDOS` |

Donde dos peticiones simultáneas podrían saltarse una comprobación (por ejemplo, editar una dieta mientras otro nutricionista crea un menú), el servicio bloquea la fila con `SELECT … FOR UPDATE` dentro de la transacción.

---

## 11. Control de cambios

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1 | 2026-11-04 | Primer borrador a partir de `develop`, el esquema PostgreSQL y el enunciado |
| 0.2 | 2026-11-24 | Menús ajustados a `feature/backend-menus-crud` |
| 1.0 | 2026-12-07 | Versión final. Se cierran todas las decisiones abiertas. Se alinea con el informe de diseño: activación de cuentas solo por el administrador (`POST /pacientes/{id}/activar`; se elimina la activación pública), gestión de cuentas (`PUT` y `DELETE /usuarios/{id}`), ficha con contenido mínimo, cantidad en los ingredientes de un plato, borrado de alimentos solo por su creador, menú rechazado corregido que vuelve a `pendiente` y menús manuales con las restricciones de la dieta. Reportes 4, 5 y 6 ajustados a las demandas RI-04, RI-05 y RI-06. Se añaden `DELETE` de grupos y dietas con sus errores, `GET /dietas/{id}/pacientes`, `cantidad_menus` y la definición de disponibilidad calórica |
| 1.1 | 2026-12-07 | Se ajusta a lo implementado en menús, asignaciones, consumos, valoraciones, solicitudes y reportes. **Cambios que afectan al frontend:** (1) `POST /solicitudes/revalorizacion` ya no recibe `id_menu_asignado`: el nutricionista elige la asignación al atender, y `POST /solicitudes/{id}/atender` exige entonces `id_menu_asignado` y `puntuacion` en una revalorización; (2) el reporte 6 cambia de forma: `por_dieta` (con el coeficiente de Pearson de cada dieta), `top_rechazados` y `revalorizaciones` (`aceptacion` y `valoracion` frente a la sala); `id_dieta` pasa a ser opcional y se añade `min_consumos`; (3) los reportes 1, 3 y 4 añaden campos (`estado`; `dieta`; `id_paciente`, `consumos`, `tasa_aceptacion` y `aceptados`) y una tasa sin consumos es `null`. **Otros:** código `CONSUMO_DUPLICADO`; `NUTRICIONISTA_NO_AUTORIZADO` también al valorar y al atender una revalorización; `GET /pacientes/{id}/consumos` incluye `id_menu_asignado`; las valoraciones listadas incluyen `paciente`; `PUT /menus/{id}` conserva los grupos requeridos si no se envían y trata una lista vacía como todos los de la dieta; el administrador no accede a los datos clínicos de los pacientes (asignaciones, consumos y valoraciones) |
| 1.2 | 2026-12-09 | Caché. `GET /dietas/{id}/disponibilidad-calorica` añade `alimentos_por_nivel` (los tres niveles calóricos con los alimentos distintos de los menús aprobados), fija cómo se tratan los menús y alimentos sin calorías y qué es `calculado_en`, y responde `503 FICHAS_NO_DISPONIBLES` (código nuevo) si MongoDB no responde. Sección 8: claves, caducidades e invalidaciones al día, protección contra avalanchas (candado en Redis), tiempo máximo de Redis y límite conocido. **Frontend:** solo se añade `alimentos_por_nivel` y el código `503`; no se elimina ni se renombra nada |
| 1.3 | 2026-12-15 | `GET /solicitudes` permite al administrador consultar todas las solicitudes; `recibidas=true` conserva el filtro de solicitudes dirigidas al usuario actual |
| 1.4 | 2026-12-15 | El administrador puede consultar todos los menús (`GET /menus`, con o sin `id_dieta`, y `GET /menus/{id}`) y todas las dietas guardadas con `autorizadas=true`. No se amplía su acceso a las rutas de asignaciones, consumos ni valoraciones individuales |
| 1.5 | 2026-12-15 | Se corrigen las solicitudes de revalorización del seed y se repara el estado de solicitudes pendientes que ya tienen una valoración enlazada |
| 1.6 | 2026-12-16 | Se valida el contenido mínimo de la ficha nutricional y se limita el inicio de sesión tras cinco intentos fallidos por identificador e IP; se documentan `LIMITE_LOGIN` y el comportamiento cuando Redis no responde |

Todo cambio en rutas, campos o códigos de error se anota aquí y se avisa al otro equipo antes de integrarlo.
