export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
export type Grupo = {id:number; nome:string};
export type Adicional = {id:number; nome:string; grupo_id:number|null; ativo:boolean};
export type Identidade = {nome:string; localizacao:string; telefone:string; cnpj:string; logo_url:string|null; capa_url:string|null};
export type ConfigCatalogo = {identidade:Identidade; grupos:Grupo[]; adicionais:Adicional[]};
export const identidadePadrao: Identidade = {nome:"Cardápio digital",localizacao:"Espumoso - RS",telefone:"54991219049",cnpj:"00.000.000/0000-00",logo_url:null,capa_url:null};
export const normalizar = (valor:string) => valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export async function requisicao<T>(path:string, options?:RequestInit):Promise<T> {
 const r=await fetch(`${API}${path}`,options); const d=await r.json().catch(()=>null);
 if(!r.ok) throw new Error(typeof d?.detail === "string" ? d.detail : "Não foi possível concluir a operação.");
 return d as T;
}
export const carregarCatalogo = () => requisicao<ConfigCatalogo>("/api/catalogo/configuracao");
export const json = (method:string, body:unknown):RequestInit => ({method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
