export type Regiao = "norte" | "nordeste" | "centrooeste" | "sudeste" | "sul";

export const UFS = [
  { sigla: "AC", nome: "Acre", regiao: "norte" },
  { sigla: "AL", nome: "Alagoas", regiao: "nordeste" },
  { sigla: "AP", nome: "Amapá", regiao: "norte" },
  { sigla: "AM", nome: "Amazonas", regiao: "norte" },
  { sigla: "BA", nome: "Bahia", regiao: "nordeste" },
  { sigla: "CE", nome: "Ceará", regiao: "nordeste" },
  { sigla: "DF", nome: "Distrito Federal", regiao: "centrooeste" },
  { sigla: "ES", nome: "Espírito Santo", regiao: "sudeste" },
  { sigla: "GO", nome: "Goiás", regiao: "centrooeste" },
  { sigla: "MA", nome: "Maranhão", regiao: "nordeste" },
  { sigla: "MT", nome: "Mato Grosso", regiao: "centrooeste" },
  { sigla: "MS", nome: "Mato Grosso do Sul", regiao: "centrooeste" },
  { sigla: "MG", nome: "Minas Gerais", regiao: "sudeste" },
  { sigla: "PA", nome: "Pará", regiao: "norte" },
  { sigla: "PB", nome: "Paraíba", regiao: "nordeste" },
  { sigla: "PR", nome: "Paraná", regiao: "sul" },
  { sigla: "PE", nome: "Pernambuco", regiao: "nordeste" },
  { sigla: "PI", nome: "Piauí", regiao: "nordeste" },
  { sigla: "RJ", nome: "Rio de Janeiro", regiao: "sudeste" },
  { sigla: "RN", nome: "Rio Grande do Norte", regiao: "nordeste" },
  { sigla: "RS", nome: "Rio Grande do Sul", regiao: "sul" },
  { sigla: "RO", nome: "Rondônia", regiao: "norte" },
  { sigla: "RR", nome: "Roraima", regiao: "norte" },
  { sigla: "SC", nome: "Santa Catarina", regiao: "sul" },
  { sigla: "SP", nome: "São Paulo", regiao: "sudeste" },
  { sigla: "SE", nome: "Sergipe", regiao: "nordeste" },
  { sigla: "TO", nome: "Tocantins", regiao: "norte" },
] as const satisfies readonly { sigla: string; nome: string; regiao: Regiao }[];

export type UF = (typeof UFS)[number]["sigla"];

export const UF_SIGLAS = UFS.map((u) => u.sigla) as unknown as readonly [UF, ...UF[]];

export const REGIOES: readonly Regiao[] = ["norte", "nordeste", "centrooeste", "sudeste", "sul"];

export function isUF(value: string): value is UF {
  return (UF_SIGLAS as readonly string[]).includes(value);
}

export function regiaoDaUF(uf: UF): Regiao {
  return UFS.find((u) => u.sigla === uf)!.regiao;
}
