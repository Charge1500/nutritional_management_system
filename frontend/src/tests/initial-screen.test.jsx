
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '../hooks/useAuth';
import { AppRoutes } from '../routes/AppRoutes';

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn(),
  },
  TOKEN_STORAGE_KEY: 'access_token',
  USER_STORAGE_KEY: 'usuario',
}));

describe('Pantalla inicial de NutriVital', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('muestra el login de NutriVital al entrar en la página inicial', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>,
    );

    // La página no debe quedar vacía: debe mostrar la identidad del sistema.
    expect(
      await screen.findByText(/NutriVital/i),
    ).toBeInTheDocument();

    expect(
      screen.getByText(/Sistema de Gestión Nutricional/i),
    ).toBeInTheDocument();

    // Debe mostrarse el formulario de inicio de sesión.
    expect(
      screen.getByText('Inicia sesión en tu cuenta'),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('ID de usuario o correo'),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText('Contraseña'),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Ingresar' }),
    ).toBeInTheDocument();
  });
});
