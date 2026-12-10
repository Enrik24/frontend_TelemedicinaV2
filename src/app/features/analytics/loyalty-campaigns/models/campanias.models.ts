/** Modelos de campañas y consentimiento comercial CU38 (loyalty-campaigns.md). */

import { Paginado } from '../../loyalty/models/loyalty.models';

export type CanalCampania = 'PUSH' | 'EMAIL' | 'SMS';
export const CANALES: CanalCampania[] = ['PUSH', 'EMAIL', 'SMS'];

export interface ProyeccionConsentimiento {
  id_paciente: number;
  canal: CanalCampania;
  otorgado: boolean;
  otorgado_en: string;
  revocado_en: string | null;
  origen: string;
  version_texto: string;
  evidencia: string;
}

export interface EventoConsentimiento {
  id_evento: number;
  id_paciente: number;
  canal: CanalCampania;
  accion: 'OTORGADO' | 'REVOCADO';
  otorgado: boolean;
  origen: string;
  version_texto: string;
  evidencia: string;
  fecha: string;
}

export interface ConsentimientosPaciente {
  id_paciente: number;
  proyecciones: ProyeccionConsentimiento[];
  eventos: EventoConsentimiento[];
}

export interface ConsentimientoPutPayload {
  otorgado: boolean;
  origen: string;
  version_texto: string;
  evidencia: string;
}

export interface Plantilla {
  id_plantilla: number;
  nombre: string;
  asunto: string;
  cuerpo: string;
  variables: string[];
  version: number;
  estado: 'ACTIVA' | 'INACTIVA';
  vista_previa?: { sintetico: boolean; asunto: string; cuerpo: string };
}

export interface PlantillaPayload {
  nombre: string;
  asunto: string;
  cuerpo: string;
}

export interface PlantillaPatch extends Partial<PlantillaPayload> {
  version: number;
  estado?: 'ACTIVA' | 'INACTIVA';
}

export type EstadoCampania =
  | 'BORRADOR'
  | 'PROGRAMADA'
  | 'EN_ENVIO'
  | 'COMPLETADA'
  | 'COMPLETADA_CON_ERRORES'
  | 'CANCELADA';
export const ESTADOS_CAMPANIA: EstadoCampania[] = [
  'BORRADOR',
  'PROGRAMADA',
  'EN_ENVIO',
  'COMPLETADA',
  'COMPLETADA_CON_ERRORES',
  'CANCELADA',
];

export interface Campania {
  id_campania: number;
  nombre: string;
  id_segmento: number;
  id_plantilla: number;
  canales: CanalCampania[];
  fecha_inicio: string | null;
  fecha_fin: string | null;
  estado: EstadoCampania;
  version: number;
}

export interface CampaniaPayload {
  nombre: string;
  id_segmento: number;
  id_plantilla: number;
  canales: CanalCampania[];
}

export interface CampaniaPatch extends Partial<CampaniaPayload> {
  version: number;
}

export interface ResultadoEnvio {
  estado: EstadoCampania;
  destinatarios: number;
  creados: number;
  existentes: number;
  omitidos_sin_consentimiento: number;
}

export type EstadoEnvio =
  | 'PENDIENTE'
  | 'EN_PROCESO'
  | 'ENVIADO'
  | 'FALLIDO'
  | 'OMITIDO'
  | 'CONFIRMACION_PENDIENTE';
export const ESTADOS_ENVIO: EstadoEnvio[] = [
  'PENDIENTE',
  'EN_PROCESO',
  'ENVIADO',
  'FALLIDO',
  'OMITIDO',
  'CONFIRMACION_PENDIENTE',
];

export interface IntentoEnvio {
  id_intento: number;
  numero: number;
  iniciado_en: string;
  finalizado_en: string | null;
  codigo_resultado: string | null;
  mensaje_id: string | null;
  detalle: string | null;
  modo_entrega: 'REAL' | 'SIMULADA';
}

export interface Envio {
  id_envio: number;
  id_campania: number;
  id_paciente: number;
  canal: CanalCampania;
  estado: EstadoEnvio;
  intentos: number;
  fecha_envio: string | null;
  resultado: string | null;
  ultimo_error: string | null;
  reintentable: boolean | null;
  proveedor: string | null;
  modo_entrega: 'REAL' | 'SIMULADA' | null;
  mensaje_id: string | null;
  motivo_omision: string | null;
  resolucion_snapshot: Record<string, unknown>;
  intentos_detalle?: IntentoEnvio[];
}
