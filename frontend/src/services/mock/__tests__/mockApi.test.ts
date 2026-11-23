/**
 * Cobertura de estados del mock (§4.3) y ciclo completo de una solicitud de EPP (§10.3).
 */
import { describe, expect, it } from "vitest";
import { ApiError } from "../../api";
import { crearMockApi } from "../mockApi";

const actor = { personaId: "jorge-munoz" };

describe("cobertura de estados del mock", () => {
  const api = crearMockApi();
  const sols = api.store.solicitudes();

  it("hay al menos una solicitud en cada estado abierto", () => {
    for (const e of ["nueva", "tomada", "en_preparacion", "lista"] as const) {
      expect(sols.some((s) => s.estado === e), e).toBe(true);
    }
  });
  it("al menos dos con falta de stock", () => {
    expect(sols.filter((s) => s.faltaStock).length).toBeGreaterThanOrEqual(2);
  });
  it("al menos una atrasada sin tomar", () => {
    expect(sols.some((s) => s.estado === "nueva" && !s.enEspera && s.plazo.diasRestantes < 0)).toBe(true);
  });
  it("al menos tres SKU con faltante en el catastro", async () => {
    const c = await api.getCatastro();
    expect(c.filas.filter((f) => f.faltante > 0).length).toBeGreaterThanOrEqual(3);
  });
  it("las Suite bloqueadas por TI quedan en espera", () => {
    const espera = sols.filter((s) => s.enEspera);
    expect(espera.length).toBeGreaterThan(0);
    for (const s of espera) expect(s.plazo.texto).toBe("En espera de TI");
  });
  it("hay avisos de los tipos principales", async () => {
    const tipos = new Set((await api.listAvisos()).map((a) => a.tipo));
    for (const t of ["solicitud_atrasada", "falta_stock", "solicitud_por_vencer"] as const) expect(tipos.has(t), t).toBe(true);
  });
  it("es determinista", () => {
    const otra = crearMockApi();
    expect(JSON.stringify(otra.store.solicitudes())).toBe(JSON.stringify(sols));
    expect(JSON.stringify([...otra.store.stock.values()])).toBe(JSON.stringify([...api.store.stock.values()]));
  });
});

describe("ciclo completo de una solicitud de EPP", () => {
  it("tomar, reservar, marcar lista y entregar cierra la tarea epp y descuenta stock", async () => {
    const api = crearMockApi();
    const [sol] = await api.listSolicitudes({ tipo: "epp", estados: ["nueva"], q: "" });
    const elegida = (await api.listSolicitudes({ tipo: "epp", estados: ["nueva"] })).find((s) => s.modalidad === "grupal") ?? sol;
    const id = elegida.id;

    // Asegurar stock suficiente para todo lo pedido.
    const necesidad = new Map<string, number>();
    for (const l of elegida.lineas) if (l.estado !== "anulada") for (const i of l.items) necesidad.set(i.skuId, (necesidad.get(i.skuId) ?? 0) + i.cantidad);
    for (const [skuId, n] of necesidad) await api.ajustarStock(skuId, { ...actor, enBodega: (api.store.stock.get(skuId)!.enBodega) + n });
    const antes = await api.getCatastro();
    const bodegaAntes = new Map(antes.filas.map((f) => [f.skuId, f.enBodega]));

    let d = await api.tomarSolicitud(id, actor);
    expect(d.estado).toBe("tomada");
    expect(d.responsableId).toBe("jorge-munoz");
    expect(d.accionesDisponibles).toContain("iniciar_preparacion");

    await expect(api.tomarSolicitud(id, { personaId: "camila-vera" })).rejects.toMatchObject({ codigo: "conflicto" });

    const itemIds = d.lineas.filter((l) => l.estado !== "anulada").flatMap((l) => l.items.map((i) => i.id));
    d = await api.actualizarItems(id, { ...actor, itemIds, estado: "reservado" });
    expect(d.estado).toBe("en_preparacion");
    expect(d.accionesDisponibles).toContain("marcar_lista");

    d = await api.cambiarEstadoSolicitud(id, { ...actor, estado: "lista" });
    expect(d.estado).toBe("lista");

    const lineaIds = d.lineas.filter((l) => l.estado === "lista").map((l) => l.id);
    d = await api.entregarLineas(id, { ...actor, lineaIds });
    expect(d.estado).toBe("entregada");
    expect(d.plazo.texto).toBe("Entregada 12 nov");
    expect(d.historial[0].texto).toBe("Solicitud entregada completa");

    for (const l of d.lineas) {
      if (l.estado === "anulada") continue;
      const ing = await api.getIngreso(l.ingresoId);
      expect(ing.tareas.epp.cerradaEl).toBe("2026-11-12");
      expect(["ok", "tarde"]).toContain(ing.tareas.epp.estado);
    }

    const despues = await api.getCatastro();
    for (const [skuId, n] of necesidad) {
      const st = api.store.stock.get(skuId)!;
      expect(st.enBodega).toBe((bodegaAntes.get(skuId) ?? st.enBodega + n) - n);
    }
    expect(despues.filas.some((f) => f.demanda.some((x) => x.solicitudId === id))).toBe(false);

    const actividad = await api.listActividadLogistica({ limite: 3 });
    expect(actividad[0].solicitudId).toBe(id);
  });
});

