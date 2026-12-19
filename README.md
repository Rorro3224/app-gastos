# App Gastos

Aplicación privada de Google Apps Script para registrar compras desde el celular, mantener Google Sheets y sincronizar MANEJO_GASTOS.xlsm.

## Código y pruebas

- `src/Code.gs`: versión 9 publicada el 12/12/2026, completa (servidor e interfaz).
- `tests/`: pruebas aisladas de recuperación de compras, referencias únicas y agrupación mensual. No escriben en las planillas.
- Ejecutar `node tests/test.mjs`.

Incluye modo oscuro, presupuesto, tarjeta de crédito, pagos y pestañas por mes. Los movimientos reales se almacenan en Drive, no en GitHub. Los identificadores de archivos y la cuenta autorizada están en la configuración inicial del script; el repositorio debe permanecer privado.

## Flujo de cambios

Actualizar el código local, ejecutar las pruebas, revisar el diff, crear un commit descriptivo y hacer push. Publicar en Apps Script es un paso separado: un push no despliega automáticamente la aplicación.

No editar únicamente en Apps Script: recuperar primero cualquier cambio remoto para no perderlo. Mantener las pruebas alineadas con el código publicado. No incluir credenciales, capturas bancarias ni exportaciones de movimientos.
 
## Virum para Android

La APK de prueba es independiente de Apps Script. En GitHub Actions, abrir la ejecución correcta de APK de prueba y descargar Virum-Android. Extraer el ZIP e instalar Virum.apk. La firma es temporal de depuración y puede cambiar entre compilaciones. Usar datos ficticios durante las pruebas. Desinstalar elimina la base local.

Con Node 24, ejecutar npm ci, npm test y npm run build. Para probar la interfaz, instalar Chromium con npx playwright install chromium o indicar BROWSER_PATH y ejecutar node tests/ui.mjs. Para Android, en un entorno con JDK 21 y Android SDK, ejecutar npx cap add android, node mobile/android.mjs y después ./gradlew assembleDebug desde android. Reutilizar el proyecto con npx cap sync android.

SQLite guarda los movimientos en el espacio de la app. La vista web de desarrollo utiliza localStorage. Los datos de prueba empiezan vacíos. Virum se instala por separado de Bolsillo y no importa sus movimientos. Configurar saldos iniciales y fechas de tarjeta en Cuentas.

En la primera apertura local se puede completar u omitir la bienvenida. Para volver a ella, usar Configuración → Editar mi perfil y plan. El presupuesto mensual toma el sueldo indicado o, para ingresos variables, los ingresos registrados. Resta la meta de ahorro sin generar movimientos. Un límite manual tiene prioridad en ese mes. Registrar cada cobro una sola vez.

Las opciones de Paraguay son referencias editables de mobile/model.mjs. Revisarlas al cambiar el salario mínimo.
- [MTESS, julio de 2026](https://www.mtess.gov.py/?p=36371) fija el mínimo general de G. 3.044.000. El estimado de bolsillo solo descuenta el [aporte del 9% al IPS](https://portal.ips.gov.py/sistemas/ipsportal/contenido.php?c=69).
- [MTESS, primer trimestre de 2026](https://www.mtess.gov.py/?p=35774) informa un ingreso medio superior a G. 3.400.000. La app usa esa cifra redondeada.
- El [boletín de seguridad social del MTESS](https://www.mtess.gov.py/wp-content/uploads/2025/11/documentos_dol/BOLETIN_ESTADISTICO_SEGURIDAD_SOCIAL_2025.pdf#page=18) indica G. 4.264.630 para cotizantes activos del IPS en diciembre de 2024.

### Cuentas de Virum

La APK con cuentas usa el identificador py.appgastos.virum.cloud para convivir con la APK local anterior. Conservá la anterior si tiene datos. Las cuentas comienzan vacías. No se importan movimientos ni se publica la versión web de Apps Script.

Crear una cuenta con un usuario único y contraseña. La función virum-register valida el usuario, limita los intentos globales de la beta a 15 en 10 minutos y 100 diarios y registra un alias interno de dominio reservado .invalid en Supabase Auth. No se envían correos ni hay recuperación de contraseña. La clave administrativa queda solo en el entorno de la función. La clave publicable identifica la aplicación y no impide abusos. Antes de una distribución abierta, agregar protección contra registros automatizados, recuperación y gestión de cuenta.

La tabla records usa la clave compuesta de propietario e identificador. Las políticas de Postgres comparan el propietario con auth.uid() para leer y escribir. La tabla de límites no es accesible desde las cuentas. El cierre de sesión afecta al dispositivo actual. Hay caché local sin cifrado adicional por usuario, separada de otros perfiles. Los cambios pendientes se reintentan al recuperar conexión. La última escritura prevalece por registro, incluida la configuración. Verificar el indicador de sincronización antes de cambiar de teléfono.

Para reproducir el despliegue en otro proyecto, aplicar supabase/schema.sql y supabase/registration.sql y desplegar supabase/functions/virum-register con la configuración de supabase/config.toml. La función debe validar la clave publicable antes del registro sin sesión. Configurar VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY como variables de Actions o en .env.local para desarrollo. Nunca usar una clave de servicio en el cliente. Sin estas variables, la compilación web local funciona sin cuentas y la de Android en Actions se detiene.

npm test comprueba también las políticas en PostgreSQL en memoria. npm run test:accounts usa un navegador y simula las respuestas de Supabase. No crea usuarios en el proyecto.
