import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { Paginado } from '../../loyalty/models/loyalty.models';
import {
  Campania,
  CampaniaPatch,
  CampaniaPayload,
  CanalCampania,
  ConsentimientosPaciente,
  ConsentimientoPutPayload,
  Envio,
  EstadoCampania,
  EstadoEnvio,
  Plantilla,
  PlantillaPatch,
  PlantillaPayload,
  ProyeccionConsentimiento,
  ResultadoEnvio,
} from '../models/campanias.models';

/** Extrae el código de dominio de un error CRM ({detail:{codigo}}); null si no aplica. */
export function codigoDeErrorCampanias(err: unknown): string | null {
  if (!(err instanceof HttpErrorResponse)) {
    return null;
  }
  const detalle = err.error?.detail;
  if (typeof detalle === 'object' && detalle !== null && typeof detalle.codigo === 'string') {
    return detalle.codigo;
  }
  return null;
}

type Filtros = Record<string, string | number | boolean | null | undefined>;

@Injectable({ providedIn: 'root' })
export class CampaniasService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/v1/crm`;

  private params(filtros: Filtros = {}): HttpParams {
    let p = new HttpParams();
    for (const [clave, valor] of Object.entries(filtros)) {
      if (valor === undefined || valor === null || valor === '') {
        continue;
      }
      p = p.set(clave, String(valor));
    }
    return p;
  }

  // ===== Consentimiento comercial (crm:read / crm:write) =====
  listarConsentimientos(
    filtros: { id_paciente?: number; canal?: string; otorgado?: boolean; page?: number; page_size?: number } = {},
  ): Observable<Paginado<ProyeccionConsentimiento>> {
    return this.http.get<Paginado<ProyeccionConsentimiento>>(`${this.baseUrl}/consentimientos`, {
      params: this.params(filtros),
    });
  }

  consentimientosDePaciente(idPaciente: number): Observable<ConsentimientosPaciente> {
    return this.http.get<ConsentimientosPaciente>(`${this.baseUrl}/consentimientos/${idPaciente}`);
  }

  /** PUT con Idempotency-Key (>=8 chars): 201 crea, 200 repite la misma evidencia. */
  registrarConsentimiento(
    idPaciente: number,
    canal: CanalCampania,
    datos: ConsentimientoPutPayload,
    idempotencyKey: string,
  ): Observable<ProyeccionConsentimiento> {
    return this.http.put<ProyeccionConsentimiento>(
      `${this.baseUrl}/consentimientos/${idPaciente}/${canal}`,
      datos,
      { headers: { 'Idempotency-Key': idempotencyKey } },
    );
  }

  // ===== Plantillas (campaigns:manage) =====
  listarPlantillas(
    filtros: { q?: string; estado?: string; page?: number; page_size?: number } = {},
  ): Observable<Paginado<Plantilla>> {
    return this.http.get<Paginado<Plantilla>>(`${this.baseUrl}/plantillas`, { params: this.params(filtros) });
  }

  crearPlantilla(payload: PlantillaPayload): Observable<Plantilla> {
    return this.http.post<Plantilla>(`${this.baseUrl}/plantillas`, payload);
  }

  obtenerPlantilla(idPlantilla: number): Observable<Plantilla> {
    return this.http.get<Plantilla>(`${this.baseUrl}/plantillas/${idPlantilla}`);
  }

  actualizarPlantilla(idPlantilla: number, patch: PlantillaPatch): Observable<Plantilla> {
    return this.http.patch<Plantilla>(`${this.baseUrl}/plantillas/${idPlantilla}`, patch);
  }

  // ===== Campañas (campaigns:manage) =====
  listarCampanias(
    filtros: { estado?: string; id_segmento?: number; page?: number; page_size?: number } = {},
  ): Observable<Paginado<Campania>> {
    return this.http.get<Paginado<Campania>>(`${this.baseUrl}/campanias`, { params: this.params(filtros) });
  }

  crearCampania(payload: CampaniaPayload): Observable<Campania> {
    return this.http.post<Campania>(`${this.baseUrl}/campanias`, payload);
  }

  actualizarCampania(idCampania: number, patch: CampaniaPatch): Observable<Campania> {
    return this.http.patch<Campania>(`${this.baseUrl}/campanias/${idCampania}`, patch);
  }

  programarCampania(idCampania: number, datos: { fecha_inicio: string; fecha_fin?: string | null }): Observable<Campania> {
    return this.http.post<Campania>(`${this.baseUrl}/campanias/${idCampania}/programar`, datos);
  }

  enviarCampania(idCampania: number): Observable<ResultadoEnvio> {
    return this.http.post<ResultadoEnvio>(`${this.baseUrl}/campanias/${idCampania}/enviar`, {});
  }

  cancelarCampania(idCampania: number): Observable<Campania> {
    return this.http.post<Campania>(`${this.baseUrl}/campanias/${idCampania}/cancelar`, {});
  }

  reintentarEnvios(idCampania: number): Observable<{ reintentados: number[]; total: number }> {
    return this.http.post<{ reintentados: number[]; total: number }>(
      `${this.baseUrl}/campanias/${idCampania}/reintentar`,
      {},
    );
  }

  // ===== Entregas (campaigns:manage) =====
  listarEnvios(
    filtros: {
      id_campania?: number;
      id_paciente?: number;
      canal?: string;
      estado?: EstadoEnvio;
      modo_entrega?: string;
      page?: number;
      page_size?: number;
    } = {},
  ): Observable<Paginado<Envio>> {
    return this.http.get<Paginado<Envio>>(`${this.baseUrl}/envios`, { params: this.params(filtros) });
  }

  obtenerEnvio(idEnvio: number): Observable<Envio> {
    return this.http.get<Envio>(`${this.baseUrl}/envios/${idEnvio}`);
  }

  /** Conciliación manual desde CONFIRMACION_PENDIENTE, con evidencia obligatoria. */
  reconciliarEnvio(
    idEnvio: number,
    datos: { resultado: 'ACEPTADO' | 'RECHAZADO'; evidencia: string },
  ): Observable<Envio> {
    return this.http.post<Envio>(`${this.baseUrl}/envios/${idEnvio}/reconciliar`, datos);
  }
}