describe("errores de las mutaciones", () => {
  it("no_encontrado", async () => {
    const api = crearMockApi();
    await expect(api.getSolicitud("SOL-9999")).rejects.toBeInstanceOf(ApiError);
    await expect(api.getSolicitud("SOL-9999")).rejects.toMatchObject({ codigo: "no_encontrado" });
  });

  it("transicion_invalida al marcar lista con ítems sin reservar", async () => {
    const api = crearMockApi();
    const s = (await api.listSolicitudes({ estados: ["tomada"], tipo: "herramientas" }))[0];
    await api.cambiarEstadoSolicitud(s.id, { ...actor, personaId: s.responsableId!, estado: "en_preparacion" });
    await expect(api.cambiarEstadoSolicitud(s.id, { personaId: s.responsableId!, estado: "lista" })).rejects.toMatchObject({ codigo: "transicion_invalida" });
  });

  it("stock_insuficiente al reservar más de lo disponible", async () => {
    const api = crearMockApi();
    const s = (await api.listSolicitudes({ estados: ["tomada"], tipo: "herramientas" }))[0];
    const item = s.lineas[0].items[0];
    await api.ajustarStock(item.skuId, { ...actor, enBodega: 0 });
    await expect(api.actualizarItems(s.id, { personaId: s.responsableId!, itemIds: [item.id], estado: "reservado" })).rejects.toMatchObject({ codigo: "stock_insuficiente" });
  });

  it("linea_bloqueada al entregar herramientas antes del CAEM práctico", async () => {
    const api = crearMockApi();
    const s = (await api.listSolicitudes({ tipo: "herramientas", grupoId: "g11-9" })).find((x) => x.estado === "tomada" || x.estado === "en_preparacion")!;
    const quien = { personaId: s.responsableId! };
    for (const l of s.lineas) for (const i of l.items) await api.ajustarStock(i.skuId, { ...actor, enBodega: 50 });
    const itemIds = s.lineas.flatMap((l) => l.items.filter((i) => i.estado !== "reservado").map((i) => i.id));
    let d = await api.actualizarItems(s.id, { ...quien, itemIds, estado: "reservado" });
    expect(d.lineas[0].bloqueadaPor).toEqual(["caemPr"]);
    expect(d.accionesDisponibles).not.toContain("entregar");
    d = await api.cambiarEstadoSolicitud(s.id, { ...quien, estado: "lista" });
    await expect(api.entregarLineas(s.id, { ...quien, lineaIds: [d.lineas[0].id] })).rejects.toMatchObject({ codigo: "linea_bloqueada" });
  });

  it("marcar faltante activa la marca y saca de lista; liberar devuelve reservas", async () => {
    const api = crearMockApi();
    const s = (await api.listSolicitudes({ estados: ["lista"], tipo: "epp" }))[0];
    const quien = { personaId: s.responsableId! };
    const linea = s.lineas.find((l) => l.estado === "lista")!;
    const d = await api.actualizarItems(s.id, { ...quien, itemIds: [linea.items[0].id], estado: "faltante", nota: "llega el 18 nov" });
    expect(d.estado).toBe("en_preparacion");
    expect(d.faltaStock).toBe(true);
    expect(d.lineas.find((l) => l.id === linea.id)!.items[0].nota).toBe("llega el 18 nov");
    await expect(api.liberarSolicitud(s.id, quien)).rejects.toMatchObject({ codigo: "transicion_invalida" });
  });

  it("validacion de comentario vacío y de ajuste de stock", async () => {
    const api = crearMockApi();
    await expect(api.comentarSolicitud("SOL-0001", { ...actor, texto: "  " })).rejects.toMatchObject({ codigo: "validacion" });
    await expect(api.ajustarStock("casco", { ...actor, enBodega: -1 })).rejects.toMatchObject({ codigo: "validacion" });
    const d = await api.comentarSolicitud("SOL-0001", { ...actor, texto: "Revisado" });
    expect(d.historial[0].tipo).toBe("comentario");
  });

  it("devuelve copias, no referencias del store", async () => {
    const api = crearMockApi();
    const a = await api.getIngreso("ing-01");
    a.tecnico.nombre = "Otro";
    expect((await api.getIngreso("ing-01")).tecnico.nombre).toBe("Matías Araya");
  });
});
