import {
  describe,
  it,
  expect,
  beforeEach,
  vi,
} from "vitest";

import {
  render,
  screen,
  within,
  waitFor,
  act,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import { AdminRequests } from "../pages/Admin/AdminRequests";

import { api } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { exportTableToPdf } from "../utils/exportToPdf";

// ============================================================
// MOCKS
// ============================================================

// Simula el cliente HTTP sin sustituir el servicio de solicitudes.
vi.mock("../services/api", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    patch: vi.fn(),
  },
}));

// Permite controlar la sesión del usuario autenticado.
vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

// Evita generar archivos PDF reales durante las pruebas.
vi.mock("../utils/exportToPdf", () => ({
  exportTableToPdf: vi.fn(),
}));

// ============================================================
// DATOS DE PRUEBA
// ============================================================

const ADMIN = {
  id_usuario: 1,
  nombre: "Administrador",
  rol: "admin",
};

const USERS = {
  ana: {
    id_usuario: 6,
    nombre: "Ana Lopez",
  },

  daniel: {
    id_usuario: 9,
    nombre: "Daniel Ruiz",
  },

  hector: {
    id_usuario: 13,
    nombre: "Héctor Varela",
  },

  alberto: {
    id_usuario: 2,
    nombre: "Dr. Alberto Cabrera",
  },

  elena: {
    id_usuario: 3,
    nombre: "Lic. Elena Torres",
  },

  raimundo: {
    id_usuario: 4,
    nombre: "Lic. Raimundo Peña",
  },

  sofia: {
    id_usuario: 5,
    nombre: "Lic. Sofía Valdés",
  },
};

// Incluye solicitudes de ambos tipos, ambos estados,
// ambos subtipos y valoraciones vinculadas.
const REQUESTS = [
  {
    id_solicitud: 6,
    tipo: "revalorizacion",
    subtipo: null,
    remitente: USERS.ana,
    destinatario: USERS.alberto,
    fecha_solicitud: "2026-12-14T05:25:00",
    estado: "pendiente",
    descripcion: "Solicito revisar los nuevos consumos.",
    id_valoracion: null,
  },

  {
    id_solicitud: 2,
    tipo: "revalorizacion",
    subtipo: null,
    remitente: USERS.daniel,
    destinatario: USERS.raimundo,
    fecha_solicitud: "2026-10-30T09:30:00",
    estado: "pendiente",
    descripcion: "Solicito revisar mi plan nutricional.",
    id_valoracion: null,
  },

  {
    id_solicitud: 3,
    tipo: "revalorizacion",
    subtipo: null,
    remitente: USERS.hector,
    destinatario: USERS.sofia,
    fecha_solicitud: "2026-10-15T10:00:00",
    estado: "atendida",
    descripcion: "Quisiera una nueva evaluación.",
    id_valoracion: 29,
  },

  {
    id_solicitud: 1,
    tipo: "revalorizacion",
    subtipo: null,
    remitente: USERS.ana,
    destinatario: USERS.elena,
    fecha_solicitud: "2026-10-14T09:00:00",
    estado: "atendida",
    descripcion: "No estoy de acuerdo con la valoración.",
    id_valoracion: 28,
  },

  {
    id_solicitud: 5,
    tipo: "nutricionista",
    subtipo: "alimento",
    remitente: USERS.raimundo,
    destinatario: USERS.sofia,
    fecha_solicitud: "2026-10-02T08:30:00",
    estado: "pendiente",
    descripcion: "Falta registrar un alimento bajo en sodio.",
    id_valoracion: null,
  },

  {
    id_solicitud: 4,
    tipo: "nutricionista",
    subtipo: "menu",
    remitente: USERS.elena,
    destinatario: USERS.alberto,
    fecha_solicitud: "2026-10-01T08:00:00",
    estado: "atendida",
    descripcion: "Necesito un menú proteico.",
    id_valoracion: null,
  },
];

const NEW_REQUEST = {
  id_solicitud: 7,
  tipo: "nutricionista",
  subtipo: "alimento",
  remitente: USERS.elena,
  destinatario: USERS.raimundo,
  fecha_solicitud: "2026-12-15T10:00:00",
  estado: "pendiente",
  descripcion: "Registrar un alimento nuevo.",
  id_valoracion: null,
};

const SERVER_ERROR = {
  response: {
    status: 500,
    data: {
      codigo: "ERROR_SERVIDOR",
      mensaje: "Error interno del servidor",
      campos: null,
    },
  },
};

const PERMISSION_ERROR = {
  response: {
    status: 403,
    data: {
      codigo: "SIN_PERMISO",
      mensaje: "No tiene permiso para esta operación.",
      campos: null,
    },
  },
};

