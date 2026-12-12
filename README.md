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
