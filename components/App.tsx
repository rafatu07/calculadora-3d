"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PADRAO, calcular, clone, num, brl, fmtN } from "@/lib/calc";
import type { Projeto, Cfg, ProjetoSalvo } from "@/lib/calc";
import { calcularPrazo, dataDeISO, paraISO, formatarData } from "@/lib/prazo";

const LS_CFG_ANTIGO = "calc3d_cfg_v1";
const LS_CFG = "calc3d_cfg_v2";
const LS_PROJ = "calc3d_projetos_v1";
const LS_ULT = "calc3d_ultimo_v1";

const PROJETO_VAZIO: Projeto = { nome: "", horas: 0, minutos: 0, gramas: 0, pecasPlaca: 1, extras: 0, embalagem: 0, acabamento: 0, pesoPacote: 0, mlEnvio: "plataforma", shopeeTipo: "cnpj", quantidade: 1 };

const FONTES = [
  "Filamento: o padrão agora é R$ 100,00 por kg, valor definido por você. Antes o padrão era R$ 74,90, PLA nacional comum no Pix (consulta em 17/11/2026). melhorimpressora3d.com.br/quanto-custa-1-kg-de-filamento-para-impressora-3d/",
  "Mão de obra: o padrão agora é R$ 20,00 por hora, valor definido por você.",
  "Energia: EDP São Paulo, R$ 0,802/kWh sem impostos desde 23/10/2026; cerca de R$ 0,993/kWh com ICMS de 12% e PIS/COFINS (conta de 200 kWh, R$ 198,60). calculadoraenergia.com.br/tarifa/edp-sp. Confira na sua conta de luz.",
  "Potência: Bambu Lab A1, potência média de 95 W imprimindo PLA. wiki.bambulab.com/en/general/power-consumption",
  "Impressora: Bambu Lab A1 a R$ 2.915,10 no Pix (lido em 05/12/2026). filamentonews.com.br/artigos/bambu-lab-baixa-preco-brasil-a1-p1s-combo/",
  "Vida útil de 2.000 horas: valor usado pela calculadora calc3d.com.br, não é dado da Bambu Lab.",
  "Falhas em 5% e lucro em 100%: sugestão inicial, ajuste para a sua realidade.",
  "Mercado Livre: comissão de 10% a 14% no Clássico e 15% a 19% no Premium; padrão 12% e 17%. Tabela de custo de envio (novembro/2026, atualizada em 08/12/2026): nacao.digital/blog/taxas-do-mercado-livre/ e milewa.com.br/blog/taxas-mercado-livre-2026. Custo fixo do Flex: fonte secundária conferida em 13/10/2026.",
  "Shopee: faixas vigentes desde 01/10/2026 (fixo de R$ 4,50 até R$ 79,99). seller.shopee.com.br/edu/article/26839 e multdrop.com.br/taxas-da-shopee/. Programa Frete Grátis sem taxa própria na política atual: hunterhub.com.br/blog/programa-frete-gratis-shopee-vendedor/ (18/10/2026).",
];

const CAMPOS_CFG: [keyof Cfg & string, string, string][] = [
  ["filamentoKg", "Filamento PLA (R$ por kg)", "0.01"],
  ["kwh", "Energia (R$ por kWh)", "0.001"],
  ["potenciaW", "Potência média da impressora (W)", "1"],
  ["custoMaquina", "Valor da impressora (R$)", "0.01"],
  ["vidaUtilH", "Vida útil da impressora (horas)", "1"],
  ["manutencaoH", "Manutenção (R$ por hora)", "0.01"],
  ["maoObraH", "Sua mão de obra (R$ por hora)", "0.01"],
  ["falhaPct", "Margem para falhas (%)", "0.1"],
  ["lucroPct", "Lucro sobre o custo (%)", "1"],
  ["taxaDiretaPct", "Taxa na venda direta, ex.: cartão (%)", "0.1"],
  ["impostoPct", "Imposto sobre a venda, se houver (%)", "0.1"],
];
const CAMPOS_ML: [keyof Cfg & string, string, string][] = [
  ["mlClassicoPct", "Comissão Clássico (%)", "0.1"],
  ["mlPremiumPct", "Comissão Premium (%)", "0.1"],
  ["mlFlexFrete79", "Flex: frete pago por você a partir de R$ 79 (R$)", "0.01"],
];
const CAMPOS_SHOPEE: [keyof Cfg & string, string, string][] = [
  ["shopeeCpf450", "CPF acima de 450 pedidos: adicional por item (R$)", "0.01"],
  ["shopeeFreteGratisExtraPct", "Taxa extra do Frete Grátis, se houver (%)", "0.1"],
];