// ============================================================
// FUNCIONES AUXILIARES
// ============================================================

// Permite controlar cuándo termina una petición.
function createDeferred() {
  let resolve;

  const promise = new Promise((res) => {
    resolve = res;
  });

  return {
    promise,
    resolve,
  };
}

// Simula el endpoint real de solicitudes.
function mockApi(requests = REQUESTS) {
  api.get.mockImplementation(async (url) => {
    if (url === "/solicitudes") {
      return {
        data: requests,
      };
    }

    throw new Error(
      `Endpoint inesperado: ${url}`
    );
  });
}

// Configura el usuario autenticado.
function mockUser(user = ADMIN) {
  useAuth.mockReturnValue({
    user,
  });
}

// Devuelve el componente real de auditoría.
function reportElement() {
  return (
    <MemoryRouter>
      <AdminRequests />
    </MemoryRouter>
  );
}

// Renderiza la pantalla de auditoría.
function renderPage() {
  return render(reportElement());
}

// Espera a que aparezca la tabla de solicitudes.
async function waitForResults() {
  return screen.findByRole("table");
}

// Obtiene las filas de datos, excluyendo el encabezado.
function getRows() {
  return within(
    screen.getByRole("table")
  )
    .getAllByRole("row")
    .slice(1);
}

// Obtiene los valores visibles de una columna.
function getColumnValues(index) {
  return getRows().map(
    (row) =>
      within(row)
        .getAllByRole("cell")[index]
        .textContent.trim()
  );
}

// Obtiene los identificadores en el orden visible.
function getRequestIds() {
  return getColumnValues(0).map(
    (value) =>
      Number(value.replace("#", ""))
  );
}

// Obtiene la fila correspondiente a una solicitud.
function getRequestRow(id) {
  return getRows().find(
    (row) =>
      within(row)
        .getAllByRole("cell")[0]
        .textContent.trim() === `#${id}`
  );
}

// Obtiene el valor de un indicador estadístico.
function getSummaryValue(label) {
  return screen.getByText(label, {
    selector: "p",
    exact: true,
  }).nextElementSibling.textContent.trim();
}

// Obtiene un botón mediante su nombre exacto.
function getButton(name) {
  return screen.getByRole("button", {
    name,
    exact: true,
  });
}

// Obtiene un selector de filtros.
function getSelect(label) {
  return screen.getByRole("combobox", {
    name: label,
    exact: true,
  });
}

// Obtiene el campo de búsqueda.
function getSearchInput() {
  return screen.getByRole("textbox", {
    name: "Buscar solicitud",
  });
}

// Cambia un filtro utilizando la interfaz real.
async function selectFilter(
  user,
  label,
  value
) {
  await user.selectOptions(
    getSelect(label),
    value
  );
}

// Obtiene el botón de ordenamiento de una columna.
function getSortButton(label) {
  return within(
    screen.getByRole("table")
  ).getByRole("button", {
    name: label,
    exact: true,
  });
}

// Abre el detalle de una solicitud.
async function openDetails(user, id) {
  await user.click(
    getButton(
      `Ver detalle de solicitud ${id}`
    )
  );
}

// Obtiene el botón de exportación.
function getExportButton() {
  return getButton(
    "Exportar tabla a PDF"
  );
}

// Compara textos usando el criterio de ordenamiento
// utilizado por el hook compartido.
function compareText(a, b) {
  return a.localeCompare(b, "es", {
    numeric: true,
    sensitivity: "base",
  });
}

// ============================================================
// CONFIGURACIÓN DE CADA PRUEBA
// ============================================================

beforeEach(() => {
  vi.resetAllMocks();

  mockUser();
  mockApi();
});

// ============================================================
// CARGA INICIAL Y CONSULTA HTTP
// ============================================================

