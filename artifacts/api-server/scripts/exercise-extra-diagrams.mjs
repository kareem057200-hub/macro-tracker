// Controlled schematic movements, not anatomical models or trainer footage.
const ink='#1D3933',teal='#5D8276',coral='#EA875A',grey='#A0B1AE';
const mix=(a,b,p)=>a.map((v,i)=>v+(b[i]-v)*p);
const line=(a,b,c=ink,w=24)=>`<path d="M${a} L${b}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
const dot=(p,r=14,c=ink)=>`<circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${c}"/>`;
const limb=(a,b,c)=>line(a,b)+line(b,c)+dot(b,10,'#F6F1E8')+dot(c,11);
const body=(h,s,head)=>line(h,s,teal,65)+line(s,head,ink,20)+dot(head,38);
const weight=h=>line([h[0]-40,h[1]],[h[0]+40,h[1]],grey,14)+line([h[0]-42,h[1]-20],[h[0]-42,h[1]+20],ink,22)+line([h[0]+42,h[1]-20],[h[0]+42,h[1]+20],ink,22);
const floor=line([400,930],[1450,930],grey,4);
const chair=line([700,400],[700,700],grey,38)+line([700,700],[1000,700],grey,32)+line([760,700],[730,930],grey,20)+line([950,700],[990,930],grey,20);
const legs=(hip=[880,660])=>limb(hip,[820,790],[800,910])+limb(hip,[980,790],[1020,910]);
const tower=(x=1300)=>line([x,230],[x,920],grey,28)+dot([x,240],20,grey)+line([x-35,500],[x-35,870],grey,65);
function curl(p,{cable=false,hammer=false,preacher=false}={}){
  const sh=[850,425],el=preacher?[970,535]:[850,575],angle=.25+2.1*p;
  const hand=[el[0]+150*Math.sin(angle),el[1]+150*Math.cos(angle)];
  return floor+body([850,670],sh,[850,320])+legs([850,670])+
    (preacher?line([900,500],[1070,590],grey,45)+line([1020,560],[1080,920],grey,23):'')+
    limb(sh,el,hand)+line(mix(sh,el,.25),mix(sh,el,.75),coral,12)+
    (cable?tower(1220)+line([1220,890],hand,grey,5)+line([hand[0]-30,hand[1]],[hand[0]+30,hand[1]],ink,15):
      hammer?line([hand[0],hand[1]-35],[hand[0],hand[1]+35],ink,20):weight(hand));
}
function seatedRow(p){
  const hand=mix([1150,500],[900,575],p),el=mix([1000,500],[740,575],p);
  return floor+tower()+chair+body([750,690],[770,440],[775,330])+
    limb([750,690],[1000,730],[1160,890])+line([1300,500],hand,grey,6)+
    limb([770,440],el,hand)+line([hand[0],hand[1]-25],[hand[0],hand[1]+25],coral,15);
}
function shoulderPress(p){
  const sh=[850,440],el=mix([1040,450],[1000,270],p),hand=mix([1050,310],[910,155],p);
  return floor+chair+body([850,690],sh,[850,330])+legs([850,690])+limb(sh,el,hand)+
    line([hand[0]-35,hand[1]],[hand[0]+35,hand[1]],coral,17)+tower(1230)+line([1230,330],hand,grey,12);
}
function squat(p){
  const hip=mix([900,650],[755,745],p),knee=mix([910,790],[1010,790],p),sh=mix([900,405],[865,535],p);
  return floor+body(hip,sh,[sh[0]+5,sh[1]-100])+limb(hip,knee,[950,915])+
    limb(sh,[sh[0]+95,sh[1]+80],[sh[0]+50,sh[1]+30])+weight([sh[0]+65,sh[1]+30])+
    line([910,927],[1030,927],ink,18)+dot(knee,17,coral);
}
function hinge(p){
  const knee=[910,770],hipAngle=-2.0-.75*p,backAngle=-Math.PI/2+.92*p;
  const hip=[knee[0]+165*Math.cos(hipAngle),knee[1]+165*Math.sin(hipAngle)];
  const sh=[hip[0]+270*Math.cos(backAngle),hip[1]+270*Math.sin(backAngle)],hand=[sh[0],sh[1]+285];
  return floor+body(hip,sh,[sh[0]+100*Math.cos(backAngle),sh[1]+100*Math.sin(backAngle)])+
    limb(hip,knee,[900,915])+limb(sh,[sh[0],sh[1]+140],hand)+weight(hand)+
    line([860,927],[1000,927],ink,18);
}
function calf(p,seated=false){
  const heel=[1030,900-65*p],toe=[1120,915],knee=seated?[930,690]:[1010,680-65*p],hip=seated?[730,690]:[1000,530-65*p];
  return floor+(seated?chair:'')+body(hip,seated?[740,440]:[1000,300-65*p],seated?[745,330]:[1000,195-65*p])+
    limb(hip,knee,heel)+line(heel,toe)+dot(heel,18,coral)+
    (seated?line([850,670],[1010,670],grey,32):line([800,250],[800,920],grey,22)+limb([1000,300-65*p],[880,430],[810,380]));
}
function fly(p,reverse=false){
  const lh=mix(reverse?[930,480]:[590,480],reverse?[590,480]:[930,480],p);
  const rh=[1900-lh[0],lh[1]];
  return floor+chair+body([950,700],[950,440],[950,330])+legs([950,700])+
    line([850,440],[1050,440],teal,60)+limb([850,440],mix([850,440],lh,.5),lh)+
    limb([1050,440],mix([1050,440],rh,.5),rh)+
    line([lh[0],lh[1]-35],[lh[0],lh[1]+35],coral,18)+line([rh[0],rh[1]-35],[rh[0],rh[1]+35],coral,18);
}
function plank(p,moving=false){
  const sh=[690,620+80*p*(moving?1:0)],hip=[1030,710+45*p*(moving?1:0)],hand=[640,910];
  return floor+body(hip,sh,[570,sh[1]-40])+limb(sh,moving?mix([680,770],[790,800],p):[740,900],hand)+
    limb(hip,[1200,800],[1400,915])+line([1350,925],[1440,925],ink,18);
}
function gluteBridge(p){
  const hip=mix([950,850],[950,650],p);
  return floor+line([550,760],[680,760],grey,45)+line([620,760],[590,930],grey,20)+
    body(hip,[650,740],[560,690])+limb(hip,[1170,730],[1230,910])+weight(hip);
}
function legCurl(p){
  const knee=[950,680],angle=.15+1.4*p,ankle=[950+230*Math.cos(angle),680+230*Math.sin(angle)];
  return floor+chair+body([735,680],[750,435],[755,325])+limb([735,680],knee,ankle)+
    dot(knee,18,coral)+line([ankle[0]-20,ankle[1]],[ankle[0]+20,ankle[1]],grey,44)+
    line([850,655],[940,655],grey,30);
}
function legPress(p){
  const hip=[680,770],knee=mix([850,690],[950,570],p),ankle=mix([950,520],[1150,380],p);
  return floor+line([540,770],[640,490],grey,45)+body(hip,[590,530],[550,430])+
    limb(hip,knee,ankle)+line([ankle[0]-60,ankle[1]-60],[ankle[0]+70,ankle[1]+70],grey,40)+
    line([800,850],[1350,300],grey,15)+dot(knee,16,coral);
}
function kickback(p){
  const hip=[850,650],knee=[850-180*p,780-40*p],foot=[850-330*p,910-100*p];
  return floor+tower(1300)+body(hip,[900,420],[920,315])+limb(hip,[960,790],[980,915])+
    limb(hip,knee,foot)+line([1300,900],foot,grey,5)+limb([900,420],[1070,500],[1270,400]);
}
function overhead(p){
  const sh=[900,450],el=[930,290],hand=mix([1080,300],[940,140],p);
  return floor+body([900,690],sh,[800,345])+legs([900,690])+tower(1310)+
    limb(sh,el,hand)+line([1310,240],hand,grey,5)+dot(el,16,coral);
}
function straightArm(p){
  const sh=[850,440],a=-1.1+1.8*p,el=[850+145*Math.cos(a),440+145*Math.sin(a)],hand=[850+285*Math.cos(a),440+285*Math.sin(a)];
  return floor+tower(1300)+body([800,690],sh,[860,330])+legs([800,690])+limb(sh,el,hand)+
    line([1300,240],hand,grey,5)+line([hand[0],hand[1]-25],[hand[0],hand[1]+25],coral,16);
}
function facePull(p){
  const sh=[850,440],hand=mix([1170,410],[900,350],p),el=mix([1010,435],[1050,510],p);
  return floor+tower(1300)+body([850,680],sh,[850,320])+legs([850,680])+limb(sh,el,hand)+line([1300,370],hand,grey,5);
}
function oneArmRow(p){
  const hip=[750,650],sh=[1050,490],el=mix([1050,635],[900,480],p),hand=mix([1050,780],[1000,610],p);
  return floor+line([600,710],[1100,710],grey,40)+line([650,710],[620,930],grey,22)+
    body(hip,sh,[1160,455])+limb(hip,[710,790],[620,915])+limb(sh,el,hand)+weight(hand);
}
function floorPress(p){
  const sh=[800,780],el=mix([940,850],[900,650],p),hand=mix([970,690],[815,510],p);
  return floor+line([600,865],[1190,865],grey,40)+line([650,865],[650,930],grey,20)+
    body([1100,800],sh,[680,780])+limb([1100,800],[1280,810],[1330,915])+limb(sh,el,hand)+weight(hand);
}
function deadBug(p){
  return floor+body([1000,850],[750,850],[650,840])+
    limb([750,850],mix([750,700],[600,780],p),mix([750,550],[450,700],p))+
    limb([1000,850],mix([1000,660],[1180,780],p),mix([1200,660],[1380,800],p))+
    limb([750,850],[850,700],[950,570])+limb([1000,850],[950,680],[1100,600]);
}
function crunch(p){
  const hip=[950,740],sh=mix([900,480],[1080,580],p),head=[sh[0]+15,sh[1]-100];
  return floor+tower(1400)+body(hip,sh,head)+limb(hip,[1050,900],[850,910])+
    limb(sh,[sh[0]+90,sh[1]+80],[head[0]+40,head[1]])+line([1400,240],[head[0]+40,head[1]],grey,6);
}
export const extraSpecs=[
  ['flat-dumbbell-press','FLAT DUMBBELL PRESS',floorPress],
  ['pec-deck','PEC DECK',p=>fly(p)],
  ['push-up','PUSH UP',p=>plank(p,true)],
  ['seated-cable-row','SEATED CABLE ROW',seatedRow],
  ['dumbbell-row','ONE ARM DUMBBELL ROW',oneArmRow],
  ['straight-arm-pulldown','STRAIGHT ARM PULLDOWN',straightArm],
  ['machine-shoulder-press','MACHINE SHOULDER PRESS',shoulderPress],
  ['reverse-pec-deck','REVERSE PEC DECK',p=>fly(p,true)],
  ['face-pull','FACE PULL',facePull],
  ['hammer-curl','HAMMER CURL',p=>curl(p,{hammer:true})],
  ['preacher-curl','PREACHER CURL',p=>curl(p,{preacher:true})],
  ['cable-curl','CABLE CURL',p=>curl(p,{cable:true})],
  ['overhead-triceps-extension','OVERHEAD TRICEPS EXTENSION',overhead],
  ['leg-press','LEG PRESS',legPress],
  ['seated-leg-curl','SEATED LEG CURL',legCurl],
  ['goblet-squat','GOBLET SQUAT',squat],
  ['romanian-deadlift','ROMANIAN DEADLIFT',hinge],
  ['hip-thrust','HIP THRUST',gluteBridge],
  ['cable-kickback','CABLE KICKBACK',kickback],
  ['standing-calf-raise','STANDING CALF RAISE',p=>calf(p)],
  ['seated-calf-raise','SEATED CALF RAISE',p=>calf(p,true)],
  ['plank','FOREARM PLANK',p=>plank(p)],
  ['dead-bug','DEAD BUG',deadBug],
  ['cable-crunch','CABLE CRUNCH',crunch],
];
// Only inspected, sufficiently legible motions may enter the public manifest.
// Other candidates remain excluded (ambiguous setup or misleading limb motion).
export const reviewedExtraIds = new Set([
  'flat-dumbbell-press', 'straight-arm-pulldown', 'machine-shoulder-press',
  'hammer-curl', 'cable-curl', 'overhead-triceps-extension', 'seated-leg-curl',
  'romanian-deadlift', 'standing-calf-raise', 'dead-bug',
]);
