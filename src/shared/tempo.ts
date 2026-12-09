export const gameplayProfiles = {
  Authentic:{run:54,sprint:83,accel:122,brake:176,turn:7.1,sprintTurn:3.75,closeTurn:10.9,pressReach:100,aiThink:19,drain:7,recovery:3.7},
  Competitive:{run:61,sprint:91,accel:137,brake:188,turn:8.8,sprintTurn:4.5,closeTurn:12.25,pressReach:110,aiThink:15,drain:8.4,recovery:4.1},
  Arcade:{run:72,sprint:103,accel:169,brake:218,turn:10.3,sprintTurn:5.6,closeTurn:14,pressReach:129,aiThink:13,drain:6,recovery:5.1},
} as const;
export type Gameplay = keyof typeof gameplayProfiles;
export const matchDurations = [30,60,120,240,360,480,600,720,1200] as const;
export const difficultyNames = ['Beginner','Amateur','Semi-Pro','Professional','World Class','Legendary'] as const;
export const chargeKinds = ['shot','power','finesse','chip','low','pass','driven','through','lob','dink','cross','lowCross'] as const;
export type ChargeKind = typeof chargeKinds[number];
export const chargeNames:Record<ChargeKind,string> = {shot:'Shot',power:'Power shot',finesse:'Finesse shot',chip:'Chip shot',low:'Low drive',
  pass:'Pass',driven:'Driven pass',through:'Through ball',lob:'Lobbed through ball',dink:'Dinked pass',cross:'Cross',lowCross:'Low cross'};