describe(
  "Auditoría de solicitudes - Carga inicial",
  () => {

    it("muestra el encabezado de la auditoría", async () => {
      renderPage();

      expect(
        screen.getByRole("heading", {
          level: 1,
          name: "Auditoría de solicitudes",
        })
      ).toBeInTheDocument();

      await waitForResults();
    });

    it("consulta todas las solicitudes sin restricciones", async () => {
      renderPage();

      await waitForResults();

      expect(api.get).toHaveBeenCalledTimes(1);

      expect(api.get).toHaveBeenCalledWith(
        "/solicitudes",
        {
          params: {},
        }
      );
    });

    it("muestra el estado de carga inicial", async () => {
      const pending = createDeferred();

      api.get.mockReturnValueOnce(
        pending.promise
      );

      renderPage();

      expect(
        screen.getByText(
          "Cargando solicitudes..."
        )
      ).toBeInTheDocument();

      expect(
        screen.queryByRole("table")
      ).not.toBeInTheDocument();

      expect(
        getButton("Actualizar listado")
      ).toBeDisabled();

      expect(
        getExportButton()
      ).toBeDisabled();

      await act(async () => {
        pending.resolve({
          data: REQUESTS,
        });
      });

      await waitForResults();
    });

    it("muestra todas las solicitudes devueltas por el backend", async () => {
      renderPage();

      await waitForResults();

      expect(getRows()).toHaveLength(6);

      expect(
        getRequestIds()
      ).toEqual([
        6, 2, 3, 1, 5, 4,
      ]);

      expect(
        screen.getByText(
          "6 de 6 solicitudes"
        )
      ).toBeInTheDocument();
    });

    it("muestra las nueve columnas de auditoría", async () => {
      renderPage();

      const table =
        await waitForResults();

      const headers = within(table)
        .getAllByRole("columnheader");

      expect(headers).toHaveLength(9);

      [
        "ID",
        "Tipo",
        "Subtipo",
        "Remitente",
        "Destinatario",
        "Fecha y hora",
        "Estado",
        "Descripción",
        "Valoración vinculada",
      ].forEach((label) => {
        expect(
          within(table).getByRole(
            "button",
            {
              name: label,
              exact: true,
            }
          )
        ).toBeInTheDocument();
      });
    });

  }
);

// ============================================================
// INDICADORES ESTADÍSTICOS
// ============================================================

describe(
  "Auditoría de solicitudes - Estadísticas",
  () => {

    it("calcula el total de solicitudes", async () => {
      renderPage();

      await waitForResults();

      expect(
        getSummaryValue(
          "Total de solicitudes"
        )
      ).toBe("6");
    });

    it("calcula las solicitudes pendientes", async () => {
      renderPage();

      await waitForResults();

      expect(
        getSummaryValue("Pendientes")
      ).toBe("3");
    });

    it("calcula las solicitudes atendidas", async () => {
      renderPage();

      await waitForResults();

      expect(
        getSummaryValue("Atendidas")
      ).toBe("3");
    });

    it("calcula el porcentaje de solicitudes atendidas", async () => {
      renderPage();

      await waitForResults();

      expect(
        getSummaryValue(
          "Porcentaje atendido"
        )
      ).toBe("50.0 %");
    });

    it("calcula la distribución por tipo", async () => {
      renderPage();

      await waitForResults();

      expect(
        getSummaryValue(
          "Revalorizaciones"
        )
      ).toBe("4");

      expect(
        getSummaryValue(
          "Solicitudes de nutricionistas"
        )
      ).toBe("2");
    });

    it("maneja correctamente una lista vacía", async () => {
      mockApi([]);

      renderPage();

      expect(
        await screen.findByText(
          "No hay solicitudes registradas"
        )
      ).toBeInTheDocument();

      expect(
        getSummaryValue(
          "Total de solicitudes"
        )
      ).toBe("0");

      expect(
        getSummaryValue("Pendientes")
      ).toBe("0");

      expect(
        getSummaryValue("Atendidas")
      ).toBe("0");

      expect(
        getSummaryValue(
          "Porcentaje atendido"
        )
      ).toBe("—");

      expect(
        getSummaryValue(
          "Revalorizaciones"
        )
      ).toBe("0");

      expect(
        getSummaryValue(
          "Solicitudes de nutricionistas"
        )
      ).toBe("0");

      expect(
        getExportButton()
      ).toBeDisabled();
    });

  }
);

// ============================================================
// FILTROS Y BÚSQUEDAS
// ============================================================

