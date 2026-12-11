import type { MovementSlot } from '../types';

/**
 * Gentle mobility and wake-up routines. These are for stiffness, alertness and comfort on a
 * standing job — not for burning calories. No calorie figures are shown anywhere on purpose.
 */

export type Position = 'lying' | 'seated' | 'standing' | 'floor' | 'wall';

export interface Exercise {
  id: string;
  name: string;
  position: Position;
  how: string[];
  easier: string;
  /** Do it on each side (timer/reps apply per side). */
  sides?: boolean;
}

export interface RoutineStep {
  exerciseId: string;
  /** Timed step: counts down and moves on by itself. */
  seconds?: number;
  /** Rep step: e.g. "8 slow reps". Waits for "Next". `seconds` is then only an estimate. */
  reps?: string;
}

export interface Routine {
  id: string;
  name: string;
  purpose: string;
  slots: MovementSlot[];
  where: string;
  steps: RoutineStep[];
  caution?: string;
  optional?: boolean;
}

const ex = (e: Exercise) => e;

export const EXERCISES: Record<string, Exercise> = Object.fromEntries(
  [
    ex({ id: 'ankle-pumps', name: 'Ankle pumps and circles', position: 'lying', how: ['Point your toes away, then pull them back toward you.', 'Then circle both ankles, a few times each direction.'], easier: 'Just point and flex, no circles.' }),
    ex({ id: 'long-reach', name: 'Long reach', position: 'lying', how: ['Reach your arms overhead and point your toes.', 'Make yourself long, breathe in, then let everything relax.'], easier: 'Reach one arm at a time.' }),
    ex({ id: 'knee-hug', name: 'Knee hug', position: 'lying', sides: true, how: ['On your back, draw one knee toward your chest with your hands.', 'Hold for 3 slow breaths, then switch.'], easier: 'Hold behind the thigh instead of over the knee.' }),
    ex({ id: 'knee-drop-twist', name: 'Knee drop twist', position: 'lying', how: ['On your back with knees bent and feet flat.', 'Let both knees slowly fall to one side, then the other.', 'Keep your shoulders relaxed on the bed.'], easier: 'Only go a little way to each side.' }),
    ex({ id: 'sit-up-slowly', name: 'Sit up slowly', position: 'seated', how: ['Roll onto your side and push up to sitting.', 'Sit on the edge of the bed for a few breaths before standing.'], easier: 'Take as long as you need. If you feel lightheaded, stay seated.' }),
    ex({ id: 'neck-tilts', name: 'Neck side tilts', position: 'seated', how: ['Tilt your ear toward your shoulder and hold a breath.', 'Switch sides. Keep it slow and gentle — no rolling the head backward.'], easier: 'Smaller tilts.' }),
    ex({ id: 'shoulder-rolls', name: 'Shoulder rolls', position: 'standing', how: ['Lift your shoulders up, back and down in slow circles.', 'Then reverse direction.'], easier: 'Do it sitting down.' }),
    ex({ id: 'reach-side-bend', name: 'Reach and side bend', position: 'standing', how: ['Reach both arms up.', 'Lean gently to one side, back to the middle, then the other side.'], easier: 'Hands on hips instead of overhead.' }),
    ex({ id: 'hip-circles', name: 'Hip circles', position: 'standing', how: ['Hands on hips, feet hip-width apart.', 'Draw slow circles with your hips, then reverse.'], easier: 'Hold a counter for balance.' }),
    ex({ id: 'calf-raises', name: 'Calf raises', position: 'standing', how: ['Hold a counter or wall.', 'Rise up onto your toes, then lower slowly.'], easier: 'Rise only halfway.' }),
    ex({ id: 'daylight', name: 'Let the light in', position: 'standing', how: ['Open the blinds, turn on bright lights, or step outside for a moment.', 'Bright light helps your body feel awake.'], easier: 'Just turn on the brightest light in the room.' }),
    ex({ id: 'wrist-stretch', name: 'Wrist and forearm stretch', position: 'standing', sides: true, how: ['Arm straight out, palm up. Gently pull your fingers down with the other hand.', 'Then palm down and gently press the back of the hand.', 'Great after knife work.'], easier: 'Bend the elbow slightly.' }),
    ex({ id: 'hand-open-close', name: 'Open and close hands', position: 'standing', how: ['Spread your fingers wide, then make a soft fist.', 'Repeat at an easy pace.'], easier: 'One hand at a time.' }),
    ex({ id: 'chest-opener', name: 'Chest opener', position: 'standing', how: ['Clasp your hands behind your back (or hold a doorframe).', 'Gently lift your chest and squeeze your shoulder blades together.'], easier: 'Hands on your lower back, elbows drawn back.' }),
    ex({ id: 'calf-stretch', name: 'Wall calf stretch', position: 'wall', sides: true, how: ['Hands on a wall, one foot back with the heel down.', 'Lean in gently until you feel the back of the lower leg stretch.'], easier: 'Shorter step back.' }),
    ex({ id: 'slow-breathing', name: 'Slow breathing', position: 'seated', how: ['Breathe in through your nose for 4.', 'Breathe out slowly for 6.', 'Let your shoulders drop on each out-breath.'], easier: 'Just slow, comfortable breaths.' }),
    ex({ id: 'foot-roll', name: 'Foot roll', position: 'seated', sides: true, how: ['Sit and roll the sole of one foot over a ball or water bottle.', 'Move slowly from heel to toes.'], easier: 'Press your thumbs into the arch instead.' }),
    ex({ id: 'quad-stretch', name: 'Standing thigh stretch', position: 'standing', sides: true, how: ['Hold a counter. Bend one knee and hold your ankle behind you.', 'Keep knees close together and stand tall.'], easier: 'Loop a towel around the ankle, or rest the foot on a chair behind you.' }),
    ex({ id: 'seated-hamstring', name: 'Seated hamstring stretch', position: 'seated', sides: true, how: ['Sit near the edge of a chair, one leg straight with the heel on the floor.', 'Sit tall and lean forward from the hips until you feel the back of the leg.'], easier: 'Keep a slight bend in the knee.' }),
    ex({ id: 'figure-four', name: 'Figure-4 hip stretch', position: 'seated', sides: true, how: ['Sitting (or lying), cross one ankle over the opposite knee.', 'Sit tall and lean forward a little until you feel the outer hip.'], easier: 'Rest the ankle on the shin instead of the knee.' }),
    ex({ id: 'childs-pose', name: "Child's pose", position: 'floor', how: ['Kneel, sit your hips back toward your heels, and rest your arms forward.', 'Breathe into your back.'], easier: 'Put a pillow under your chest or hips.' }),
    ex({ id: 'legs-up', name: 'Legs up the wall', position: 'floor', how: ['Lie on your back with your legs resting up a wall or on a couch.', 'Rest and breathe. Nice after a long day on your feet.'], easier: 'Rest your calves on a chair seat instead.' }),
    ex({ id: 'march', name: 'March in place', position: 'standing', how: ['March at an easy pace, swinging your arms.', 'Pick your knees up a little if that feels good.'], easier: 'Small steps, or seated marching.' }),
    ex({ id: 'arm-circles', name: 'Arm circles', position: 'standing', how: ['Arms out to the sides, make small circles forward.', 'Then backward. Keep shoulders relaxed.'], easier: 'Bend the elbows and circle the shoulders.' }),
    ex({ id: 'standing-twist', name: 'Standing gentle twist', position: 'standing', how: ['Feet planted, let your arms swing loosely as you turn side to side.'], easier: 'Smaller turns.' }),
    ex({ id: 'sit-to-stand', name: 'Sit to stand', position: 'seated', how: ['From a sturdy chair, lean forward and stand up.', 'Sit back down slowly and with control.'], easier: 'Use your hands on your thighs or the armrests.' }),
    ex({ id: 'wall-pushup', name: 'Wall push-up', position: 'wall', how: ['Hands on a wall at shoulder height, step your feet back a little.', 'Bend your elbows to bring your chest toward the wall, then push back.'], easier: 'Stand closer to the wall.' }),
    ex({ id: 'glute-bridge', name: 'Gentle bridge', position: 'floor', how: ['On your back, knees bent, feet flat.', 'Press through your heels to lift your hips a little, then lower slowly.'], easier: 'Lift only an inch or two.' }),
    ex({ id: 'bird-dog', name: 'Bird dog', position: 'floor', sides: true, how: ['On hands and knees, slide one leg straight back along the floor.', 'Hold a breath, return, switch sides.'], easier: 'Only move the leg, keep both hands down.' }),
    ex({ id: 'big-breaths', name: 'Three big breaths', position: 'standing', how: ['Breathe in deeply while raising your arms.', 'Breathe out as you lower them.'], easier: 'Arms down, just breathe.' }),
  ].map((e) => [e.id, e]),
);

