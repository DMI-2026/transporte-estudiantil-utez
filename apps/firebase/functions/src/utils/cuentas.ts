// Cuentas del personal que crea un administrador desde el panel.

export const ROLES_PERSONAL = ["administrador", "operador", "soporte"] as const;
export type RolPersonal = (typeof ROLES_PERSONAL)[number];

/** Devuelve el rol si es uno de los que un administrador puede dar de alta. */
export function rolPersonalValido(valor: unknown): RolPersonal | null {
  return typeof valor === "string" && (ROLES_PERSONAL as readonly string[]).includes(valor)
    ? (valor as RolPersonal)
    : null;
}