describe(
  "Auditoría de solicitudes - Filtros",
  () => {

    it("establece inicialmente todos los filtros sin restricciones", async () => {
      renderPage();

      await waitForResults();

      expect(
        getSelect("Tipo de solicitud")
      ).toHaveValue("todos");

      expect(
        getSelect("Subtipo")
      ).toHaveValue("todos");

      expect(
        getSelect("Estado")
      ).toHaveValue("todos");

      expect(
        getSearchInput()
      ).toHaveValue("");

      expect(
        getButton("Limpiar filtros")
      ).toBeDisabled();
    });

    it("filtra las solicitudes de revalorización", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await selectFilter(
        user,
        "Tipo de solicitud",
        "revalorizacion"
      );

      expect(
        getRequestIds()
      ).toEqual([
        6, 2, 3, 1,
      ]);

      expect(
        screen.getByText(
          "4 de 6 solicitudes"
        )
      ).toBeInTheDocument();
    });

    it("filtra las solicitudes de nutricionistas", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await selectFilter(
        user,
        "Tipo de solicitud",
        "nutricionista"
      );

      expect(
        getRequestIds()
      ).toEqual([5, 4]);
    });

    it.each([
      ["menu", [4]],
      ["alimento", [5]],
    ])(
      "filtra por subtipo %s",
      async (subtype, expected) => {
        const user = userEvent.setup();

        renderPage();

        await waitForResults();

        await selectFilter(
          user,
          "Subtipo",
          subtype
        );

        expect(
          getRequestIds()
        ).toEqual(expected);
      }
    );

    it.each([
      ["pendiente", [6, 2, 5]],
      ["atendida", [3, 1, 4]],
    ])(
      "filtra por estado %s",
      async (state, expected) => {
        const user = userEvent.setup();

        renderPage();

        await waitForResults();

        await selectFilter(
          user,
          "Estado",
          state
        );

        expect(
          getRequestIds()
        ).toEqual(expected);
      }
    );

    it("combina filtros de tipo, subtipo y estado", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await selectFilter(
        user,
        "Tipo de solicitud",
        "nutricionista"
      );

      await selectFilter(
        user,
        "Subtipo",
        "alimento"
      );

      await selectFilter(
        user,
        "Estado",
        "pendiente"
      );

      expect(
        getRequestIds()
      ).toEqual([5]);
    });

    it("limpia y deshabilita el subtipo al seleccionar revalorización", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await selectFilter(
        user,
        "Subtipo",
        "menu"
      );

      await selectFilter(
        user,
        "Tipo de solicitud",
        "revalorizacion"
      );

      expect(
        getSelect("Subtipo")
      ).toHaveValue("todos");

      expect(
        getSelect("Subtipo")
      ).toBeDisabled();

      expect(
        getRequestIds()
      ).toEqual([
        6, 2, 3, 1,
      ]);
    });

    it("busca por remitente sin distinguir mayúsculas ni acentos", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await user.type(
        getSearchInput(),
        "  HECTOR  "
      );

      expect(
        getRequestIds()
      ).toEqual([3]);
    });

    it("busca por destinatario", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await user.type(
        getSearchInput(),
        "Alberto Cabrera"
      );

      expect(
        getRequestIds()
      ).toEqual([6, 4]);
    });

    it("busca por descripción", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await user.type(
        getSearchInput(),
        "bajo en sodio"
      );

      expect(
        getRequestIds()
      ).toEqual([5]);
    });

    it("busca por identificador de valoración", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await user.type(
        getSearchInput(),
        "29"
      );

      expect(
        getRequestIds()
      ).toEqual([3]);
    });

    it("restaura todos los filtros y resultados", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await selectFilter(
        user,
        "Tipo de solicitud",
        "nutricionista"
      );

      await selectFilter(
        user,
        "Subtipo",
        "alimento"
      );

      await selectFilter(
        user,
        "Estado",
        "pendiente"
      );

      await user.type(
        getSearchInput(),
        "sodio"
      );

      await user.click(
        getButton("Limpiar filtros")
      );

      expect(
        getSelect("Tipo de solicitud")
      ).toHaveValue("todos");

      expect(
        getSelect("Subtipo")
      ).toHaveValue("todos");

      expect(
        getSelect("Estado")
      ).toHaveValue("todos");

      expect(
        getSearchInput()
      ).toHaveValue("");

      expect(getRows()).toHaveLength(6);
    });

    it("muestra la ausencia de coincidencias sin alterar las estadísticas ni consultar nuevamente el backend", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await user.type(
        getSearchInput(),
        "Solicitud inexistente"
      );

      expect(
        screen.getByText(
          "No se encontraron solicitudes"
        )
      ).toBeInTheDocument();

      expect(
        screen.queryByRole("table")
      ).not.toBeInTheDocument();

      expect(
        getSummaryValue(
          "Total de solicitudes"
        )
      ).toBe("6");

      expect(
        getSummaryValue(
          "Porcentaje atendido"
        )
      ).toBe("50.0 %");

      expect(
        getExportButton()
      ).toBeDisabled();

      expect(
        api.get
      ).toHaveBeenCalledTimes(1);
    });

  }
);

// ============================================================
// ORDENAMIENTO
// ============================================================

