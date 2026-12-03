# Funcionalidad: reservas

Feature: `apps/mobile/lib/src/features/reservations/`. Estado: pendiente. Cubre reservar asiento y, cuando hay cobro, la confirmación tras el pago.

## Reglas de negocio

- Transacción atómica: crear el documento de reserva y decrementar `asientosDisponibles` en la salida.
- Id de reserva: `{salidaId}_{uid}` (la regla de Firestore lo exige).
- Estados: toda reserva nace en `pendientePago`; solo el webhook de pago la pasa a `reservada`. Las reglas rechazan crearla o confirmarla desde la app.
- Si no se paga en 10 minutos, una Function la cancela y regresa el asiento.
- El estudiante solo descuenta un asiento en la misma escritura que crea su reserva, y solo lo regresa al cancelarla.
- Edición: cambiar `paradaId` solo si la salida sigue en `programada`.
- No confirmar el pago solo por volver del checkout; ver [pagos.md](pagos.md).

## Firestore

Campo de fecha acordado: `creadaEn` en reservas. Ver [reglas-desarrollo.md](../../reglas-desarrollo.md).
