# Ruta interna IVIC

Se añade de forma idempotente una ruta independiente por unidad, sin sustituir las rutas existentes, sus historiales ni sus QR. Identificador: ivic-interna-CODIGO_UNIDAD.

## Paradas en orden

| Orden | Parada | Tipo | Plus Code |
|---|---|---|---|
| 1 | Salida de la residencia (km 9, Panamericana) | Inicio fijo | C24Q+PH |
| 2 | Parque Científico y Tecnológico | Opcional | C23H+3W |
| 3 | Biblioteca Marcel Roche | Fija | 92WC+JQ6 |
| 4 | Edificio de Ciencias Ambientales | Opcional | 92XC+CGW |
| 5 | Centro de Física | Opcional | 92X8+397 |
| 6 | Ingeniería 3 | Opcional, distinta a Física | 92W7+2J5 |
| 7 | Cancha | Opcional | 92PM+J5J |
| 8 | Sede principal | Fin fijo | 92QM+2V |

Las coordenadas originales se conservan en cada parada. El pin utiliza el centro del Plus Code completo recuperado cerca de 10.4, -66.97, mediante la implementación oficial [Open Location Code de Google](https://github.com/google/open-location-code/blob/main/js/src/openlocationcode.js). Las diferencias son de pocos metros.

## Operación

Conductor: finalizar el recorrido previo cuando corresponda, seleccionar Ruta interna IVIC e iniciar un recorrido nuevo. No se cambia automáticamente la ruta de una salida en curso.

Estudiante: abrir su cuenta, seleccionar unidad y destino opcional en el mapa, y pulsar Solicitar parada. Cada estudiante puede mantener una solicitud por unidad/salida y cambiarla o cancelarla. Una o más solicitudes activan la parada. Las fijas no requieren solicitud. Una parada superada no se puede pedir para esa misma salida.

Las solicitudes se aíslan por unidad y recorrido, por lo que una salida nueva comienza con las tres paradas fijas. Las paradas visitadas mantienen su posición en el trazado histórico. El avance del conductor sigue siendo manual y respeta el orden original, saltando las opcionales sin solicitud.

Con servidor disponible, POST /api/stop-requests verifica el pase MUNC2 de demostración y envía únicamente identificadores. La telemetría devuelve conteos agregados sin nombres ni credenciales. Si se usa la vista local, las solicitudes de esa vista se comparten entre pestañas mediante el almacenamiento del mismo dispositivo. Para teléfonos independientes se necesita el servidor HTTPS del piloto configurado.

## Mapa

Vino: parada fija. Ámbar: opcional solicitada. Contorno discontinuo gris: opcional sin solicitud, omitida del recorrido activo. Los ocho pines permanecen visibles y la leyenda permite distinguirlos.

La línea de ruta usa un grafo local de vías OpenStreetMap y se recalcula para las paradas activas. Las conexiones punteadas enlazan el pin con una vía disponible; no son acceso vehicular verificado. Ingeniería 3 tiene una conexión aproximada de 356 m hacia la componente de vías conectada del mapa local, por lo que su acceso necesita validación en campo. Los pines no se desplazan para ajustarlos a esa conexión. El grafo no contiene restricciones completas de sentido, acceso o giro: no es navegación vehicular ni ruta oficial certificada.

Para regenerar las geometrías: node scripts/build-ivic-paths.cjs. Se conservan 28 pares ordenados, suficientes para cualquier combinación de las cinco opcionales. El build incluye esos datos en la web y en el HTML de demo.

## Verificación

Las pruebas cubren las 32 combinaciones de opcionales, orden, fijas obligatorias, Física e Ingeniería 3 como puntos distintos, solicitudes repetidas/cancelación, paradas superadas, aislamiento por salida/unidad y conservación de rutas anteriores. No se modificó el APK anterior.
