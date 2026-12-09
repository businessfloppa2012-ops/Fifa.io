export const drills = [
  {id:'free',name:'Free play',tip:'Work with your starting XI without a match clock.',success:''},
  {id:'shooting',name:'Finishing',tip:'Hold Shoot to charge, then release. Aim away from the goalkeeper.',success:'Goal'},
  {id:'passing',name:'Passing lanes',tip:'Aim toward a teammate and release Pass to find their feet.',success:'Training pass'},
  {id:'rainbow',name:'Rainbow flick',tip:'Use the rainbow skill with the ball at your feet. On touch, swipe up on Sprint & Skill.',success:'Rainbow flick'},
  {id:'bicycle',name:'Bicycle finish',tip:'Face away from goal. As the lofted ball arrives, hold Shield and tap Shoot.',success:'Bicycle kick'},
  {id:'defending',name:'Win the ball',tip:'Get goal-side, then use M2 or tap Sprint & Tackle for a standing tackle.',success:'Training tackle'},
] as const;
export type Drill = typeof drills[number]['id'];
