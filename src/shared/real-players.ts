import type {Card,Position,Rarity} from './roster.ts';
import {affiliation,realClubs} from './real-clubs.ts';

const worldCup='https://www.fifa.com/en/articles/fifa-world-cup-2026-squads-confirmed';
const women='https://www.fifa.com/en/tournaments/womens/womensworldcup/australia-new-zealand2023/articles/spain-england-connections-womens-world-cup-final-2023';
const worldXI='https://www.fifa.com/de/articles/fifa-fifpro-world11-frauen-kader-2022';
type Ratings=[pace:number,shot:number,pass:number,dribble:number,defense:number,physical:number];
type Player={
  slug:string;name:string;country:string;position:Position;number:number;stats:Ratings;ability:string;
  source?:string;foot?:'L'|'R';stars?:number;secondary?:Position[];
};
// Ratings are original game balance values. National representation includes former internationals.
export const footballers:readonly Player[]=[
  {slug:'ronaldo',name:'Cristiano Ronaldo',country:'Portugal',position:'ST',number:7,stats:[81,94,77,84,37,82],ability:'Power Finisher',stars:5,secondary:['WG'],source:'https://www.fifa.com/en/tournaments/mens/worldcup/articles/26-superstars-cristiano-ronaldo'},
  {slug:'messi',name:'Lionel Messi',country:'Argentina',position:'WG',number:10,stats:[77,92,94,97,36,63],ability:'Turn and glide',foot:'L',stars:5,secondary:['CM','ST']},
  {slug:'mbappe',name:'Kylian Mbappé',country:'France',position:'WG',number:10,stats:[97,90,81,92,38,78],ability:'Burst down the wing',stars:5,secondary:['ST'],source:'https://www.fff.fr/equipe-nationale/joueur/8566-mbappe-kylian/fiche.html'},
  {slug:'haaland',name:'Erling Haaland',country:'Norway',position:'ST',number:9,stats:[89,94,71,79,43,91],ability:'Power Finisher',foot:'L',stars:3},
  {slug:'salah',name:'Mohamed Salah',country:'Egypt',position:'WG',number:11,stats:[88,90,84,91,46,74],ability:'Composed finishing',foot:'L',stars:4,secondary:['ST']},
  {slug:'kelly',name:'Chloë Kelly',country:'England',position:'WG',number:18,stats:[86,80,87,85,54,68],ability:'Whipped delivery',stars:4,source:'https://www.englandfootball.com/england/womens-senior-team/squad/chloe-kelly'},
  {slug:'putellas',name:'Alexia Putellas',country:'Spain',position:'CM',number:11,stats:[76,87,92,92,71,74],ability:'Visionary',foot:'L',stars:5,secondary:['WG'],source:women},
  {slug:'bellingham',name:'Jude Bellingham',country:'England',position:'CM',number:5,stats:[82,86,87,89,79,87],ability:'Relentless',stars:4},
  {slug:'bonmati',name:'Aitana Bonmatí',country:'Spain',position:'CM',number:14,stats:[84,85,91,95,76,71],ability:'Turn and glide',stars:5,source:women},
  {slug:'alisson',name:'Alisson Becker',country:'Brazil',position:'GK',number:1,stats:[52,37,81,62,91,85],ability:'Reflex Master'},
  {slug:'donnarumma',name:'Gianluigi Donnarumma',country:'Italy',position:'GK',number:1,stats:[48,31,74,54,92,88],ability:'Reflex Master',source:'https://www.uefa.com/uefaeuro/history/players/250089346--gianluigi-donnarumma/'},
  {slug:'earps',name:'Mary Earps',country:'England',position:'GK',number:1,stats:[53,32,77,55,90,81],ability:'Reflex Master',source:worldXI},
  {slug:'van-dijk',name:'Virgil van Dijk',country:'Netherlands',position:'CB',number:4,stats:[74,58,78,72,93,92],ability:'Interceptor'},
  {slug:'saliba',name:'William Saliba',country:'France',position:'CB',number:2,stats:[82,49,77,74,89,87],ability:'Interceptor'},
  {slug:'dias',name:'Rúben Dias',country:'Portugal',position:'CB',number:3,stats:[68,51,76,68,92,90],ability:'Interceptor'},
  {slug:'rudiger',name:'Antonio Rüdiger',country:'Germany',position:'CB',number:2,stats:[83,57,71,68,89,91],ability:'Interceptor',source:'https://www.uefa.com/newsfiles/EURO/2024/2036197_LU.pdf'},
  {slug:'bronze',name:'Lucy Bronze',country:'England',position:'FB',number:2,stats:[82,68,84,80,89,83],ability:'Relentless',secondary:['CB'],source:worldXI},
  {slug:'hakimi',name:'Achraf Hakimi',country:'Morocco',position:'FB',number:2,stats:[94,73,85,83,83,81],ability:'Burst down the wing',secondary:['WG']},
  {slug:'theo',name:'Theo Hernández',country:'France',position:'FB',number:22,stats:[93,73,79,84,82,87],ability:'Relentless',foot:'L',secondary:['WG'],source:'https://www.uefa.com/newsfiles/EURO/2024/2036168_LU.pdf'},
  {slug:'batlle',name:'Ona Batlle',country:'Spain',position:'FB',number:2,stats:[86,62,82,84,85,74],ability:'Whipped delivery',secondary:['WG'],source:women},
  {slug:'rodri',name:'Rodri',country:'Spain',position:'CM',number:16,stats:[68,81,92,86,91,89],ability:'Visionary',secondary:['CB']},
  {slug:'de-bruyne',name:'Kevin De Bruyne',country:'Belgium',position:'CM',number:17,stats:[71,87,96,88,66,74],ability:'Visionary',stars:4},
  {slug:'musiala',name:'Jamal Musiala',country:'Germany',position:'CM',number:10,stats:[88,83,85,95,59,67],ability:'Turn and glide',stars:5,secondary:['WG'],source:'https://fcbayern.com/en/teams/first-team/jamal-musiala'},
  {slug:'kerr',name:'Sam Kerr',country:'Australia',position:'ST',number:20,stats:[87,91,76,86,48,80],ability:'Composed finishing',stars:4,source:worldXI},
];
const cardId=(index:number)=>'f'+(2000+index);
const idFor=(slug:string)=>cardId(footballers.findIndex(p=>p.slug===slug));
export const realCards:Card[]=footballers.map((p,i)=>{
  const [PAC,SHO,PAS,DRI,DEF,PHY]=p.stats;
  const rarity:Rarity=i<2?'Immortal':i<5?'Mythic':i%3===0?'Legendary':'Elite';
  const overall=rarity==='Immortal'?94:rarity==='Mythic'?90:rarity==='Legendary'?87:84;
  const current=affiliation[p.slug],club=current&&realClubs[current.key];
  return {id:cardId(i),playerId:'international-'+p.slug,name:p.name,country:p.country,club:club?.[0]??p.country,nationTeam:p.country,
    league:club?.[1]??'International',clubNumber:current?.number,clubSource:current?.source,internationalNumber:p.number,
    position:p.position,secondary:p.secondary??[],number:p.number,foot:p.foot??'R',weakFoot:p.position==='GK'?3:4,stars:p.stars??(p.position==='GK'?1:3),
    overall,rarity,edition:'International Series',ability:p.ability,attributes:{PAC,SHO,PAS,DRI,DEF,PHY},look:2000+i,art:p.slug,source:p.source??worldCup,verified:current?'2026-12-08':undefined};
});
export const scoutCards:Card[]=realCards.map((card,i)=>{
  const tier=i%3,overall=63+tier*6,penalty=card.overall-overall;
  const ratings=Object.fromEntries(Object.entries(card.attributes).map(([key,value])=>[key,Math.max(22,value-penalty)])) as Card['attributes'];
  return {...card,id:'f'+(2100+i),overall,rarity:(['Common','Uncommon','Rare'] as const)[tier],edition:'Scout Series',attributes:ratings};
});
export const internationalHome=['alisson','hakimi','van-dijk','saliba','bronze','bellingham','rodri','putellas','messi','ronaldo','kelly'].map(idFor);
export const internationalAway=['donnarumma','batlle','dias','rudiger','theo','de-bruyne','musiala','bonmati','salah','haaland','mbappe'].map(idFor);
