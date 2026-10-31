/**
 * Deterministic schematic motion diagrams. Not photorealistic AI video.
 * No third-party footage. Narration is generated separately.
 * Run from workspace root with the Arabic audio files already generated.
 */
import { Resvg } from '@resvg/resvg-js';
import { extraSpecs, reviewedExtraIds } from './exercise-extra-diagrams.mjs';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';

const dir = 'generated-artifacts/exercise-media';
const ink = '#243D45', teal = '#16847A', coral = '#EA875A', grey = '#A0B1AE';
const clamp = v => Math.max(-1, Math.min(1, v));
const lerp = (a, b, p) => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p];
const line = (a, b, color = ink, width = 28) => `<path d="M${a} L${b}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const circle = (p, r, color) => `<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${color}"/>`;
const rect = (x, y, w, h, color, r = 12) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
function limb(a, b, c, highlight = false) {
  return line(a, b) + line(b, c) + (highlight ? line(lerp(a,b,.2), lerp(a,b,.8), coral, 13) : '') +
    circle(b, 12, '#F6F1E8') + circle(c, 13, ink);
}
/** Planar two-link inverse kinematics keeps arm lengths invariant. */
function armTo(shoulder, hand, branch = 1) {
  const l = 150, d = Math.min(299.5, Math.hypot(hand[0] - shoulder[0], hand[1] - shoulder[1]));
  const angle = Math.atan2(hand[1] - shoulder[1], hand[0] - shoulder[0]) + branch * Math.acos(clamp(d / (2*l)));
  return [shoulder[0] + l * Math.cos(angle), shoulder[1] + l * Math.sin(angle)];
}
function torso(hip, shoulder, head) {
  return line(hip, shoulder, teal, 82) + circle(head, 44, ink) + line(shoulder, head, ink, 24);
}
const standingLegs = (x = 900) => limb([x, 650], [x-65, 770], [x-90, 910]) +
  limb([x, 650], [x+65, 770], [x+90, 910]) + line([x-110, 922], [x-30, 922], ink, 23) + line([x+70, 922], [x+140, 922], ink, 23);
const seatedLegs = () => limb([735, 650], [920, 650], [955, 890]) + line([930, 905], [1030, 905], ink, 24);
const bench = () => line([630, 680], [710, 380], grey, 45) + line([630, 700], [890, 700], grey, 38) +
  line([670, 700], [650, 920], grey, 25) + line([850, 700], [880, 920], grey, 25);
const cableTower = x => rect(x, 200, 35, 730, grey) + rect(x-55, 440, 100, 380, '#D1DCD6') + circle([x+17, 230], 28, ink);

