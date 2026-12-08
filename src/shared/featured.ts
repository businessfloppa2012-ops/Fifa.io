import type {Card} from './roster.ts';

export const featuredPlayers = [
  {id:'isak',name:'Alexander Isak',club:'Liverpool',country:'Sweden',league:'Premier League',number:9,position:'ST',height:192,
    skin:'#87523a',hair:'#211817',pony:false,ability:'Composed finishing',tip:'Run into the channel, then shoot across the goalkeeper.',
    attributes:{PAC:84,SHO:89,PAS:74,DRI:83,DEF:35,PHY:74},source:'https://www.liverpoolfc.com/teams/mens-team/alexander-isak'},
  {id:'musiala',name:'Jamal Musiala',club:'Bayern Munich',country:'Germany',league:'Bundesliga',number:10,position:'CM',height:186,
    skin:'#ac7555',hair:'#261e1b',pony:false,ability:'Turn and glide',tip:'Hold Close Control and change direction to slip a marker.',
    attributes:{PAC:85,SHO:79,PAS:84,DRI:94,DEF:60,PHY:63},source:'https://fcbayern.com/en/teams/first-team/jamal-musiala'},
  {id:'kelly',name:'Chloë Kelly',club:'Arsenal Women',country:'England',league:'Women’s Super League',number:18,position:'WG',height:168,
    skin:'#eab28b',hair:'#b18756',pony:true,ability:'Whipped delivery',tip:'Aim from wide and release Cross to bend the ball into the box.',
    attributes:{PAC:83,SHO:79,PAS:88,DRI:85,DEF:51,PHY:62},source:'https://www.arsenal.com/fixtures/women/players/chloe-kelly-aT4r57u4Yngb'},
  {id:'thompson',name:'Alyssa Thompson',club:'Chelsea Women',country:'United States',league:'Women’s Super League',number:12,position:'WG',height:163,
    skin:'#ac704f',hair:'#211916',pony:true,ability:'Burst down the wing',tip:'Accelerate past a defender with Sprint, then cut back into the box.',
    attributes:{PAC:94,SHO:75,PAS:75,DRI:88,DEF:51,PHY:56},source:'https://www.chelseafc.com/en/teams/profile/alyssa-thompson'},
] as const;

export type FeaturedPlayer = typeof featuredPlayers[number];
export const featuredCardId = (id:FeaturedPlayer['id']) => `featured-${id}`;
export const featuredByCard = new Map<string,FeaturedPlayer>(featuredPlayers.map(player=>[featuredCardId(player.id),player]));
export const featuredCards = new Map<string,Card>(featuredPlayers.map((player,index)=>{
  const id=featuredCardId(player.id);
  return [id,{...player,id,playerId:id,secondary:[],foot:'R',weakFoot:4,stars:player.id==='musiala'?5:4,
    overall:84,rarity:'Elite',edition:'Featured practice',look:index}];
}));
