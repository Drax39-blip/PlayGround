import * as THREE from 'three';

// Locomotion clip library. Each clip is a real THREE.AnimationClip made of quaternion
// tracks bound to the named rig nodes built by person() in app.js. The reference speed
// lets the game scale clip playback to ground speed so feet stay in sync with movement.
export const CLIP_REFERENCE_SPEEDS = { idle: 0, walk: 3.9, run: 7.0 };

const ROTATION_NODES = ['torso', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR'];
const POSITION_NODES = ['torso'];
const SAMPLES = 16;

function buildClip(name, duration, poseAt) {
  const times = [];
  for (let i = 0; i <= SAMPLES; i++) times.push(duration * i / SAMPLES);
  const rotationValues = Object.fromEntries(ROTATION_NODES.map(node => [node, []]));
  const positionValues = Object.fromEntries(POSITION_NODES.map(node => [node, []]));
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  for (let i = 0; i <= SAMPLES; i++) {
    const phase = (i / SAMPLES) * Math.PI * 2;
    const pose = poseAt(phase, i / SAMPLES);
    for (const node of ROTATION_NODES) {
      const [x = 0, y = 0, z = 0] = pose.rot[node] || [0, 0, 0];
      euler.set(x, y, z, 'XYZ');
      quaternion.setFromEuler(euler);
      rotationValues[node].push(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
    }
    for (const node of POSITION_NODES) {
      const [x = 0, y = 1, z = 0] = pose.pos?.[node] || [0, 1, 0];
      positionValues[node].push(x, y, z);
    }
  }
  const tracks = [
    ...ROTATION_NODES.map(node => new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, times, rotationValues[node])),
    ...POSITION_NODES.map(node => new THREE.VectorKeyframeTrack(`${node}.position`, times, positionValues[node]))
  ];
  return new THREE.AnimationClip(name, duration, tracks);
}

function idlePose(phase) {
  const s = Math.sin(phase), s2 = Math.sin(phase * 2);
  return {
    rot: {
      torso: [0.012 + s2 * 0.006, s * 0.015, 0.01 * s],
      head: [-0.01 + s * 0.012, 0.07 * s, 0.018 * s2],
      armL: [-0.025 + s2 * 0.015, 0, -0.1 - 0.015 * s],
      armR: [-0.025 + s2 * 0.012, 0, 0.1 + 0.015 * s],
      elbowL: [0.24 + s * 0.03, 0, 0],
      elbowR: [0.24 - s * 0.025, 0, 0],
      legL: [0.015 * s, 0, -0.012],
      legR: [-0.015 * s, 0, 0.012],
      kneeL: [-0.035 - 0.02 * Math.max(0, s), 0, 0],
      kneeR: [-0.035 - 0.02 * Math.max(0, -s), 0, 0]
    },
    pos: { torso: [0, 1 + 0.008 * s2, 0] }
  };
}

function walkPose(phase) {
  const s = Math.sin(phase), c = Math.cos(phase);
  return {
    rot: {
      torso: [-0.075, s * 0.055, c * 0.03],
      head: [0.035, -s * 0.06, -c * 0.025],
      armL: [-s * 0.5, 0, -0.09 - Math.abs(s) * 0.025],
      armR: [s * 0.5, 0, 0.09 + Math.abs(s) * 0.025],
      elbowL: [0.46 + Math.max(0, -s) * 0.32, 0, 0],
      elbowR: [0.46 + Math.max(0, s) * 0.32, 0, 0],
      legL: [s * 0.58, 0, 0],
      legR: [-s * 0.58, 0, 0],
      kneeL: [-Math.max(0, Math.sin(phase + 0.9)) * 0.86 - 0.06, 0, 0],
      kneeR: [-Math.max(0, Math.sin(phase + Math.PI + 0.9)) * 0.86 - 0.06, 0, 0]
    },
    pos: { torso: [0, 1 + Math.abs(c) * 0.032, 0] }
  };
}

function runPose(phase) {
  const s = Math.sin(phase), c = Math.cos(phase);
  return {
    rot: {
      torso: [-0.23, s * 0.09, c * 0.035],
      head: [0.11, -s * 0.04, -c * 0.02],
      armL: [-s * 0.8, 0, -0.26 - Math.abs(s) * 0.04],
      armR: [s * 0.8, 0, 0.26 + Math.abs(s) * 0.04],
      elbowL: [1.02 + Math.max(0, -s) * 0.3, 0, 0],
      elbowR: [1.02 + Math.max(0, s) * 0.3, 0, 0],
      legL: [s * 0.9, 0, 0],
      legR: [-s * 0.9, 0, 0],
      kneeL: [-Math.max(0, Math.sin(phase + 0.85)) * 1.35 - 0.1, 0, 0],
      kneeR: [-Math.max(0, Math.sin(phase + Math.PI + 0.85)) * 1.35 - 0.1, 0, 0]
    },
    pos: { torso: [0, 1 + Math.abs(c) * 0.075, 0] }
  };
}

export const CHARACTER_CLIPS = [
  buildClip('idle', 2.4, idlePose),
  buildClip('walk', 1.05, walkPose),
  buildClip('run', 0.72, runPose)
];

export const CHARACTER_CLIP_INFO = CHARACTER_CLIPS.map(clip => ({
  name: clip.name,
  duration: clip.duration,
  tracks: clip.tracks.length,
  keysPerTrack: SAMPLES + 1,
  referenceSpeed: CLIP_REFERENCE_SPEEDS[clip.name],
  strideDistance: CLIP_REFERENCE_SPEEDS[clip.name] * clip.duration
}));
