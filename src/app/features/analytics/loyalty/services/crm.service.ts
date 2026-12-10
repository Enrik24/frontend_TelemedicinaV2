import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import {
  Cupon,
  CuentaPuntos,
  MovimientoPuntos,
  Paginado,
  Recompensa,
  RecompensaPatch,
  RecompensaPayload,
  ReglaPuntos,
  ReglaPuntosPatch,
  ReglaPuntosPayload,
} from '../models/loyalty.models';

/** Extrae el código de dominio de un error CRM ({detail:{codigo}}); null si no aplica. */
export function codigoDeError(err: unknown): string | null {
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
export class CrmService {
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

  // ===== Reglas de puntos (ADMIN) =====
  listarReglas(filtros: { evento?: string; estado?: string; page?: number; page_size?: number } = {}): Observable<Paginado<ReglaPuntos>> {
    return this.http.get<Paginado<ReglaPuntos>>(`${this.baseUrl}/reglas-puntos`, { params: this.params(filtros) });
  }

  obtenerRegla(idRegla: number): Observable<ReglaPuntos> {
    return this.http.get<ReglaPuntos>(`${this.baseUrl}/reglas-puntos/${idRegla}`);
  }

  crearRegla(payload: ReglaPuntosPayload): Observable<ReglaPuntos> {
    return this.http.post<ReglaPuntos>(`${this.baseUrl}/reglas-puntos`, payload);
  }

  actualizarRegla(idRegla: number, patch: ReglaPuntosPatch): Observable<ReglaPuntos> {
    return this.http.patch<ReglaPuntos>(`${this.baseUrl}/reglas-puntos/${idRegla}`, patch);
  }

  // ===== Cuentas y movimientos (ADMIN) =====
  listarCuentas(filtros: { id_paciente?: number; nivel?: string; page?: number; page_size?: number } = {}): Observable<Paginado<CuentaPuntos>> {
    return this.http.get<Paginado<CuentaPuntos>>(`${this.baseUrl}/cuentas`, { params: this.params(filtros) });
  }

  obtenerCuenta(idPaciente: number): Observable<CuentaPuntos> {
    return this.http.get<CuentaPuntos>(`${this.baseUrl}/cuentas/${idPaciente}`);
  }

  listarMovimientos(
    filtros: {
      id_paciente?: number;
      tipo?: string;
      evento_origen?: string;
      fecha_desde?: string;
      fecha_hasta?: string;
      page?: number;
      page_size?: number;
    } = {},
  ): Observable<Paginado<MovimientoPuntos>> {
    return this.http.get<Paginado<MovimientoPuntos>>(`${this.baseUrl}/movimientos`, { params: this.params(filtros) });
  }

  // ===== Vista paciente =====
  miCuenta(): Observable<CuentaPuntos> {
    return this.http.get<CuentaPuntos>(`${this.baseUrl}/mi-cuenta`);
  }

  misMovimientos(
    filtros: {
      tipo?: string;
      evento_origen?: string;
      fecha_desde?: string;
      fecha_hasta?: string;
      page?: number;
      page_size?: number;
    } = {},
  ): Observable<Paginado<MovimientoPuntos>> {
    return this.http.get<Paginado<MovimientoPuntos>>(`${this.baseUrl}/mis-movimientos`, { params: this.params(filtros) });
  }

  // ===== Recompensas =====
  listarRecompensas(
    filtros: { estado?: string; q?: string; incluir_vencidas?: boolean; page?: number; page_size?: number } = {},
  ): Observable<Paginado<Recompensa>> {
    return this.http.get<Paginado<Recompensa>>(`${this.baseUrl}/recompensas`, { params: this.params(filtros) });
  }

  crearRecompensa(payload: RecompensaPayload): Observable<Recompensa> {
    return this.http.post<Recompensa>(`${this.baseUrl}/recompensas`, payload);
  }

  obtenerRecompensa(idRecompensa: number): Observable<Recompensa> {
    return this.http.get<Recompensa>(`${this.baseUrl}/recompensas/${idRecompensa}`);
  }

  actualizarRecompensa(idRecompensa: number, patch: RecompensaPatch): Observable<Recompensa> {
    return this.http.patch<Recompensa>(`${this.baseUrl}/recompensas/${idRecompensa}`, patch);
  }

  desactivarRecompensa(idRecompensa: number): Observable<Recompensa> {
    return this.http.post<Recompensa>(`${this.baseUrl}/recompensas/${idRecompensa}/desactivar`, {});
  }

  darBajaRecompensa(idRecompensa: number): Observable<Recompensa> {
    return this.http.post<Recompensa>(`${this.baseUrl}/recompensas/${idRecompensa}/baja`, {});
  }

  /** Canje con Idempotency-Key: 201 crea, 200 repite el mismo cupón. */
  canjear(idRecompensa: number, idempotencyKey: string): Observable<Cupon> {
    return this.http.post<Cupon>(`${this.baseUrl}/canjear`, { id_recompensa: idRecompensa }, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
  }

  // ===== Cupones =====
  misCupones(filtros: { estado?: string; fecha_desde?: string; fecha_hasta?: string; page?: number; page_size?: number } = {}): Observable<Paginado<Cupon>> {
    return this.http.get<Paginado<Cupon>>(`${this.baseUrl}/mis-cupones`, { params: this.params(filtros) });
  }

  miCupon(idCanje: number): Observable<Cupon> {
    return this.http.get<Cupon>(`${this.baseUrl}/mis-cupones/${idCanje}`);
  }

  /** PNG del QR del titular; el backend responde con nosniff. */
  qrMiCupon(idCanje: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/mis-cupones/${idCanje}/qr`, { responseType: 'blob' });
  }

  listarCanjes(filtros: { id_paciente?: number; id_recompensa?: number; estado?: string; page?: number; page_size?: number } = {}): Observable<Paginado<Cupon>> {
    return this.http.get<Paginado<Cupon>>(`${this.baseUrl}/canjes`, { params: this.params(filtros) });
  }

  cuponDeClinica(idCanje: number): Observable<Cupon> {
    return this.http.get<Cupon>(`${this.baseUrl}/cupones/${idCanje}`);
  }

  qrCuponDeClinica(idCanje: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/cupones/${idCanje}/qr`, { responseType: 'blob' });
  }

  anularCupon(idCanje: number): Observable<Cupon> {
    return this.http.post<Cupon>(`${this.baseUrl}/cupones/${idCanje}/anular`, {});
  }
}
