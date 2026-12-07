# Checklist · resiliencia offline y estrés (#32)

Usar en emulador Firebase / dispositivo de prueba. Marcar solo lo medido.

## Persistencia Firestore (cliente)

- [ ] Con Firebase listo, abrir Mis reservas, activar modo avión, matar y reabrir la app: datos cacheados visibles.
- [ ] Al recuperar red, la lista se actualiza sin error crudo.

## Cola de escaneos QR

- [ ] Sin red, escanear un pase: la UI indica pendiente de sincronización (no marca abordaje).
- [ ] Al recuperar red, el callable `validarQrAbordaje` procesa la cola.
- [ ] Un QR inválido en cola se descarta tras respuesta del servidor (no se “aprueba” en cliente).

## ETA con backoff

- [ ] Con Functions lento/inestable, `obtenerEtaViaje` reintenta sin tumbar la pantalla de viaje.

## GPS prolongado (depende de #31)

- [ ] Recorrido `enCurso` 20+ min con app minimizada: notificación FGS visible.
- [ ] Anotar consumo relativo de batería (aprox.) y que `ubicacionActual` sigue actualizándose.

## Estrés emulador

- [ ] Seed demo + 50 reservas / varias salidas: reglas y Functions responden sin timeout sistemático.
- [ ] Anotar fecha, build y resultado aquí o en el PR.
