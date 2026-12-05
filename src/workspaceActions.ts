import type { Catalog, Task, Workspace } from './store';

export type WorkspaceAction =
  | { kind: 'priority'; id: number; prioritized: boolean }
  | { kind: 'restock'; sku: string; listed: boolean }
  | { kind: 'review'; id: string }
  | { kind: 'task'; phrase: string; task: Task };

export interface WorkspaceSnapshot {
  catalog: Catalog;
  workspace: Workspace;
}

export interface ActionResult {
  quantity?: number;
}

export function applyWorkspaceAction(current: Workspace, action: WorkspaceAction, result: ActionResult): Workspace {
  switch (action.kind) {
    case 'priority': {
      if (current.prioritized.includes(action.id) === action.prioritized) return current;
      const prioritized = action.prioritized ? [...current.prioritized, action.id] : current.prioritized.filter((id) => id !== action.id);
      return { ...current, prioritized };
    }
    case 'restock': {
      const restock = { ...current.restock };
      if (action.listed && result.quantity !== undefined) restock[action.sku] = result.quantity;
      else if (!action.listed) delete restock[action.sku];
      return { ...current, restock };
    }
    case 'review':
      return current.reviewedPayments.includes(action.id) ? current : { ...current, reviewedPayments: [...current.reviewedPayments, action.id] };
    case 'task':
      return { ...current, remembered: { ...current.remembered, [action.phrase]: action.task } };
  }
}
