/// Términos y condiciones y aviso de privacidad vigentes (#123).
///
/// Al cambiar el texto, sube [version]: quien aceptó una anterior debe
/// aceptar la nueva al entrar. Texto pendiente de revisión legal.
abstract final class Terminos {
  static const version = '1.0';

  static const secciones = <({String titulo, String texto})>[
    (
      titulo: 'Uso del servicio',
      texto:
          'Transporte Estudiantil UTEZ conecta a estudiantes con operadores de transporte. Al crear una cuenta aceptas usarla solo para reservar, abordar u operar viajes, y seguir las indicaciones del operador y del personal.',
    ),
    (
      titulo: 'Responsabilidad',
      texto:
          'El equipo que desarrolla la aplicación no se hace responsable por objetos perdidos, por problemas de salud que se presenten durante el viaje ni por accidentes. La aplicación es una herramienta de reservas y seguimiento; la operación del transporte corresponde a los operadores.',
    ),
    (
      titulo: 'Reservas, pagos y cancelaciones',
      texto:
          'Una reserva se confirma solo cuando el pago es aprobado. Si no pagas a tiempo, la reserva se cancela. Si no llegas a tu parada dentro de la tolerancia, el autobús puede continuar y la reserva no se reembolsa.',
    ),
    (
      titulo: 'Ubicación',
      texto:
          'Durante un viaje en curso, la aplicación del operador comparte la ubicación del autobús para mostrar el recorrido y avisar llegadas. La ubicación se usa solo para el servicio y la seguridad del viaje.',
    ),
    (
      titulo: 'Conducta',
      texto:
          'Se espera un trato respetuoso entre estudiantes, operadores y personal. Las cuentas que incumplan estas reglas pueden ser suspendidas.',
    ),
    (
      titulo: 'Aviso de privacidad',
      texto:
          'Guardamos tu nombre, correo, teléfono, contacto de emergencia, fotos de credencial o de documentos (INE, licencia) y la ubicación de los viajes, solo para verificar tu cuenta y operar el servicio. Puedes pedir la baja de tu cuenta y tus datos desde tu perfil.',
    ),
  ];
}
