export interface Clock { now(): Date }
export interface LifecycleAdapter { start(): Promise<void>; stop(): Promise<void> }
export interface TransactionRunner { transaction<T>(work: () => T): T }
export interface UserScopedRepository<T> {
  findForUser(userId: string, id: string): T | undefined;
}
