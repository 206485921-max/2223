
import { HandData } from '../types';

export const processHandLandmarks = (landmarks: any[]): HandData => {
  if (!landmarks || landmarks.length === 0) {
    return {
      landmarks: [],
      isFist: false,
      isOpen: false,
      isPinching: false,
      rotation: { x: 0, y: 0, z: 0 },
      position: { x: 0, y: 0, z: 0 }
    };
  }

  // Calculate position (centroid of palm base)
  const wrist = landmarks[0];
  const pos = { x: (wrist.x - 0.5) * 2, y: -(wrist.y - 0.5) * 2, z: wrist.z };

  // Calculate distances for gestures
  const getDist = (p1: any, p2: any) => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2) + Math.pow(p1.z - p2.z, 2));

  // Finger tips: 4 (thumb), 8 (index), 12 (middle), 16 (ring), 20 (pinky)
  // MCPs: 2, 5, 9, 13, 17
  const tips = [8, 12, 16, 20];
  const mcps = [5, 9, 13, 17];
  
  let avgTipToWrist = 0;
  tips.forEach(t => avgTipToWrist += getDist(landmarks[t], landmarks[0]));
  avgTipToWrist /= tips.length;

  // Fist: tips are very close to wrist/MCPs
  const isFist = avgTipToWrist < 0.25;

  // Open: tips are far from wrist
  const isOpen = avgTipToWrist > 0.45;

  // Pinch: thumb tip (4) close to index tip (8)
  const pinchDist = getDist(landmarks[4], landmarks[8]);
  const isPinching = pinchDist < 0.08;

  // Rotation: use vector from wrist (0) to middle finger base (9)
  const dir = {
    x: landmarks[9].x - landmarks[0].x,
    y: landmarks[9].y - landmarks[0].y,
    z: landmarks[9].z - landmarks[0].z
  };

  return {
    landmarks,
    isFist,
    isOpen,
    isPinching,
    rotation: { x: dir.x, y: dir.y, z: dir.z },
    position: pos
  };
};