describe(
  "Auditoría de solicitudes - Ordenamiento",
  () => {

    it("ordena numéricamente por identificador", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      const button = getSortButton("ID");

      await user.click(button);

      expect(
        getRequestIds()
      ).toEqual([
        1, 2, 3, 4, 5, 6,
      ]);

      await user.click(button);

      expect(
        getRequestIds()
      ).toEqual([
        6, 5, 4, 3, 2, 1,
      ]);
    });

    it.each([
      {
        label: "Tipo",
        index: 1,
      },
      {
        label: "Subtipo",
        index: 2,
      },
      {
        label: "Remitente",
        index: 3,
      },
      {
        label: "Destinatario",
        index: 4,
      },
      {
        label: "Estado",
        index: 6,
      },
      {
        label: "Descripción",
        index: 7,
      },
    ])(
      "ordena alfabéticamente por $label",
      async ({ label, index }) => {
        const user = userEvent.setup();

        renderPage();

        await waitForResults();

        const initialValues =
          getColumnValues(index);

        const ascending =
          [...initialValues].sort(
            compareText
          );

        const descending =
          [...initialValues].sort(
            (a, b) => compareText(b, a)
          );

        const button =
          getSortButton(label);

        await user.click(button);

        expect(
          getColumnValues(index)
        ).toEqual(ascending);

        await user.click(button);

        expect(
          getColumnValues(index)
        ).toEqual(descending);
      }
    );

    it("ordena las fechas cronológicamente", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      const button =
        getSortButton("Fecha y hora");

      await user.click(button);

      expect(
        getRequestIds()
      ).toEqual([
        4, 5, 1, 3, 2, 6,
      ]);

      await user.click(button);

      expect(
        getRequestIds()
      ).toEqual([
        6, 2, 3, 1, 5, 4,
      ]);
    });

    it("ordena las valoraciones numéricamente y mantiene los valores ausentes al final", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      const button = getSortButton(
        "Valoración vinculada"
      );

      await user.click(button);

      expect(
        getColumnValues(8)
      ).toEqual([
        "28",
        "29",
        "—",
        "—",
        "—",
        "—",
      ]);

      await user.click(button);

      expect(
        getColumnValues(8)
      ).toEqual([
        "29",
        "28",
        "—",
        "—",
        "—",
        "—",
      ]);
    });

  }
);

// ============================================================
// DETALLES DE SOLICITUDES
// ============================================================

describe(
  "Auditoría de solicitudes - Detalles",
  () => {

    it("abre el detalle de una solicitud", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await openDetails(user, 3);

      expect(
        screen.getByRole("heading", {
          name: "Solicitud #3",
        })
      ).toBeInTheDocument();

      expect(
        getButton(
          "Ver detalle de solicitud 3"
        )
      ).toHaveAttribute(
        "aria-expanded",
        "true"
      );

      expect(
        screen.getByText("#29", {
          exact: true,
        })
      ).toBeInTheDocument();

      expect(
        screen.getByRole("heading", {
          name:
            "Descripción de la solicitud",
        })
      ).toBeInTheDocument();
    });

    it("muestra cuando no existe una valoración vinculada", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await openDetails(user, 6);

      expect(
        screen.getByText(
          "Sin valoración vinculada"
        )
      ).toBeInTheDocument();
    });

    it("muestra correctamente una descripción ausente", async () => {
      mockApi([
        {
          ...REQUESTS[0],
          descripcion: null,
        },
      ]);

      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      expect(
        within(
          getRequestRow(6)
        ).getByText("Sin descripción")
      ).toBeInTheDocument();

      await openDetails(user, 6);

      expect(
        screen.getAllByText(
          "Sin descripción"
        )
      ).toHaveLength(2);
    });

    it("cierra el detalle mediante su botón", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await openDetails(user, 3);

      await user.click(
        getButton("Cerrar detalle")
      );

      expect(
        screen.queryByRole("heading", {
          name: "Solicitud #3",
        })
      ).not.toBeInTheDocument();

      expect(
        getButton(
          "Ver detalle de solicitud 3"
        )
      ).toHaveAttribute(
        "aria-expanded",
        "false"
      );
    });

    it("cierra el detalle al seleccionar nuevamente la misma solicitud", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await openDetails(user, 3);
      await openDetails(user, 3);

      expect(
        screen.queryByRole("heading", {
          name: "Solicitud #3",
        })
      ).not.toBeInTheDocument();
    });

    it("cambia el detalle al seleccionar otra solicitud", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await openDetails(user, 3);
      await openDetails(user, 1);

      expect(
        screen.queryByRole("heading", {
          name: "Solicitud #3",
        })
      ).not.toBeInTheDocument();

      expect(
        screen.getByRole("heading", {
          name: "Solicitud #1",
        })
      ).toBeInTheDocument();

      expect(
        screen.getByText("#28", {
          exact: true,
        })
      ).toBeInTheDocument();
    });

    it("cierra el detalle al cambiar un filtro sin realizar peticiones adicionales", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await openDetails(user, 3);

      expect(
        api.get
      ).toHaveBeenCalledTimes(1);

      await selectFilter(
        user,
        "Estado",
        "pendiente"
      );

      expect(
        screen.queryByRole("heading", {
          name: "Solicitud #3",
        })
      ).not.toBeInTheDocument();

      expect(
        api.get
      ).toHaveBeenCalledTimes(1);
    });

  }
);

