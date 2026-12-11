import authorized from './authorized-roster.json' with {type:'json'};
import {internationalHome,realCards,scoutCards} from './real-players.ts';

export type Position = 'GK' | 'CB' | 'FB' | 'CM' | 'WG' | 'ST';
export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Elite' | 'Legendary' | 'Mythic' | 'Icon' | 'Immortal';
export type Attribute = 'PAC' | 'SHO' | 'PAS' | 'DRI' | 'DEF' | 'PHY';
export interface Card {
  id: string; playerId: string; name: string; country: string; club: string; league: string;
  nationTeam?: string; internationalNumber?: number; dateOfBirth?: string; height?: number;
  clubNumber?:number;clubSource?:string;
  position: Position; secondary: Position[]; number: number; foot: 'L' | 'R'; weakFoot: number; stars: number;
  overall: number; rarity: Rarity; edition: string; ability: string; attributes: Record<Attribute, number>;
  look: number; source: string; verified?: string; portrait?: string; art?:string;
}
export const attributes: Attribute[] = ['PAC','SHO','PAS','DRI','DEF','PHY'];
export const rarities: Rarity[] = ['Common','Uncommon','Rare','Elite','Legendary','Mythic','Icon','Immortal'];
export const rarityColors = ['#a1a5b5','#a6ef7a','#74c7ff','#bb99ff','#ffd17b','#ff809a','#fff2b9','#f0aaff'];
const regions = [
  ['England','Kingsbridge Athletic','Northstar League','Luca Miles Cameron Jude Devin Finley Theo Shay Callum Harvey Robin Ollie Ellis Kit','Bellamy Rowntree Stroud Marlow Hale Walden Ashby Wren North Croft Chase Frost Dunley'],
  ['Brazil','Porto Dourado','Copa Aurora','Rafael Iago Davi Caio Matheus André Vitor João Enzo Breno Thiago Artur Levi Nilo','Serra Amarante Luz Mata Vale Dornas Alves Morais Flores Vaz Rosa Praia Reis'],
  ['Japan','Tsukimori SC','Pacific League','Ren Sota Riku Haru Kaito Yuto Toma Rio Kei Ryota Asahi Issei Jin Shun','Takeda Minato Kashino Aotsuki Hoshino Kogane Fujimori Nakai Amami Takahara Kozue Izumi Terui'],
  ['France','Mont Cendré','Division Azur','Hugo Léo Malik Rémi Maël Yanis Enzo Noé Raphaël Jules Adam Loïc Nassim Luc','Marchand Rivière Laurent Vernay Delaune Lenoir Deschamps Renard Dumas Valmont Roche Garnier Lacaze'],
  ['Spain','Costa Verde','Liga del Sol','Pablo Álex Diego Mario Iván Dani Ruy Iker Joel Pau Ángel Unai Sergio Mateo','Lago Palma Mares Ríos Oliva Vega Monte Arias Calvo Soriano Luzón Cuesta Fabra'],
  ['Nigeria','Lagos Orbits','West Coast League','Kelechi Obi Ayo Emeka Tunde Ife Chika Femi Seyi Chidi Uche Obinna Tobi Dele','Okonkwo Adeyemi Okoro Eze Akinola Balogun Obasi Nnadi Odu Danjuma Nwafor Ekwueme Anene'],
  ['Argentina','Puerto Ceniza','Copa Aurora','Nico Facundo Bruno Joaquín Santi Eze Lucas Alan Ramiro Ciro Julián Mauro Tomi Franco','Cruz Solari Roca Soria Montiel Vidal Varela Arenas Campo Beltrán Sosa Ledesma Pardo'],
  ['Germany','VfB Morgen','Northstar League','Felix Bastian Kian Lars Mats Karl Emil Noah Finn Malte Jona Leif Jakob Ben','Stein Falk Reuter Wolff Holzer Beck Adler Bauer Klein Brandt Kern Lang Bach'],
  ['South Korea','Haedam FC','Pacific League','Min-jae Ji-ho Do-yun Hyun-woo Jun-seo Si-woo Ha-jun Seon-ho Joon Hyun Tae-ho Jin-su Dong-hyun Seung-ho','Han Park Shin Ko Baek Jeong Nam Seo Lim Moon Ahn Jang Hwang'],
  ['Portugal','Estrela do Mar','Liga del Sol','Tomás Diogo Dinis Rui Martim Hélder Nuno Vasco Rúben Afonso João Tiago Ivo Fábio','Neves Leme Prado Lobo Duarte Faria Moura Pinho Matos Brito Gama Pires Viana'],
];
const positions: Position[] = ['GK','CB','CB','FB','FB','CM','CM','CM','WG','WG','ST','ST','CM'];
const profiles: Record<Position, number[]> = {
  GK:[-17,-29,-3,-13,12,3], CB:[-5,-22,0,-6,11,8], FB:[9,-13,4,3,7,0],
  CM:[0,1,9,7,-1,-3], WG:[11,3,2,9,-19,-5], ST:[6,10,-4,1,-22,5],
};
const abilities: Record<Position,string> = {GK:'Reflex Master',CB:'Interceptor',FB:'Relentless',CM:'Visionary',WG:'Quick Feet',ST:'Power Finisher'};
const fictional: Card[] = Array.from({length:260}, (_,i) => {
  const slot = Math.floor(i / regions.length);
  const [country,club,league,given,family] = regions[i % regions.length];
  const position = positions[slot % positions.length];
  const rank = (i * 37 + 13) % 100;
  const overall = rank < 17 ? 58 + rank % 7 : rank < 63 ? 65 + rank % 10 :
    rank < 83 ? 75 + rank % 7 : rank < 94 ? 82 + rank % 5 : rank < 98 ? 87 + rank % 5 : rank === 98 ? 93 : 96;
  const rarity = rarities[overall >= 96 ? 7 : overall >= 92 ? 5 : overall >= 87 ? 4 : overall >= 82 ? 3 : overall >= 75 ? 2 : overall >= 65 ? 1 : 0];
  const name = given.split(' ')[(slot + Math.floor(slot / 13) * 3) % 14] + ' ' + family.split(' ')[slot % 13];
  const ratings = Object.fromEntries(attributes.map((key,j) => [key,Math.min(99,Math.max(20,overall + profiles[position][j] + (i * 13 + j * 17) % 9 - 4))])) as Card['attributes'];
  return {id:'f'+(i+1),playerId:'person-'+(i+1),name,country,club,league,position,
    secondary:position === 'GK' ? [] : [position === 'CB' ? 'FB' : position === 'ST' ? 'WG' : 'CM'],
    number:slot+1,foot:i%4===1?'L':'R',weakFoot:2+i%4,stars:position==='GK'?1:2+i%4,
    overall,rarity,edition:overall>=92?'Aurora Series':overall>=87?'Club Hero':overall>=82?'Rising Star':'Base',
    ability:abilities[position],attributes:ratings,look:i,source:'Football.io original fictional roster'};
});
export const roster: Card[] = [...realCards,...scoutCards,...fictional,...authorized as Card[]];
export const byId = new Map(roster.map(card => [card.id,card]));
export const formations = {
  '4-3-3':['GK','FB','CB','CB','FB','CM','CM','CM','WG','ST','WG'],
  '4-3-3 Attack':['GK','FB','CB','CB','FB','CM','CM','CM','WG','ST','WG'],
  '4-3-3 Holding':['GK','FB','CB','CB','FB','CM','CM','CM','WG','ST','WG'],
  '4-4-2':['GK','FB','CB','CB','FB','WG','CM','CM','WG','ST','ST'],
  '3-5-2':['GK','CB','CB','CB','FB','CM','CM','CM','FB','ST','ST'],
  '4-2-3-1':['GK','FB','CB','CB','FB','CM','CM','WG','CM','WG','ST'],
  '4-1-2-1-2':['GK','FB','CB','CB','FB','CM','CM','CM','CM','ST','ST'],
  '4-5-1':['GK','FB','CB','CB','FB','WG','CM','CM','CM','WG','ST'],
  '4-2-4':['GK','FB','CB','CB','FB','CM','CM','WG','ST','ST','WG'],
  '3-4-3':['GK','CB','CB','CB','FB','CM','CM','FB','WG','ST','WG'],
  '5-3-2':['GK','FB','CB','CB','CB','FB','CM','CM','CM','ST','ST'],
  '5-4-1':['GK','FB','CB','CB','CB','FB','WG','CM','CM','WG','ST'],
} satisfies Record<string,Position[]>;
export type Formation = keyof typeof formations;
export const tactics = ['Balanced','High Press','Low Block','Wing Play','Counterattack'] as const;
export type Tactic = typeof tactics[number];

