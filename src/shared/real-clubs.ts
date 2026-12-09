type Club=[name:string,league:string,main:string,shade:string,shorts:string];
export const realClubs={
  nassr:['Al Nassr','Saudi Pro League','#ffdc42','#a99027','#293e81'],
  miami:['Inter Miami CF','MLS','#f6a8c3','#9e5f88','#29263a'],
  madrid:['Real Madrid','La Liga','#f8f7ef','#aeb2ca','#e2e3e9'],
  city:['Manchester City','Premier League','#82c9ef','#4879b1','#e7ebf2'],
  trabzon:['Trabzonspor','Süper Lig','#8e2a4c','#51192f','#74b5dc'],
  arsenalWomen:['Arsenal Women','Women’s Super League','#d4324c','#822233','#eaeaf0'],
  londonCity:['London City Lionesses','Women’s Super League','#73bdf4','#4870a5','#252d54'],
  barcelona:['FC Barcelona','La Liga','#ab3358','#583054','#274ba1'],
  barcelonaWomen:['FC Barcelona Femení','Liga F','#ab3358','#583054','#274ba1'],
  liverpool:['Liverpool','Premier League','#e94252','#8c273d','#b92045'],
  arsenal:['Arsenal','Premier League','#e3344e','#822335','#f1ede8'],
  chelseaWomen:['Chelsea Women','Women’s Super League','#3562c7','#263774','#253fa1'],
  psg:['Paris Saint-Germain','Ligue 1','#233e7f','#192949','#25315a'],
  hilal:['Al Hilal','Saudi Pro League','#4971f1','#273d93','#2848aa'],
  napoli:['SSC Napoli','Serie A','#71c8f5','#337ba7','#f1eff1'],
  bayern:['Bayern Munich','Bundesliga','#de314f','#8b263d','#942742'],
  gotham:['Gotham FC','NWSL','#304660','#18283a','#263545'],
} satisfies Record<string,Club>;
type Affiliation={key:keyof typeof realClubs;source:string;number?:number};
const madrid='https://www.realmadrid.com/es-ES/noticias/futbol/primer-equipo/actualidad/dorsales-del-real-madrid-para-la-temporada-2026-27-10-08-2026';
const city='https://www.mancity.com/players';
const liverpool='https://www.premierleague.com/en/clubs/14/liverpool/squad?se=13';
const arsenalWomen='https://www.arsenal.com/fixtures/women/players';
export const affiliation:Record<string,Affiliation>={
  ronaldo:{key:'nassr',number:7,source:'https://www.spl.com.sa/en/players/cristiano-ronaldo/index'},
  messi:{key:'miami',number:10,source:'https://www.intermiamicf.com/players/lionel-messi/'},
  mbappe:{key:'madrid',number:10,source:madrid},
  haaland:{key:'city',number:9,source:city},
  salah:{key:'trabzon',source:'https://theanalyst.com/players/4100/mohamed-salah'},
  kelly:{key:'arsenalWomen',number:18,source:arsenalWomen},
  putellas:{key:'londonCity',source:'https://www.wslfootball.com/news/wsl/alexia-putellas-signs-for-london-city'},
  bellingham:{key:'madrid',number:5,source:madrid},
  bonmati:{key:'barcelonaWomen',number:14,source:'https://ligaf.es/jugadora/a-bonmati-332976/332976'},
  alisson:{key:'liverpool',number:1,source:liverpool},
  donnarumma:{key:'city',number:1,source:city},
  earps:{key:'londonCity',source:'https://www.wslfootball.com/news/wsl/mary-earps-to-join-london-city-lionesses'},
  'van-dijk':{key:'liverpool',number:4,source:liverpool},
  saliba:{key:'arsenal',number:2,source:'https://www.premierleague.com/en/clubs/3/arsenal/squad?se=27'},
  dias:{key:'city',number:3,source:city},
  rudiger:{key:'madrid',number:22,source:madrid},
  bronze:{key:'chelseaWomen',number:22,source:'https://www.chelseafc.com/en/news/article/chelsea-women-squad-numbers-confirmed-for-the-2026-27-season'},
  hakimi:{key:'psg',number:2,source:'https://www.psg.fr/en/players/achraf-hakimi'},
  theo:{key:'hilal',number:19,source:'https://www.spl.com.sa/en/teams/al-hilal/squad'},
  batlle:{key:'arsenalWomen',number:22,source:arsenalWomen},
  rodri:{key:'barcelona',number:16,source:'https://www.fcbarcelona.com/en/football/first-team/players/16286/---------------rodri'},
  'de-bruyne':{key:'napoli',number:11,source:'https://sscnapoli.it/stagione/rosa'},
  musiala:{key:'bayern',number:10,source:'https://fcbayern.com/en/teams/first-team/jamal-musiala'},
  kerr:{key:'gotham',number:20,source:'https://www.gothamfc.com/roster/sam-kerr-20'},
};
