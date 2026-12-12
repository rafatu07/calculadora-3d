// Prazo de produção: placas, horas de impressão e acabamento, dias e data prevista.
import type { Cfg } from "./calc";

export type Prazo = {
  quantidade: number;
  placas: number;
  horasPlaca: number;
  horasImpressao: number;
  horasAcabamento: number;
  diasImpressao: number;
  diasAcabamento: number;
  dias: number;
  folga: number;
  data: Date;
};

export function inicioDoDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function dataDeISO(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function paraISO(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + mm + "-" + dd;
}

function fimDeSemana(d: Date): boolean {
  const w = d.getDay();
  return w === 0 || w === 6;
}

// Avança n dias de trabalho a partir de d. Com n = 0 devolve o próprio dia (ou o próximo dia útil).
export function somarDiasTrabalho(d: Date, n: number, fimSemana: boolean): Date {
  const r = inicioDoDia(d);
  if (!fimSemana) while (fimDeSemana(r)) r.setDate(r.getDate() + 1);
  let faltam = n;
  while (faltam > 0) {
    r.setDate(r.getDate() + 1);
    if (fimSemana || !fimDeSemana(r)) faltam--;
  }
  return r;
}

const fmtData = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
export function formatarData(d: Date): string {
  return fmtData.format(d).replace(/\./g, "");
}

export function calcularPrazo(p: { horas: number; minutos: number; acabamento: number; pecasPlaca: number }, quantidade: number, inicio: Date, c: Cfg): Prazo {
  const qtd = Math.max(1, Math.round(quantidade || 1));
  const porPlaca = Math.max(1, Math.round(p.pecasPlaca || 1));
  const placas = Math.ceil(qtd / porPlaca);
  const horasPlaca = (p.horas || 0) + (p.minutos || 0) / 60;
  const horasImpressao = placas * horasPlaca + placas * ((c.prazoTrocaMin || 0) / 60);
  const horasAcabamento = qtd * ((p.acabamento || 0) / 60);
  const hDiaImp = c.prazoHorasDia > 0 ? c.prazoHorasDia : 12;
  const hDiaAcab = c.prazoAcabHorasDia > 0 ? c.prazoAcabHorasDia : 2;
  const diasImpressao = Math.ceil(horasImpressao / hDiaImp - 1e-9);
  const diasAcabamento = Math.ceil(horasAcabamento / hDiaAcab - 1e-9);
  const dias = Math.max(1, diasImpressao, diasAcabamento);
  const folga = Math.max(0, Math.round(c.prazoFolgaDias || 0));
  const fimSemana = c.prazoFimSemana !== false;
  // o dia de início conta como primeiro dia de produção; a folga entra depois
  const data = somarDiasTrabalho(inicio, dias - 1 + folga, fimSemana);
  return { quantidade: qtd, placas, horasPlaca, horasImpressao, horasAcabamento, diasImpressao, diasAcabamento, dias, folga, data };
}
