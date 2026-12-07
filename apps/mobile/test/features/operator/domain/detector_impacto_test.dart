import 'package:flutter_test/flutter_test.dart';
import 'package:transporte_estudiantil/src/features/operator/domain/detector_impacto.dart';

void main() {
  final t0 = DateTime(2026, 12, 7, 8);

  test('un golpe fuerte con la unidad en movimiento cuenta', () {
    final d = DetectorImpacto();
    expect(d.evaluar(fuerzaG: 5, velocidadKmh: 40, ahora: t0), isTrue);
  });

  test('un golpe suave no cuenta', () {
    final d = DetectorImpacto();
    expect(d.evaluar(fuerzaG: 1.5, velocidadKmh: 40, ahora: t0), isFalse);
  });

  test('un golpe con la unidad detenida o sin velocidad no cuenta', () {
    final d = DetectorImpacto();
    expect(d.evaluar(fuerzaG: 6, velocidadKmh: 3, ahora: t0), isFalse);
    expect(d.evaluar(fuerzaG: 6, velocidadKmh: null, ahora: t0), isFalse);
  });

  test('no repite el aviso durante el enfriamiento', () {
    final d = DetectorImpacto();
    expect(d.evaluar(fuerzaG: 5, velocidadKmh: 40, ahora: t0), isTrue);
    expect(
      d.evaluar(
        fuerzaG: 5,
        velocidadKmh: 40,
        ahora: t0.add(const Duration(seconds: 30)),
      ),
      isFalse,
    );
    expect(
      d.evaluar(
        fuerzaG: 5,
        velocidadKmh: 40,
        ahora: t0.add(const Duration(minutes: 3)),
      ),
      isTrue,
    );
  });
}
