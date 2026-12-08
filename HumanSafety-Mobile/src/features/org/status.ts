export const NEW_STATES = "submitted,queued,delivered";
export const ACTIVE_STATES = "acknowledged,accepted,in-progress";
export const CLOSED_STATES = "completed,declined,cancelled,expired,delivery-failed";
export const countLabel = (n: number, more: boolean) => (more ? `${n}+` : String(n));
