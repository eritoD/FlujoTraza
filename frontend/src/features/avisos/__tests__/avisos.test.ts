import { describe, expect, it } from "vitest";
import { crearMockApi } from "@/services/mock/mockApi";
import { interpretarVistos, unirVistos } from "../useAvisosVistos";

const actor = { personaId: "jorge-munoz" };

describe("avisos vistos", () => {
  it("recupera almacenamiento vacío o dañado y descarta valores inválidos", () => {
    for (const texto of [null, "invalido", "{}", "null"]) expect(interpretarVistos(texto)).toEqual([]);
    expect(interpretarVistos('["aviso:1",null,1,"",{},"aviso:1","aviso:2"]')).toEqual(["aviso:1", "aviso:2"]);
  });
  it("conserva vistos previos y mantiene nuevos los avisos que no se han leído", () => {
    const anteriores = ["atrasada:1"];
    const vistos = unirVistos(anteriores, ["stock:2", "atrasada:1"]);
    expect(vistos).toEqual(["atrasada:1", "stock:2"]);
    expect(anteriores).toEqual(["atrasada:1"]);
    expect(["atrasada:1", "stock:2", "nuevo:3"].filter((id) => !vistos.includes(id))).toEqual(["nuevo:3"]);
  });
});

describe("datos del bloque y de la ficha", () => {
  it("aplica el mismo proyecto y grupo a resumen, avisos, solicitudes y movimientos", async () => {
    const api = crearMockApi();
    const base = (await api.listSolicitudes({ estados: ["nueva"], tipo: "epp" }))[0];
    const filtro = { proyectoId: base.proyectoId, grupoId: base.grupoId };
    const antes = await api.getResumenLogistica(filtro);
    await api.tomarSolicitud(base.id, actor);
    expect((await api.getResumenLogistica(filtro)).sinTomar).toBe(antes.sinTomar - 1);
    for (const s of await api.listSolicitudes(filtro)) expect(s).toMatchObject(filtro);
    for (const a of await api.listAvisos(filtro)) expect(a).toMatchObject(filtro);
    const actividad = await api.listActividadLogistica({ ...filtro, limite: 5 });
    expect(actividad.length).toBeLessThanOrEqual(5);
    expect(actividad.some((e) => e.solicitudId === base.id && e.tipo === "tomada")).toBe(true);
    for (const e of actividad) expect(await api.getSolicitud(e.solicitudId)).toMatchObject(filtro);
  });
  it("muestra tres líneas y limita los faltantes al técnico correspondiente", async () => {
    const api = crearMockApi();
    const solicitud = (await api.listSolicitudes({ tipo: "epp", estados: ["nueva"] })).find((s) => s.modalidad === "grupal")!;
    const tomada = await api.tomarSolicitud(solicitud.id, actor);
    const [linea, otra] = tomada.lineas;
    // Hecho histórico en el snapshot; el aplicativo externo es dueño del stock.
    Object.assign(api.store.solicitudesHechos.get(tomada.id)!.lineas[0].items[0], { estado: "faltante", nota: "Llega el 18 nov" });
    const propias = await api.listSolicitudes({ ingresoId: linea.ingresoId });
    expect(new Set(propias.map((s) => s.tipo))).toEqual(new Set(["epp", "suite", "herramientas"]));
    expect(propias.flatMap((s) => s.lineas.filter((l) => l.ingresoId === linea.ingresoId).flatMap((l) => l.items)).filter((i) => i.estado === "faltante")[0].nota).toBe("Llega el 18 nov");
    const ajenas = await api.listSolicitudes({ ingresoId: otra.ingresoId });
    expect(ajenas.flatMap((s) => s.lineas.filter((l) => l.ingresoId === otra.ingresoId).flatMap((l) => l.items)).filter((i) => i.estado === "faltante")).toHaveLength(0);
  });
});
