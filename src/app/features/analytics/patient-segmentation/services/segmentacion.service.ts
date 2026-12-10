import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../../environments/environment';
import { Paginado } from '../../loyalty/models/loyalty.models';
import {
  DashboardKpis,
  MiembroSegmento,
  Paciente360,
  Recalculo,
  ReglasSegmento,
  Segmento,
} from '../models/segmentacion.models';

type Filtros = Record<string, string | number | boolean | null | undefined>;

@Injectable({ providedIn: 'root' })
export class SegmentacionService {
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

  // ===== Paciente 360 (crm:read) =====
  listarPacientes(
    filtros: {
      q?: string;
      modalidad?: string;
      id_especialidad?: number;
      recencia_min?: number;
      recencia_max?: number;
      page?: number;
      page_size?: number;
    } = {},
  ): Observable<Paginado<Paciente360>> {
    return this.http.get<Paginado<Paciente360>>(`${this.baseUrl}/pacientes`, { params: this.params(filtros) });
  }

  obtenerPaciente(idPaciente: number): Observable<Paciente360> {
    return this.http.get<Paciente360>(`${this.baseUrl}/pacientes/${idPaciente}`);
  }

  // ===== Segmentos (crm:read / crm:write) =====
  listarSegmentos(
    filtros: { tipo?: string; estado?: string; q?: string; page?: number; page_size?: number } = {},
  ): Observable<Paginado<Segmento>> {
    return this.http.get<Paginado<Segmento>>(`${this.baseUrl}/segmentos`, { params: this.params(filtros) });
  }

  crearSegmento(datos: {
    nombre: string;
    tipo: 'ESTATICO' | 'DINAMICO';
    reglas?: ReglasSegmento | null;
  }): Observable<Segmento> {
    return this.http.post<Segmento>(`${this.baseUrl}/segmentos`, datos);
  }

  actualizarSegmento(
    idSegmento: number,
    patch: {
      version: number;
      nombre?: string;
      reglas?: ReglasSegmento | null;
      estado?: 'ACTIVO' | 'INACTIVO';
    },
  ): Observable<Segmento> {
    return this.http.patch<Segmento>(`${this.baseUrl}/segmentos/${idSegmento}`, patch);
  }

  recalcularSegmento(idSegmento: number): Observable<Recalculo> {
    return this.http.post<Recalculo>(`${this.baseUrl}/segmentos/${idSegmento}/recalcular`, {});
  }

  listarMiembros(idSegmento: number, page = 1, pageSize = 20): Observable<Paginado<MiembroSegmento>> {
    return this.http.get<Paginado<MiembroSegmento>>(`${this.baseUrl}/segmentos/${idSegmento}/miembros`, {
      params: this.params({ page, page_size: pageSize }),
    });
  }

  agregarMiembro(idSegmento: number, idPaciente: number): Observable<MiembroSegmento> {
    return this.http.post<MiembroSegmento>(`${this.baseUrl}/segmentos/${idSegmento}/miembros`, {
      id_paciente: idPaciente,
    });
  }

  retirarMiembro(idSegmento: number, idPaciente: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/segmentos/${idSegmento}/miembros/${idPaciente}`);
  }

  listarRecalculos(idSegmento: number, page = 1, pageSize = 20): Observable<Paginado<Recalculo>> {
    return this.http.get<Paginado<Recalculo>>(`${this.baseUrl}/segmentos/${idSegmento}/recalculos`, {
      params: this.params({ page, page_size: pageSize }),
    });
  }

  // ===== Dashboard KPIs (crm:read) =====
  dashboard(meses: 6 | 12, fechaReferencia?: string): Observable<DashboardKpis> {
    return this.http.get<DashboardKpis>(`${this.baseUrl}/dashboard`, {
      params: this.params({ meses, fecha_referencia: fechaReferencia }),
    });
  }
}
