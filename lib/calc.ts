// Núcleo de cálculo da Calculadora 3D. Mesma lógica da versão anterior (public/calculadora.js).
// @ts-nocheck // núcleo original em JS, mantido igual para preservar a conta
/* eslint-disable */



var PADRAO = {
  filamentoKg: 100.00,
  kwh: 0.993,
  potenciaW: 95,
  custoMaquina: 2915.10,
  vidaUtilH: 2000,
  manutencaoH: 0,
  maoObraH: 20,
  falhaPct: 5,
  lucroPct: 100,
  taxaDiretaPct: 0,
  impostoPct: 0,
  mlClassicoPct: 12,
  mlPremiumPct: 17,
  mlLimite79: 79,
  mlLimite19: 19,
  mlFretePesos: [300, 500, 1000, 1500, 2000],
  mlFreteFaixas: [18.99, 48.99, 78.99, 99.99, 119.99, 149.99, 199.99, null],
  mlFrete: [
    [5.65, 6.85, 8.15, 12.95, 14.95, 16.95, 19.05, 21.65],
    [5.95, 6.95, 8.25, 13.85, 16.15, 18.15, 20.45, 23.25],
    [6.05, 7.15, 8.45, 14.45, 16.85, 19.05, 21.35, 24.45],
    [6.15, 7.35, 8.65, 14.75, 17.15, 19.45, 21.75, 25.45],
    [6.25, 7.45, 8.75, 15.05, 17.65, 19.85, 22.25, 25.55]
  ],
  mlFlex: [
    {ate: 12.49, valor: null, metade: true},
    {ate: 28.99, valor: 6.25},
    {ate: 49.99, valor: 6.50},
    {ate: 78.99, valor: 6.75}
  ],
  mlFlexFrete79: 0,
  shopeeFaixas: [
    {ate: 8.99, pct: 20, fixo: null, metade: true},
    {ate: 79.99, pct: 20, fixo: 4.50},
    {ate: 99.99, pct: 14, fixo: 16},
    {ate: 199.99, pct: 14, fixo: 20},
    {ate: 499.99, pct: 14, fixo: 26},
    {ate: null, pct: 14, fixo: 26}
  ],
  shopeeCpf450: 3,
  shopeeFreteGratisExtraPct: 0,
  prazoHorasDia: 12,
  prazoTrocaMin: 5,
  prazoAcabHorasDia: 2,
  prazoFimSemana: true,
  prazoFolgaDias: 1,
  tiers: [
    {qtd: 10, desc: 5},
    {qtd: 25, desc: 10},
    {qtd: 50, desc: 15},
    {qtd: 100, desc: 20}
  ]
};

var CAMPOS_CFG = [
  ["filamentoKg", "Filamento PLA (R$ por kg)", 0.01],
  ["kwh", "Energia (R$ por kWh)", 0.001],
  ["potenciaW", "Potência média da impressora (W)", 1],
  ["custoMaquina", "Valor da impressora (R$)", 0.01],
  ["vidaUtilH", "Vida útil da impressora (horas)", 1],
  ["manutencaoH", "Manutenção (R$ por hora)", 0.01],
  ["maoObraH", "Sua mão de obra (R$ por hora)", 0.01],
  ["falhaPct", "Margem para falhas (%)", 0.1],
  ["lucroPct", "Lucro sobre o custo (%)", 1],
  ["taxaDiretaPct", "Taxa na venda direta, ex.: cartão (%)", 0.1],
  ["impostoPct", "Imposto sobre a venda, se houver (%)", 0.1]
];
var CAMPOS_ML = [
  ["mlClassicoPct", "Comissão Clássico (%)", 0.1],
  ["mlPremiumPct", "Comissão Premium (%)", 0.1],
  ["mlFlexFrete79", "Flex: frete pago por você a partir de R$ 79 (R$)", 0.01]
];
var CAMPOS_SHOPEE = [
  ["shopeeCpf450", "CPF acima de 450 pedidos: adicional por item (R$)", 0.01],
  ["shopeeFreteGratisExtraPct", "Taxa extra do Frete Grátis, se houver (%)", 0.1]
];

