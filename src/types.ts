/**
 * Tipos partilhados da aplicação.
 *
 * O conteúdo confidencial de uma visita só existe no cliente em texto simples
 * como `VisitPlain`. Na base de dados vive apenas como `VisitRow` (cifrado).
 */

/** Dados decifrados de uma visita (o único "texto simples" permitido). */
export interface VisitPlain {
  dataVisita: string
  nomeCliente: string
  telefone: string
  morada: string
  resultado: string
  observacoes: string
}

/** Visita em memória (já decifrada) com metadados de sincronização. */
export interface Visit {
  id: string
  data: VisitPlain
  version: number
  keyVersion: number
  updatedBy: string
  updatedAt: string
}

/** Linha tal como existe na tabela `visits` (apenas conteúdo cifrado). */
export interface VisitRow {
  id: string
  ciphertext: string
  iv: string
  key_version: number
  version: number
  updated_by: string
  updated_at: string
}

export type Role = 'admin' | 'member'

/** Perfil/autorização de um utilizador (metadados não confidenciais). */
export interface Profile {
  user_id: string
  role: Role
  is_active: boolean
  created_at: string
}

/** Linha da tabela `public_keys` (chave pública RSA em JWK). */
export interface PublicKeyRow {
  id: string
  user_id: string
  device_id: string
  public_key_jwk: string
  created_at: string
}

/** Linha da tabela `key_shares` (chave partilhada cifrada para um utilizador). */
export interface KeyShareRow {
  id: string
  user_id: string
  device_id: string
  key_version: number
  wrapped_key: string
  created_at: string
}

/** Linha da tabela `recovery_keys` (chave partilhada cifrada com a frase). */
export interface RecoveryRow {
  id: number
  wrapped_key: string
  salt: string
  iterations: number
  key_version: number
  created_at: string
}

/** Célula de ordenação suportada pela tabela. */
export type SortKey = 'dataVisita' | 'nomeCliente' | 'resultado' | 'updatedAt'

/** Direção de ordenação. */
export type SortDirection = 'asc' | 'desc'

export interface VisitsFilter {
  query: string
  dataInicio: string
  dataFim: string
  nome: string
  resultado: string
}

/** Estado do motor de sincronização. */
export type SyncState =
  | 'idle'
  | 'connecting'
  | 'online'
  | 'syncing'
  | 'offline'
  | 'error'
