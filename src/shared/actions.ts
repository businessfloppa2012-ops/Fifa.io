export const skills = ['stepover','heel','rainbow','roulette','elastico','roll','dragBack','fakeShot','croqueta','sombrero'] as const;
export type Skill = typeof skills[number];
export const skillNames:Record<Skill,string> = {
  stepover:'Stepover',heel:'Heel-to-heel',rainbow:'Rainbow flick',roulette:'Roulette',elastico:'Elastico',
  roll:'Ball roll',dragBack:'Drag back',fakeShot:'Fake shot',croqueta:'La Croqueta',sombrero:'Sombrero flick',
};
export const shotModes = ['shot','finesse','chip','power','low'] as const;
export type ShotMode = typeof shotModes[number];
export const touchKicks = ['finesse','chip','power','cross','driven','passAndGo','lob','fakeShot'] as const;
export type TouchKick = typeof touchKicks[number];