var FONTES = [
  "Filamento: PLA nacional comum a R$ 74,90 no Pix por 1 kg (consulta em 17/11/2026). melhorimpressora3d.com.br/quanto-custa-1-kg-de-filamento-para-impressora-3d/",
  "Energia: EDP São Paulo, R$ 0,802/kWh sem impostos desde 23/10/2026; cerca de R$ 0,993/kWh com ICMS de 12% e PIS/COFINS (conta de 200 kWh, R$ 198,60). calculadoraenergia.com.br/tarifa/edp-sp. Confira na sua conta de luz.",
  "Potência: Bambu Lab A1, potência média de 95 W imprimindo PLA. wiki.bambulab.com/en/general/power-consumption",
  "Impressora: Bambu Lab A1 a R$ 2.915,10 no Pix (lido em 05/12/2026). filamentonews.com.br/artigos/bambu-lab-baixa-preco-brasil-a1-p1s-combo/",
  "Vida útil de 2.000 horas: valor usado pela calculadora calc3d.com.br, não é dado da Bambu Lab.",
  "Mão de obra começa em R$ 0,00 e falhas em 5% e lucro em 100%: ajuste para a sua realidade.",
  "Mercado Livre: comissão de 10% a 14% no Clássico e 15% a 19% no Premium; padrão 12% e 17%. Tabela de custo de envio (novembro/2026, atualizada em 08/12/2026): nacao.digital/blog/taxas-do-mercado-livre/ e milewa.com.br/blog/taxas-mercado-livre-2026. Custo fixo do Flex: fonte secundária conferida em 13/10/2026.",
  "Shopee: faixas vigentes desde 01/10/2026 (fixo de R$ 4,50 até R$ 79,99). seller.shopee.com.br/edu/article/26839 e multdrop.com.br/taxas-da-shopee/. Programa Frete Grátis sem taxa própria na política atual: hunterhub.com.br/blog/programa-frete-gratis-shopee-vendedor/ (18/10/2026)."
];

function clone(o){ return JSON.parse(JSON.stringify(o)); }
function num(v){ if (typeof v === "number") return isFinite(v) ? v : 0; if (v == null) return 0; var s = String(v).trim().replace(/\s/g,""); if (s.indexOf(",") >= 0) s = s.replace(/\./g,"").replace(",","."); var n = parseFloat(s); return isFinite(n) ? n : 0; }
function cents(x){ return Math.ceil(x * 100 - 1e-6) / 100; }
function r2(x){ return Math.round(x * 100) / 100; }
var fmtBRL = new Intl.NumberFormat("pt-BR", {style:"currency", currency:"BRL"});
function brl(x){ x = Math.round((isFinite(x) ? x : 0) * 100) / 100; if (x === 0) x = 0; return fmtBRL.format(x).replace(/\u00a0/g, " "); }
var fmtN = new Intl.NumberFormat("pt-BR", {maximumFractionDigits: 2});

/* ---------- Cálculo ---------- */
function custoPeca(p, c){
  var placas = Math.max(1, Math.round(num(p.pecasPlaca) || 1));
  var horasPlaca = num(p.horas) + num(p.minutos) / 60;
  var horas = horasPlaca / placas;
  var gramas = num(p.gramas) / placas;
  var filamento = gramas * c.filamentoKg / 1000;
  var energia = c.potenciaW / 1000 * horas * c.kwh;
  var depH = c.vidaUtilH > 0 ? c.custoMaquina / c.vidaUtilH : 0;
  var maquina = (depH + c.manutencaoH) * horas;
  var falhas = (filamento + energia + maquina) * c.falhaPct / 100;
  var maoObra = num(p.acabamento) / 60 * c.maoObraH;
  var extras = num(p.extras);
  var embalagem = num(p.embalagem);
  var total = filamento + energia + maquina + falhas + maoObra + extras + embalagem;
  var pesoPacote = num(p.pesoPacote) > 0 ? num(p.pesoPacote) / placas : gramas;
  return {placas: placas, horas: horas, gramas: gramas, filamento: filamento, energia: energia, maquina: maquina,
    falhas: falhas, maoObra: maoObra, extras: extras, embalagem: embalagem, total: total, pesoPacote: pesoPacote, depH: depH};
}

/* Resolve o menor preço P tal que P*(1 - pct - imp) - fixo(P) >= alvo, respeitando as faixas.
   faixas: [{min, max, pct, fixo(P)}], limites inclusivos em centavos. */
function resolver(alvo, faixas, imp){
  var melhor = null, avisos = [];
  for (var i = 0; i < faixas.length; i++){
    var f = faixas[i];
    var den = 1 - f.pct - imp;
    if (den <= 0) { avisos.push("Taxas somam 100% ou mais"); continue; }
    var cands = [];
    if (f.metade) {
      cands.push(alvo / (den - 0.5));
    } else {
      var p0 = (alvo + f.fixo) / den;
      cands.push(p0);
      if (f.teto) { cands.push(alvo / (den - 0.5)); }
    }
    for (var k = 0; k < cands.length; k++){
      var P = cents(cands[k]);
      if (P < f.min) P = f.min;
      for (var it = 0; it < 5; it++){
        var fx = taxaFixa(f, P);
        var liq = P * den - fx;
        if (liq >= alvo - 1e-9) break;
        P = r2(P + 0.01);
      }
      if (P > f.max + 1e-9) continue;
      if (P * den - taxaFixa(f, P) < alvo - 1e-6) continue;
      if (melhor === null || P < melhor.preco) melhor = {preco: P, faixa: f};
    }
  }
  return melhor;
}
function taxaFixa(f, P){
  if (f.metade) return P / 2;
  if (f.teto) return Math.min(f.fixo, P / 2);
  return f.fixo;
}

