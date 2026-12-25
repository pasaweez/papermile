// The film: one sheet, one clock. Everything is a function of T, in seconds. Sizes are in mm.
import { random } from "./sim.js";
import { SETS, PAPERS } from "./paper.js";
export const VW = 94, VH = 107, X = 8, Y = 7, CW = 78, CH = 91;
export const B = 70, M = 4;
const T0 = 0.9, RUN = 12, SOFT = 2.5;
export const T1 = T0 + RUN, END = T1 + 1;
const clamp = (v) => Math.min(1, Math.max(0, v));

function write(g,text,x,y,size){ // each digit has its own slot and its own small tilt, so the text does not jump when it counts
 g.font=`500 ${size}px Hand`;const slot=size*.4;let n=0;
 for(const part of text.match(/\d|[^\d]+/g)){const a=g.measureText(part).width;if(!/\d/.test(part)){g.fillText(part,x,y);x+=a;continue}
  const r=random(n+++size*10);g.save();g.translate(x+slot/2,y+(r()-.5)*size*.07);g.rotate((r()-.5)*.13);g.scale(1+(r()-.5)*.09,1+(r()-.5)*.11);g.fillText(part,-a/2,0);g.restore();x+=slot}return x}
export function at(T){ // share of the run, 0 to 1: a slow start, a steady middle, a slow end
 const t=Math.min(RUN,Math.max(0,T-T0)),up=(x)=>x>=SOFT?x-SOFT/2:SOFT*((x/SOFT)**3-(x/SOFT)**4/2);return(t<=RUN/2?up(t):RUN-SOFT-up(RUN-t))/(RUN-SOFT)}
/** The empty card with its shadow. It never changes, so it is drawn once and then copied. */
export function card(w, blank, paper) { // blank is null until the grain of the paper is ready
 const c=document.createElement("canvas"),g=c.getContext("2d"),k=w/VW;c.width=w;c.height=Math.round(w*VH/VW);g.setTransform(k,0,0,k,0,0);g.translate(X,Y);
 g.save();g.shadowColor="rgba(20,28,36,.22)";g.shadowBlur=3.6*k;g.shadowOffsetY=1.3*k;g.fillStyle=`rgb(${PAPERS[paper].ground})`;g.fillRect(0,0,CW,CH);g.restore();
 g.beginPath();g.rect(0,0,CW,CH);g.clip();if(blank)g.drawImage(blank,0,0,CH,CH);return c}
/** Everything but the dust. back is from card(), data is the card of the run. */
export function draw(g, w, T, back, data, { set, paper, map }) {
 const k=w/VW;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,g.canvas.width,g.canvas.height);g.drawImage(back,0,0);if(!data)return;g.setTransform(k,0,0,k,0,0);
 const p=at(T),{ink}=PAPERS[paper];
 g.save();g.translate(X,Y);
 g.fillStyle=g.strokeStyle=ink;const mm=(v)=>String(Math.floor(v/60))+":"+String(Math.floor(v%60)).padStart(2,"0");
 // the numbers and the route at this share of the run
 const C=data,z=p*(C.track.length-1),j=Math.min(C.track.length-2,Math.floor(z)),[km,sec,bpm]=C.track[j].map((v,q)=>v+(C.track[j+1][q]-v)*(z-j)),far=Math.floor(km*100+1e-6)/100;
 write(g,far.toFixed(2)+" km",M+.5,82,7.2);write(g,(far<.1?"0:00":mm(sec/km+.5))+" /km",M+(km>=10?28.4:25.5),82,7.2);
 const beats=C.track[0][2]!==null;if(beats)write(g,(p?Math.round(bpm):0)+" bpm",M+.5,88.2,5.2);write(g,C.date,M+(beats?19:.5),88.2,5.2);
 let n=0,q=null;const line=map?C.route:[];g.save();g.translate(M+B-20.2,75.6);g.lineWidth=.5;g.lineCap=g.lineJoin="round";g.beginPath();
 for(;n<line.length&&line[n][0]<=p;n++){const[,x,y,on]=line[n];g[on?"lineTo":"moveTo"](x,y);q=[x,y]}
 if(n&&n<line.length){const[f0,x0,y0]=line[n-1],[f1,x1,y1,on]=line[n],t=(p-f0)/(f1-f0);if(on){q=[x0+(x1-x0)*t,y0+(y1-y0)*t];g.lineTo(...q)}else q=null}
 g.stroke();
 const dot=T<T1?1:1-clamp((T-T1)/.5);if(dot&&q&&map){g.globalAlpha=dot;g.fillStyle=SETS[set][0];g.beginPath();g.arc(...q,.95,0,7);g.fill()}g.restore();
 g.restore();
}

