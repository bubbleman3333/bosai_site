import type { AppState } from './state';

export type SetState = (fn: (s: AppState) => AppState) => void;
export interface StateProps {
  state: AppState;
  setState: SetState;
}
