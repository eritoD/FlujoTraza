import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FilaCatastro } from "@/domain/types";
import { crearMockApi } from "@/services/mock/mockApi";
import { TablaCatastro } from "../TablaCatastro";
import { filtroCatastroDesdeUrl, agruparCatastro, leerCantidad } from "../presentacion";
import { listaCompra } from "../listaCompra";

const actor = { personaId: "jorge-munoz" };

describe("filtros del catastro", () => {
  it("usa días hábiles desde el corte y normaliza parámetros inválidos", async () => {
    const contexto = await crearMockApi().getContexto();
    const filtro = filtroCatastroDesdeUrl(new URLSearchParams("categoria=cuenta&proyecto=no-existe&plazo=invalido"), contexto);
    expect(filtro).toMatchObject({ categoria: undefined, proyectoId: undefined, plazoHasta: "2026-11-19", soloConFaltante: false });
    expect(filtroCatastroDesdeUrl(new URLSearchParams("plazo=10"), contexto).plazoHasta).toBe("2026-11-26");
    expect(filtroCatastroDesdeUrl(new URLSearchParams("categoria=herramienta&proyecto=ftth-norte&plazo=todo&faltante=1"), contexto)).toEqual({ categoria: "herramienta", proyectoId: "ftth-norte", plazoHasta: undefined, soloConFaltante: true });
  });
  it("admite cero y rechaza vacíos, negativos, decimales y cantidades inseguras", () => {
    expect(leerCantidad("0")).toBe(0);
    expect(leerCantidad(" 24 ")).toBe(24);
    for (const texto of ["", " ", "-1", "1.5", "NaN", "Infinity", "1e3", "9007199254740992"]) expect(leerCantidad(texto), texto).toBeNull();
  });
});

describe("presentación por talla y lista de compra", () => {
  it("suma cada talla sin compensar faltantes con excedentes de otras tallas", async () => {
    const base = (await crearMockApi().getCatastro()).filas[0];
    const filas: FilaCatastro[] = [
      { ...base, skuId: "ropa:L", itemId: "ropa", talla: "L", necesario: 1, enBodega: 10, disponible: 10, faltante: 0, aComprar: 0 },
      { ...base, skuId: "ropa:S", itemId: "ropa", talla: "S", necesario: 5, enBodega: 0, disponible: 0, faltante: 5, aComprar: 4 },
    ];
    const [grupo] = agruparCatastro(filas);
    expect(grupo.filas.map((f) => f.talla)).toEqual(["S", "L"]);
    expect(grupo).toMatchObject({ necesario: 6, enBodega: 10, faltante: 5, aComprar: 4 });
    expect(filas[0].talla).toBe("L");
  });
  it("copia solo cantidades por comprar e incluye talla y total", async () => {
    const api = crearMockApi();
    const catastro = await api.getCatastro();
    const texto = listaCompra(catastro);
    const porComprar = catastro.filas.filter((f) => f.aComprar > 0);
    expect(texto.match(/^• /gm)).toHaveLength(porComprar.length);
    expect(texto).toContain(`Total por comprar: ${catastro.totales.unidadesAComprar} unidades.`);
    for (const f of porComprar) expect(texto).toContain(`${f.nombre} · talla ${f.talla ?? "única"}: ${f.aComprar}`);
    expect(listaCompra({ ...catastro, filas: [] })).toContain("Total por comprar: 0 unidades.");
  });
  it("renderiza subtotales, cantidades y botones accesibles sin requerir DOM", async () => {
    const catastro = await crearMockApi().getCatastro();
    const html = renderToStaticMarkup(createElement(TablaCatastro, { filas: catastro.filas, onAbrir: () => undefined }));
    expect(html).toContain("Subtotal ·");
    expect(html).toContain("Por comprar");
    expect(html).toContain("Ver necesidades y ajustar stock de");
    expect(html.match(/<tbody>/g)).toHaveLength(new Set(catastro.filas.map((f) => f.itemId)).size);
    expect(renderToStaticMarkup(createElement(TablaCatastro, { filas: [], onAbrir: () => undefined }))).toContain("No hay necesidades para los filtros elegidos.");
  });
});

describe("stock y coherencia con avisos", () => {
  it("actualiza compras y conserva el aviso declarado hasta resolver el ítem", async () => {
    const api = crearMockApi();
    const solicitud = (await api.listSolicitudes({ soloConFaltaStock: true }))[0];
    const item = solicitud.lineas.flatMap((l) => l.items).find((i) => i.estado === "faltante")!;
    const antes = (await api.getCatastro()).filas.find((f) => f.skuId === item.skuId)!;
    await api.ajustarStock(item.skuId, { ...actor, enBodega: antes.necesario + 20, enCompra: 0 });
    const despues = (await api.getCatastro()).filas.find((f) => f.skuId === item.skuId)!;
    expect(despues).toMatchObject({ enBodega: antes.necesario + 20, faltante: 0, aComprar: 0, faltanteDeclarado: true, nivel: "warn" });
    expect(listaCompra({ ...(await api.getCatastro()), filas: [despues] })).not.toContain("• ");
    expect((await api.listAvisos()).some((a) => a.id === `falta_stock:${solicitud.id}`)).toBe(true);
    const faltantes = solicitud.lineas.flatMap((l) => l.items).filter((i) => i.estado === "faltante");
    await api.actualizarItems(solicitud.id, { ...actor, itemIds: faltantes.map((i) => i.id), estado: "pendiente" });
    expect((await api.listAvisos()).some((a) => a.id === `falta_stock:${solicitud.id}`)).toBe(false);
  });
});
