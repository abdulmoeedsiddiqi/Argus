export interface LoginRequest {
  username: string
  password: string
}

export interface LoginResponse {
  token: string
}

export interface Route {
  id: string
  pathPrefix: string
  serviceId: string
  timeoutMs: number
  methods?: string[]
  loadBalancingStrategy?: string
  rateLimitPerMinute?: number
  retryOnIdempotent?: boolean
  maxRetries?: number
}

export interface UpstreamInstance {
  id: string
  serviceId: string
  host: string
  port: number
  weight?: number
  canary?: boolean
}

export interface Consumer {
  id: string
  name: string
  planId: string
  enabled: boolean
  createdAt?: string
}

export interface Plan {
  id: string
  name: string
  rateCapacity: number
  ratePeriodMs: number
  monthlyQuota: number
}

export interface ApiKey {
  id: string
  consumerId: string
  prefix: string
  status: string
  createdAt: string
  revokedAt?: string
}

export interface IssuedKey {
  id: string
  consumerId: string
  prefix: string
  fullKey: string
}

export interface AuditEntry {
  id: number
  actor: string
  action: string
  entityType: string
  entityId: string
  detail?: string
  timestamp?: string
  occurredAt?: string
}

export interface ImportResult {
  plans: number
  consumers: number
  routes: number
  upstreams: number
  keys: number
}
