export class Sound {
  private ctx?: AudioContext;
  volume=.34;
  init() {
    if(!this.volume)return;
    try {this.ctx??=new AudioContext();void this.ctx.resume().catch(()=>{});} catch {/* Audio unavailable */ }
  }
  play(type:string){
    if(!this.ctx || !this.volume)return;
    const tones:Record<string,number[]>={Goal:[392,494,587,784],Shot:[152,66],Save:[135,250],
      Woodwork:[440,183],Kickoff:[740,950], 'Half-time':[831,640], 'Full-time':[650,830,650],pack:[220,330,440,660,880],tap:[310]};
    const notes=tones[type];
    if(!notes)return;
    for(let i=0;i<notes.length;i++){
      const ctx=this.ctx, osc=ctx.createOscillator(),gain=ctx.createGain(), at=ctx.currentTime+i*.083;
      osc.type=i%2?'sine':'triangle';osc.frequency.value=notes[i];
      gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(this.volume*.12,at+.014);
      gain.gain.exponentialRampToValueAtTime(.001,at+.19);
      osc.connect(gain);gain.connect(ctx.destination);osc.start(at);osc.stop(at+.2);
    }
  }
}