const specs = [
  ['machine-chest-press', 'CHEST PRESS', p => {
    const sh = [750, 420], hand = lerp([865, 455], [1040, 430], p);
    return bench()+rect(1160,360,35,560,grey)+line([1180, 410],hand,grey,16)+
      torso([735,650],sh,[755,320])+seatedLegs()+limb(sh,armTo(sh,hand,1),hand)+
      line([hand[0],hand[1]-35],[hand[0],hand[1]+35],coral,19)+line([720,460],[775,460],coral,16);
  }],
  ['incline-dumbbell-press', 'INCLINE DUMBBELL PRESS', p => {
    const hip=[760,650], sh=[970,430], hand=lerp([1010,320],[970,140],p);
    return line([690,740],[1050,380],grey,43)+line([710,740],[720,920],grey,25)+line([1000,430],[1080,920],grey,25)+
      torso(hip,sh,[1030,330])+limb(hip,[590,700],[540,900])+line([520,915],[610,915],ink,22)+
      limb(sh,armTo(sh,hand,1),hand)+line([hand[0]-50,hand[1]],[hand[0]+50,hand[1]],grey,16)+
      rect(hand[0]-70,hand[1]-28,35,56,ink)+rect(hand[0]+35,hand[1]-28,35,56,ink)+line([900,470],[945,435],coral,16);
  }],
  ['high-to-low-cable-fly', 'HIGH-TO-LOW CABLE FLY', p => {
    const a=[850,440], b=[1050,440], lh=lerp([590,470],[925,670],p), rh=lerp([1310,470],[975,670],p);
    // Slightly bent elbows, hands converge in front of lower chest.
    const le=lerp(a,lh,.52), re=lerp(b,rh,.52); le[1]-=24; re[1]-=24;
    return cableTower(420)+cableTower(1450)+line([437,230],lh,grey,6)+line([1467,230],rh,grey,6)+
      standingLegs(950)+torso([950,650],[950,440],[950,330])+line(a,b,teal,72)+limb(a,le,lh)+limb(b,re,rh)+line([900,465],[1000,465],coral,18);
  }],
  ['lat-pulldown', 'FRONT LAT PULLDOWN', p => {
    const lh=lerp([740,200],[740,490],p),rh=lerp([1160,200],[1160,490],p);
    const le=lerp([775,340],[760,620],p), re=lerp([1125,340],[1140,620],p);
    return cableTower(1400)+line([950,130],[1417,230],grey,7)+line([950,130],[950,lh[1]],grey,7)+
      rect(840,725,220,35,grey)+rect(820,680,260,35,grey)+
      limb([910,670],[820,760],[810,920])+limb([990,670],[1080,760],[1090,920])+
      torso([950,680],[950,460],[950,355])+line([850,460],[1050,460],teal,65)+
      line([890,510],[900,615],coral,20)+line([1010,510],[1000,615],coral,20)+
      limb([850,460],le,lh)+limb([1050,460],re,rh)+line([700,lh[1]],[1200,rh[1]],ink,18);
  }],
  ['dumbbell-curl', 'BICEPS CURL', p => {
    const sh=[900,420],el=[900,570],ang=2.25*p,hand=[900+145*Math.sin(ang),570+145*Math.cos(ang)];
    return standingLegs()+torso([900,650],sh,[900,310])+limb(sh,el,hand,true)+
      line([hand[0]-40,hand[1]],[hand[0]+40,hand[1]],grey,15)+rect(hand[0]-58,hand[1]-28,30,56,ink)+rect(hand[0]+28,hand[1]-28,30,56,ink);
  }],
  ['triceps-pushdown', 'ROPE TRICEPS PUSHDOWN', p => {
    const sh=[850,420],el=[850,565],ang=Math.PI/2*(1-p),hand=[850+145*Math.sin(ang),565+145*Math.cos(ang)];
    return cableTower(1210)+line([1227,230],[hand[0]+15,hand[1]-35],grey,7)+standingLegs(850)+
      torso([850,650],sh,[850,310])+limb(sh,el,hand,true)+line([hand[0]+15,hand[1]-35],hand,coral,9);
  }],
  ['lateral-raise', 'LATERAL RAISE', p => {
    const ang=Math.PI/2*p;
    const a=[850,440],b=[1050,440],le=[850-140*Math.sin(ang),440+140*Math.cos(ang)],re=[1050+140*Math.sin(ang),440+140*Math.cos(ang)];
    const lh=[850-275*Math.sin(ang),440+275*Math.cos(ang)],rh=[1050+275*Math.sin(ang),440+275*Math.cos(ang)];
    return standingLegs(950)+torso([950,650],[950,440],[950,330])+line(a,b,teal,65)+
      limb(a,le,lh)+limb(b,re,rh)+circle(a,24,coral)+circle(b,24,coral)+rect(lh[0]-28,lh[1]-18,56,36,ink)+rect(rh[0]-28,rh[1]-18,56,36,ink);
  }],
  ['leg-extension', 'LEG EXTENSION', p => {
    const hip=[735,640],knee=[930,640],ang=p*Math.PI/2,ankle=[930+230*Math.sin(ang),640+230*Math.cos(ang)];
    return bench()+rect(1000,860,250,45,grey)+torso(hip,[750,420],[755,320])+
      limb(hip,knee,ankle,true)+line([ankle[0]-32,ankle[1]],[ankle[0]+32,ankle[1]],coral,42)+
      line(knee,ankle,grey,8)+circle(knee,18,coral)+circle(knee,8,ink)+line([ankle[0]-10,ankle[1]+20],[ankle[0]+65,ankle[1]+20],ink,22);
  }],
];
specs.push(...extraSpecs.filter(([id]) => reviewedExtraIds.has(id)));
const fps = 24, frames = fps*6;
for (const [id,title,motion] of specs) {
  if (process.env.EXERCISE_ID && process.env.EXERCISE_ID !== id) continue;
  if (existsSync(`${dir}/final/${id}.mp4`) && !process.env.REGENERATE_GUIDES) continue;
  await mkdir(`${dir}/illustrated`, { recursive: true });
  await mkdir(`${dir}/final`, { recursive: true });
  const raw=`${dir}/illustrated/${id}.mp4`;
  const ff = spawn('ffmpeg',['-y','-f','image2pipe','-vcodec','png','-framerate',String(fps),'-i','pipe:0',
    '-an','-c:v','libx264','-preset','veryfast','-threads','2','-crf','25','-pix_fmt','yuv420p','-movflags','+faststart',raw],{stdio:['pipe','ignore','pipe']});
  let errors=''; ff.stderr.on('data',d=>{errors+=d;});
  const done=once(ff,'close');
  for(let i=0;i<frames;i++){
    const phase=i/frames, p=(1-Math.cos(phase*Math.PI*2))/2;
    const svg=`<svg width="1920" height="1080" xmlns="http://www.w3.org/2000/svg">
      <rect width="1920" height="1080" fill="#F6F1E8"/>
      ${rect(70,55,110,7,teal,3)}
      <text x="70" y="110" font-size="25" fill="${teal}" font-family="sans-serif" font-weight="700">MACROS · MOVEMENT GUIDE</text>
      <text x="70" y="170" font-size="42" fill="${ink}" font-family="sans-serif" font-weight="700">${title}</text>
      <text x="70" y="211" font-size="22" fill="#60756F" font-family="sans-serif">SIMPLIFIED MOTION DIAGRAM · NOT A LIVE COACH</text>
      ${line([310,945],[1590,945],'#D1DCD6',4)}${motion(p)}
      ${circle([1610,365],10,coral)}
      <text x="1640" y="373" font-size="20" fill="${ink}" font-family="sans-serif">FOCUS AREA</text>
      <text x="70" y="1010" font-size="22" fill="#60756F" font-family="sans-serif">START LIGHT · MOVE SLOWLY · FOLLOW THE WRITTEN ARABIC GUIDE</text>
      ${rect(70,1040,1780,6,'#D1DCD6',3)}${rect(70,1040,Math.max(3,1780*phase),6,teal,3)}
      </svg>`;
    const png = new Resvg(svg,{font:{loadSystemFonts:true}}).render().asPng();
    if(i===frames/4) await writeFile(`${dir}/final/${id}.png`,png);
    if(!ff.stdin.write(png)) await once(ff.stdin,'drain');
  }
  ff.stdin.end();
  const [code]=await done;
  if(code!==0) throw new Error(errors.slice(-1000));
  const duration=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',`${dir}/audio/${id}.mp3`],{encoding:'utf8'}).trim());
  if(!Number.isFinite(duration)||duration<=0||duration>180) throw new Error('Invalid narration duration');
  execFileSync('ffmpeg',['-y','-stream_loop','-1','-i',raw,'-i',`${dir}/audio/${id}.mp3`,
    '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','128k','-t',String(duration),'-fs','50000000','-movflags','+faststart',`${dir}/final/${id}.mp4`],{stdio:'ignore',timeout:120000});
  execFileSync('ffmpeg',['-y','-i',`${dir}/final/${id}.png`,'-frames:v','1',`${dir}/final/${id}.jpg`],{stdio:'ignore'});
  console.log(`Rendered 1080p illustrated guide: ${id}`);
}
