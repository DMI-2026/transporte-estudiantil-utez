/// Fuerza de los golpes que siente el teléfono, en g (sin contar la gravedad).
abstract interface class ImpactoService {
  Stream<double> get fuerzasG;
}
