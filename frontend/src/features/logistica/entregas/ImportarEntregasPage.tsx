import { useState } from "react";
import { Boton } from "@/components/Boton";
import { mensajeDeError } from "@/components/EstadoCarga";
import { Panel } from "@/components/Panel";
import { CABECERA_ENTREGAS, type ResultadoEntrega } from "@/domain/importarEntregas";
import { useContexto, useImportarEntregas } from "@/services/queries";

const ETIQUETA = {
  aplicable: "Por confirmar", aplicada: "Aplicada", sin_cambios: "Sin cambios", bloqueada: "Bloqueada", invalida: "No importada",
};

export default function ImportarEntregasPage() {
  const importar = useImportarEntregas();
  const contexto = useContexto().data;
  const [archivo, setArchivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<{ csv: string; filas: ResultadoEntrega[] } | null>(null);
  const [resultado, setResultado] = useState<ResultadoEntrega[] | null>(null);
  const [error, setError] = useState("");
  const [leyendo, setLeyendo] = useState(false);
  const ocupado = importar.isPending || leyendo;
  const aplicables = previa?.filas.filter((r) => r.resultado === "aplicable").map((r) => r.fila) ?? [];

  async function cargar() {
    if (!archivo) return;
    setLeyendo(true);
    setError("");
    setPrevia(null);
    setResultado(null);
    try {
      if (archivo.size > 1_000_000) throw new Error("El archivo supera 1 MB.");
      const csv = await archivo.text();
      setPrevia({ csv, filas: await importar.mutateAsync({ csv }) });
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setLeyendo(false);
    }
  }

  async function confirmar() {
    if (!previa || !aplicables.length) return;
    setError("");
    try {
      const filas = await importar.mutateAsync({ csv: previa.csv, confirmarFilas: aplicables });
      const porFila = new Map(filas.map((r) => [r.fila, r]));
      setResultado(previa.filas.map((r) => porFila.get(r.fila) ?? r));
      setPrevia(null);
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }

  const filas = resultado ?? previa?.filas;
  return (
    <section className="view">
      <Panel titulo="Importar entregas de Logística" bajada="Traza confirma el avance por técnico. No registra movimientos ni modifica el inventario.">
        <p>Formato provisional, pendiente de validar con Bodega. Una fila por técnico y tipo de material. Solo se aceptan entregas efectivas, no asignaciones ni despachos.</p>
        <pre>{CABECERA_ENTREGAS}{"\n"}ing-01,,epp,completa,{contexto?.hoy ?? "2026-11-12"}</pre>
        <p>Usa ID de ingreso o RUT, <code>epp</code> o <code>herramientas</code>, y <code>parcial</code> o <code>completa</code>. Fecha: AAAA-MM-DD.</p>
        <label htmlFor="archivo-entregas">Archivo CSV</label>{" "}
        <input id="archivo-entregas" type="file" accept=".csv,text/csv" disabled={ocupado} onChange={(e) => {
          setArchivo(e.target.files?.[0] ?? null);
          setPrevia(null);
          setResultado(null);
          setError("");
        }} />{" "}
        <Boton disabled={!archivo || ocupado} onClick={() => void cargar()}>Revisar archivo</Boton>
        {error ? <p role="alert">{error}</p> : null}
      </Panel>
      {filas && <Panel titulo={resultado ? "Resultado de la importación" : "Vista previa: aún no se guardó nada"}>
        {resultado && <p role="status">{resultado.filter((r) => r.resultado === "aplicada").length} filas aplicadas.</p>}
        <div className="tbl-wrap">
          <table>
            <thead><tr>{["Fila", "Técnico", "Tipo", "Entrega", "Fecha", "Resultado"].map((t) => <th key={t} scope="col">{t}</th>)}</tr></thead>
            <tbody>{filas.map((r) => <tr key={r.fila}>
              <td>{r.fila}</td><td>{r.tecnico ?? "—"}</td><td>{r.tipo ?? "—"}</td><td>{r.estado ?? "—"}</td><td>{r.fecha ?? "—"}</td>
              <td><b>{ETIQUETA[r.resultado]}</b> · {r.mensaje}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {previa && <Boton variante="primario" disabled={ocupado || !aplicables.length} onClick={() => void confirmar()}>
          Confirmar {aplicables.length} {aplicables.length === 1 ? "fila" : "filas"}
        </Boton>}
      </Panel>}
    </section>
  );
}
