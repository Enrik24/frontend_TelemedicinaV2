import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SegmentacionService } from './segmentacion.service';
import { ReglasSegmento } from '../models/segmentacion.models';
import { environment } from '../../../../../environments/environment';

describe('SegmentacionService (CU38)', () => {
  let service: SegmentacionService;
  let httpMock: HttpTestingController;
  const base = `${environment.apiUrl}/api/v1/crm`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SegmentacionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('lista pacientes 360 con filtros y paginación', () => {
    service
      .listarPacientes({ q: 'ana', modalidad: 'TELEMEDICINA', id_especialidad: 2, recencia_min: 0, page: 3, page_size: 5 })
      .subscribe();

    const req = httpMock.expectOne(
      (r) => r.url === `${base}/pacientes` && r.params.get('q') === 'ana' &&
        r.params.get('modalidad') === 'TELEMEDICINA' && r.params.get('id_especialidad') === '2' &&
        r.params.get('recencia_min') === '0' && r.params.get('page') === '3' && r.params.get('page_size') === '5',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ items: [], total: 0, page: 3, page_size: 5 });
  });

  it('obtiene el detalle 360 por id', () => {
    service.obtenerPaciente(7).subscribe();
    const req = httpMock.expectOne(`${base}/pacientes/7`);
    expect(req.request.method).toBe('GET');
    req.flush({ id_paciente: 7, nombres: 'Ana', apellidos: 'Pérez' });
  });

  it('crea segmento estático sin id_clinica ni reglas', () => {
    service.crearSegmento({ nombre: 'VIP', tipo: 'ESTATICO', reglas: null }).subscribe();

    const req = httpMock.expectOne(`${base}/segmentos`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ nombre: 'VIP', tipo: 'ESTATICO', reglas: null });
    req.flush({ id_segmento: 1, version: 1, tipo: 'ESTATICO', reglas: null, total_miembros: 0, ultimo_recalculo: null });
  });

  it('crea segmento dinámico con reglas cerradas y actualiza con version', () => {
    const reglas: ReglasSegmento = {
      condiciones: [
        { campo: 'recencia_dias', operador: 'lte', valor: 30 },
        { campo: 'monto_pagado', operador: 'between', valor: [100, 500] },
        { campo: 'modalidad', operador: 'in', valor: ['TELEMEDICINA', 'PRESENCIAL'] },
      ],
    };
    service.crearSegmento({ nombre: 'Fieles', tipo: 'DINAMICO', reglas }).subscribe();

    const creacion = httpMock.expectOne(`${base}/segmentos`);
    expect(creacion.request.method).toBe('POST');
    expect(creacion.request.body).toEqual({ nombre: 'Fieles', tipo: 'DINAMICO', reglas });
    creacion.flush({ id_segmento: 2, version: 1, tipo: 'DINAMICO', reglas, total_miembros: 0, ultimo_recalculo: null });

    service.actualizarSegmento(2, { version: 2, nombre: 'Fieles v2', estado: 'ACTIVO' }).subscribe();
    const parche = httpMock.expectOne(`${base}/segmentos/2`);
    expect(parche.request.method).toBe('PATCH');
    expect(parche.request.body).toEqual({ version: 2, nombre: 'Fieles v2', estado: 'ACTIVO' });
    parche.flush({ id_segmento: 2, version: 3 });
  });

  it('recalcula y consulta miembros y recalculos', () => {
    service.recalcularSegmento(2).subscribe();
    const rec = httpMock.expectOne(`${base}/segmentos/2/recalcular`);
    expect(rec.request.method).toBe('POST');
    expect(rec.request.body).toEqual({});
    rec.flush({ id_recalculo: 9, generacion: 2, estado: 'COMPLETADO', total: 4, fecha_referencia: '2026-12-09' });

    service.listarMiembros(2, 1, 50).subscribe();
    const miembros = httpMock.expectOne(
      (r) => r.url === `${base}/segmentos/2/miembros` && r.params.get('page') === '1' && r.params.get('page_size') === '50',
    );
    miembros.flush({ items: [], total: 0, page: 1, page_size: 50 });

    service.listarRecalculos(2).subscribe();
    const historial = httpMock.expectOne((r) => r.url === `${base}/segmentos/2/recalculos`);
    historial.flush({ items: [], total: 0, page: 1, page_size: 20 });
  });

  it('agrega y retira miembros por id de paciente', () => {
    service.agregarMiembro(2, 5).subscribe();
    const alta = httpMock.expectOne(`${base}/segmentos/2/miembros`);
    expect(alta.request.method).toBe('POST');
    expect(alta.request.body).toEqual({ id_paciente: 5 });
    alta.flush({ id_paciente: 5, origen: 'ESTATICO', asignado_por: 90, fecha_asignacion: '2026-12-09T12:00:00Z' });

    service.retirarMiembro(2, 5).subscribe();
    const baja = httpMock.expectOne(`${base}/segmentos/2/miembros/5`);
    expect(baja.request.method).toBe('DELETE');
    baja.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('consulta el dashboard con ventana cerrada de 6 o 12 meses', () => {
    service.dashboard(12).subscribe();
    const req = httpMock.expectOne(
      (r) => r.url === `${base}/dashboard` && r.params.get('meses') === '12',
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      periodo: { desde: '2025-12-09', hasta: '2026-12-09', meses: 12 },
      retencion: { disponible: true, valor: 33.3, cohorte: 3, retenidos: 1 },
      puntos_emitidos: 120,
      puntos_canjeados: 40,
      redencion: { disponible: true, valor: 33.3 },
      conversion: { disponible: false, valor: null, causa: 'SIN_BASE_DE_CALCULO' },
      generado_en: '2026-12-09T12:00:00Z',
    });
  });
});