// ============================================================
// ACTUALIZACIÓN DEL LISTADO
// ============================================================

describe(
  "Auditoría de solicitudes - Actualización",
  () => {

    it("vuelve a consultar el backend al actualizar", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await user.click(
        getButton("Actualizar listado")
      );

      await waitForResults();

      expect(
        api.get
      ).toHaveBeenCalledTimes(2);

      expect(
        api.get
      ).toHaveBeenLastCalledWith(
        "/solicitudes",
        {
          params: {},
        }
      );
    });

    it("incorpora las nuevas solicitudes devueltas por el backend", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      mockApi([
        NEW_REQUEST,
        ...REQUESTS,
      ]);

      await user.click(
        getButton("Actualizar listado")
      );

      await waitFor(() => {
        expect(
          getRequestIds()
        ).toEqual([
          7, 6, 2, 3, 1, 5, 4,
        ]);
      });

      expect(
        getSummaryValue(
          "Total de solicitudes"
        )
      ).toBe("7");

      expect(
        getSummaryValue("Pendientes")
      ).toBe("4");
    });

    it("conserva los filtros al actualizar", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await selectFilter(
        user,
        "Tipo de solicitud",
        "nutricionista"
      );

      mockApi([
        NEW_REQUEST,
        ...REQUESTS,
      ]);

      await user.click(
        getButton("Actualizar listado")
      );

      await waitFor(() => {
        expect(
          getRequestIds()
        ).toEqual([7, 5, 4]);
      });

      expect(
        getSelect("Tipo de solicitud")
      ).toHaveValue("nutricionista");
    });

    it("cierra el detalle y bloquea las acciones mientras actualiza", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await openDetails(user, 3);

      const pending = createDeferred();

      api.get.mockReturnValueOnce(
        pending.promise
      );

      await user.click(
        getButton("Actualizar listado")
      );

      expect(
        screen.queryByRole("heading", {
          name: "Solicitud #3",
        })
      ).not.toBeInTheDocument();

      expect(
        getButton("Actualizar listado")
      ).toBeDisabled();

      expect(
        getExportButton()
      ).toBeDisabled();

      expect(
        getSearchInput()
      ).toBeDisabled();

      expect(
        getSelect("Estado")
      ).toBeDisabled();

      await act(async () => {
        pending.resolve({
          data: REQUESTS,
        });
      });

      await waitForResults();

      expect(
        getSearchInput()
      ).toBeEnabled();
    });

  }
);

// ============================================================
// ERRORES Y REINTENTOS
// ============================================================

describe(
  "Auditoría de solicitudes - Errores",
  () => {

    it("maneja los errores internos del servidor", async () => {
      api.get.mockRejectedValueOnce(
        SERVER_ERROR
      );

      renderPage();

      expect(
        await screen.findByRole("alert")
      ).toBeInTheDocument();

      expect(
        screen.queryByRole("table")
      ).not.toBeInTheDocument();

      expect(
        getExportButton()
      ).toBeDisabled();
    });

    it("maneja los errores de permisos", async () => {
      api.get.mockRejectedValueOnce(
        PERMISSION_ERROR
      );

      renderPage();

      expect(
        await screen.findByRole("alert")
      ).toBeInTheDocument();

      expect(
        screen.queryByRole("table")
      ).not.toBeInTheDocument();
    });

    it("maneja los errores de conexión", async () => {
      api.get.mockRejectedValueOnce(
        new Error("Network Error")
      );

      renderPage();

      expect(
        await screen.findByRole("alert")
      ).toBeInTheDocument();

      expect(
        getSearchInput()
      ).toBeDisabled();

      expect(
        getSelect("Estado")
      ).toBeDisabled();
    });

    it("rechaza una respuesta que no contiene una lista", async () => {
      api.get.mockResolvedValueOnce({
        data: {
          error: "Respuesta inválida",
        },
      });

      renderPage();

      expect(
        await screen.findByRole("alert")
      ).toBeInTheDocument();

      expect(
        screen.queryByRole("table")
      ).not.toBeInTheDocument();
    });

    it("permite reintentar después de un error", async () => {
      const user = userEvent.setup();

      api.get.mockRejectedValueOnce(
        SERVER_ERROR
      );

      renderPage();

      await screen.findByRole("alert");

      await user.click(
        screen.getByRole("button", {
          name: /Reintentar/i,
        })
      );

      await waitForResults();

      expect(getRows()).toHaveLength(6);

      expect(
        screen.queryByRole("alert")
      ).not.toBeInTheDocument();

      expect(
        getExportButton()
      ).toBeEnabled();
    });

    it("no conserva resultados antiguos cuando falla una actualización", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      api.get.mockRejectedValueOnce(
        SERVER_ERROR
      );

      await user.click(
        getButton("Actualizar listado")
      );

      await screen.findByRole("alert");

      expect(
        screen.queryByRole("table")
      ).not.toBeInTheDocument();

      expect(
        screen.queryByText(
          "Total de solicitudes",
          {
            selector: "p",
            exact: true,
          }
        )
      ).not.toBeInTheDocument();

      expect(
        getExportButton()
      ).toBeDisabled();
    });

  }
);

