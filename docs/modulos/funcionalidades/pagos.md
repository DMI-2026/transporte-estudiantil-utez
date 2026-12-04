# Funcionalidad: pagos

Pago digital y confirmación del asiento con Mercado Pago Checkout Pro y webhooks en Cloud Functions. Estado: pendiente.

## Reglas

- La reserva puede quedar en `pendientePago` hasta que el servidor confirme el pago.
- Colección `pagos`: el cliente solo crea documentos con `estado = pendiente`. El estado `aprobado` lo escribe únicamente el Admin SDK desde Cloud Functions, nunca la app Flutter.
- El monto lo calcula `crearPreferenciaPago` con `config/tarifas` y la parada de la reserva ([05-datos.md](../../05-datos.md#configtarifas)); sin fórmula o sin ubicaciones usa el `precio` de la salida o $20. Lo que mande la app se ignora.
- `gananciasOperador` (operador, últimos 7 días) y `resumenIngresos` (admin, por días) suman los pagos aprobados que confirmaron reserva.
- Tras un webhook válido, la función actualiza la reserva a `reservada` en una transacción, solo si sigue en `pendientePago` y se pagó el monto completo. Si no, el pago queda `aprobado` con `requiereReembolso: true`.
- `vencerReservasSinPago` corre cada 5 minutos y cancela las reservas `pendientePago` con más de 10 minutos.
- Solo Cloud Functions crea documentos en `pagos` (las reglas lo prohíben a la app). Un pago que ya no está `pendiente` no se vuelve a crear ni lo cambia el webhook; uno `reembolsado` nunca se re-aprueba.
- `reembolsarPago` (solo admin) es idempotente: marca el pago `reembolsando`, pide el reembolso con la clave `reembolso-{reservaId}` y luego lo deja `reembolsado`; regresa el asiento solo si la reserva seguía `reservada`. Si Mercado Pago falla, el pago vuelve a `aprobado`.
- El webhook responde 500 solo ante errores transitorios (red, timeout de 5 s, 5xx), para que Mercado Pago reintente.

## Secretos

Las claves de Mercado Pago y la service account van en el entorno de Cloud Functions o de CI; nunca en el repositorio. Ver [03-integraciones.md](../../03-integraciones.md).

Flutter solo maneja el deep link de retorno del checkout. No se confía en parámetros de la URL como prueba de pago.
