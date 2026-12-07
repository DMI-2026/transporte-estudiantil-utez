// ignore_for_file: close_sinks -- el fake vive lo que dura el test.
import 'dart:async';

import 'package:transporte_estudiantil/src/core/services/impacto_service.dart';

class FakeImpactoService implements ImpactoService {
  final controlador = StreamController<double>.broadcast();

  @override
  Stream<double> get fuerzasG => controlador.stream;
}
