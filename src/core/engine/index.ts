// Public API of the engine layer. The UI imports from here (via composition).
export {
  type DiscoveredList,
  type DiscoveredListState,
  Discovery,
  type DiscoverySnapshot,
} from './discovery'
export {
  type ExportProgress,
  ExportReadError,
  type ExportRequest,
  runExport,
} from './export'
export { type ItemError, toItemError } from './item-error'
export { Journal, keys, type MigrationAccounts, operationKey } from './journal'
export {
  type LossTotal,
  type MigrationPlan,
  type PlannedList,
  type PlannedSubtask,
  type PlannedTask,
  type PlanOptions,
  type PlanTotals,
  plan,
} from './plan'
export {
  type ItemKind,
  type ItemResult,
  MigrationSession,
  type Progress,
  type SessionDeps,
  type SessionSnapshot,
  type SkipReason,
} from './session'
export {
  canTransition,
  type EngineEvent,
  type EngineStatus,
  IllegalTransitionError,
  transition,
} from './state-machine'
