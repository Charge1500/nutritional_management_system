/// <summary>
/// Tabla estática con scroll horizontal en pantallas pequeñas.
/// headers = array de títulos de columna; children = filas <tr> renderizadas
/// por el consumidor dentro de tbody. Pensada para tablas simples no
/// ordenables; para tablas ordenables usa ReportTable.
/// </summary>
/// <param name="headers">Array de strings con los títulos de columna.</param>
/// <param name="children">Filas (<tr>) inyectadas en tbody.</param>
export const Table = ({ headers = [], children }) => {
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
      <table className="min-w-full divide-y divide-gray-200 bg-surface text-sm text-left">
        <thead className="bg-gray-50">
          <tr>
            {headers.map((header, idx) => (
              <th key={idx} className="px-6 py-3 font-medium text-content-muted">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {children}
        </tbody>
      </table>
    </div>
  );
};