/** Modelos del contrato CU38 (openspec/contracts/loyalty-campaigns.md). */

import { Paginado } from '../../loyalty/models/loyalty.models';

export type TipoSegmento = 'ESTATICO' | 'DINAMICO';
export const TIPOS_SEGMENTO: TipoSegmento[] = ['ESTATICO', 'DINAMICO'];
export type EstadoSegmento = 'ACTIVO' | 'INACTIVO';
export const ESTADOS_SEGMENTO: EstadoSegmento[] = ['ACTIVO', 'INACTIVO'];

/** Campos cerrados de reglas dinámicas. */
export type CampoRegla =
  | 'recencia_dias'
  | 'frecuencia_6m'
  | 'frecuencia_12m'
  | 'monto_pagado'
  | 'modalidad'
  | 'id_especialidad'
  | 'adherencia';
export const CAMPOS_REGLA: CampoRegla[] = [
  'recencia_dias',
  'frecuencia_6m',
  'frecuencia_12m',
  'monto_pagado',
  'modalidad',
  'id_especialidad',
  'adherencia',
];

/** Operadores cerrados: eq/in para categóricos; gte/lte/between para numéricos. */
export type OperadorRegla = 'eq' | 'in' | 'gte' | 'lte' | 'between';
export const OPERADORES_REGLA: OperadorRegla[] = ['eq', 'in', 'gte', 'lte', 'between'];

export interface CondicionReglaSegmento {
  campo: CampoRegla;
  operador: OperadorRegla;
  valor: number | string | (number | string)[] | [number, number];
}

export interface ReglasSegmento {
  condiciones: CondicionReglaSegmento[];
}

export interface Adherencia360 {
  disponible: boolean;
  valor: number | null;
  causa?: string;
  periodo?: string | null;
}

export interface Paciente360 {
  id_paciente: number;
  nombres: string;
  apellidos: string;
  telefono: string | null;
  correo: string | null;
  ultima_cita: string | null;
  citas_6m: number;
  citas_12m: number;
  monto_pagado: string;
  moneda: string;
  modalidad_preferida: string | null;
  ids_especialidades: number[];
  adherencia: Adherencia360;
  preferencias: {
    notificaciones_push: boolean;
    notificaciones_email: boolean;
    notificaciones_sms: boolean;
  };
}

export interface Recalculo {
  id_recalculo: number;
  generacion: number;
  fecha_referencia: string;
  estado: 'COMPLETADO' | 'OBSOLETO' | 'EN_PROCESO';
  total: number;
  iniciado_en?: string;
  finalizado_en?: string | null;
}

export interface Segmento {
  id_segmento: number;
  nombre: string;
  tipo: TipoSegmento;
  reglas: ReglasSegmento;
  version: number;
  estado: EstadoSegmento;
  total_miembros: number;
  ultimo_recalculo: Recalculo | null;
}

export interface MiembroSegmento {
  id_paciente: number;
  origen: 'ESTATICO' | 'DINAMICO';
  asignado_por: number | null;
  fecha_asignacion: string;
}

export interface KpiRetencion {
  disponible: boolean;
  valor: number | null;
  causa?: string;
  cohorte?: number;
  retenidos?: number;
}

export interface KpiConversion {
  disponible: boolean;
  valor: number | null;
  causa?: string;
  contactados_reales?: number;
  convertidos?: number;
  ventana_dias?: number;
}

export interface DashboardKpis {
  periodo: { desde: string; hasta: string; meses: number };
  retencion: KpiRetencion;
  puntos_emitidos: number;
  puntos_canjeados: number;
  redencion: KpiRetencion;
  conversion: KpiConversion;
  generado_en: string;
}
