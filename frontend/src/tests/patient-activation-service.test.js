import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

vi.mock('../services/api', () => ({
  api: {
    post: vi.fn(),
  },
}));

import { api } from '../services/api';
import { activarPaciente } from '../services/userService';

/// <summary>
/// Suite del servicio activarPaciente (activación administrativa de pacientes).
/// Mockea api.post para aislar el servicio del backend real.
/// Verifica: envío de contraseña+correo al endpoint correcto, omisión del
/// campo correo cuando no se proporciona, y propagación de errores del backend
/// (CUENTA_NO_PENDIENTE, EMAIL_EN_USO, DATOS_INVALIDOS, NO_ENCONTRADO,
/// SIN_PERMISO) sin envolverlos ni transformarlos.
/// </summary>
describe('Servicio de activación administrativa de pacientes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('envía contraseña y correo al endpoint del paciente', async () => {
    const pacienteActivado = {
      id_usuario: 16,
      nombre: 'Karina Núñez',
      email: 'karina@menus.local',
      rol: 'paciente',
      estado_cuenta: 'activa',
    };

    api.post.mockResolvedValueOnce({
      data: pacienteActivado,
    });

    const resultado = await activarPaciente(16, {
      contrasena: 'clave-inicial',
      email: 'karina@menus.local',
    });

    expect(api.post).toHaveBeenCalledWith(
      '/pacientes/16/activar',
      {
        contrasena: 'clave-inicial',
        email: 'karina@menus.local',
      },
    );

    expect(resultado).toEqual(pacienteActivado);
    expect(resultado.estado_cuenta).toBe('activa');
    expect(resultado.rol).toBe('paciente');
  });

  it('omite el correo cuando no se proporciona', async () => {
    api.post.mockResolvedValueOnce({
      data: {
        id_usuario: 16,
        nombre: 'Karina Núñez',
        email: 'karina16@menus.local',
        rol: 'paciente',
        estado_cuenta: 'activa',
      },
    });

    await activarPaciente(16, {
      contrasena: 'clave-inicial',
    });

    expect(api.post).toHaveBeenCalledWith(
      '/pacientes/16/activar',
      {
        contrasena: 'clave-inicial',
      },
    );
  });

  it.each([
    [
      'CUENTA_NO_PENDIENTE',
      409,
    ],
    [
      'EMAIL_EN_USO',
      409,
    ],
    [
      'DATOS_INVALIDOS',
      422,
    ],
    [
      'NO_ENCONTRADO',
      404,
    ],
    [
      'SIN_PERMISO',
      403,
    ],
  ])(
    'propaga el error %s recibido del backend',
    async (codigo, status) => {
      const errorBackend = {
        response: {
          status,
          data: {
            codigo,
            mensaje: `Error ${codigo}`,
            campos: null,
          },
        },
      };

      api.post.mockRejectedValueOnce(errorBackend);

      await expect(
        activarPaciente(16, {
          contrasena: 'clave-inicial',
        }),
      ).rejects.toBe(errorBackend);

      expect(api.post).toHaveBeenCalledWith(
        '/pacientes/16/activar',
        {
          contrasena: 'clave-inicial',
        },
      );
    },
  );
});