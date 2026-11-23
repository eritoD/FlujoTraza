/**
 * Paquete C: ayudas de presentación y recorrido del ciclo completo de una solicitud grupal de EPP
 * tal como lo hace la pantalla (consolidado por ítem y talla → reservar, faltante, entrega parcial, resolver, entregar).
 */
import { describe, expect, it } from "vitest";
import { lineasEntregables } from "@/domain/solicitudes";
import { ApiError } from "@/services/api";
import { crearMockApi } from "@/services/mock/mockApi";
import { consolidar, estadoFila, idsEnEstado, mensajeAccion, resumenQueSePide, textoEspera, tituloSolicitud } from "../apoyo";

const actor = { personaId: "jorge-munoz" };

describe("textos", () => {
  it("explica la espera por área", () => {
    expect(textoEspera(["cuenta"])).toBe("Espera a TI: Cuenta y correo");
    expect(textoEspera(["epp", "caemOn"])).toBe("Espera a Logística: EPP por talla · Espera a Capacitación: CAEM online");
  });

  it("traduce los errores del servicio a frases claras", () => {
    expect(mensajeAccion(new ApiError("conflicto", "Camila Vera ya tomó esta solicitud."))).toMatch(/^Camila Vera ya tomó/);
    expect(
      mensajeAccion(new ApiError("stock_insuficiente", "x", { disponible: 1, solicitado: 3 })),
    ).toContain("Se necesitan 3 y en bodega quedan 1 disponibles");
    expect(
      mensajeAccion(new ApiError("linea_bloqueada", "La entrega a Ana espera otra tarea.", { bloqueadaPor: ["cuenta"] })),
    ).toContain("Espera a TI: Cuenta y correo");
    expect(mensajeAccion(new ApiError("red", "fetch failed"))).toMatch(/conexión/);
  });
});

describe("ciclo completo de una solicitud grupal de EPP desde la pantalla", () => {
  it("tomar, reservar, faltante, entrega parcial, resolver y entregar el resto", async () => {
    const api = crearMockApi();
    const ctx = await api.getContexto();
    const candidatas = (await api.listSolicitudes({ tipo: "epp", estados: ["nueva"] })).filter((s) => s.modalidad === "grupal");
    expect(candidatas.length).toBeGreaterThan(0);
    const base = candidatas[0];
    expect(tituloSolicitud(base)).toMatch(/^EPP para \d+ técnicos$/);
    expect(resumenQueSePide(base)).toMatch(/técnicos · \d+ unidades$/);

    let d = await api.tomarSolicitud(base.id, actor);
    expect(d.estado).toBe("tomada");
    expect(d.accionesDisponibles).toContain("iniciar_preparacion");

    // Otra persona no puede tomarla: conflicto con frase clara.
    await expect(api.tomarSolicitud(base.id, { personaId: "camila-vera" })).rejects.toMatchObject({ codigo: "conflicto" });

    // El faltante va en una fila que pide un solo técnico, para poder entregar al resto.
    const filas = consolidar(d, ctx.catalogo);
    const lineasPorFila = (f: (typeof filas)[number]) => new Set(f.items.map((x) => x.linea.id)).size;
    const filaFaltante = filas.find((f) => lineasPorFila(f) === 1 && f.porEstado.pendiente > 0)!;
    expect(filaFaltante).toBeDefined();
    const lineaAfectada = filaFaltante.items[0].linea.id;

    d = await api.actualizarItems(d.id, { ...actor, itemIds: idsEnEstado(filaFaltante, ["pendiente"]), estado: "faltante", nota: "llega el 18 nov" });
    expect(d.estado).toBe("en_preparacion");
    expect(d.faltaStock).toBe(true);
    expect(estadoFila(consolidar(d, ctx.catalogo).find((f) => f.skuId === filaFaltante.skuId)!).texto).toBe("Falta stock");

    // Reservar el resto fila por fila; si no alcanza, se repone stock (como haría el catastro).
    for (const f of consolidar(d, ctx.catalogo)) {
      if (f.skuId === filaFaltante.skuId) continue;
      const ids = idsEnEstado(f, ["pendiente"]);
      if (!ids.length) continue;
      try {
        d = await api.actualizarItems(d.id, { ...actor, itemIds: ids, estado: "reservado" });
      } catch (e) {
        expect((e as ApiError).codigo).toBe("stock_insuficiente");
        await api.ajustarStock(f.skuId, { ...actor, enBodega: 999 });
        d = await api.actualizarItems(d.id, { ...actor, itemIds: ids, estado: "reservado" });
      }
    }
    expect(d.accionesDisponibles).not.toContain("marcar_lista");

    // Entrega parcial: todos menos el técnico con faltante.
    const parciales = lineasEntregables(d).map((l) => l.id);
    expect(parciales).not.toContain(lineaAfectada);
    expect(parciales.length).toBe(d.contadores.lineas - 1);
    d = await api.entregarLineas(d.id, { ...actor, lineaIds: parciales });
    expect(d.estado).toBe("en_preparacion");
    expect(d.contadores.lineasEntregadas).toBe(parciales.length);

    // Resolver el faltante: llega el stock y se reserva.
    await api.ajustarStock(filaFaltante.skuId, { ...actor, enBodega: 999 });
    const filaAhora = consolidar(d, ctx.catalogo).find((f) => f.skuId === filaFaltante.skuId)!;
    d = await api.actualizarItems(d.id, { ...actor, itemIds: idsEnEstado(filaAhora, ["faltante"]), estado: "reservado" });
    expect(d.faltaStock).toBe(false);
    expect(d.accionesDisponibles).toContain("marcar_lista");

    d = await api.cambiarEstadoSolicitud(d.id, { ...actor, estado: "lista" });
    expect(d.estado).toBe("lista");
    d = await api.entregarLineas(d.id, { ...actor, lineaIds: lineasEntregables(d).map((l) => l.id) });
    expect(d.estado).toBe("entregada");
    expect(d.plazo.texto).toMatch(/^Entregada /);

    // La tarea EPP de cada técnico queda cerrada para la jefatura.
    for (const l of d.lineas.filter((x) => x.estado !== "anulada")) {
      const ing = await api.getIngreso(l.ingresoId);
      expect(ing.tareas.epp.cerradaEl).not.toBeNull();
    }
  });
});