function faixasML(c, modo, peso, comissaoPct){
  var pct = comissaoPct / 100, out = [];
  if (modo === "flex") {
    var min = 0;
    c.mlFlex.forEach(function(fx){
      out.push({min: min, max: fx.ate, pct: pct, fixo: fx.valor || 0, metade: !!fx.metade, nome: "custo fixo"});
      min = r2(fx.ate + 0.01);
    });
    out.push({min: c.mlLimite79, max: Infinity, pct: pct, fixo: c.mlFlexFrete79, nome: "frete"});
    return out;
  }
  var linha = 0;
  for (var i = 0; i < c.mlFretePesos.length; i++){ if (peso > c.mlFretePesos[i] + 1e-9) linha = i + 1; }
  var acima = linha >= c.mlFrete.length;
  if (acima) linha = c.mlFrete.length - 1;
  var minF = 0;
  c.mlFreteFaixas.forEach(function(ate, j){
    var max = ate == null ? Infinity : ate;
    out.push({min: minF, max: max, pct: pct, fixo: c.mlFrete[linha][j], teto: max < c.mlLimite19, nome: "envio", acima: acima});
    minF = r2((ate || 0) + 0.01);
  });
  return out;
}

function faixasShopee(c, tipo, extraPct){
  var out = [], min = 0;
  c.shopeeFaixas.forEach(function(fx){
    out.push({min: min, max: fx.ate == null ? Infinity : fx.ate, pct: fx.pct / 100 + extraPct / 100, fixo: (fx.fixo || 0) + (tipo === "cpf450" ? c.shopeeCpf450 : 0), metade: !!fx.metade, nome: "taxa fixa"});
    min = r2((fx.ate || 0) + 0.01);
  });
  return out;
}

function canal(nome, alvo, custo, faixas, imp){
  var r = resolver(alvo, faixas, imp);
  if (!r) return {nome: nome, erro: true};
  var P = r.preco;
  var com = P * r.faixa.pct;
  var fixo = taxaFixa(r.faixa, P);
  var impV = P * imp;
  var liquido = P - com - fixo - impV;
  return {nome: nome, preco: P, comissao: com, pct: r.faixa.pct, fixo: fixo, fixoNome: r.faixa.nome, imposto: impV,
    liquido: liquido, lucro: liquido - custo, acimaTabela: !!r.faixa.acima};
}

function calcular(p, c, opc){
  opc = opc || {};
  var cu = custoPeca(p, c);
  var imp = c.impostoPct / 100;
  var lucroAlvo = cu.total * c.lucroPct / 100;
  var alvoDireta = cu.total + lucroAlvo;
  var direta = canal("Venda direta", alvoDireta, cu.total, [{min: 0, max: Infinity, pct: c.taxaDiretaPct / 100, fixo: 0}], imp);
  var lucroDireta = direta.erro ? lucroAlvo : direta.lucro;
  // alvo dos marketplaces: receber custo + mesmo lucro da venda direta
  var alvo = cu.total + lucroDireta;
  var canais = [direta];
  var mlModo = opc.mlEnvio || "plataforma";
  canais.push(canal("Mercado Livre Clássico", alvo, cu.total, faixasML(c, mlModo, cu.pesoPacote, c.mlClassicoPct), imp));
  canais.push(canal("Mercado Livre Premium", alvo, cu.total, faixasML(c, mlModo, cu.pesoPacote, c.mlPremiumPct), imp));
  var st = opc.shopeeTipo || "cnpj";
  canais.push(canal("Shopee sem Frete Grátis", alvo, cu.total, faixasShopee(c, st, 0), imp));
  canais.push(canal("Shopee com Frete Grátis", alvo, cu.total, faixasShopee(c, st, c.shopeeFreteGratisExtraPct), imp));
  var atacado = c.tiers.map(function(t){
    var pu = direta.erro ? 0 : r2(direta.preco * (1 - t.desc / 100));
    var taxa = pu * (c.taxaDiretaPct / 100 + imp);
    var lucroUn = pu - taxa - cu.total;
    return {qtd: t.qtd, desc: t.desc, unit: pu, total: r2(pu * t.qtd), lucroUn: lucroUn, lucroTotal: lucroUn * t.qtd, abaixoCusto: pu - taxa < cu.total - 1e-9};
  });
  return {custo: cu, lucroAlvo: lucroAlvo, canais: canais, atacado: atacado};
}

var API = {PADRAO: PADRAO, calcular: calcular, custoPeca: custoPeca, resolver: resolver, faixasML: faixasML, faixasShopee: faixasShopee};


export { PADRAO, calcular, custoPeca, resolver, faixasML, faixasShopee, clone, num, brl, fmtN };
export type Projeto = {
  nome: string; horas: number; minutos: number; gramas: number; pecasPlaca: number;
  extras: number; embalagem: number; acabamento: number; pesoPacote: number;
  mlEnvio: string; shopeeTipo: string;
  quantidade?: number;
};
export type Cfg = typeof PADRAO;
export type ProjetoSalvo = { id: string; dados: Projeto; salvoEm?: string };
