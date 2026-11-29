# Aviso de abordaje · 0.8

Cada lectura identificada en Conductores muestra el nombre en un aviso superpuesto durante 1000 ms. Las lecturas consecutivas se ponen en una cola FIFO: cada nombre recibe su segundo completo. El aviso no captura clics, no roba el foco USB y no desplaza el mapa.

El color y el estado distinguen acceso aprobado, QR repetido y lecturas no autorizadas. Un QR repetido muestra el nombre pero no aumenta el aforo. Un pase que no se pueda identificar muestra el motivo del rechazo, sin inventar nombres. El registro permanente permanece en Ingresos.

La cola se limpia al cambiar de conductor. Los temporizadores se cancelan al retirar el aviso o desmontar la vista. Las pruebas cubren 999/1000 ms, ráfagas de lecturas, duplicados, conservación de abordajes y cierre de sesión.

APK 0.8-piloto: versionCode 8, firma original compatible con 0.7. Verificado el paquete y la firma; aún pendiente instalar esta compilación en un Android físico.
