# Movi-Caracas — Dossier técnico para el estudio de hardware y prototipo

> **Propósito.** Este documento reúne en un solo lugar la problemática, las funcionalidades clave, todo el hardware descrito en los documentos del proyecto y las funciones importantes de la aplicación. Sirve como base para un estudio independiente de componentes y para diseñar un **prototipo comprimido** (más pequeño y barato que el equipamiento de escala).
>
> El **Anexo A** propone soluciones de conectividad y envío de datos aplicables al proyecto. El **Anexo B** propone una lista de materiales (BOM) para el prototipo.

**Proyecto:** Movi-Caracas · Plataforma Integral de Movilidad Urbana
**Institución:** Universidad Nacional de las Ciencias Dr. Humberto Fernández-Morán · Ingeniería en Inteligencia Artificial
**Fecha de compilación:** noviembre de 2026

### Leyenda de origen de los datos

| Marca | Significado |
|---|---|
| **[Doc]** | Dato tomado de los documentos del proyecto (Fases I–V, dossier, presupuestos, cámaras 3D, arquitectura, modelo de negocio). |
| **[Estimado]** | Cifra del proyecto que todavía es supuesto o dato de fabricante; el piloto debe medirla. |
| **[Propuesta]** | Recomendación técnica nueva, agregada en este documento para el prototipo. Los precios son referenciales y deben verificarse con proveedores. |

---

## Índice