export const ROUTINES: Routine[] = [
  {
    id: 'wake-unstiffen',
    name: 'Wake-up unstiffen',
    purpose: 'Loosens a stiff body before you get going. Starts in bed — no need to get on the floor.',
    slots: ['wake'],
    where: 'In bed, then standing',
    steps: [
      { exerciseId: 'ankle-pumps', seconds: 30 },
      { exerciseId: 'long-reach', seconds: 20 },
      { exerciseId: 'knee-hug', reps: '1 each side, 3 breaths', seconds: 30 },
      { exerciseId: 'knee-drop-twist', seconds: 40 },
      { exerciseId: 'sit-up-slowly', seconds: 20 },
      { exerciseId: 'neck-tilts', seconds: 30 },
      { exerciseId: 'shoulder-rolls', seconds: 20 },
      { exerciseId: 'reach-side-bend', seconds: 30 },
      { exerciseId: 'hip-circles', seconds: 30 },
      { exerciseId: 'calf-raises', reps: '10 slow reps', seconds: 30 },
      { exerciseId: 'daylight', seconds: 20 },
    ],
  },
  {
    id: 'one-minute',
    name: 'One-minute loosen-up',
    purpose: 'For when you only have a minute or no energy. Better than nothing, and it counts.',
    slots: ['wake', 'midshift', 'afternoon'],
    where: 'Standing, anywhere',
    steps: [
      { exerciseId: 'shoulder-rolls', seconds: 20 },
      { exerciseId: 'reach-side-bend', seconds: 20 },
      { exerciseId: 'big-breaths', seconds: 20 },
    ],
  },
  {
    id: 'kitchen-reset',
    name: 'Kitchen reset',
    purpose: 'Two to three minutes on a break for hands, wrists, shoulders and calves.',
    slots: ['midshift'],
    where: 'Standing, by a wall or counter',
    steps: [
      { exerciseId: 'wrist-stretch', seconds: 40 },
      { exerciseId: 'hand-open-close', seconds: 20 },
      { exerciseId: 'shoulder-rolls', seconds: 20 },
      { exerciseId: 'chest-opener', seconds: 30 },
      { exerciseId: 'calf-stretch', seconds: 50 },
      { exerciseId: 'neck-tilts', seconds: 30 },
    ],
  },
  {
    id: 'after-shift',
    name: 'After-shift legs and back',
    purpose: 'Eases tired feet, calves and back after hours of standing.',
    slots: ['aftershift'],
    where: 'Chair, wall, and floor or bed',
    steps: [
      { exerciseId: 'foot-roll', seconds: 60 },
      { exerciseId: 'calf-stretch', seconds: 50 },
      { exerciseId: 'quad-stretch', seconds: 40 },
      { exerciseId: 'seated-hamstring', seconds: 50 },
      { exerciseId: 'figure-four', seconds: 50 },
      { exerciseId: 'childs-pose', seconds: 40 },
      { exerciseId: 'legs-up', seconds: 120 },
    ],
  },
  {
    id: 'afternoon-wake',
    name: 'Afternoon wake-up',
    purpose: 'Shakes off the afternoon slump on a day off.',
    slots: ['afternoon'],
    where: 'Standing, near a chair',
    steps: [
      { exerciseId: 'march', seconds: 45 },
      { exerciseId: 'arm-circles', seconds: 30 },
      { exerciseId: 'standing-twist', seconds: 30 },
      { exerciseId: 'sit-to-stand', reps: '6 slow reps', seconds: 40 },
      { exerciseId: 'reach-side-bend', seconds: 30 },
      { exerciseId: 'daylight', seconds: 20 },
      { exerciseId: 'big-breaths', seconds: 20 },
    ],
  },
  {
    id: 'wind-down',
    name: 'Wind-down for sleep',
    purpose: 'Slow stretches and breathing to settle before bed.',
    slots: ['winddown'],
    where: 'In bed or on the floor',
    steps: [
      { exerciseId: 'slow-breathing', seconds: 60 },
      { exerciseId: 'neck-tilts', seconds: 30 },
      { exerciseId: 'knee-hug', reps: '1 each side, 3 breaths', seconds: 30 },
      { exerciseId: 'knee-drop-twist', seconds: 40 },
      { exerciseId: 'figure-four', seconds: 50 },
      { exerciseId: 'childs-pose', seconds: 45 },
    ],
  },
  {
    id: 'gentle-strength',
    name: 'Gentle strength',
    purpose: 'Light bodyweight moves — no weights, nothing intense. Optional, for days off.',
    slots: ['afternoon'],
    where: 'Wall, chair and floor',
    optional: true,
    caution: 'During weight restoration, check with your care team before adding strength work, even light.',
    steps: [
      { exerciseId: 'march', seconds: 45 },
      { exerciseId: 'wall-pushup', reps: '6–8 slow reps', seconds: 40 },
      { exerciseId: 'sit-to-stand', reps: '6–8 slow reps', seconds: 40 },
      { exerciseId: 'glute-bridge', reps: '6–8 slow reps', seconds: 40 },
      { exerciseId: 'bird-dog', reps: '4 each side', seconds: 50 },
      { exerciseId: 'calf-raises', reps: '10 slow reps', seconds: 30 },
      { exerciseId: 'slow-breathing', seconds: 30 },
    ],
  },
];

export const ROUTINE_MAP: Record<string, Routine> = Object.fromEntries(ROUTINES.map((r) => [r.id, r]));

export function routineSeconds(r: Routine): number {
  return r.steps.reduce((a, s) => a + (s.seconds ?? 30), 0);
}

export function routineMinutes(r: Routine): number {
  return Math.max(1, Math.round(routineSeconds(r) / 60));
}

export const SLOT_LABELS: Record<MovementSlot, string> = {
  wake: 'When you wake up',
  midshift: 'Mid-shift break',
  aftershift: 'After work',
  afternoon: 'Afternoon slump',
  winddown: 'Before bed',
};
