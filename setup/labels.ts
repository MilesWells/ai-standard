export type Label = { name: string; color: string; description: string };

const WAYFINDER_COLOR = '5319e7';

export const REQUIRED_LABELS: Label[] = [
  { name: 'bug', color: 'd73a4a', description: "Something isn't working" },
  { name: 'enhancement', color: 'a2eeef', description: 'New feature or request' },
  { name: 'needs-triage', color: 'fbca04', description: 'Maintainer needs to evaluate this issue' },
  { name: 'needs-info', color: 'd876e3', description: 'Waiting on reporter for more information' },
  { name: 'ready-for-agent', color: '0e8a16', description: 'Fully specified, ready for an AFK agent' },
  { name: 'ready-for-human', color: '1d76db', description: 'Requires human implementation' },
  { name: 'wontfix', color: 'ffffff', description: 'This will not be worked on' },
  { name: 'wayfinder:map', color: WAYFINDER_COLOR, description: 'Wayfinder map' },
  { name: 'wayfinder:research', color: WAYFINDER_COLOR, description: 'Wayfinder research' },
  { name: 'wayfinder:prototype', color: WAYFINDER_COLOR, description: 'Wayfinder prototype' },
  { name: 'wayfinder:grilling', color: WAYFINDER_COLOR, description: 'Wayfinder grilling' },
  { name: 'wayfinder:task', color: WAYFINDER_COLOR, description: 'Wayfinder task' },
];

export const missingLabels = (existingNames: string[]) => {
  const existing = new Set(existingNames.map((name) => name.toLowerCase()));
  return REQUIRED_LABELS.filter(({ name }) => !existing.has(name));
};
