export class Sound {
  private ctx?: AudioContext;
  private menuTimer?:ReturnType<typeof setInterval>;
  private menuOn=false;
  volume=.34;
  init() {
    if(!this.volume)return;
    try {this.ctx??=new AudioContext();void this.ctx.resume().catch(()=>{});this.menu(this.menuOn);} catch {/* Audio unavailable */ }
  }
  menu(on:boolean){
    this.menuOn=on;
    if(!on||!this.volume){clearInterval(this.menuTimer);this.menuTimer=undefined;return;}
    if(!this.ctx||this.menuTimer!==undefined)return;
    this.play('menu');this.menuTimer=setInterval(()=>{if(!document.hidden)this.play('menu');},5400);
  }
  play(type:string){
    if(!this.ctx || !this.volume)return;
    const tones:Record<string,number[]>={Goal:[392,494,587,784],Shot:[152,66],Save:[135,250],Pass:[140,104],Foul:[925,789],Whistle:[968,1128], 'Yellow card':[575,680], 'Red card':[820,590,404], 'Penalty saved':[135,250], 'Penalty missed':[160,110],
      Woodwork:[440,183],Kickoff:[740,950], 'Half-time':[831,640], 'Full-time':[650,830,650],pack:[220,330,440,660,880],tap:[310],
      'Training tackle':[125,85],Win:[392,588,784],Loss:[330,262,196],menu:[262,330,392,523,392,330,294,349,440,587,440,349]};
    const notes=tones[type];
    if(!notes)return;
    for(let i=0;i<notes.length;i++){
      const ctx=this.ctx, osc=ctx.createOscillator(),gain=ctx.createGain(), at=ctx.currentTime+i*(type==='menu'?.31:.083);
      osc.type=i%2?'sine':'triangle';osc.frequency.value=notes[i];
      gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(this.volume*(type==='menu'?.055:.12),at+.014);
      gain.gain.exponentialRampToValueAtTime(.001,at+.19);
      osc.connect(gain);gain.connect(ctx.destination);osc.start(at);osc.stop(at+.2);
    }
  }
}
