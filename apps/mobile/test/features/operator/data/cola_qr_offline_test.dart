import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:transporte_estudiantil/src/features/operator/data/offline/cola_qr_offline.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  test('encola sin duplicar y persiste', () async {
    final cola = ColaQrOffline();
    await cola.encolar(salidaId: 'SAL-1', contenido: 'a|b|c');
    await cola.encolar(salidaId: 'SAL-1', contenido: 'a|b|c');
    expect(cola.pendientes, hasLength(1));

    final otra = ColaQrOffline();
    await otra.cargar();
    expect(otra.pendientes, hasLength(1));
    expect(otra.pendientes.single.contenido, 'a|b|c');
  });

  test('quitar elimina el pendiente', () async {
    final cola = ColaQrOffline();
    await cola.encolar(salidaId: 'SAL-1', contenido: 'x|y|z');
    await cola.quitar(cola.pendientes.single);
    expect(cola.pendientes, isEmpty);
  });
}