// ============================================================
// EXPORTACIÓN A PDF
// ============================================================

describe(
  "Auditoría de solicitudes - Exportaciones",
  () => {

    it("exporta la tabla completa de solicitudes", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await user.click(
        getExportButton()
      );

      expect(
        exportTableToPdf
      ).toHaveBeenCalledTimes(1);

      expect(
        exportTableToPdf
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          title:
            "Auditoría de solicitudes",

          fileName:
            "auditoria-solicitudes",

          rows: REQUESTS,

          columns: expect.any(Array),

          subtitle: expect.any(String),
        })
      );
    });

    it("exporta exclusivamente las solicitudes filtradas", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await selectFilter(
        user,
        "Estado",
        "atendida"
      );

      await user.click(
        getExportButton()
      );

      const exported =
        exportTableToPdf.mock.calls[0][0];

      expect(
        exported.rows.map(
          (row) => row.id_solicitud
        )
      ).toEqual([3, 1, 4]);
    });

    it("conserva el orden seleccionado en el PDF", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await user.click(
        getSortButton("ID")
      );

      await user.click(
        getExportButton()
      );

      const exported =
        exportTableToPdf.mock.calls[0][0];

      expect(
        exported.rows.map(
          (row) => row.id_solicitud
        )
      ).toEqual([
        1, 2, 3, 4, 5, 6,
      ]);
    });

    it("incluye los filtros aplicados en el subtítulo", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await selectFilter(
        user,
        "Tipo de solicitud",
        "nutricionista"
      );

      await selectFilter(
        user,
        "Subtipo",
        "alimento"
      );

      await selectFilter(
        user,
        "Estado",
        "pendiente"
      );

      await user.type(
        getSearchInput(),
        "sodio"
      );

      await user.click(
        getExportButton()
      );

      const exported =
        exportTableToPdf.mock.calls[0][0];

      expect(
        exported.subtitle
      ).toContain(
        "Tipo: Nutricionista"
      );

      expect(
        exported.subtitle
      ).toContain(
        "Subtipo: Creación de alimento"
      );

      expect(
        exported.subtitle
      ).toContain(
        "Estado: Pendiente"
      );

      expect(
        exported.subtitle
      ).toContain(
        "Búsqueda: sodio"
      );

      expect(
        exported.subtitle
      ).toContain("Resultados: 1");

      expect(
        exported.subtitle
      ).toContain("Fecha:");
    });

    it("exporta las nueve columnas y conserva las descripciones completas", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await user.click(
        getExportButton()
      );

      const exported =
        exportTableToPdf.mock.calls[0][0];

      expect(
        exported.columns.map(
          (column) => column.label
        )
      ).toEqual([
        "ID",
        "Tipo",
        "Subtipo",
        "Remitente",
        "Destinatario",
        "Fecha y hora",
        "Estado",
        "Descripción",
        "Valoración vinculada",
      ]);

      const descriptionColumn =
        exported.columns.find(
          (column) =>
            column.key === "descripcion"
        );

      expect(
        descriptionColumn.getText(
          REQUESTS[0]
        )
      ).toBe(
        REQUESTS[0].descripcion
      );

      const valuationColumn =
        exported.columns.find(
          (column) =>
            column.key === "id_valoracion"
        );

      expect(
        valuationColumn.getText(
          REQUESTS[0]
        )
      ).toBe("—");

      expect(
        valuationColumn.getText(
          REQUESTS[2]
        )
      ).toBe("29");
    });

    it("impide exportar cuando no existen resultados", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await user.type(
        getSearchInput(),
        "Sin coincidencias posibles"
      );

      expect(
        getExportButton()
      ).toBeDisabled();

      await user.click(
        getExportButton()
      );

      expect(
        exportTableToPdf
      ).not.toHaveBeenCalled();
    });

    it("maneja los errores de exportación y permite volver a exportar", async () => {
      const user = userEvent.setup();

      exportTableToPdf
        .mockImplementationOnce(() => {
          throw new Error(
            "Error de PDF"
          );
        });

      renderPage();

      await waitForResults();

      await user.click(
        getExportButton()
      );

      expect(
        screen.getByRole("alert")
      ).toHaveTextContent(
        "No se pudo exportar la tabla a PDF."
      );

      expect(
        getExportButton()
      ).toBeEnabled();

      await user.click(
        getExportButton()
      );

      expect(
        exportTableToPdf
      ).toHaveBeenCalledTimes(2);

      expect(
        screen.queryByRole("alert")
      ).not.toBeInTheDocument();
    });

  }
);

