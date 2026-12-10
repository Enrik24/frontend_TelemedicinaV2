/** Modelos del contrato CU37 (openspec/contracts/loyalty.md, §2). */

export type EventoPuntos =
  | 'PERFIL_COMPLETO'
  | 'TRIAJE_COMPLETADO'
  | 'CITA_COMPLETADA'
  | 'PAGO_CONFIRMADO'
  | 'ADHERENCIA_MENSUAL'
  | 'REFERIDO';

export const EVENTOS_PUNTOS: EventoPuntos[] = [
  'PERFIL_COMPLETO',
  'TRIAJE_COMPLETADO',
  'CITA_COMPLETADA',
  'PAGO_CONFIRMADO',
  'ADHERENCIA_MENSUAL',
  'REFERIDO',
];

export type TipoMovimiento = 'ACUMULACION' | 'CANJE' | 'AJUSTE';
export const TIPOS_MOVIMIENTO: TipoMovimiento[] = ['ACUMULACION', 'CANJE', 'AJUSTE'];

export type NivelPuntos = 'BRONCE' | 'PLATA' | 'ORO';
export type EstadoRegla = 'ACTIVA' | 'INACTIVA';
export type EstadoRecompensa = 'ACTIVA' | 'INACTIVA' | 'BAJA';
export type EstadoCupon = 'ACTIVO' | 'USADO' | 'ANULADO' | 'EXPIRADO';
export const ESTADOS_CUPON: EstadoCupon[] = ['ACTIVO', 'USADO', 'ANULADO', 'EXPIRADO'];

export interface Paginado<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

/** Condición cerrada de una regla: bloque monetario o umbral de adherencia. */
export interface CondicionRegla {
  monto_bloque?: string;
  umbral?: number;
}

export interface ReglaPuntos {
  id_regla: number;
  evento: EventoPuntos;
  puntos: number;
  condicion: CondicionRegla;
  vigencia_inicio: string;
  vigencia_fin: string | null;
  estado: EstadoRegla;
  version: number;
}

export interface ReglaPuntosPayload {
  evento: EventoPuntos;
  puntos: number;
  condicion: CondicionRegla;
  vigencia_inicio: string;
  vigencia_fin?: string | null;
  estado?: EstadoRegla;
}

export interface ReglaPuntosPatch {
  version: number;
  puntos?: number;
  condicion?: CondicionRegla;
  vigencia_inicio?: string;
  vigencia_fin?: string | null;
  estado?: EstadoRegla;
}

export interface CuentaPuntos {
  id_cuenta: number;
  id_paciente: number;
  saldo: number;
  total_acumulado: number;
  nivel: NivelPuntos;
  estado: string;
  fecha_actualizacion: string;
}

export interface MovimientoPuntos {
  id_movimiento: number;
  tipo: TipoMovimiento;
  puntos: number;
  motivo: string;
  evento_origen: EventoPuntos | null;
  id_evento: string | null;
  version_regla: number | null;
  id_movimiento_original: number | null;
  datos_origen: Record<string, unknown> | null;
  fecha: string;
}

export interface Recompensa {
  id_recompensa: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  costo_puntos: number;
  tipo: string;
  valor: string | null;
  stock: number | null;
  vigencia_inicio: string;
  vigencia_fin: string | null;
  estado: EstadoRecompensa;
  version: number;
  disponible?: boolean;
  motivo_no_disponible?: string | null;
  puede_canjear?: boolean;
}

export interface RecompensaPayload {
  codigo: string;
  nombre: string;
  descripcion?: string | null;
  costo_puntos: number;
  tipo: string;
  valor?: string | null;
  stock?: number | null;
  vigencia_inicio: string;
  vigencia_fin?: string | null;
}

export interface RecompensaPatch {
  version: number;
  nombre?: string;
  descripcion?: string | null;
  costo_puntos?: number;
  tipo?: string;
  valor?: string | null;
  stock?: number | null;
  vigencia_inicio?: string;
  vigencia_fin?: string | null;
  estado?: EstadoRecompensa;
}

export interface Cupon {
  id_canje: number;
  codigo_cupon: string;
  qr_payload: string;
  puntos: number;
  recompensa_snapshot: { codigo: string; nombre: string; costo_puntos: number };
  estado: EstadoCupon;
  fecha: string;
  vence_en: string | null;
  usado_en: string | null;
  anulado_en: string | null;
}