export function autoLineup(cards: Card[], formation: Formation = '4-3-3'): Card[] {
  const unused = [...cards];
  const used = new Set<string>();
  return formations[formation].flatMap(position => {
    unused.sort((a,b) => fit(b,position) - fit(a,position));
    const index=unused.findIndex(card=>!used.has(card.playerId));
    if(index<0)return [];
    const [card]=unused.splice(index,1);
    used.add(card.playerId);
    return [card];
  });
}
function fit(card: Card, role: Position) {
  if (role === 'GK') return card.overall - (card.position === role ? 0 : 100);
  return card.overall - (card.position === role ? 0 : card.secondary.includes(role) ? 12 : 27);
}
export function chemistry(cards: Card[], formation: Formation) {
  return chemistryAt(cards,formations[formation]);
}
export function chemistryAt(cards:Card[],roles:Position[]){
  return cards.map((card,i) => Number(card.position === roles[i]) +
    Number(cards.some(other => other !== card && other.club === card.club)) +
    Number(cards.some(other => other !== card && (other.country === card.country || other.league === card.league))));
}
export const starter = internationalHome;
export const clubs = [
  {name:'Northstar FC', short:'NTH', main:'#62edc5', shade:'#157c80', shorts:'#153338'},
  {name:'Crimson City', short:'CRC', main:'#ff688c', shade:'#972e68', shorts:'#3b1b47'},
  {name:'Orion Wanderers', short:'ORI', main:'#cba3ff', shade:'#654ca7', shorts:'#33254b'},
  {name:'Solar Athletic', short:'SOL', main:'#ffc870', shade:'#a95d2f', shorts:'#443042'},
] as const;