1. [Resumen ejecutivo](#1-resumen-ejecutivo)
2. [Problemática](#2-problemática)
3. [Funcionalidades clave de la plataforma](#3-funcionalidades-clave-de-la-plataforma)
4. [Hardware detallado](#4-hardware-detallado)
5. [Funcionalidades importantes de la aplicación](#5-funcionalidades-importantes-de-la-aplicación)
6. [Arquitectura de datos, conectividad y seguridad (según documentos)](#6-arquitectura-de-datos-conectividad-y-seguridad-según-documentos)
7. [Inconsistencias entre documentos a resolver](#7-inconsistencias-entre-documentos-a-resolver)
- [Anexo A — Soluciones de conectividad y envío de datos](#anexo-a--soluciones-de-conectividad-y-envío-de-datos)
- [Anexo B — Propuesta de prototipo comprimido (BOM)](#anexo-b--propuesta-de-prototipo-comprimido-bom)
- [Anexo C — Plan de pruebas del prototipo](#anexo-c--plan-de-pruebas-del-prototipo)
- [Anexo D — Fuentes](#anexo-d--fuentes)

---

## 1. Resumen ejecutivo

Movi-Caracas digitaliza el transporte público superficial de la Gran Caracas (5 municipios: Libertador, Chacao, Baruta, Sucre y El Hatillo) con **tres piezas conectadas** [Doc]:

| Pieza | Qué hace |
|---|---|
| **App del pasajero (PWA)** | Ruteo sin conexión, ocupación de la unidad en vivo, billetera en bolívares, QR dinámico de pago, guía por voz, SOS y reportes. |
| **Kit a bordo** | Validador QR/NFC que funciona **sin internet**, conteo automático de pasajeros (cámara 3D en la puerta delantera), geolocalización y sincronización por lotes. |
| **Nube (SaaS)** | Conciliación, cálculo de subsidios, liquidación al transportista, analítica y repositorio GTFS de rutas. |

**Principios rectores** [Doc]:

- **Offline-First.** Ninguna función crítica depende de tener conexión en el momento de uso: ruteo, QR y validación.
- **Edge antes que nube.** Todo lo que se pueda calcular en el teléfono o en el validador no se calcula en el servidor.
- **0 % de recargo al pasajero.** La línea paga una comisión técnica de **1,5–3 %** sobre lo liquidado.
- **Regla de oro.** El pasajero nunca paga más que la tarifa oficial, y el chofer nunca asume solo el costo del beneficio social.

---

## 2. Problemática

### 2.1 El "triple colapso" del sistema [Doc]

| Falla | Descripción |
|---|---|
| **Asimetría de información** | El usuario no conoce rutas exactas, frecuencias, aforo ni tarifas en tiempo real. El **88 % de las rutas superficiales no aparece en Google Maps** y no existe un GTFS oficial. |
| **Fricción de pago** | Dependencia del efectivo fraccionado (sin vuelto) y lentitud del Pago Móvil en la puerta: **15–45 s por pasajero**. |
| **Opacidad operativa** | Las líneas operan sin telemetría ni conteo de aforo, sin trazabilidad ni conciliación financiera automatizada. |

### 2.2 Demanda vs. oferta [Doc]

| Indicador | Magnitud |
|---|---|
| Población objetivo | 4,85–5,2 M residentes + 350–500 mil visitantes por semana |
| Viajes diarios | 6,5–7,2 M (78 % en transporte público) |
| Pico simultáneo de diseño del servidor | 1,5 M pasajeros (05:30–08:30 y 16:30–19:30) |
| Flota requerida | 12.000–15.000 unidades |
| Flota activa real | 6.200–7.500 unidades (**déficit de alrededor del 50 %**) |
| Antigüedad | El 85 % de la flota supera los 20 años; entre 20 % y 28 % de bajas diarias por fallas |
| Organización | 5 bloques gremiales, más de 35 líneas troncales y más de 320 rutas |
| Alcance del proyecto | **96 rutas** digitalizadas |

**Catastro de las 96 rutas (Fase III)** [Doc]:

- Flota teórica de 3.500–4.200 unidades, de las que solo circulan **1.500–1.750 (40–45 %)**.
- Alrededor del 30 % está en mantenimiento y entre 25 % y 30 % está paralizada.
- **Oferta total diaria** = F_a × C_u × V_d = 1.500 × 42 × (6–8) = **378.000–504.000 plazas al día**, frente a 5 M de habitantes.

**Metro de Caracas** [Doc]:

- Perdió más del 50 % de su capacidad histórica.
- El intervalo de diseño de la L1 es de 90–120 s, pero en hora pico real es de 3,5–7 min.
- Esto volcó a millones de usuarios a la superficie.

### 2.3 Fricción operativa por municipio (Fase IV) [Doc]

| Municipio | Fricción dominante | Cifras |
|---|---|---|
| **Libertador** | Ciclos y terminales piratas | Ciclo según Gaceta de 45–60 min, que en hora pico real llega a **90–145 min**; más del 40 % de las unidades altera sus terminales autorizados |
| **Chacao** | Velocidad comercial | Velocidad teórica de 25 km/h, que en hora pico baja a **7–11 km/h** en la Av. Francisco de Miranda (embarque fuera de bahía, carga y delivery) |
| **Baruta / El Hatillo** | Topografía y flota | Pendientes de 12–15 %; **–35 %** de flota disponible por desgaste; 50 % de incumplimiento de frecuencias en horas valle; esperas de hasta 40 min |
| **Sucre (Petare)** | Informalidad y cobro | El **60 %** de los viajes termina en puntos informales; se pierden **3,5–5 min por unidad en parada** por el cobro en efectivo, con efecto dominó |

**Horario:**

- Servicio nominal de 05:30 a 21:00, con contracción de la flota después de las 19:30.
- Picos de 06:30–08:30 y 17:00–19:30, cuando la demanda llega a **superar en 300 % la oferta activa**.

**Efecto dominó del cobro manual:** sin efectivo ni vuelto, el chofer cobra mientras conduce. La parada se alarga, el carril colapsa y las unidades de atrás se retrasan. Cada unidad pierde **2–3 vueltas por jornada**.

### 2.4 Conflicto del beneficio social (Punto 4) [Doc]

La normativa otorga beneficios a tres grupos:

- **Estudiantes:** 50 % de descuento.
- **Adultos mayores:** pasaje gratuito.
- **Personas con discapacidad:** pasaje gratuito.

Sin embargo, el costo recae sobre el chofer. Eso tiene tres consecuencias:

1. El chofer pierde ingreso por cada viaje gratuito o con descuento.
2. Aparecen rechazos, evasión de paradas y malos tratos al abordar.
3. El Estado no sabe cuántos viajes sociales se hicieron ni cuánto debe compensar.

**Economía real del conductor (caso base, Encava de 32 puestos, 6 vueltas, alrededor de 290 pasajeros a Bs 230)** [Doc]:

| Concepto | USD por día |
|---|---|
| Ingreso bruto | ~75,00 |
| Dueño de la unidad ("avance", 45 %) | –33,75 |
| Colector y listines (18 %) | –13,50 |
| Reserva de insumos (cauchos de $140–180 y aceite de $95) | –11,00 |
| **Le queda al chofer (12 h de trabajo)** | **15–18** |

> Si suben 10 exonerados por vuelta sin compensación, el chofer pierde **la mitad de su sustento**.

### 2.5 Fragmentación regulatoria (Fase V, Módulo 5.1) [Doc]

La regulación de cada unidad está repartida entre **MPPT, INTT** (CPS y placas), **FONTUR / Sistema Patria** (combustible subsidiado) y las **Alcaldías** (concesiones de parada y ruta), y estos entes no cruzan datos. Eso genera tres problemas:

- Unidades "piratas".
- Desvío de gasoil a unidades inactivas.
- Alcabalas de 20 minutos revisando carpetas físicas.

Además, más del 65 % de las unidades las manejan choferes alquilados ("avances").

### 2.6 La pregunta del proyecto [Doc]

> ¿Cómo garantizar que estudiantes, adultos mayores y personas con discapacidad se movilicen con sus beneficios legales, sin que el costo recaiga exclusivamente sobre el chofer ni se traduzca en un recargo para el usuario general?
>
> **Respuesta:** convertir cada viaje social en un **dato verificable, auditable y compensable**.

---

## 3. Funcionalidades clave de la plataforma

### 3.1 Los cuatro módulos de la Fase V [Doc]

| Módulo | Nombre | Función |
|---|---|---|
| **5.1** | CORE-IDENTIDAD | Cédula Digital Vehicular (QR + NFC) y semáforo legal de documentos |
| **5.2** | GEO-ENGINE | Mapeo "Calle Viva", geocercas, asistente de voz, protección social y SOS |
| **5.3** | TELEMETRÍA-IA | Control de flota desde teléfonos existentes, anti-picoteo y "Cero Rebote" |
| **5.4** | MOVI-PAY + AFORO | Cobro en 0,8 s sin conexión, reparto automático y conteo de pasajeros |

Los cuatro alimentan una **capa analítica unificada** para operadores, líneas y autoridades. El stack previsto es Python, FastAPI, PostgreSQL/PostGIS, OpenStreetMap y Redis. En el dossier aparecen además Supabase (Postgres) y Cloudflare (R2 y funciones serverless).

### 3.2 Módulo 5.1 · Identidad vehicular [Doc]

**Cédula Digital Vehicular (ID_MoviCaracas).** Es un adhesivo de alta seguridad en el parabrisas con **QR encriptado y chip NFC pasivo**. Vincula cuatro capas:

1. **Regulatoria:** CPS del INTT, placa, póliza RCV, solvencia municipal y Gaceta de la ruta.
2. **Operadores:** dueño y chofer de turno, con licencia de 4.° o 5.° grado y certificado médico. El chofer inicia su jornada a las 05:00 con **PIN o biometría ligera**.
3. **Tipología física:** chasis, aforo y cupos prioritarios (ver §4.9).
4. **Índice de suelo (Is):** factor de desgaste según la pendiente. Plano <6° = 1,0x; subida media 6°–14° = 1,35x; cerro extremo 15°–26° = 1,75x (el gasoil sube un 40 %).

**Semáforo legal:**

- **Verde:** vigente.
- **Amarillo:** vence en menos de 30 días.
- **Rojo:** inhabilitada. **Un validador de una unidad en rojo rechaza sus transacciones** (interruptor central).

**Motor de reglas (Fase I)** [Doc]:

| Regla | Condición | Acción |
|---|---|---|
| R1 Tarifa | Nueva tarifa en Gaceta | Se actualiza por tipo de ruta y municipio |
| R2 Permisos | Falta un permiso, la póliza o la revisión | La unidad no puede cobrar en digital |
| R3 Política social | El usuario tiene un descuento legal | Se aplica la tarifa diferenciada |
| R4 Territorio | Una ordenanza cambia rutas o paradas | Se actualizan el mapa y las rutas |
| R5 Trazabilidad | Se deroga una norma | Se guarda el histórico y deja de aplicarse |
| R6 Antifraude | El cobro supera la tarifa oficial | Alerta y bloqueo preventivo |

### 3.3 Módulo 5.2 · Mapeo y protección [Doc]

- **Calle Viva.** Variante de A* sobre OpenStreetMap + PostGIS, sin costo de licencias. Calcula el costo de cada tramo así:
  `W(i,j) = α·Tiempo real + β·Costo en Bs + γ·Riesgo horario − δ·Flujo peatonal + θ·Pendiente`
- **Mapeo dual.** Superpone la ruta legal de la Gaceta con las paradas reales "de costumbre".
- **Ruteo multimodal con tarifa exacta.** Metro/Metrobús Bs 160 + camioneta Bs 230 (Bs 276 de noche o en feriado).
- **RAPTOR.** El ruteo se ejecuta en el caché del teléfono del pasajero, con costo de servidor de $0.
- **Asistente de voz con IA.** Usa referencias caraqueñas ("bájate frente a la panadería…") y guía por audífono o vibración, para no sacar el teléfono en la calle.
- **Geocercas escolares.** Radio de 200 m en horario de entrada y salida (06:30–07:45 y 12:00–13:45). Máximo de 20 km/h y parada mínima de 15 s. Avisa al representante cuando el estudiante escanea su QR.
- **Corredor de salud.** Conexión prioritaria a las emergencias de los hospitales principales y a la red de CDI y farmacias 24 h.
- **Protocolo SOS "Código Rojo".**
  - Suspende la ruta comercial sin sanción.
  - Traza en 1 s la ruta al hospital más cercano.
  - Emite un "Corredor Verde" a los buses que van 1 km adelante.
  - Activa una guía de primeros auxilios por voz **sin conexión**.

### 3.4 Módulo 5.3 · Telemetría [Doc]

- **Fuente primaria.** El teléfono Android del conductor envía GPS, velocidad y rumbo **cada 10 s** por **MQTT/JSON**, con **menos de 12 MB al mes**.
- **Fuente secundaria (crowdsourcing pasivo).** Si el chofer apaga el GPS, un algoritmo **DBSCAN** detecta el movimiento conjunto de 3 o más teléfonos a bordo.
- **Anti-picoteo.** Verifica que la unidad toque los polígonos terminales. Una vuelta en U sin reporte descuenta puntos de combustible.
- **"Cero Rebote" social.** Cuando un pasajero prioritario pide parada se crea un nodo prioritario. Si la unidad pasa a **más de 25 km/h** con cupo disponible, se registra una infracción. El sistema avisa por voz en cabina 200 m antes.
- **Mapeo de huecos.** El acelerómetro (eje Z) detecta alcantarillas sin tapa y vías dañadas.
- **Hardware que se busca evitar.** Las cajas GPS dedicadas cuestan $90–150 por unidad, casi $1 M para toda la flota.

### 3.5 Módulo 5.4 · Movi-Pay y aforo [Doc]

- **Recarga.** Pago Móvil C2P/C2B (redes Suiche 7B / Conexus), con internet.
- **Cobro sin conexión.** QR dinámico firmado o NFC. Validación en **0,8 s** [Estimado], aun en túneles o con la red saturada.
- **Carnet físico "Pase Digno".** Tarjeta plastificada con QR para adultos mayores sin smartphone.
- **Señales del validador:**

| Perfil | Tarifa (Gaceta, nov. 2026) | Señal |
|---|---|---|
| General | Bs 230 (Metro/BRT Bs 160) | 1 pitido, LED verde |
| Estudiante (con carnet) | Bs 115 (Metro/BRT Bs 80) | 2 pitidos, LED azul |
| Adulto mayor (F ≥55, M ≥60), embarazada o discapacidad (CONAPDIS) | Bs 0 | Tono "dorado" |

- **Compensación social.** Cada exonerado suma puntos canjeables por gasoil (FONTUR), trimestres municipales o repuestos.
- **Split Payment.** Al cerrar el turno, el dinero se reparte automáticamente entre dueño, chofer y línea.
- **Contra el doble gasto.** Token de un solo uso, tope de monto sin conexión y lista local de tokens usados.

### 3.6 Modelo de negocio y sostenibilidad (resumen) [Doc]

**Fuentes de ingreso:**

| Fuente | Mecanismo |
|---|---|
| Comisión técnica | 2–3 % (en algunos documentos, 1,5–3 %) del monto digital liquidado; financia servidores, soporte y seguridad |
| Subsidio público (B2G) | El Estado o la Alcaldía compensa el diferencial de los viajes sociales con datos auditables |
| Publicidad nativa | Comercios locales dentro de la app |
| Alianzas institucionales | Universidades y empresas financian viajes |
| Economías de escala | El costo por usuario baja de alrededor de $0,27 al mes (100 usuarios) a $0,046 (10.000 usuarios) |

**Gamificación de choferes:**

| Acción | Puntos |
|---|---|
| Confirmar parada | +5 |
| Actualizar horario | +10 |
| Reportar desvío o vía bloqueada | +15 |
| Validar todos los viajes del día | +20 |
| Completar el mapeo semanal | +25 |
| 30 días sin inconsistencias | +50 |

| Nivel | Puntos | Beneficio |
|---|---|---|
| Bronce | 100 | Prioridad en la liquidación |
| Plata | 250 | Descuento en la comisión |
| Oro | 500 | Bono de gasoil |
| Diamante | 1.000 | Bono mayor y convenios |

---

## 4. Hardware detallado

> Esta sección reúne **todo** lo que los documentos dicen sobre hardware. Las recomendaciones nuevas para el prototipo están en los Anexos A y B.

### 4.1 Arquitectura física a bordo (versión vigente)

Decisiones de diseño tomadas durante el proyecto [Doc]:

- El **pesaje dinámico (WIM) se reemplaza por cámaras 3D** cenitales.
- **Solo la puerta principal (delantera) lleva NFC y cámara 3D.** Equipar las dos puertas duplicaría el costo. Las bajadas por la puerta trasera se **estiman** (GPS + matriz de rotación por parada + reconciliación al llegar al terminal).

```
                       ┌──────────────────────────── TECHO (>2,10 m) ────────────────────────────┐
                       │  [Cámara 3D ToF/estéreo]  ← solo sobre la PUERTA DELANTERA               │
                       │   cuenta IN/OUT, procesa adentro, no envía rostros                       │
                       └───────────────┬──────────────────────────────────────────────────────────┘
                                       │ conteos (eventos IN/OUT)
  PUERTA DELANTERA                     ▼
  ┌─────────────────┐      ┌───────────────────────────────┐        ┌──────────────────────────┐
  │ Validador QR/NFC│◄────►│  KIT A BORDO (Edge)           │◄──────►│ Teléfono/consola chofer  │
  │ pantalla+buzzer │      │  · verifica token (<0,8–1 s)  │        │ (app conductor: alertas, │
  │ LED verde/azul/ │      │  · SQLite cifrada (lotes)     │        │  parada prioritaria, SOS)│
  │ dorado          │      │  · GPS/GNSS + reloj           │        └──────────────────────────┘
  └─────────────────┘      │  · módem 4G (Batch Sync)      │
                           │  · sin privilegios de edición │──── 4G (cuando hay cobertura)
  PUERTA TRASERA           └───────────────────────────────┘──── Wi-Fi del terminal (pernocta, OTA)
  (sin equipo: bajadas estimadas)          │
                                           └── Alimentación 12/24 V del bus
```

### 4.2 Validador a bordo [Doc]

**Forma física:** pendiente de decidir entre un "teléfono Android robusto" o un "módulo dedicado" [Doc, decisión abierta]. En la Fase V, el teléfono del colector o del chofer actúa como validador ("telemetría cero-hardware").

**Requisitos funcionales del validador:**

| ID | Requisito |
|---|---|
| V-01 | Leer QR y, cuando aplique, NFC; validar el token **sin internet** |
| V-02 | Descontar el saldo localmente y confirmar con señal visible y sonora al chofer |
| V-03 | Guardar un lote de transacciones y sincronizarlo con la nube al llegar a una zona con 4G |
| V-04 | Lista local de tokens usados y límite de monto acumulado sin conexión por usuario (doble gasto) |
| V-05 | Registrar fecha, hora, unidad, línea, chofer, turno y perfil de tarifa en cada validación |
| V-06 | Reintentar la sincronización y **no perder lotes ante cortes de energía** |
| V-07 | Modo de contingencia con efectivo: registrar cobros manuales para conciliarlos |

**Requisitos técnicos** [Doc]:

- **Tiempo de proceso:** menos de 1 s (dossier) y menos de 0,8 s (Fase V y arquitectura) [Estimado; medir de punta a punta].
- **Token:** JWT firmado con **Ed25519** (documento de arquitectura) o RSA/ECDSA (Fase V). Rota cada **30 s**. El validador lo autentica con la **clave pública**, sin consultar la nube.
- **Almacenamiento:** base **SQLite cifrada** con transacciones, conteos y telemetría.
- **Sincronización:** **Batch Sync / Lazy Sync** por 4G o por **Wi-Fi al llegar a la estación terminal**.
- **Seguridad física:** el software corre **sin privilegios de edición** para los conductores, que no pueden alterar contadores ni cobros.
- **Vandalismo:** el validador queda expuesto, por lo que hace falta un plan de reposición y seguro.
- **Pantallas del validador:** espera; resultado (aceptado, vencido, saldo insuficiente, duplicado); total del turno; estado de sincronización.
- **Actualizaciones:** firmware **OTA** durante la pernocta en terminales (Fase 2 del plan de madurez).

**Estados de una transacción:**
`generada → validada_offline → sincronizada → conciliada → liquidada`. Los estados de excepción son `duplicada`, `rechazada` y `en_disputa`.

### 4.3 Medios de identificación y pago [Doc]

| Medio | Tecnología | Uso |
|---|---|---|
| QR dinámico en la app | Token firmado, vigencia de 30 s | Pasajero con smartphone (funciona sin datos gracias al caché IndexedDB / Service Worker) |
| NFC del teléfono | HCE en Android (NFC no está en todos los teléfonos de gama baja) | Pasajero con teléfono NFC |
| Tarjeta NFC / "Pase Digno" | Carnet físico con QR (y NFC en la demo) | Adultos mayores sin smartphone |
| Cédula Digital Vehicular | Adhesivo con QR encriptado + NFC pasivo | Identificar la unidad en alcabalas y en el punto de control de línea |

### 4.4 Conteo de pasajeros (aforo)

#### 4.4.1 Matriz comparativa de tecnologías [Doc]

| Tecnología | CapEx por bus o puerta | Precisión (hora pico) | Vandalismo | Veredicto en los documentos |
|---|---|---|---|---|
| Nivel 1 · Conteo transaccional (cada QR resta 1 puesto; bajadas por GPS y estadística) | $0 | 85 % | n/a | MVP inmediato |
| Nivel 2 · Visión con IA (cámara o teléfono reciclado sobre la puerta con **YOLOv8-Nano**) | $25–35 | 94 % | Media | Opción de bajo costo |
| Nivel 3 · Sensores ToF / barreras ópticas en escalones, por **BLE** al teléfono del chofer | $65 | 98 %+ | Media | Opción de bajo costo |
| Barreras infrarrojas clásicas | $130–230 | 50–60 % | Baja | Descartado |
| Alfombrillas de presión | $180–350 | ~50 % | Media | Descartado |
| Pesaje dinámico (WIM) bajo la suspensión | $330–570 | 85–92 % (por carga) | Alta | **Reemplazado** |
| **Cámara 3D cenital (ToF / estéreo)** | $535–875 importada (por puerta) | **96–99,5 %** | Alta (techo) | **Estándar elegido** |

> Todas las precisiones son de fabricante o de literatura [Estimado]. El piloto debe contrastarlas con conteo manual.

#### 4.4.2 Cámara 3D con IA integrada (APC) [Doc]

**Cómo funciona:**

- **Montaje:** cenital, en el techo, justo encima del marco de la puerta, apuntando hacia abajo, a **más de 2,10 m** de altura (antivandálico).
- **Sensor:** lentes estereoscópicos (binoculares) o **ToF (Time-of-Flight)**.
- **Principio:** emite pulsos infrarrojos (NIR) invisibles y mide la distancia a la cabeza y los hombros, con lo que arma un **mapa topográfico de profundidad**.
- **Detección vectorial:** rastrea a cada persona y registra la dirección **IN** (sube) u **OUT** (baja).

**Por qué se eligió:**

- **Hora pico:** separa cabezas por altura aunque dos o tres personas suban apretadas.
- **Sin falsos positivos:** distingue personas de coches de bebé, maletas, bolsos o perros. Puede **filtrar por altura** para omitir a los niños que no pagan.
- **Luz:** 100 % de eficacia de noche, a pleno sol y en túneles gracias al emisor NIR.
- **Privacidad:** no graba ni transmite caras; procesa todo dentro del sensor y envía solo conteos.

**Costo e importación (por puerta):**

| Concepto | Bajo | Alto |
|---|---|---|
| Sensor / cámara 3D (FOB) | $350 | $550 |
| Flete y seguro (CIF) | $40 | $60 |
| **Subtotal CIF** | **$390** | **$610** |
| Tributos y aranceles (~22–27 % sobre CIF) | $95 | $165 |
| Agente aduanal y manejo | $50 | $100 |
| **Puesto en Venezuela (landed cost)** | **$535** | **$875** |

**Desglose de la nacionalización:**

- Arancel ad-valorem de 5–10 %.
- Tasa aduanera del 1 %.
- IVA de importación del 16 % sobre CIF + arancel.
- Gastos aduanales de $150–350 por embarque.
- Capítulos arancelarios 85 o 90.

**Otras referencias de costo:**

- Comprar a un integrador local cuesta $800–1.400 por puerta.
- **Módulo concentrador / MDVR** (opcional): **$150–300 por bus**. Soporta 1–4 cámaras 3D e incluye **4G/GPS**.

**Fabricantes de referencia:** Streamax, Iris-GmbH, Hikvision y OEM especializados.

**Modelos de compra:**

- **B2B:** llave en mano para flotas privadas.
- **B2G:** licitaciones de sistemas masivos.
- **SaaS:** suscripción de $30–50 al mes por vehículo.

**Lógica del conteo en la demo (relevante para el firmware)** [Doc, demo]:

- La cámara solo cuenta en la **puerta delantera**: IN exacto y OUT por esa puerta.
- Las bajadas por la puerta trasera se estiman con una incertidumbre ±N que se **reinicia en cada terminal**, donde la unidad queda vacía.
- La ocupación se calcula como `ocupación = sentados + de pie = Σ IN − Σ OUT (delantera) − OUT_estimado (trasera)`.
- **Semáforo de ocupación:** verde <60 %, ámbar 60–88 %, rojo >88 %.

### 4.5 Geolocalización y telemetría [Doc]

Los documentos plantean tres opciones:

| Opción | Hardware | Costo | Datos |
|---|---|---|---|
| A · "Cero-hardware" (Fase V) | Teléfono Android del chofer | $0 adicional | GPS cada 10 s por MQTT/JSON, menos de 12 MB al mes |
| B · Tag GPS/IoT (dossier) | Módulo GPS + 4G/LTE con **SIM M2M**; con o sin giroscopio para aceleraciones bruscas | **$15–35 por unidad** + **$1–3 al mes** de datos | Posición al servidor, cálculo de ETA a cada parada |
| C · Rastreador comercial (presupuesto) | **SinoTrack** | **$1.870 de capital inicial** (100 unidades) + **~$270 al mes** | Plataforma propia del fabricante |
| (Integrado) MDVR | Concentrador de cámaras con 4G/GPS | $150–300 por bus | Conteos + posición |

**Funciones derivadas del GPS y de los sensores del teléfono:**

- ETA a la parada.
- Anti-picoteo por geocercas terminales.
- "Cero Rebote" (velocidad >25 km/h con cupo).
- Geocercas escolares (20 km/h).
- Mapa de huecos (acelerómetro Z).
- Estado en terminal: dentro de la geocerca, presencia confirmada y disponible para abordar.

### 4.6 Botón SOS y alertas [Doc]

- El SOS se activa desde la **app del pasajero** (mantener presionado 1,5 s en la demo, con modo silencioso) y desde la **consola del conductor**.
- **Lógica de "válvula de red" (Blueprint):**
  - Con conexión, la alerta se transmite.
  - Sin conexión, se encola en un **búfer local con timestamp original** y se sincroniza al recuperar la red.
  - La guía de primeros auxilios funciona offline.
- **Payload de los reportes colaborativos (JSON/MQTT):** `id_unico (UUID), tipo_incidente, timestamp, coordenadas (lat/long), fuente (usuario/unidad), estado_validacion`.

### 4.7 Presupuestos de hardware [Doc]

**Sistema de pago (validador instalado), por unidad y para 100 unidades:**

| Rubro | Unitario (USD) | 100 unidades (USD) |
|---|---|---|
| Hardware (FOB China) | 300,00 | 30.000,00 |
| Flete internacional y seguro | 25,00 | 2.500,00 |
| Gastos aduanales e impuestos (arancel + SENIAT + IVA) | 115,30 | 11.530,00 |
| Accesorios de instalación (soportes + conectores) | 45,00 | 4.500,00 |
| Mano de obra e instalación a bordo | 35,00 | 3.500,00 |
| **Total** | **520,30** | **52.030,00** |

**Equipamiento completo de 100 buses:**

| Componente | Costo |
|---|---|
| Sistema de pago (validador) | $52.030 |
| Cámaras 3D (una por bus, puerta delantera) | $53.500–87.500 |
| Geolocalización (SinoTrack, capital inicial) | $1.870 |
| **Total CapEx** | **$107.400–141.400** |
| OpEx: geolocalización | ~$270 al mes |
| OpEx: nube metropolitana | $350–600 al mes |

**Otros escenarios del dossier:**

- **Escala con WIM** (versión anterior): CapEx de $88.380 (~$884 por bus) y OpEx de $4.150 al mes.
- **Piloto MVP** (Plaza Venezuela – Chacaíto, ~1.000 usuarios):
  - CapEx de **$1.780** (validadores iniciales, Supabase Pro y Cloudflare R2).
  - OpEx de **$95 al mes**.
  - Capital solicitado de **$2.065** (incluye 3 meses de reserva).
  - Aporte estudiantil: 985 horas.

**Recuperación de la inversión (100 buses, $88.380)** [Estimado]:

| Transacciones al día | Comisión 2 % | Comisión 3 % |
|---|---|---|
| 40 mil | 48 meses | 18 meses |
| 50 mil | 26 meses | 12,4 meses |
| 60 mil | 18 meses | 9,5 meses |

### 4.8 Requisitos no funcionales de hardware [Doc + Propuesta]

| Requisito | Detalle |
|---|---|
| Operación offline | Validación, QR y ruteo sin conexión [Doc] |
| Persistencia | No perder lotes ante cortes de energía (V-06) [Doc] |
| Antivandalismo | Cámara a más de 2,10 m; validador con plan de reposición [Doc] |
| Compatibilidad | Teléfonos Android de gama baja y media; NFC no garantizado [Doc] |
| Escalabilidad | De 1.000 a 10.000 usuarios sin rediseñar [Doc] |
| Instalación | **Solo en unidades activas**: la flota paralizada no se equipa [Doc] |
| Alimentación | Bus de 12 V (minibús) o 24 V (Yutong); picos y caídas al arrancar; protección ante "load dump" [Propuesta] |
| Ambiente | Vibración, calor en cabina (>50 °C con el bus detenido al sol), polvo y humedad: carcasa IP54 o superior [Propuesta] |
| Reloj | Hora confiable sin red (los tokens de 30 s dependen de ella): GNSS + RTC con batería [Propuesta] |

### 4.9 Tipología de unidades (determina el montaje y el aforo) [Doc]

| Tipo | Unidad | Sentados | Capacidad | Cupo prioritario | Terreno |
|---|---|---|---|---|---|
| A | Minibús estándar: **Encava ENT-610** / Blue Bird | 28–32 | 42–45 | 4 asientos + 5 sociales | Arterias, pendiente <12° |
| B | Microbús corto: Iveco Daily / Coaster / NPR | 18–24 | 25–28 | 2–3 asientos | 12°–18°, calles angostas |
| C | Rústico de cerro: Land Cruiser chasis largo | 10–12 | 12 (nadie de pie) | 1–2 compensados | 18°–26° (Macarao, La Vega) |
| D | Autobús masivo: **Yutong ZK6118 / ZK6126**, Metrobús | 35–45 | 75–80 | 6–8 asientos | Plano y autopistas (<8°) |
| — | Articulado Bus Caracas (BRT) | hasta 60 | 120–160 | — | Corredor BRT |

**Configuración de la demo:**

- **Encava:** 42 plazas (32 sentados + 10 de pie), 4 preferenciales.
- **Yutong:** 70 plazas, 6 preferenciales.

---

## 5. Funcionalidades importantes de la aplicación

### 5.1 App del pasajero (PWA)

| Función | Detalle |
|---|---|
| Registro y perfiles | General, estudiante (carnet), adulto mayor (por edad, con tarjeta NFC) y discapacidad (CONAPDIS); carga de documentos |
| Ruteo multimodal | RAPTOR local (bus + Metro + caminata), tarifa exacta, ETA según tráfico |
| Ocupación en vivo | Semáforo por unidad y alerta de asientos preferenciales libres u ocupados según el perfil |
| Billetera | Saldo en Bs, recarga por Pago Móvil C2B y referencia en USD (tasa BCV) |
| Pago | QR firmado de 30 s con cuenta regresiva, NFC y comprobante |
| Viaje en vivo | Ubicación del pasajero dentro del bus, próximas paradas por nombre, "pedir parada" y "me bajo en…" |
| Parada prioritaria | Adulto mayor o persona con discapacidad solicita parada; al conductor le parpadea un aviso (Cumplir u Omitir, y omitir es infracción del INTT) |
| Asistente de voz "Habla y viaja" | Reconocimiento de voz es-VE y respuesta hablada (TTS) |
| Metro | Líneas L1–L5 simuladas según su horario (05:30–23:00, intervalos por línea, horas pico) |
| Eventos y tráfico | Mapa de trancas, incendios, protestas, eventos programados (estadio, festivales) y vías afectadas; modo vehículo particular |
| Reportes colaborativos | Accidente, tráfico, vía cerrada, incendio, unidad averiada y otros; confirmación cruzada por otros usuarios y choferes |
| Clima | Pronóstico diario lineal (no por parada) con avisos de lluvia |
| Terminales | Nuevo Circo, El Silencio, Propatria, La Bandera, Antímano, Plaza Venezuela, Chacaíto, Petare, La California y El Hatillo, con sus salidas |
| SOS | Mantener presionado, modo silencioso, pasos guiados y llamada al 911 |

### 5.2 App o consola del conductor (Kit a bordo)

| Función | Detalle |
|---|---|
| Conteo 3D | Vista de profundidad, IN/OUT por la puerta delantera, ocupación y matriz de capacidad por perfil |
| Validador | Resultado en menos de 1 s con señal sonora y visual por perfil |
| Lote (Batch Sync) | Transacciones pendientes, sincronizar y comisión del 2 % |
| Ruta | Franja de paradas, próxima parada y solicitudes de parada |
| Tráfico | Estado de la vía, demora acumulada, incidentes adelante y botones de reporte |
| Prioridad social | Aviso de parada prioritaria y conciliación social (recaudo real, aporte social exonerado, cuota de combustible FONTUR/MPPT) |
| SOS | Aviso al conductor y protocolo |

### 5.3 Panel B2B (líneas) y consola de administración [Doc]

- **Liquidación diaria:** total, comisión de 1,5–3 %, neto y conversión a USD a la tasa BCV.
- **Conciliación por chofer y turno**, con estado de la flota (activa, inactiva o en mantenimiento).
- **Reportes** de abordajes por franja y unidad, exportables a hoja de cálculo o PDF.
- **Administración:**
  - Líneas, rutas, paradas y horarios.
  - Tarifas por Gaceta con historial.
  - Comisiones.
  - **Monitoreo de sincronización de validadores y alertas de lotes pendientes.**
  - Soporte al usuario.

---

## 6. Arquitectura de datos, conectividad y seguridad (según documentos)

### 6.1 Conectividad: Offline-First y Edge [Doc]

1. **PWA:** tiques y saldos en IndexedDB y Service Workers. El QR se muestra y valida sin datos.
2. **Kit a bordo:** valida el token de forma autónoma en menos de 0,8 s y guarda todo en SQLite cifrada.
3. **Sincronización diferida:** lotes cifrados cuando hay cobertura 4G o **Wi-Fi en el terminal**.
4. **Nube:** recibe los lotes, detecta duplicados, concilia, calcula subsidios y liquida.

### 6.2 Seguridad [Doc]

- **Datos públicos:** rutas, paradas, itinerarios y ETA, en el estándar **GTFS**.
- **Datos privados:** pagos, perfiles e historial, con **AES-256 en reposo** y **TLS 1.3 en tránsito**. La analítica usa datos anonimizados y agregados.
- **Antifraude por capa:**
  - **Pasajero:** QR de 30 s y lista de tokens consumidos.
  - **Kit:** sin privilegios de edición.
  - **Nube:** Rate Limiting, WAF y RBAC contra DDoS.

### 6.3 Plan de madurez [Doc]

| Fase | Tiempo | Objetivo |
|---|---|---|
| 1 · Piloto y estabilización | Meses 1–3 | Medir latencias, fallas de lectura QR/NFC y resistencia del hardware; calibrar el antifraude |
| 2 · Escalabilidad | Meses 4–12 | CI/CD, **OTA del firmware del Kit durante la pernocta** y sincronización con FONTUR/MPPT |
| 3 · Autosostenibilidad | Largo plazo | Comisión de 2–3 % destinada al fondo de infraestructura (servidores, soporte 24/7 y reemplazo preventivo del hardware) |

**Cronograma del piloto (24 semanas):**

| Semanas | Etapa |
|---|---|
| 1–2 | Fundaciones |
| 3–10 | Cartografía GIS |
| 3–12 | Desarrollo central |
| 13–18 | Integración (Pago Móvil + Batch Sync) |
| 19–24 | Piloto oficial Plaza Venezuela – Chacaíto (~1.000 usuarios) |

---

## 7. Inconsistencias entre documentos a resolver

| Tema | Variantes encontradas | Sugerencia |
|---|---|---|
| Sensor de aforo | WIM (dossier y especificación) vs. cámara 3D (decisión posterior) | Cámara 3D solo en la puerta delantera es lo vigente; actualizar el dossier |
| Firma del token | JWT **Ed25519** (arquitectura) vs. RSA/ECDSA (Fase V) | **Ed25519**: firma de 64 B, verificación rápida en microcontroladores y QR más pequeño |
| Tiempo de validación | <1 s (dossier) vs. 0,8 s (Fase V y arquitectura) | Usar 0,8 s como meta de proceso y medir el abordaje completo aparte |
| Comisión | 1,5–3 % vs. 2–3 % | Unificar el rango |
| Tarifa del ejemplo social | Bs 200 (Punto 4) vs. Bs 230 (Gaceta vigente) | Aclarar que Bs 200 es un ejemplo didáctico |
| Validador | Teléfono del colector (Fase V) vs. validador dedicado de $300 FOB (presupuesto) | Decidir con el prototipo (ver Anexo B) |
| Geolocalización | Teléfono del chofer vs. tag de $15–35 vs. SinoTrack vs. MDVR | El prototipo puede integrarla en el mismo kit (GNSS + módem) |

---

# Anexo A — Soluciones de conectividad y envío de datos

> Todo este anexo es **[Propuesta]**. Los precios son referenciales y conviene verificarlos con proveedores. Las bandas y la disponibilidad de red deben confirmarse con Conatel y los operadores.

## A.1 Contexto de red en Caracas

- **Operadores móviles:** Movistar, Digitel y Movilnet.
  - En la subasta de enero de 2025, **Movistar** obtuvo espectro en 2,5 GHz para reforzar su 4G y **Digitel** obtuvo 3,5 GHz para 5G.
  - Movilnet y Cantv recibieron bloques en una subasta posterior.
- **Bandas LTE reportadas** (fuente no oficial, a verificar):

| Operador | Bandas LTE |
|---|---|
| Movistar | B2 (1900), B4 (1700/2100), B5 (850), B7 (2600) |
| Digitel | B3 (1800), B8 (900) |
| Movilnet | B2, B4, B5 |

  **Consecuencia para el hardware:** el módem debe cubrir al menos **B2/B3/B4/B5/B7/B8** (por ejemplo, variantes "LATAM" de los módulos LTE Cat-1) y **no** las variantes europeas.
- **LTE-M / NB-IoT:** no se encontró confirmación de redes comerciales en Venezuela. **No se debe diseñar contando con ellas**; conviene usar LTE Cat-1 o Cat-4 normal y verificar en el mapa de despliegues IoT de la GSMA.
- **Realidad operativa:**
  - Saturación en horas pico.
  - Zonas sin señal: túneles, Cota 905, partes de El Hatillo y Petare.
  - Cortes de energía en las radiobases.

  Esto confirma que el diseño **Offline-First + store-and-forward** es obligatorio, no opcional.

## A.2 Mapa de enlaces del sistema

```
 [Pasajero] --QR óptico / NFC (sin red)--> [Validador] --UART/USB/BLE--> [Kit Edge] <--RS-485/Ethernet/UART-- [Cámara 3D]
                                                                         |
                       LTE Cat-1 dual-SIM (Movistar + Digitel) ----------+---- Wi-Fi del terminal (lotes grandes, OTA)
                                                                         |
                                     MQTT sobre TLS / HTTPS por lotes    v
                                                                   [Nube: broker MQTT + API + Postgres/PostGIS]
                                                                         |
                                                          HTTPS / WebSocket / SSE
                                                                         v
                                                          [PWA pasajero]  [Panel B2B]  [Consola admin]
```

## A.3 Enlace pasajero ↔ validador (sin internet)

| Opción | Cómo | Ventajas | Cuidados |
|---|---|---|---|
| **QR dinámico** (base) | Escáner 2D o cámara del validador lee un token Ed25519 compacto (CBOR + Base45, como los certificados COVID de la UE) | Funciona en cualquier teléfono, aun sin NFC | Contraste en pantallas rotas o con brillo bajo; escáner con iluminación propia |
| **NFC HCE** (teléfono Android) | El teléfono emula una tarjeta ISO 14443-4 y el validador envía un APDU | Más rápido que el QR; no hay que mostrar la pantalla | Android con NFC; iPhone limita HCE |
| **Tarjeta "Pase Digno"** | **MIFARE DESFire EV2/EV3** (cifrado AES, ~$1–2) o **NTAG 424 DNA** (mensaje SUN autenticado, ~$0,5–1,5) | Para adultos mayores sin smartphone; difícil de clonar | **No usar NTAG213 ni MIFARE Classic** para dinero (se clonan) |
| BLE (opcional) | El teléfono anuncia un token por BLE y el validador lo recibe a 1–2 m | Abordaje "manos libres" | Riesgo de leer a la persona equivocada; mejor solo para alertas y "pedir parada" |

**Token offline recomendado (≈ 100–130 bytes antes de codificar):**

```
{ v:1, wid:<id billetera>, ctr:<contador creciente>, prof:<perfil>, exp:<unix+30s>,
  lim:<saldo autorizado offline>, kid:<id de clave> }  + firma Ed25519 (64 B)
```

- El validador verifica la firma con la **clave pública** precargada, comprueba `exp` con su reloj y rechaza `ctr` repetidos (lista local).
- El parámetro `lim` impone el tope offline (V-04).

## A.4 Enlaces dentro del bus

| Enlace | Opción recomendada | Alternativas |
|---|---|---|
| Cámara 3D → Kit | **Ethernet** (si la cámara es comercial o un MDVR) o **RS-485 / Modbus RTU** (cable largo y robusto en un bus ruidoso) | UART/USB si la cámara es casera junto al Kit; BLE solo en el prototipo |
| Validador → Kit | **Mismo equipo** (integrado) o USB/UART | BLE si el validador es un teléfono |
| Kit → teléfono o consola del chofer | **BLE** o Wi-Fi local (punto de acceso del Kit) | USB |
| Tiempo y posición | GNSS dentro del Kit (salida PPS para el reloj) | GPS del teléfono del chofer |

## A.5 Enlace bus ↔ nube

| Tecnología | Uso en Movi-Caracas | Costo módulo (ref.) | Comentario |
|---|---|---|---|
| **LTE Cat-1 / Cat-1bis** | **Recomendado**: telemetría, lotes y alertas | $15–35 (SIMCom A7670**SA**, Quectel EG915U-LA o equivalentes LATAM) | Suficiente ancho de banda (~10 Mbps de bajada); bajo consumo; mejor precio que Cat-4 |
| LTE Cat-4 | Solo si se transmite video (MDVR) | $30–60 | No hace falta: la cámara 3D envía solo conteos |
| 2G/GPRS como respaldo | Últimos recursos: SOS y posición | Incluido en muchos módulos | Verificar que el operador mantiene 2G |
| **Wi-Fi en terminales** | **Lotes grandes, OTA de firmware y mapas** durante la pernocta | Router + AP exterior: $80–200 por terminal | Ya está previsto en los documentos; WPA2-Enterprise o VPN WireGuard |
| SMS (por el módem) | **Respaldo del SOS** cuando no hay datos | $0 extra | Con la red saturada los SMS suelen pasar; enviar un mensaje corto firmado con id, lat, lon y hora |
| LoRa / LoRaWAN (opcional) | Red privada de respaldo para posición y SOS, independiente de los operadores | Nodo $10–20; gateway $150–400 en puntos altos y terminales | Muy poco ancho de banda; confirmar el plan de frecuencias regional con Conatel |
| Satelital | No recomendado por unidad (costo) | — | Solo para un centro de control de contingencia |

**Recomendación clave: dual-SIM / multi-operador.** El módem debe aceptar **dos SIM (Movistar + Digitel)** o una **SIM IoT multi-operador**, con conmutación automática si la red principal está saturada. Es la medida más barata para mejorar la disponibilidad.

## A.6 Protocolos de envío de datos

| Flujo | Protocolo | Por qué |
|---|---|---|
| Posición, estado, conteos y alertas | **MQTT 3.1.1/5 sobre TLS** (QoS 1, sesión persistente, *Last Will* = "unidad desconectada") | Ligero; ya está previsto en la Fase V; tolera cortes |
| Lotes de transacciones | **HTTPS POST por lotes** (JSON comprimido o CBOR) con **clave de idempotencia** | Confirmación explícita por lote y fácil auditoría |
| Firmware y mapas | HTTPS con descarga reanudable (Range) + firma del paquete | Solo por Wi-Fi del terminal |
| Datos a la PWA | HTTPS + WebSocket/SSE para el vivo; GTFS-Realtime para terceros | Integración con apps externas |

**Diseño "store-and-forward" (bandeja de salida):**

1. Todo evento se escribe primero en **SQLite (modo WAL)** con `uuid`, `seq` creciente por dispositivo, `ts` y `prioridad`.
2. Un proceso envía en orden de prioridad: **SOS > transacciones > conteos > telemetría**.
3. La nube responde con un **ACK** que trae el último `seq` recibido, y el Kit marca como enviados esos eventos.
4. Los reintentos usan **backoff exponencial con variación aleatoria** (jitter).
5. La nube es **idempotente**: ignora `uuid` repetidos, lo que resuelve los reenvíos tras un corte.
6. Las posiciones se **agregan**: si hay cola, se envía 1 de cada N puntos y se conservan los demás para la auditoría.

**Presupuesto de datos por unidad (estimado):**

| Flujo | Cálculo | Por mes |
|---|---|---|
| GPS cada 10 s, 12 h al día | 4.320 puntos/día × ~30 B en binario (CBOR), agrupados de 6 en 6 en cada mensaje MQTT (~250 B con cabeceras) | **~5–9 MB** |
| Transacciones | ~300 al día × ~180 B (con firma) | ~2 MB |
| Conteos de la cámara | ~40 paradas × 6 vueltas × ~60 B | ~0,5 MB |
| Latido, alertas y TLS | Sesión persistente, latido de 60 s | ~2–4 MB |
| **Total** | | **~10–15 MB al mes** |

> Coincide con la meta de menos de 12 MB al mes de la Fase V **si se usan formato binario y envío agrupado**. Con JSON plano, un mensaje por punto y reconexiones TLS frecuentes, el consumo puede pasar de 50 MB. Un plan M2M de 50–100 MB al mes da margen.

## A.7 Seguridad del enlace y del dispositivo

- **Autenticación mutua (mTLS):** cada Kit tiene su propio certificado X.509 y la nube rechaza dispositivos no registrados.
- **Elemento seguro** (ATECC608B, NXP SE050 o similar, ~$1–5): guarda la clave privada del dispositivo para que no se pueda extraer si roban el Kit.
- **Claves de validación:**
  - El Kit guarda solo **claves públicas** Ed25519 (identificadas por `kid`), con rotación periódica.
  - La **lista de revocación** (billeteras bloqueadas o teléfonos robados) se sincroniza en cada lote.
- **Reloj confiable:** hora GNSS + **RTC con batería** (DS3231, ±2 ppm). Sin hora correcta, los tokens de 30 s fallan.
- **Firmware firmado** y arranque verificado; la OTA solo acepta paquetes firmados.
- **Cifrado en reposo:** SQLCipher o cifrado del volumen, con la clave en el elemento seguro.

## A.8 Alimentación eléctrica del Kit

- **Entrada:** 12 V (Encava) o 24 V (Yutong). Usar un convertidor DC-DC automotriz de 9–36 V a 5 V/3 A con protección contra transitorios (load dump, ISO 7637-2), inversión de polaridad y fusible.
- **Señal de encendido (ignición):** detectar el apagado del motor para cerrar las escrituras con orden.
- **Respaldo:** supercondensador o mini UPS con batería 18650 para **30–60 s de autonomía**. Alcanza para terminar de escribir en SQLite y enviar un último latido (V-06).
- **Consumo estimado:** Kit ESP32 + LTE de ~1–3 W; Kit Raspberry Pi + cámara de ~5–10 W.

## A.9 Comparativa rápida y recomendación

| Criterio | Teléfono Android (cero-hardware) | Kit dedicado DIY | Comercial (MDVR + APC + validador) |
|---|---|---|---|
| Costo por bus | $120–250 | $150–350 | $1.000–1.500+ |
| Robustez | Media | Media-alta (con carcasa) | Alta |
| Control del firmware | Alto (app propia) | **Total** | Bajo (cerrado) |
| Conteo 3D | No (solo transaccional) | Sí (ToF / estéreo económico) | Sí (96–99,5 %) |
| Conectividad | LTE del teléfono | LTE Cat-1 dual-SIM + Wi-Fi | 4G del MDVR |
| Ideal para | MVP inmediato | **Prototipo comprimido** | Escala masiva |

---

# Anexo B — Propuesta de prototipo comprimido (BOM)

> **[Propuesta]** Precios aproximados en USD (tiendas en línea, 2025–2026) que deben verificarse. Se proponen dos variantes para que el estudio compare costo y esfuerzo.

## B.1 Variante 1 — Validador + conteo en un solo Kit (Raspberry Pi)

Un solo equipo en la puerta delantera hace de validador, contador 3D, rastreador y módem.

| # | Función | Componente sugerido | Precio ref. |
|---|---|---|---|
| 1 | Computador Edge | Raspberry Pi 5 (4 GB) o Pi 4 (2–4 GB) | $45–60 |
| 2 | Almacenamiento | microSD industrial de 32 GB o SSD NVMe (Pi 5) | $10–30 |
| 3 | Lector QR | Escáner 2D por UART/USB con iluminación propia (familia GM65 / GM861) | $20–35 |
| 4 | Lector NFC | **PN532** (ISO 14443-4, sirve para HCE y DESFire) por I²C/SPI | $8–15 |
| 5 | Pantalla | TFT de 3,5" táctil o pantalla DSI pequeña | $15–35 |
| 6 | Señales | Buzzer activo + LED RGB (verde/azul/"dorado") | $2–4 |
| 7 | Conteo 3D | **Sensor ToF multizona VL53L5CX (8×8)** para la prueba de concepto **o** cámara ToF para Pi (Arducam) **o** cámara estéreo con IA (Luxonis OAK-D Lite) | $20–30 / $30–60 / ~$150 |
| 7b | Visión con IA (Nivel 2) | Cámara Pi + YOLOv8n; acelerador opcional (Hailo-8L para Pi 5 o Coral USB) | $25 + ($70) |
| 8 | GNSS | Módulo u-blox NEO-M8N / M10 con antena activa | $12–25 |
| 9 | Módem | **LTE Cat-1 LATAM** (SIMCom A7670SA o equivalente) en placa USB, idealmente **dual-SIM** | $25–45 |
| 10 | Reloj | RTC DS3231 con pila | $3–5 |
| 11 | Seguridad | Elemento seguro ATECC608B (breakout) | $5–12 |
| 12 | Energía | DC-DC automotriz 9–36 V → 5 V 5 A + fusible + supercondensador o mini UPS | $15–30 |
| 13 | Carcasa | Caja IP54 con soporte antivibración, cables y conectores | $15–30 |
| | **Total aproximado** | | **≈ $200–350** (sin OAK-D) |

**Ventajas:** Linux completo (Python, SQLite, MQTT y YOLO); fácil de depurar; es el mismo stack del backend (Python/FastAPI).
**Desventajas:** mayor consumo; la microSD es sensible a cortes (mitigar con escritura mínima, SSD o un sistema de archivos de solo lectura).

## B.2 Variante 2 — Ultra-compacta (ESP32 + sensor ToF)

Pensada para un prototipo pequeño y barato que demuestre validación offline + conteo + envío.

| # | Función | Componente sugerido | Precio ref. |
|---|---|---|---|
| 1 | MCU + módem | **Placa ESP32 con LTE Cat-1 integrada** (por ejemplo, LilyGO T-A7670 en variante SA) o ESP32-S3 + módulo A7670SA | $30–45 |
| 2 | QR | Escáner 2D por UART (GM65 / GM861) | $20–35 |
| 3 | NFC | PN532 (I²C) | $8–15 |
| 4 | Conteo | **VL53L5CX** (8×8 zonas, hasta ~4 m) cenital: detecta dirección IN/OUT por la secuencia de zonas | $20–30 |
| 5 | GNSS | Incluido en algunos módulos A7670 o u-blox aparte | $0–20 |
| 6 | Pantalla y señales | OLED de 1,3" o TFT de 2,4" + buzzer + LED RGB | $8–15 |
| 7 | Reloj y seguridad | DS3231 + ATECC608B | $8–15 |
| 8 | Energía y carcasa | DC-DC 9–36 V → 5 V + supercondensador + caja IP54 | $20–35 |
| | **Total aproximado** | | **≈ $115–210** |

**Viabilidad técnica en el ESP32:**

- La **verificación Ed25519** tarda unos milisegundos (librerías como Monocypher o libsodium-port), así que la meta de 0,8 s es holgada.
- **SQLite** corre sobre una microSD o se reemplaza por un registro circular en flash (LittleFS) con la misma bandeja de salida.
- **MQTT sobre TLS** está disponible con ESP-IDF (esp-mqtt + mbedTLS).
- **Limitación:** no corre YOLO, así que el conteo queda con ToF (Nivel 3 de los documentos, ~98 % en ToF industrial, por validar con el VL53L5CX).

## B.3 Variante 0 — "Cero-hardware" (referencia de los documentos)

| Componente | Precio ref. |
|---|---|
| Teléfono Android robusto con NFC (o terminal POS Android con escáner y NFC) | $120–250 |
| App del conductor/validador + conteo Nivel 1 (transaccional) | $0 |

Sirve como **línea base** para comparar en el piloto.

## B.4 Esquema lógico del firmware del Kit (común a las variantes)

```
loop:
  evento = leer_QR() o leer_NFC()
  si evento:
      t = decodificar_token(evento)
      ok = verificar_ed25519(t, clave_publica[t.kid]) y t.exp > reloj() y no usado(t.wid, t.ctr) y t.lim >= tarifa
      registrar_en_sqlite(tx, prioridad=ALTA); señal(ok, perfil); actualizar_ocupación(+1 si ok)
  conteo = leer_ToF() → máquina de estados por zonas (arriba→abajo = IN, abajo→arriba = OUT)
  cada 10 s: guardar posición GNSS (agregada)
  si hay_red(): enviar_bandeja_por_prioridad(); recibir ACK; actualizar listas (revocación, claves, tarifas)
  si wifi_terminal(): subir lotes completos; revisar OTA firmada
  si ignición_apagada(): cerrar SQLite; último latido; apagar
```

---

# Anexo C — Plan de pruebas del prototipo

| Prueba | Método | Criterio de éxito |
|---|---|---|
| Tiempo de validación | 100 lecturas QR y 100 NFC, cronometradas de extremo a extremo | Proceso ≤0,8 s; abordaje total medido y reportado |
| Operación offline | 8 h con el módem apagado y 300 validaciones | 0 pérdidas; tokens duplicados y vencidos rechazados |
| Recuperación tras corte | Cortar la alimentación durante una escritura (50 veces) | 0 transacciones perdidas o corruptas |
| Sincronización | Activar la red tras 8 h offline | Lote completo, sin duplicados en la nube y con ACK correcto |
| Precisión de conteo | 100+ abordajes reales o simulados, comparados con conteo manual (hora pico y valle; de día y de noche) | ≥94 % (ToF económico); registrar el error por situación |
| Consumo de datos | Una semana de operación simulada | ≤15 MB al mes proyectados |
| Multi-operador | Forzar la caída de la SIM principal | Conmutación a la segunda SIM en <60 s |
| SOS sin datos | Bloquear datos y activar el SOS | Llega por SMS o queda encolado con su timestamp original |
| Ambiente | Vibración (en ruta real) y calor (cabina al sol) | Sin reinicios ni lecturas erróneas |
| Reloj | 72 h sin GNSS ni red | Deriva <2 s (los tokens de 30 s siguen siendo válidos) |

---

# Anexo D — Fuentes

**Documentos del proyecto:**

- Fase I — Marco Legal, Documental, Normativo y Territorial
- Fase II — Datos urbanos
- Fase III — Levantamiento de campo (catastro de flota, tipologías y oferta diaria)
- Fase IV — Diagnóstico de operación, horarios y fricción de pago (documento y diapositivas)
- Fase V — Integración del sistema, arquitectura de solución y factibilidad operativa (documento y diapositivas)
- Movi-Caracas · Especificación para construir la app
- Movi-Caracas · Plataforma Integral de Movilidad Urbana (dossier de factibilidad e inversión)
- Movi-Caracas (presentación general, noviembre de 2026)
- Cámaras 3D con IA integrada (funcionamiento, costos de importación y mercadeo) y "Cámaras 3D"
- Presupuesto para el sistema de pago de Movi-Caracas
- Arquitectura, Infraestructura y Seguridad (4.1–4.3)
- Punto 4 — Modelo de Negocio y Sostenibilidad
- Blueprint Arquitectónico Movi-Caracas (Integración Funcional Fase 2)
- Metro (líneas, horarios y estaciones)

**Fuentes externas (conectividad):**

- [Telesemana — Venezuela volvió a subastar espectro; Digitel y Movistar ganadoras (2025)](https://www.telesemana.com/blog/2025/01/30/venezuela-volvio-a-subastar-espectro-despues-de-una-decada-y-digitel-y-movistar-fueron-las-ganadoras/)
- [DPL News — Digitel gana espectro en 5G y Movistar refuerza 4G](https://dplnews.com/digitel-gana-espectro-en-5g-y-movistar-refuerza-4g-en-una-historica-subasta-en-venezuela/)
- [DPL News — Venezuela adjudica bloques de espectro para 5G y 4G a Movilnet y Cantv](https://dplnews.com/?p=288653)
- [Kimovil — Frecuencias por operador en Venezuela (no oficial, verificar)](https://www.kimovil.com/es/frequency-checker/VE)
- [Androidphoria — Bandas 3G y 4G LTE de Venezuela](https://androidphoria.com/desarrollo/cuales-son-las-bandas-3g-y-4g-lte-de-venezuela)
- [Telesemana — Operadores latinoamericanos y despliegue de NB-IoT / LTE-M](https://www.telesemana.com/blog/2017/11/15/operadores-latinoamericanos-coinciden-en-el-despliegue-de-nb-iot-y-lte-m-para-soportar-el-negocio-de-iot/)
- [Wialon — SinoTrack ST-901 (ficha)](https://wialon.com/en/gps-hardware/auto/st-901)
- [Manual SinoTrack ST-901L 4G](https://manuals.plus/m/8da7463e6bdd7aae0561e05b9298731909c094daa6787f18f4d22dab1e71d894)

> **Pendiente de verificar antes de comprar:** las bandas LTE exactas del módem elegido frente a las del operador; la disponibilidad local o el costo de importación de cada componente (aplica la misma estructura CIF + ~22–27 % de tributos de la §4.4.2); y si la custodia de saldos requiere un banco autorizado (SUDEBAN/BCV).
