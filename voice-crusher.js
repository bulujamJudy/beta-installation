// Sample-and-hold plus amplitude quantization, blended in near the final cue.
class VoiceCrusher extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{name:'amount',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'}];
  }
  phase = 0;
  held = [];
  process(inputs,outputs,parameters) {
    const input=inputs[0], output=outputs[0];
    const amount=parameters.amount[0];
    const interval=Math.max(1,Math.floor(1+amount*19));
    const levels=2**Math.round(14-amount*9);
    for(let i=0;i<output[0].length;i++) {
      const capture=this.phase===0;
      for(let channel=0;channel<output.length;channel++) {
        const sample=input[channel]?.[i] ?? 0;
        if(capture) this.held[channel]=Math.round(sample*levels)/levels;
        output[channel][i]=sample*(1-amount)+(this.held[channel] ?? sample)*amount;
      }
      this.phase=(this.phase+1)%interval;
    }
    return true;
  }
}
registerProcessor('beta-voice-crusher',VoiceCrusher);
