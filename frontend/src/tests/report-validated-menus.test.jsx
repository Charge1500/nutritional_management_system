import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  render,
  screen,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import { ReportValidatedMenus } from '../pages/Reports/ReportValidatedMenus';

import {
  getReviewerOptions,
  getMenusValidatedByReviewer,
} from '../services/reportService';


vi.mock('../services/reportService', () => ({
  getReviewerOptions: vi.fn(),
  getMenusValidatedByReviewer: vi.fn(),
}));

/// <summary>
/// Helper: renderiza ReportValidatedMenus dentro de MemoryRouter.
/// </summary>
const renderReport = () => {
  return render(
    <MemoryRouter>
      <ReportValidatedMenus />
    </MemoryRouter>
  );
};

/// <summary>
/// Pruebas de Reporte 3: menús validados por revisor.
/// Verifica carga del selector de revisores (sin consultar el reporte aún),
/// consulta al seleccionar revisor, estado vacío y error de carga del selector.
/// </summary>
describe('Reporte 3: Menús validados por revisor', () => {

  beforeEach(() => {
    vi.clearAllMocks();

    getReviewerOptions.mockResolvedValue([
      {
        id: '2',
        name: 'Alberto Cabrera',
      },
    ]);

    getMenusValidatedByReviewer.mockResolvedValue([]);
  });


  it('carga los revisores autorizados en el selector', async () => {
    renderReport();

    const selector = await screen.findByRole(
      'combobox',
      { name: 'Revisor' }
    );

    expect(selector).toBeInTheDocument();

    expect(
      await screen.findByRole('option', {
        name: 'Alberto Cabrera',
      })
    ).toBeInTheDocument();

    expect(getReviewerOptions).toHaveBeenCalledOnce();

    // No se consulta el reporte hasta seleccionar un revisor.
    expect(
      getMenusValidatedByReviewer
    ).not.toHaveBeenCalled();
  });


  it('consulta y muestra los menús validados por el revisor seleccionado', async () => {
    const user = userEvent.setup();

    getMenusValidatedByReviewer.mockResolvedValueOnce([
      {
        id: '4',
        name: 'Diabética - Plan base',
        validatedAt: '2026-09-17T11:00:00',
        result: 'aprobado',
        observations: 'Menú revisado correctamente.',
      },
    ]);

    renderReport();

    const selector = await screen.findByRole(
      'combobox',
      { name: 'Revisor' }
    );

    await user.selectOptions(selector, '2');

    expect(
      getMenusValidatedByReviewer
    ).toHaveBeenCalledWith(2);

    expect(
      await screen.findByText('Diabética - Plan base')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Aprobado')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Menú revisado correctamente.')
    ).toBeInTheDocument();
  });


  it('muestra el estado vacío cuando el revisor no ha validado menús', async () => {
    const user = userEvent.setup();

    getMenusValidatedByReviewer.mockResolvedValueOnce([]);

    renderReport();

    const selector = await screen.findByRole(
      'combobox',
      { name: 'Revisor' }
    );

    await user.selectOptions(selector, '2');

    expect(
      getMenusValidatedByReviewer
    ).toHaveBeenCalledWith(2);

    expect(
      await screen.findByText(
        'Este revisor aún no ha validado menús.'
      )
    ).toBeInTheDocument();
  });


  it('muestra un error comprensible si no se pueden cargar los revisores', async () => {
    getReviewerOptions.mockRejectedValueOnce(
      new Error('Error de conexión')
    );

    renderReport();

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'No se pudo cargar la lista de revisores.'
    );
  });

});
