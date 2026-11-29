# Acceso por correo · Demo 0.7

Estudiantes y administrativos tienen Iniciar sesión y Registro. El registro exige correo, contraseña de al menos ocho caracteres y confirmación, además de datos de perfil. No se envía ningún email ni se verifica su propiedad. La cuenta queda activa inmediatamente y genera su QR individual.

El QR sigue derivándose de la cédula, de modo que correo, contraseña o activación de una cuenta anterior no cambian su credencial. Los usuarios distintos reciben QR distintos. La tablet valida los datos conocidos localmente o el padrón importado como antes.

Credenciales de ejemplo: admin@demo.unc y andrea@demo.unc, contraseña MoviUNC2026! en ambos casos. Estas claves son públicas de demostración. El acceso de conductores sigue asignado por ADMIN y utiliza PIN por unidad (demo: 2468).

Las contraseñas nuevas se almacenan como derivaciones PBKDF2-SHA256 de 100000 iteraciones con sal aleatoria, sin guardar el texto de la contraseña. Esta protección local no sustituye un servidor de autenticación institucional. Las cuentas y sesiones siguen siendo propias del dispositivo; aún no se sincronizan entre móviles. La exportación de configuración de tablet excluye credenciales de cuentas de pasajeros.

Las cuentas antiguas sin acceso configurado pueden activar correo desde el apartado correspondiente, conservando ID, QR e historial. Es una migración local de demo basada en el acceso anterior por cédula, no prueba de identidad institucional. Una cuenta ya configurada no admite acceso por cédula ni reactivación de contraseña a través de ese apartado. No hay recuperación por correo en esta versión.