function ler<T>(chave: string): T | null {
  try { const v = localStorage.getItem(chave); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
}
function gravar(chave: string, v: unknown) {
  try { localStorage.setItem(chave, JSON.stringify(v)); } catch { /* sem armazenamento */ }
}

// Mescla igual à versão anterior: só aceita números finitos e listas não vazias.
function mesclar(base: Cfg, novo: unknown): Cfg {
  const r = clone(base) as Cfg;
  if (!novo || typeof novo !== "object") return r;
  const n = novo as Record<string, unknown>;
  const alvo = r as unknown as Record<string, unknown>;
  Object.keys(base).forEach((k) => {
    if (n[k] === undefined || n[k] === null) return;
    if (Array.isArray((base as Record<string, unknown>)[k])) { if (Array.isArray(n[k]) && (n[k] as unknown[]).length) alvo[k] = clone(n[k]); }
    else if (typeof n[k] === "number" && isFinite(n[k] as number)) alvo[k] = n[k];
    else if (typeof (base as Record<string, unknown>)[k] === "boolean" && typeof n[k] === "boolean") alvo[k] = n[k];
  });
  return r;
}

function carregarCfg(): Cfg {
  const v2 = ler<unknown>(LS_CFG);
  if (v2) return mesclar(PADRAO as Cfg, v2);
  const v1 = ler<Record<string, unknown>>(LS_CFG_ANTIGO);
  const cfg = mesclar(PADRAO as Cfg, v1);
  if (v1) {
    // migração: troca só os valores que ainda estavam no padrão antigo
    if (v1.filamentoKg === 74.9) cfg.filamentoKg = 100;
    if (v1.maoObraH === 0) cfg.maoObraH = 20;
  }
  gravar(LS_CFG, cfg);
  return cfg;
}

function normalizarProjeto(p: Partial<Projeto> | null | undefined): Projeto {
  const r = { ...PROJETO_VAZIO, ...(p || {}) } as Projeto;
  (["horas", "minutos", "gramas", "pecasPlaca", "extras", "embalagem", "acabamento", "pesoPacote"] as const).forEach((k) => { r[k] = num(r[k]); });
  if (!r.pecasPlaca) r.pecasPlaca = 1;
  r.nome = typeof r.nome === "string" ? r.nome : "";
  r.quantidade = Math.max(1, Math.round(num(r.quantidade) || 1));
  if (r.mlEnvio !== "flex") r.mlEnvio = "plataforma";
  if (r.shopeeTipo !== "cpf" && r.shopeeTipo !== "cpf450") r.shopeeTipo = "cnpj";
  return r;
}

/* ---------- Ícones ---------- */
const Icone = ({ d, size = 22 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const D = {
  calc: "M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h4",
  lista: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  menos: "M5 12h14",
  mais: "M12 5v14M5 12h14",
  baixo: "M6 9l6 6 6-6",
  salvar: "M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8",
  novo: "M12 5v14M5 12h14",
  copiar: "M20 9h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1",
  imprimir: "M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z",
};

type Aba = "calcular" | "projetos" | "ajustes";

/* ---------- Campo numérico com botões de mais e menos ---------- */
function CampoNum({ id, rotulo, valor, onChange, passo = 1, sufixo, destaque }: { id: string; rotulo: string; valor: number; onChange: (v: number) => void; passo?: number; sufixo?: string; destaque?: boolean }) {
  const [texto, setTexto] = useState<string>(valor ? String(valor).replace(".", ",") : "");
  const [foco, setFoco] = useState(false);
  const mostrado = foco ? texto : valor ? String(valor).replace(".", ",") : "";
  const mudar = (v: number) => { const nv = Math.max(0, Math.round(v * 100) / 100); onChange(nv); setTexto(nv ? String(nv).replace(".", ",") : ""); };
  return (
    <div className={"campo" + (destaque ? " campo-destaque" : "")}>
      <label htmlFor={id}>{rotulo}</label>
      <div className="campo-linha">
        <button type="button" className="passo" aria-label={"Diminuir " + rotulo} onClick={() => mudar(valor - passo)}><Icone d={D.menos} size={20} /></button>
        <div className="campo-valor">
          <input id={id} type="text" inputMode="decimal" placeholder="0" value={mostrado}
            onFocus={(e) => { setFoco(true); setTexto(valor ? String(valor).replace(".", ",") : ""); e.target.select(); }}
            onBlur={() => setFoco(false)}
            onChange={(e) => { setTexto(e.target.value); onChange(Math.max(0, num(e.target.value))); }} />
          {sufixo && <span className="sufixo">{sufixo}</span>}
        </div>
        <button type="button" className="passo" aria-label={"Aumentar " + rotulo} onClick={() => mudar(valor + passo)}><Icone d={D.mais} size={20} /></button>
      </div>
    </div>
  );
}

function NumCfg({ valor, onChange, step, rotulo }: { valor: number | null; onChange: (v: number) => void; step?: string; rotulo?: string }) {
  return <input type="number" inputMode="decimal" min="0" step={step || "any"} aria-label={rotulo} value={valor == null ? "" : valor} onChange={(e) => onChange(num(e.target.value))} />;
}

export default function App() {
  const [pronto, setPronto] = useState(false);
  const [aba, setAba] = useState<Aba>("calcular");
  const [cfg, setCfg] = useState<Cfg>(() => clone(PADRAO) as Cfg);
  const [proj, setProj] = useState<Projeto>(PROJETO_VAZIO);
  const [projetos, setProjetos] = useState<ProjetoSalvo[]>([]);
  const [atualId, setAtualId] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [msgLista, setMsgLista] = useState("");
  const [detalhes, setDetalhes] = useState(false);
  const [maisOpcoes, setMaisOpcoes] = useState(false);
  const [atacadoAberto, setAtacadoAberto] = useState(false);
  const [prazoAberto, setPrazoAberto] = useState(false);
  const [inicioISO, setInicioISO] = useState("");
  const arqRef = useRef<HTMLInputElement>(null);
  const nomeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setCfg(carregarCfg());
    const lista = ler<ProjetoSalvo[]>(LS_PROJ);
    if (Array.isArray(lista)) setProjetos(lista);
    const ult = ler<Partial<Projeto>>(LS_ULT);
    if (ult) {
      const p = normalizarProjeto(ult);
      setProj(p);
      if (p.pecasPlaca > 1 || p.extras || p.embalagem || p.acabamento || p.pesoPacote) setMaisOpcoes(true);
    }
    setInicioISO(paraISO(new Date()));
    setPronto(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => { if (pronto) gravar(LS_ULT, proj); }, [proj, pronto]);
  useEffect(() => { if (pronto) gravar(LS_CFG, cfg); }, [cfg, pronto]);

  const r = useMemo(() => calcular(proj, cfg, { mlEnvio: proj.mlEnvio, shopeeTipo: proj.shopeeTipo }), [proj, cfg]);
  const cu = r.custo;
  const set = <K extends keyof Projeto>(k: K, v: Projeto[K]) => setProj((p) => ({ ...p, [k]: v }));
  const setCfgK = (k: string, v: number) => setCfg((c) => ({ ...c, [k]: v }));

  const irPara = (a: Aba) => { setAba(a); window.scrollTo({ top: 0 }); };

  function salvar() {
    const nome = proj.nome.trim();
    if (!nome) { setMsg("Dê um nome ao produto antes de salvar."); nomeRef.current?.focus(); return; }
    const lista = [...projetos];
    let idx = lista.findIndex((x) => x.id === atualId);
    if (idx < 0) idx = lista.findIndex((x) => (x.dados.nome || "").toLowerCase() === nome.toLowerCase());
    if (idx >= 0) { lista[idx] = { ...lista[idx], dados: { ...proj, nome }, salvoEm: new Date().toISOString() }; setAtualId(lista[idx].id); setMsg("Projeto atualizado."); }
    else { const id = String(Date.now()); lista.push({ id, dados: { ...proj, nome }, salvoEm: new Date().toISOString() }); setAtualId(id); setMsg("Projeto salvo."); }
    setProjetos(lista); gravar(LS_PROJ, lista);
  }
  function novo() { setAtualId(null); setProj(PROJETO_VAZIO); setMsg(""); setMaisOpcoes(false); irPara("calcular"); }

  function resumoTexto() {
    const L: string[] = [];
    L.push("Precificação 3D: " + (proj.nome || "sem nome"));
    L.push("Tempo: " + (proj.horas || 0) + " h " + (proj.minutos || 0) + " min | Filamento: " + fmtN.format(proj.gramas) + " g | Peças por placa: " + cu.placas);
    L.push("");
    L.push("Custo por peça: " + brl(cu.total));
    L.push("  Filamento " + brl(cu.filamento) + " | Energia " + brl(cu.energia) + " | Máquina " + brl(cu.maquina) + " | Falhas " + brl(cu.falhas));
    L.push("  Mão de obra " + brl(cu.maoObra) + " | Extras " + brl(cu.extras) + " | Embalagem " + brl(cu.embalagem));
    L.push("");
    (r.canais as Canal[]).forEach((cn: Canal) => { if (!cn.erro) L.push(cn.nome + ": " + brl(cn.preco) + " (taxas " + brl(cn.comissao + cn.fixo + cn.imposto) + ", lucro " + brl(cn.lucro) + ")"); });
    L.push("");
    L.push("Atacado:");
    r.atacado.forEach((t: Atacado) => { L.push("  " + t.qtd + " un. (" + fmtN.format(t.desc) + "% off): " + brl(t.unit) + " cada, total " + brl(t.total) + ", lucro " + brl(t.lucroTotal) + (t.abaixoCusto ? " (ABAIXO DO CUSTO)" : "")); });
    L.push("");
    L.push("Prazo de produção (" + qtdPrazo + " un.): " + formatarData(prazo.data) + ", " + diasTxt(prazo.dias + prazo.folga));
    return L.join("\n");
  }
  function copiar() {
    const t = resumoTexto();
    const fallback = () => { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); setMsg("Resumo copiado."); } catch { window.prompt("Copie o resumo:", t); } document.body.removeChild(ta); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => setMsg("Resumo copiado."), fallback);
    else fallback();
  }

  function exportar() {
    const dados = { app: "calc3d", versao: 1, exportadoEm: new Date().toISOString(), configuracoes: cfg, projetos };
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "calculadora-3d-backup.json"; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 500);
  }
  function importar(f: File) {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const d = JSON.parse(String(fr.result));
        const lista = Array.isArray(d) ? d : d.projetos;
        if (!Array.isArray(lista)) throw new Error("formato");
        const novos = [...projetos];
        let n = 0;
        lista.forEach((pr: { id?: string; dados?: Projeto } & Partial<Projeto>) => {
          const dados = pr && pr.dados ? pr.dados : (pr as Projeto);
          if (!dados || typeof dados !== "object") return;
          const id = pr && pr.id ? String(pr.id) : String(Date.now()) + Math.random().toString(16).slice(2);
          const i = novos.findIndex((x) => x.id === id);
          if (i >= 0) novos[i] = { id, dados }; else novos.push({ id, dados });
          n++;
        });
        if (d && d.configuracoes && window.confirm("Importar também as configurações do arquivo?")) setCfg(mesclar(PADRAO as Cfg, d.configuracoes));
        setProjetos(novos); gravar(LS_PROJ, novos);
        setMsgLista(n + " projeto(s) importado(s).");
      } catch { setMsgLista("Não consegui ler esse arquivo. Use um JSON exportado por esta calculadora."); }
      if (arqRef.current) arqRef.current.value = "";
    };
    fr.readAsText(f);
  }

  const canais = r.canais as Canal[];
  const mlFlex = proj.mlEnvio === "flex";
  const avisos: string[] = [];
  canais.forEach((cn) => {
    if (cn.erro) return;
    if (cn.acimaTabela) avisos.push(cn.nome + ": o pacote passa de " + cfg.mlFretePesos[cfg.mlFretePesos.length - 1] + " g e foi usada a última linha da tabela de envio. Confira o valor no simulador do ML.");
    if (cn.nome.indexOf("Mercado Livre") === 0 && !mlFlex && cn.preco >= cfg.mlLimite79 - 0.005 && cn.preco < cfg.mlLimite79 + 6)
      avisos.push(cn.nome + ": o preço ficou logo acima de R$ 79, onde o custo de envio sobe. Vale simular também R$ 78,99 no ML.");
  });
  const atacadoAbaixo = (r.atacado as Atacado[]).some((t) => t.abaixoCusto);

  const cartao = (cn: Canal, classe: string, titulo: string, sub?: string) => (
    <div className={"preco-card " + classe} key={cn.nome}>
      <div className="preco-canal">{titulo}</div>
      {sub && <div className="preco-sub">{sub}</div>}
      {cn.erro ? <div className="preco-valor neg">Não foi possível calcular</div> : <>
        <div className="preco-valor">{brl(cn.preco)}</div>
        <div className="preco-linha">você recebe <b>{brl(cn.liquido)}</b> · lucro <b>{brl(cn.lucro)}</b></div>
      </>}
    </div>
  );

  const qtdPrazo = Math.max(1, Math.round(proj.quantidade || 1));
  const inicio = dataDeISO(inicioISO) || new Date();
  const prazo = calcularPrazo(proj, qtdPrazo, inicio, cfg);
  const diasTxt = (n: number) => "≈ " + fmtN.format(n) + (n === 1 ? " dia" : " dias");

  const titulos: Record<Aba, string> = { calcular: "Calculadora 3D", projetos: "Projetos salvos", ajustes: "Ajustes" };

  return (
    <div className="app">
      <header className="topo noprint">
        <div className="topo-in">
          <div className="marca"><span className="marca-icone" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2l9 5v10l-9 5-9-5V7z" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"/><path d="M3 7l9 5 9-5M12 12v10" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"/></svg></span>{titulos[aba]}</div>
          {aba !== "ajustes" && <button type="button" className="icone-btn" aria-label="Ajustes" onClick={() => irPara("ajustes")}><Icone d={D.gear} /></button>}
        </div>
      </header>

      <main className="conteudo">
        {aba === "calcular" && (
          <div className="tela">
            <section className="cartao entrada">
              <input ref={nomeRef} className="nome" type="text" placeholder="Nome do produto" aria-label="Nome do produto" value={proj.nome} onChange={(e) => set("nome", e.target.value)} />
              <div className="campos-tempo">
                <CampoNum id="horas" rotulo="Horas" valor={proj.horas} onChange={(v) => set("horas", v)} destaque />
                <CampoNum id="minutos" rotulo="Minutos" valor={proj.minutos} onChange={(v) => set("minutos", v)} passo={5} destaque />
              </div>
              <CampoNum id="gramas" rotulo="Filamento usado" sufixo="g" valor={proj.gramas} onChange={(v) => set("gramas", v)} passo={5} destaque />
              <button type="button" className={"expansor noprint" + (maisOpcoes ? " aberto" : "")} aria-expanded={maisOpcoes} onClick={() => setMaisOpcoes(!maisOpcoes)}>
                Mais opções <Icone d={D.baixo} size={18} />
              </button>
              {maisOpcoes && (
                <div className="mais-opcoes">
                  <CampoNum id="pecasPlaca" rotulo="Peças por placa" valor={proj.pecasPlaca} onChange={(v) => set("pecasPlaca", Math.max(1, Math.round(v)))} />
                  <CampoNum id="acabamento" rotulo="Acabamento e preparo (min)" valor={proj.acabamento} onChange={(v) => set("acabamento", v)} passo={5} />
                  <CampoNum id="extras" rotulo="Materiais extras por peça (R$)" valor={proj.extras} onChange={(v) => set("extras", v)} />
                  <CampoNum id="embalagem" rotulo="Embalagem por peça (R$)" valor={proj.embalagem} onChange={(v) => set("embalagem", v)} />
                  <CampoNum id="pesoPacote" rotulo="Peso do pacote enviado (g)" valor={proj.pesoPacote} onChange={(v) => set("pesoPacote", v)} passo={10} />
                  <div className="campo"><label htmlFor="mlEnvio">Envio no Mercado Livre</label>
                    <select id="mlEnvio" value={proj.mlEnvio} onChange={(e) => set("mlEnvio", e.target.value)}><option value="plataforma">Envios do ML (Agência, Coleta ou Full)</option><option value="flex">Envios Flex ou envio próprio</option></select></div>
                  <div className="campo"><label htmlFor="shopeeTipo">Conta Shopee</label>
                    <select id="shopeeTipo" value={proj.shopeeTipo} onChange={(e) => set("shopeeTipo", e.target.value)}><option value="cnpj">CNPJ</option><option value="cpf">CPF</option><option value="cpf450">CPF com mais de 450 pedidos em 90 dias</option></select></div>
                </div>
              )}
            </section>

            <section className="resultados" aria-live="polite">
              <h2 className="secao-titulo">Preço de venda</h2>
              {cartao(canais[0], "canal-direta larga", "Venda direta", cfg.taxaDiretaPct > 0 ? "taxa " + fmtN.format(cfg.taxaDiretaPct) + "%" : undefined)}
              <div className="grade-2">
                {cartao(canais[1], "canal-ml", "Mercado Livre", "Clássico")}
                {cartao(canais[2], "canal-ml", "Mercado Livre", "Premium")}
                {cartao(canais[3], "canal-shopee", "Shopee", "sem Frete Grátis")}
                {cartao(canais[4], "canal-shopee", "Shopee", "com Frete Grátis")}
              </div>
              {avisos.map((a) => <div className="aviso" key={a}>{a}</div>)}
            </section>

            <section className="cartao prazo">
              <div className="prazo-topo">
                <h2 className="secao-titulo">Prazo de produção</h2>
              </div>
              <div className="prazo-campos">
                <CampoNum id="quantidade" rotulo="Quantidade" valor={qtdPrazo} onChange={(v) => set("quantidade", Math.max(1, Math.round(v)))} />
                <div className="campo"><label htmlFor="inicio">Início</label><input id="inicio" type="date" value={inicioISO} onChange={(e) => setInicioISO(e.target.value || paraISO(new Date()))} /></div>
              </div>
              <div className="prazo-resultado">
                <div className="prazo-data">{formatarData(prazo.data)}</div>
                <div className="prazo-dias">{diasTxt(prazo.dias + prazo.folga)}{prazo.folga > 0 ? " com folga" : ""}</div>
              </div>
              <button type="button" className={"expansor noprint" + (prazoAberto ? " aberto" : "")} aria-expanded={prazoAberto} onClick={() => setPrazoAberto(!prazoAberto)}>
                Ver detalhes <Icone d={D.baixo} size={18} />
              </button>
              {prazoAberto && (
                <div className="detalhes-corpo">
                  <div className="linhas pequeno">
                    <div><span>Placas</span><b>{fmtN.format(prazo.placas)}</b></div>
                    <div><span>Horas de impressão (com troca de mesa)</span><b>{fmtN.format(prazo.horasImpressao)} h</b></div>
                    <div><span>Horas de acabamento</span><b>{fmtN.format(prazo.horasAcabamento)} h</b></div>
                    <div><span>Dias de impressão</span><b>{fmtN.format(prazo.diasImpressao)}</b></div>
                    <div><span>Dias de acabamento</span><b>{fmtN.format(prazo.diasAcabamento)}</b></div>
                    <div><span>Dias de produção</span><b>{fmtN.format(prazo.dias)}</b></div>
                    <div><span>Folga</span><b>{fmtN.format(prazo.folga)} {prazo.folga === 1 ? "dia" : "dias"}</b></div>
                  </div>
                </div>
              )}
            </section>

            <section className="cartao atacado">
              <button type="button" className={"expansor atacado-topo" + (atacadoAberto ? " aberto" : "")} aria-expanded={atacadoAberto} onClick={() => setAtacadoAberto(!atacadoAberto)}>
                <span>Atacado</span>
                <span className="atacado-resumo">{(r.atacado as Atacado[]).map((t) => t.qtd + " un. " + brl(t.unit)).join("  ·  ")}</span>
                <Icone d={D.baixo} size={18} />
              </button>
              {atacadoAberto && (
                <div className="atacado-lista">
                  {(r.atacado as Atacado[]).map((t) => (
                    <div className="atacado-item" key={t.qtd}>
                      <div><b>{fmtN.format(t.qtd)} un.</b><span className="suave"> {fmtN.format(t.desc)}% off</span></div>
                      <div className={t.abaixoCusto ? "neg" : "valor-verde"}>{brl(t.unit)}<span className="suave"> cada</span></div>
                      <div className="suave pequeno">total {brl(t.total)} · lucro {brl(t.lucroTotal)}</div>
                      {(() => { const pz = calcularPrazo(proj, t.qtd, inicio, cfg); return <div className="prazo-tier pequeno">prazo {formatarData(pz.data)} · {diasTxt(pz.dias + pz.folga)}</div>; })()}
                    </div>
                  ))}
                </div>
              )}
              {atacadoAbaixo && <div className="erro">Alguma faixa de atacado fica abaixo do custo ({brl(cu.total)} por peça). Reduza o desconto em Ajustes.</div>}
            </section>

            <section className="cartao detalhes">
              <button type="button" className={"expansor" + (detalhes ? " aberto" : "")} aria-expanded={detalhes} onClick={() => setDetalhes(!detalhes)}>
                Ver detalhes <Icone d={D.baixo} size={18} />
              </button>
              {detalhes && (
                <div className="detalhes-corpo">
                  <h3>Custo por peça</h3>
                  <div className="linhas">
                    <div><span>Filamento ({fmtN.format(cu.gramas)} g por peça)</span><b>{brl(cu.filamento)}</b></div>
                    <div><span>Energia ({fmtN.format(cu.horas)} h a {cfg.potenciaW} W)</span><b>{brl(cu.energia)}</b></div>
                    <div><span>Máquina (depreciação {brl(cu.depH)}/h + manutenção)</span><b>{brl(cu.maquina)}</b></div>
                    <div><span>Falhas ({fmtN.format(cfg.falhaPct)}%)</span><b>{brl(cu.falhas)}</b></div>
                    <div><span>Mão de obra e acabamento</span><b>{brl(cu.maoObra)}</b></div>
                    <div><span>Materiais extras</span><b>{brl(cu.extras)}</b></div>
                    <div><span>Embalagem</span><b>{brl(cu.embalagem)}</b></div>
                    <div className="total"><span>Custo total por peça</span><b>{brl(cu.total)}</b></div>
                  </div>
                  <h3>Taxas por canal</h3>
                  {canais.map((cn) => !cn.erro && (
                    <div className="canal-det" key={cn.nome}>
                      <div className="canal-det-topo"><b>{cn.nome}</b><b>{brl(cn.preco)}</b></div>
                      <div className="linhas pequeno">
                        <div><span>Comissão ({fmtN.format(cn.pct * 100)}%)</span><b>{brl(cn.comissao)}</b></div>
                        <div><span>{cn.nome.indexOf("Mercado Livre") === 0 ? (mlFlex ? "Taxa fixa ou frete" : "Custo de envio") : "Taxa fixa"}</span><b>{brl(cn.fixo)}</b></div>
                        {cfg.impostoPct > 0 && <div><span>Imposto</span><b>{brl(cn.imposto)}</b></div>}
                        <div><span>Você recebe</span><b>{brl(cn.liquido)}</b></div>
                        <div><span>Lucro</span><b>{brl(cn.lucro)}</b></div>
                      </div>
                    </div>
                  ))}
                  <p className="nota">Os preços de Mercado Livre e Shopee são calculados para deixar o mesmo lucro por peça da venda direta, já descontando comissão e taxas fixas ou de envio.</p>
                  {cfg.shopeeFreteGratisExtraPct === 0 && <p className="nota">Na política atual da Shopee o Programa de Frete Grátis vale para todos os vendedores e não tem taxa própria, por isso os dois preços da Shopee ficam iguais. Se aparecer uma taxa do programa no seu relatório, coloque o percentual em Ajustes.</p>}
                  {proj.shopeeTipo === "cpf" && <p className="nota">CPF com menos de 450 pedidos em 90 dias: mesma comissão e mesma taxa fixa do CNPJ. Abaixo de R$ 12 a taxa por item do CPF é regressiva; confira na Shopee.</p>}
                </div>
              )}
            </section>

            <div className="acoes noprint">
              <button type="button" className="btn verde" onClick={salvar}><Icone d={D.salvar} size={18} /> Salvar</button>
              <button type="button" className="btn sec" onClick={novo}><Icone d={D.novo} size={18} /> Novo</button>
              <button type="button" className="btn sec" onClick={copiar}><Icone d={D.copiar} size={18} /> Copiar</button>
              <button type="button" className="btn sec" onClick={() => window.print()}><Icone d={D.imprimir} size={18} /> Imprimir</button>
            </div>
            {msg && <div className="msg noprint" role="status">{msg}</div>}
          </div>
        )}

        {aba === "projetos" && (
          <div className="tela">
            {projetos.length === 0 && <div className="cartao vazio">Nenhum projeto salvo ainda.</div>}
            {projetos.map((pr) => {
              const d = normalizarProjeto(pr.dados);
              const rr = calcular(d, cfg, { mlEnvio: d.mlEnvio, shopeeTipo: d.shopeeTipo });
              return (
                <div className="cartao projeto" key={pr.id}>
                  <button type="button" className="projeto-info" onClick={() => { setAtualId(pr.id); const p = normalizarProjeto(pr.dados); setProj(p); setMsg(""); irPara("calcular"); }}>
                    <b>{pr.dados.nome || "sem nome"}</b>
                    <span className="suave pequeno">{fmtN.format(d.horas)} h {fmtN.format(d.minutos)} min · {fmtN.format(d.gramas)} g</span>
                    <span className="projeto-precos">custo {brl(rr.custo.total)} · venda direta <b className="valor-verde">{brl(rr.canais[0].preco)}</b></span>
                  </button>
                  <button type="button" className="btn perigo pequeno-btn" onClick={() => {
                    if (window.confirm("Excluir o projeto \"" + (pr.dados.nome || "sem nome") + "\"?")) {
                      const l = projetos.filter((z) => z.id !== pr.id); setProjetos(l); gravar(LS_PROJ, l); if (atualId === pr.id) setAtualId(null);
                    }
                  }}>Excluir</button>
                </div>
              );
            })}
            <div className="acoes">
              <button type="button" className="btn sec" onClick={exportar}>Exportar JSON</button>
              <button type="button" className="btn sec" onClick={() => arqRef.current?.click()}>Importar JSON</button>
              <input ref={arqRef} type="file" accept="application/json,.json" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) importar(f); }} />
            </div>
            {msgLista && <div className="msg" role="status">{msgLista}</div>}
          </div>
        )}

        {aba === "ajustes" && (
          <div className="tela ajustes">
            <section className="cartao">
              <h2 className="secao-titulo">Custos e margens</h2>
              <div className="grade-cfg">
                {CAMPOS_CFG.map(([k, rot, st]) => <div className="campo" key={k}><label htmlFor={"cfg_" + k}>{rot}</label><NumCfg valor={cfg[k] as number} step={st} onChange={(v) => setCfgK(k, v)} /></div>)}
              </div>
            </section>
            <section className="cartao">
              <h2 className="secao-titulo">Mercado Livre</h2>
              <div className="grade-cfg">
                {CAMPOS_ML.map(([k, rot, st]) => <div className="campo" key={k}><label htmlFor={"cfg_" + k}>{rot}</label><NumCfg valor={cfg[k] as number} step={st} onChange={(v) => setCfgK(k, v)} /></div>)}
              </div>
              <details className="sub"><summary>Custo de envio do ML por peso e faixa de preço</summary>
                <p className="nota">Tabela para reputação verde, MercadoLíder ou conta sem reputação. Edite se a sua conta mostrar outro valor.</p>
                <div className="scroll"><table>
                  <thead><tr><th>Peso até (g)</th>{["até R$ 18,99", "R$ 19 a 48,99", "R$ 49 a 78,99", "R$ 79 a 99,99", "R$ 100 a 119,99", "R$ 120 a 149,99", "R$ 150 a 199,99", "a partir de R$ 200"].map((x) => <th key={x}>{x}</th>)}</tr></thead>
                  <tbody>{cfg.mlFrete.map((l: number[], i: number) => (
                    <tr key={i}><td><input className="mini" type="number" aria-label="Peso até" value={cfg.mlFretePesos[i]} onChange={(e) => setCfg((c) => { const n = clone(c) as Cfg; n.mlFretePesos[i] = num(e.target.value); return n; })} /></td>
                      {l.map((v, j) => <td key={j}><input className="mini" type="number" step="0.01" aria-label="Custo de envio" value={v} onChange={(e) => setCfg((c) => { const n = clone(c) as Cfg; n.mlFrete[i][j] = num(e.target.value); return n; })} /></td>)}</tr>
                  ))}</tbody>
                </table></div>
              </details>
              <details className="sub"><summary>Custo fixo por unidade no Flex ou envio próprio (abaixo de R$ 79)</summary>
                <div className="scroll"><table>
                  <thead><tr><th>Preço até (R$)</th><th>Custo fixo (R$)</th></tr></thead>
                  <tbody>{cfg.mlFlex.map((fx: { ate: number; valor: number | null; metade?: boolean }, i: number) => (
                    <tr key={i}><td><input className="mini" type="number" step="0.01" value={fx.ate} onChange={(e) => setCfg((c) => { const n = clone(c) as Cfg; n.mlFlex[i].ate = num(e.target.value); return n; })} /></td>
                      <td>{fx.metade ? "metade do preço" : <input className="mini" type="number" step="0.01" value={fx.valor ?? 0} onChange={(e) => setCfg((c) => { const n = clone(c) as Cfg; n.mlFlex[i].valor = num(e.target.value); return n; })} />}</td></tr>
                  ))}</tbody>
                </table></div>
              </details>
            </section>
            <section className="cartao">
              <h2 className="secao-titulo">Shopee</h2>
              <div className="grade-cfg">
                {CAMPOS_SHOPEE.map(([k, rot, st]) => <div className="campo" key={k}><label htmlFor={"cfg_" + k}>{rot}</label><NumCfg valor={cfg[k] as number} step={st} onChange={(v) => setCfgK(k, v)} /></div>)}
              </div>
              <div className="scroll"><table>
                <thead><tr><th>Preço até (R$)</th><th>Comissão (%)</th><th>Taxa fixa por item (R$)</th></tr></thead>
                <tbody>{cfg.shopeeFaixas.map((fx: { ate: number | null; pct: number; fixo: number | null; metade?: boolean }, i: number) => (
                  <tr key={i}><td>{fx.ate == null ? "acima" : <input className="mini" type="number" step="0.01" value={fx.ate} onChange={(e) => setCfg((c) => { const n = clone(c) as Cfg; n.shopeeFaixas[i].ate = num(e.target.value); return n; })} />}</td>
                    <td><input className="mini" type="number" step="0.1" value={fx.pct} onChange={(e) => setCfg((c) => { const n = clone(c) as Cfg; n.shopeeFaixas[i].pct = num(e.target.value); return n; })} /></td>
                    <td>{fx.metade ? "metade do preço" : <input className="mini" type="number" step="0.01" value={fx.fixo ?? 0} onChange={(e) => setCfg((c) => { const n = clone(c) as Cfg; n.shopeeFaixas[i].fixo = num(e.target.value); return n; })} />}</td></tr>
                ))}</tbody>
              </table></div>
            </section>
            <section className="cartao">
              <h2 className="secao-titulo">Prazo de produção</h2>
              <div className="grade-cfg">
                <div className="campo"><label htmlFor="cfg_prazoHorasDia">Horas de impressão por dia</label><NumCfg valor={cfg.prazoHorasDia} step="0.5" onChange={(v) => setCfgK("prazoHorasDia", v)} /></div>
                <div className="campo"><label htmlFor="cfg_prazoTrocaMin">Troca de mesa (min)</label><NumCfg valor={cfg.prazoTrocaMin} step="1" onChange={(v) => setCfgK("prazoTrocaMin", v)} /></div>
                <div className="campo"><label htmlFor="cfg_prazoAcabHorasDia">Horas de acabamento por dia</label><NumCfg valor={cfg.prazoAcabHorasDia} step="0.5" onChange={(v) => setCfgK("prazoAcabHorasDia", v)} /></div>
                <div className="campo"><label htmlFor="cfg_prazoFolgaDias">Folga (dias)</label><NumCfg valor={cfg.prazoFolgaDias} step="1" onChange={(v) => setCfgK("prazoFolgaDias", v)} /></div>
              </div>
              <label className="toggle">
                <input type="checkbox" checked={cfg.prazoFimSemana !== false} onChange={(e) => setCfg((c) => ({ ...c, prazoFimSemana: e.target.checked }))} />
                <span>Trabalhar aos fins de semana</span>
              </label>
              <p className="nota">O prazo soma o tempo de impressão de todas as placas e a troca de mesa, e conta o acabamento ao mesmo tempo que a impressão. Vale o que levar mais dias, mais a folga.</p>
            </section>
            <section className="cartao">
              <h2 className="secao-titulo">Faixas de atacado</h2>
              <div className="scroll"><table>
                <thead><tr><th>Quantidade a partir de</th><th>Desconto (%)</th><th></th></tr></thead>
                <tbody>{cfg.tiers.map((t: { qtd: number; desc: number }, i: number) => (
                  <tr key={i}><td><input className="mini" type="number" min="1" step="1" value={t.qtd} onChange={(e) => setCfg((c) => { const n = clone(c) as Cfg; n.tiers[i].qtd = num(e.target.value); return n; })} /></td>
                    <td><input className="mini" type="number" min="0" max="100" step="0.5" value={t.desc} onChange={(e) => setCfg((c) => { const n = clone(c) as Cfg; n.tiers[i].desc = num(e.target.value); return n; })} /></td>
                    <td><button type="button" className="btn perigo pequeno-btn" onClick={() => setCfg((c) => { const n = clone(c) as Cfg; n.tiers.splice(i, 1); return n; })}>Remover</button></td></tr>
                ))}</tbody>
              </table></div>
              <div className="acoes">
                <button type="button" className="btn sec" onClick={() => setCfg((c) => { const n = clone(c) as Cfg; n.tiers.push({ qtd: 0, desc: 0 }); return n; })}>Adicionar faixa</button>
                <button type="button" className="btn perigo" onClick={() => { if (window.confirm("Restaurar todas as configurações padrão?")) setCfg(clone(PADRAO) as Cfg); }}>Restaurar padrões</button>
              </div>
            </section>
            <section className="cartao">
              <details className="sub"><summary>Como usar e como a conta é feita</summary>
                <p className="nota">Informe o tempo de impressão e o filamento usado, como aparecem no Bambu Studio. Tempo, filamento e peso do pacote são os da placa inteira. Se saem várias peças juntas, a calculadora divide tempo, filamento, energia, máquina e peso entre elas. O peso do pacote é opcional: se ficar vazio, usa o peso do filamento por peça.</p>
                <p className="nota">Custo por peça = filamento + energia + máquina + falhas + mão de obra + extras + embalagem. Preço de venda direta = custo mais o lucro configurado.</p>
              </details>
              <details className="sub"><summary>Fontes dos valores padrão</summary>
                <ul className="nota">{FONTES.map((f) => <li key={f}>{f}</li>)}</ul>
              </details>
              <p className="nota">Os dados ficam salvos só neste aparelho. Taxas de marketplace mudam com frequência: confira no simulador da sua conta de vendedor.</p>
            </section>
          </div>
        )}
      </main>

      <nav className="nav noprint" aria-label="Navegação">
        <button type="button" className={aba === "calcular" ? "ativo" : ""} onClick={() => irPara("calcular")}><Icone d={D.calc} /><span>Calcular</span></button>
        <button type="button" className={aba === "projetos" ? "ativo" : ""} onClick={() => irPara("projetos")}><Icone d={D.lista} /><span>Projetos</span></button>
        <button type="button" className={aba === "ajustes" ? "ativo" : ""} onClick={() => irPara("ajustes")}><Icone d={D.gear} /><span>Ajustes</span></button>
      </nav>
    </div>
  );
}

type Canal = { nome: string; erro?: boolean; preco: number; comissao: number; pct: number; fixo: number; imposto: number; liquido: number; lucro: number; acimaTabela?: boolean };
type Atacado = { qtd: number; desc: number; unit: number; total: number; lucroUn: number; lucroTotal: number; abaixoCusto: boolean };