// ============================================================
// SESIÓN DEL USUARIO
// ============================================================

describe(
  "Auditoría de solicitudes - Sesión",
  () => {

    it("reinicia los filtros cuando cambia el usuario", async () => {
      const user = userEvent.setup();

      const view = renderPage();

      await waitForResults();

      await selectFilter(
        user,
        "Estado",
        "atendida"
      );

      await user.type(
        getSearchInput(),
        "Hector"
      );

      mockUser({
        ...ADMIN,
        id_usuario: 15,
        nombre: "Otro administrador",
      });

      view.rerender(
        reportElement()
      );

      await waitForResults();

      expect(
        getSelect("Estado")
      ).toHaveValue("todos");

      expect(
        getSearchInput()
      ).toHaveValue("");

      expect(getRows()).toHaveLength(6);

      expect(
        api.get
      ).toHaveBeenCalledTimes(2);
    });

    it("reinicia el detalle y el ordenamiento cuando cambia la sesión", async () => {
      const user = userEvent.setup();

      const view = renderPage();

      await waitForResults();

      await user.click(
        getSortButton("ID")
      );

      await openDetails(user, 3);

      mockUser({
        ...ADMIN,
        id_usuario: 15,
      });

      view.rerender(
        reportElement()
      );

      await waitForResults();

      expect(
        getRequestIds()
      ).toEqual([
        6, 2, 3, 1, 5, 4,
      ]);

      expect(
        screen.queryByRole("heading", {
          name: "Solicitud #3",
        })
      ).not.toBeInTheDocument();
    });

    it("ignora respuestas correspondientes a una sesión anterior", async () => {
      const pending = createDeferred();

      api.get.mockReturnValueOnce(
        pending.promise
      );

      const view = renderPage();

      expect(
        screen.getByText(
          "Cargando solicitudes..."
        )
      ).toBeInTheDocument();

      mockUser({
        ...ADMIN,
        id_usuario: 15,
      });

      mockApi([
        NEW_REQUEST,
      ]);

      view.rerender(
        reportElement()
      );

      await waitForResults();

      expect(
        getRequestIds()
      ).toEqual([7]);

      await act(async () => {
        pending.resolve({
          data: REQUESTS,
        });
      });

      expect(
        getRequestIds()
      ).toEqual([7]);

      expect(
        getSummaryValue(
          "Total de solicitudes"
        )
      ).toBe("1");
    });

  }
);

// ============================================================
// COMPORTAMIENTO DE SOLO LECTURA
// ============================================================

describe(
  "Auditoría de solicitudes - Solo lectura",
  () => {

    it("no ofrece acciones para modificar o atender solicitudes", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await openDetails(user, 6);

      expect(
        screen.queryByRole("button", {
          name: /atender solicitud/i,
        })
      ).not.toBeInTheDocument();

      expect(
        screen.queryByRole("button", {
          name: /eliminar solicitud/i,
        })
      ).not.toBeInTheDocument();

      expect(
        screen.queryByRole("button", {
          name: /editar solicitud/i,
        })
      ).not.toBeInTheDocument();

      expect(
        screen.queryByRole("button", {
          name: /crear solicitud/i,
        })
      ).not.toBeInTheDocument();
    });

    it("no realiza peticiones de escritura al utilizar la auditoría", async () => {
      const user = userEvent.setup();

      renderPage();

      await waitForResults();

      await selectFilter(
        user,
        "Estado",
        "pendiente"
      );

      await openDetails(user, 6);

      await user.click(
        getButton("Cerrar detalle")
      );

      await user.click(
        getSortButton("ID")
      );

      await user.click(
        getExportButton()
      );

      await user.click(
        getButton("Actualizar listado")
      );

      await waitForResults();

      expect(
        api.post
      ).not.toHaveBeenCalled();

      expect(
        api.put
      ).not.toHaveBeenCalled();

      expect(
        api.delete
      ).not.toHaveBeenCalled();

      expect(
        api.patch
      ).not.toHaveBeenCalled();
    });

  }
);