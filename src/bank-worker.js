import { prepareBank } from './soundbank.js';

// Transfer each sample once even when several effects share a buffer. Web Audio
// resamples the clip when the user's output device runs at a different rate.
const waves=[], rate=48000;
class Chunk {
  constructor(channelCount,length) {
    this.slot=waves.length;
    waves.push(Array.from({length:channelCount},()=>new Float32Array(length)));
  }
  getChannelData(channel) { return waves[this.slot][channel]; }
}
const bank=prepareBank({createBuffer:(ch,n)=>new Chunk(ch,n)},rate);
postMessage({bank,waves,rate},waves.flat().map(d=>d.buffer));
