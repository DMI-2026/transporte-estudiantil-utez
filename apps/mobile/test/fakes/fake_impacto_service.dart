import 'dart:async';

import 'package:transporte_estudiantil/src/core/services/impacto_service.dart';

class FakeImpactoService implements ImpactoService {
  final controlador = StreamController<double>.broadcast();

  @override
  Stream<double> get fuerzasG => controlador.stream;
}
