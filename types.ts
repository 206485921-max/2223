
export enum AppState {
  CLOSED = 'CLOSED',
  SCATTERED = 'SCATTERED',
  ZOOMED = 'ZOOMED'
}

export interface HandData {
  landmarks: any[];
  isFist: boolean;
  isOpen: boolean;
  isPinching: boolean;
  rotation: { x: number; y: number; z: number };
  position: { x: number; y: number; z: number };
}

export interface PhotoItem {
  id: string;
  url: string;
}
