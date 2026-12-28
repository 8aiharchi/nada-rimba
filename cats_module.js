import * as T from 'three';
export const CAT_SCALE=1.4;                    // make cats bigger or smaller
export const SPAWN={radius:180,familyRadius:2};
export const HOLD_TO_GRAB_MS=250, SHEEN_STRENGTH=.65, CURSOR_SIZE=44; // metres around the site centre
// name, base, marks, points, eyes, pattern(s/o/t), size, plumpness, ear, tail, flags(p points,w white paws,f fold,b pale belly)
const BREEDS=[['Maine Coon','#8a6a48','#3b2a1c','','#c9a23a','s',1.2,1.18,1.15,2,''],
['Siamese','#e8d9bd','','#3a2820','#3f8fe0','',1,.85,1.2,.8,'p'],['Ragdoll','#f1e9da','','#6a4b37','#5a9be8','',1.12,1.18,.95,1.8,'pwb'],
['Abyssinian','#b96a2c','#7a4018','','#9ab53c','t',.98,.88,1.3,.9,''],['Sphynx','#dcb09c','#b98876','','#8fb0a0','w',.93,.8,1.55,.5,''],
['Bengal','#c8913f','#35200f','','#5fbf6a','o',1.05,.95,1,1,'b'],['Persian','#f7f5f0','','','#d8952c','',.95,1.3,.7,1.8,''],
['Birman','#efe3c8','','#4a3024','#4f8ee0','',1,1.15,.95,1.6,'pw'],['Bombay','#0d0d10','','','#f2bd22','',.95,.92,1,.9,''],
['Scottish Fold','#b89262','#6d4c2c','','#c9952f','s',.95,1.18,.75,1.1,'fb'],['Grey Tabby','#98999a','#3f4246','','#9fae57','s',1,1,1,1,'b'],
['Orange Tabby','#d99646','#ab5f1f','','#b98a2a','s',1,.98,1.05,1,'b']];
const BONES='root,,0,0;pelvis,root,-.16,.27;spine1,pelvis,-.07,.28;spine2,spine1,.02,.28;chest,spine2,.11,.28;neck,chest,.18,.32;head,neck,.23,.38;tail1,pelvis,-.21,.29;tail2,tail1,-.28,.30;tail3,tail2,-.34,.33;tail4,tail3,-.39,.37;tail5,tail4,-.42,.43'.split(';').map(s=>{const[n,p,x,y]=s.split(',');return[n,p,+x,+y,0]});
for(const[s,z]of[['L',.055],['R',-.055]])BONES.push(['sh'+s,'chest',.12,.25,z],['fore'+s,'sh'+s,.11,.13,z],['fpaw'+s,'fore'+s,.125,.035,z],['hip'+s,'pelvis',-.15,.26,z],['shin'+s,'hip'+s,-.11,.16,z],['hock'+s,'shin'+s,-.18,.09,z],['bpaw'+s,'hock'+s,-.155,.025,z]);
const IX=Object.fromEntries(BONES.map((b,i)=>[b[0],i]));

function coat([,base,mark,point,,pat,,,,,f]){
 const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.scale(2,2);
 const X=x=>(x+.5)*512,Y=y=>(1-y/.6)*512,blob=(x,y,rx,ry,col)=>{g.fillStyle=col;g.beginPath();g.ellipse(X(x),Y(y),rx*512,ry*853,0,0,7);g.fill()};
 g.fillStyle=base;g.fillRect(0,0,512,512);
 if(pat==='s'){g.strokeStyle=mark;g.lineWidth=9;for(let x=8;x<512;x+=27){g.beginPath();g.moveTo(x,0);for(let y=0;y<=512;y+=32)g.lineTo(x+Math.sin(y*.04+x)*9,y);g.stroke()}}
 if(pat==='o')for(let y=20;y<500;y+=38)for(let x=20;x<500;x+=42){g.strokeStyle=mark;g.lineWidth=7;g.beginPath();g.arc(x+(y%76)/3,y,11,.6,5.6);g.stroke()}
 if(pat==='t'||!pat||pat==='s')for(let i=0;i<5000;i++){g.fillStyle=i%2?'rgba(255,255,255,.12)':'rgba(40,20,0,.16)';g.fillRect(Math.random()*512,Math.random()*512,2,pat==='t'?3:6)}
 if(pat==='w'){g.strokeStyle=mark;g.lineWidth=2;for(let x=330;x<430;x+=16){g.beginPath();g.arc(x,Y(.36),22,.3,2.2);g.stroke()}}
 if(f.includes('b'))blob(.02,.2,.17,.035,'#efe6d6'),blob(.15,.27,.05,.07,'#efe6d6'),blob(.29,.355,.045,.028,'#f4eee2');
 if(point){blob(.27,.37,.06,.045,point);blob(.22,.47,.09,.035,point);g.fillStyle=point;g.fillRect(0,0,X(-.22),512);g.fillRect(0,Y(.11),512,512)}
 if(f.includes('w')){g.fillStyle='#fbf9f3';g.fillRect(X(-.22),Y(.065),512,512)}
 g.lineWidth=.7;for(let i=0;i<14000;i++){const x=Math.random()*512,y=Math.random()*512;g.strokeStyle=i%2?'rgba(255,250,240,.13)':'rgba(30,18,8,.12)';g.beginPath();g.moveTo(x,y);g.lineTo(x-5-Math.random()*5,y+Math.random()*3);g.stroke()}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}

function body(b,kit){const P=[],UV=[],SI=[],SW=[],I=[];
 const tube=(src,n=14)=>{const s=P.length/3,pts=[],at=i=>src[Math.max(0,Math.min(src.length-1,i))];
  for(let i=0;i<src.length-1;i++)for(let j=0;j<3;j++){const u=j/3,p=[0,1,2,3].map(k=>{const[a,b,c,d]=[at(i-1)[k],at(i)[k],at(i+1)[k],at(i+2)[k]];return .5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u)});p[3]=Math.max(.002,p[3]);pts.push([...p,src[i][4],src[i+1][4],u])}
  pts.push([...at(src.length-1),at(src.length-1)[4],0]);
  pts.forEach(([x,y,z,r,bn,nx,w],i)=>{const a=pts[Math.max(0,i-1)],c=pts[Math.min(pts.length-1,i+1)];
  const d=new T.Vector3(c[0]-a[0],c[1]-a[1],c[2]-a[2]).normalize(),u=new T.Vector3(0,0,1).cross(d).normalize(),v=d.clone().cross(u),me=IX[bn],nb=IX[nx];
  for(let k=0;k<n;k++){const q=k/n*Math.PI*2,px=x+(u.x*Math.cos(q)+v.x*Math.sin(q))*r,py=y+(u.y*Math.cos(q)+v.y*Math.sin(q))*r,pz=z+(u.z*Math.cos(q)+v.z*Math.sin(q))*r;
   P.push(px,py,pz);UV.push(px+.5,py/.6);SI.push(me,nb,0,0);SW.push(1-w,w,0,0)}});
  for(let i=0;i<pts.length-1;i++)for(let k=0;k<n;k++){const a=s+i*n+k,c=s+i*n+(k+1)%n;I.push(a,c,a+n,c,c+n,a+n)}};
 const f=b[7],h=kit?1.32:1;
 tube([[-.23,.27,0,.005,'pelvis'],[-.2,.27,0,.065*f,'pelvis'],[-.13,.265,0,.088*f,'pelvis'],[-.05,.265,0,.082*f,'spine1'],[.03,.265,0,.082*f,'spine2'],[.11,.27,0,.09*f,'chest'],[.165,.3,0,.066*f,'chest'],[.19,.34,0,.048*f,'neck'],[.205,.375,0,.05*h,'head']],18);
 tube([[.165,.39,0,.01,'head'],[.195,.39,0,.062*h,'head'],[.235,.39,0,.072*h,'head'],[.27,.375,0,.055*h,'head'],[.295,.362,0,.03*h,'head'],[.305+(b[0]==='Persian'?-.012:0),.36,0,.004,'head']],18);
 for(const z of[.042,-.042]){const fold=b[10].includes('f'),e=b[8];tube([[.225,.435,z*h,.03*e,'head'],[.222+(fold?.025:0),.465+(e-1)*.02,z*1.25*h,.018*e,'head'],[.22+(fold?.05:0),fold?.452:.495+(e-1)*.05,z*1.4*h,.002,'head']],12)}
 const t=.022*b[9],leg=kit?1.12:1;
 tube([[-.2,.28,0,t,'pelvis'],...[1,2,3,4,5].map(i=>{const q=BONES[IX['tail'+i]];return[q[2],q[3],0,t,'tail'+i]}),[-.425,.48,0,.003,'tail5']],12);
 for(const s of['L','R']){const J=(n,r)=>{const q=BONES[IX[n+s]];return[q[2],q[3],q[4],r*f*leg,n+s]};
  tube([J('sh',.044),J('fore',.027),J('fpaw',.022),[.15,.012,J('sh',0)[2],.024,'fpaw'+s],[.175,.012,J('sh',0)[2],.003,'fpaw'+s]]);
  tube([J('hip',.058),J('shin',.042),J('hock',.022),J('bpaw',.022),[-.11,.012,J('hip',0)[2],.003,'bpaw'+s]])}
 const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(SI,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(SW,4));g.setIndex(I);g.computeVertexNormals();return g}

export function createCatSystem({scene,camera,renderer,controls,siteGroup,getWalkSurfaces,getExcludedSurfaces,getUiContainer}){
 const catsGroup=new T.Group;scene.add(catsGroup);camera.layers.enable(1); // layer 1 keeps cats out of the Reflector
 const mats=BREEDS.map(b=>new T.MeshPhysicalMaterial({map:coat(b),sheen:SHEEN_STRENGTH,sheenRoughness:.65,sheenColor:new T.Color(b[1]).lerp(new T.Color('#fff'),.35),roughness:b[0]==='Bombay'?.48:b[0]==='Sphynx'?.56:.9,side:T.DoubleSide}));
 const ball=new T.SphereGeometry(1,20,14),flat=c=>new T.MeshPhysicalMaterial({color:c,roughness:.05,clearcoat:1}),black=flat('#050505'),pink=flat('#c9837c');
 const sc=document.createElement('canvas');sc.width=sc.height=64;const sg=sc.getContext('2d'),gr=sg.createRadialGradient(32,32,2,32,32,31);gr.addColorStop(0,'rgba(0,0,0,.45)');gr.addColorStop(1,'rgba(0,0,0,0)');sg.fillStyle=gr;sg.fillRect(0,0,64,64);
 const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(sc),transparent:true,depthWrite:false}),disc=new T.PlaneGeometry(.6,.32).rotateX(-Math.PI/2),hitG=new T.CapsuleGeometry(.14,.3,2,6).rotateZ(Math.PI/2),noDraw=new T.MeshBasicMaterial({visible:false});
 const whisk=new T.BufferGeometry().setFromPoints([1,-1].flatMap(s=>[-1,0,1].flatMap(i=>[new T.Vector3(.29,.362,.015*s),new T.Vector3(.29,.362+i*.014,.085*s)]))),whiskM=new T.LineBasicMaterial({color:'#eee8dc',transparent:true,opacity:.35});
 const glint=new T.MeshBasicMaterial({color:'#fff'}),scruffG=new T.SphereGeometry(.085,8,6);
 function make(i,kit,mum){const b=BREEDS[i],bones=BONES.map(()=>new T.Bone);
  BONES.forEach(([n,p,x,y,z],k)=>{const bn=bones[k],q=BONES[IX[p]];bn.position.set(x-(q?q[2]:0),y-(q?q[3]:0),z-(q?q[4]:0));bn.userData.y=bn.position.y;if(q)bones[IX[p]].add(bn)});
  const mesh=new T.SkinnedMesh(body(b,kit),mats[i]);mesh.add(bones[0]);mesh.bind(new T.Skeleton(bones));mesh.frustumCulled=false;
  const head=bones[IX.head],h=kit?1.32:1,add=(geo,m,x,y,z,sx,sy,sz)=>{const o=new T.Mesh(geo,m);o.position.set(x-.23,y-.38,z);o.scale.set(sx,sy,sz);head.add(o);return o};
  const iris=flat(b[4]),eyes=[.028,-.028].map(z=>{const e=add(ball,iris,.278,.392,z*h,.009,.015*h,.015*h);const p=new T.Mesh(ball,black);p.position.x=.85;p.scale.set(.3,.85,.3);e.add(p);e.userData.p=p;const g=new T.Mesh(ball,glint);g.position.set(1,.35,.3);g.scale.set(.15,.16,.16);e.add(g);return e});
  add(ball,pink,.303,.368,0,.006,.006,.01);const w=new T.LineSegments(whisk,whiskM);w.position.set(-.23,-.38,0);head.add(w);
  const o=new T.Group,sh=new T.Mesh(disc,shadow),hit=new T.Mesh(hitG,noDraw);sh.position.y=.008;hit.position.y=.25;const scruff=new T.Mesh(scruffG,noDraw);scruff.position.set(.16,.39,0);o.add(mesh,sh,hit,scruff);
  o.scale.setScalar(CAT_SCALE*b[6]*(kit?.46:1));o.traverse(m=>m.layers.set(1));catsGroup.add(o);
  const cat={o,bones,eyes,hit,kit,mum,name:b[0]+(kit?' Kitten':''),state:'sit',left:Math.random()*5,seed:Math.random()*9,goal:null,pet:0,scruff,home:null,land:0,sw:0};hit.userData.cat=scruff.userData.cat=cat;return cat}
 const cats=BREEDS.map((_,i)=>make(i,false));[0,0,2,2,11,11,10,7,1,5,6,9].forEach(i=>cats.push(make(i,true,cats[i])));BREEDS.forEach((_,i)=>cats.push(make(i,false)));

 let nav=[],cover=[],night=false,rain=0,hour=12,shown=24,on=true;
 const ray=new T.Raycaster;ray.layers.enable(1);const V=()=>new T.Vector3,pick=a=>a[Math.random()*a.length|0];
 let solid=[],okSet=new Set,roofs=new Set,inner=new T.Box3;
 function probe(x,z,y=300,place=false){ray.set(V().set(x,y,z),V().set(0,-1,0));const H=ray.intersectObjects(solid,false);if(!H.length)return null;
  const top=place?H[0]:H.find(h=>!roofs.has(h.object));if(!top||!top.face)return null;
  const flat=Math.abs(top.face.normal.clone().transformDirection(top.object.matrixWorld).y)>=.72;
  return{p:top.point.clone(),ok:flat&&(okSet.has(top.object)||place&&roofs.has(top.object)),covered:top!==H[0]}}
 function rebuildNavigation(){scene.updateMatrixWorld(true);const walk=[...getWalkSurfaces()],bad=[...getExcludedSurfaces()],roof=[];
  siteGroup.traverse(m=>{if(!m.isMesh||m.isInstancedMesh)return;const n=((m.userData.mat?.name||'')+' '+m.name).toLowerCase();(/water|pool|channel|tank|river|road|court|futsal/.test(n)?bad:m.userData.cls==='shell'?roof:walk).push(m)});
  solid=[...walk,...bad,...roof];okSet=new Set(walk);roofs=new Set(roof);
  inner=siteGroup.children.length?new T.Box3().setFromObject(siteGroup):new T.Box3(V().set(-60,-5,-50),V().set(60,30,50));
  const c=inner.getCenter(V()),d=inner.getSize(V()),zones=[[],[]];cover=[];
  for(let i=0;i<700;i++){const z=i%2,a=Math.random()*7,r=Math.hypot(d.x,d.z)/2+Math.random()*(SPAWN.radius-Math.hypot(d.x,d.z)/2);
   const h=z?probe(c.x+Math.cos(a)*r,c.z+Math.sin(a)*r):probe(c.x+(Math.random()-.5)*d.x,c.z+(Math.random()-.5)*d.z);
   if(!h?.ok||z&&inner.containsPoint(V().set(h.p.x,c.y,h.p.z)))continue;(h.covered?cover:zones[z]).push(h.p)}
  nav=[...zones[0],...zones[1]];if(!nav.length)nav=cover.slice();
  const count=[0,0];
  cats.forEach((cat,i)=>{cat.goal=null;const p=cat.o.position;
   if(cat.home){const h=probe(cat.home.x,cat.home.z,cat.home.y+3,true);if(h){cat.home.copy(h.p);p.copy(h.p)}}
   else{let s=null;if(cat.mum)for(let k=0;k<8&&!s;k++){const h=probe(cat.mum.o.position.x+(Math.random()-.5)*4,cat.mum.o.position.z+(Math.random()-.5)*4);if(h?.ok)s=h.p}
    const list=zones[i%2].length?zones[i%2]:nav;s||=cat.mum?cat.mum.o.position:pick(list);if(s)p.copy(s)}
   cat.o.rotation.y=Math.random()*7;if(i<shown)count[+!inner.containsPoint(V().set(p.x,c.y,p.z))]++});
  console.log(`cats: inner=${count[0]}, macro=${count[1]}, walkablePoints=${zones[0].length}/${zones[1].length}`)}

 function choose(c){const p=c.o.position,r=Math.random();c.left=4+Math.random()*9;c.goal=null;
  if(rain){const s=cover.slice().sort((a,b)=>a.distanceTo(p)-b.distanceTo(p))[0];if(s&&s.distanceTo(p)>1.5&&s.distanceTo(p)<25){c.goal=s;c.state='trot'}else c.state=r<.5?'sit':'groom';return}
  const dusk=hour>17&&hour<20;
  if(night&&r<.65){c.state='sleep';c.left=20;return}
  c.state=r<(c.kit||dusk?.35:.1)?pick(['pounce','reach','swat']):pick(['walk','walk','prowl','sit','lie','groom']);
  if(c.state==='walk'||c.state==='prowl'){const from=c.mum?c.mum.o.position:c.home||p,R=c.mum?3:8;
   for(let k=0;k<4&&!c.goal;k++){const x=from.x+(Math.random()-.5)*R*2,z=from.z+(Math.random()-.5)*R*2,h=probe(x,z,p.y+2),m=probe((x+p.x)/2,(z+p.z)/2,p.y+2);if(h?.ok&&m?.ok&&Math.abs(h.p.y-p.y)<1)c.goal=h.p}
   if(!c.goal)c.state='sit';else if(c.kit)c.state='trot'}}

 const q=new T.Quaternion,eu=new T.Euler,R={};
 function pose(c,dt,t){R.all={};const S=c.state,w=t*(S==='trot'?11:S==='prowl'?4:7)+c.seed,set=(n,z=0,y=0,x=0)=>R.all[n]=[x,y,z];let dy=0;
  const legs=(f,a,b,d,e)=>{for(const s of'LR'){set('sh'+s,f);set('fore'+s,a);set('hip'+s,b);set('shin'+s,d);set('hock'+s,e)}};
  if(S==='carried'){const k=c.sw+Math.sin(t*3)*.08;set('root',1);set('head',-.7);for(const n of'LR'){set('sh'+n,-.7+k);set('fore'+n,.3);set('hip'+n,.5+k*.5);set('shin'+n,-1.1);set('hock'+n,.7)}set('tail1',.7+k);set('tail2',.3)}
  else if(S==='walk'||S==='trot'||S==='prowl'){const ph=S==='trot'?[0,3.14,3.14,0]:[0,3.14,4.71,1.57];
   ['shL','shR','hipL','hipR'].forEach((n,i)=>{const s=Math.sin(w+ph[i]),up=Math.max(0,Math.cos(w+ph[i]));set(n,s*.4);if(i<2)set('fore'+n[2],-up*.7);else{set('shin'+n[3],-up*.5);set('hock'+n[3],up*.6)}});
   dy=S==='prowl'?-.06:Math.abs(Math.sin(w))*.008;if(S==='prowl'){set('neck',-.6);set('head',.5)}else set('tail1',-.9),set('tail4',.5)}
  else if(S==='sit'||S==='groom'||S==='swat'){dy=-.14;set('pelvis',.55);legs(-.55,0,.7,-1.8,1.1);set('tail1',.3,.5);set('tail2',0,.6);set('head',-.45);
   if(S==='groom'){set('shR',.7);set('foreR',1.7+Math.sin(t*7)*.25);set('head',-.9+Math.sin(t*7)*.15,-.2)}
   if(S==='swat'){set('shR',.9+Math.max(0,Math.sin(t*6))*.6);set('foreR',.5)}}
  else if(S==='lie'||S==='sleep'){dy=-.17;legs(1.25,.3,1.3,-2.3,1.2);set('neck',.15);
   if(S==='sleep'){for(const n of['spine1','spine2','chest','neck'])set(n,0,.45);set('head',-.6,.4);for(let i=1;i<6;i++)set('tail'+i,i<2?.4:0,-.55)}else set('head',0,Math.sin(t*.3+c.seed)>.8?1.3:0)}
  else if(S==='reach'){dy=-.05;set('pelvis',1.25);legs(.6,.3,-1.25,0,0);set('shL',.8+Math.sin(t*8)*.5);set('shR',.8-Math.sin(t*8)*.5);set('head',-.8);set('tail1',-1)}
  else{const k=(t*.9+c.seed)%2;if(k<1.2){dy=-.11;legs(.5,-1,.9,-1.6,.8);set('tail2',0,Math.sin(t*12)*.5)}else{const j=Math.sin((k-1.2)/.8*Math.PI);dy=j*.12;legs(1.3*j,0,-.9*j,0,0);set('tail1',-.6)}}
  if(c.land>0){c.land-=dt;dy-=Math.sin(Math.max(0,c.land)/.6*Math.PI)*.09;set('tail2',0,Math.sin(t*20)*.6)}
  const sway=Math.sin(t*1.7+c.seed);for(let i=2;i<6;i++){const a=R.all['tail'+i]||[0,0,0];R.all['tail'+i]=[a[0],a[1]+sway*.12*i/3,a[2]+(c.pet?.3:0)]}
  if(c.pet){const l=c.o.worldToLocal(camera.position.clone());set('neck',.15,T.MathUtils.clamp(Math.atan2(-l.z,l.x),-1,1));set('spine1',.16);set('chest',-.16);if(S!=='sit')dy+=.008}
  const k=1-Math.exp(-dt*8);c.bones.forEach((b,i)=>{const n=BONES[i][0];eu.set(...(R.all[n]||[0,0,0]));b.quaternion.slerp(q.setFromEuler(eu),k);
   if(n==='pelvis')b.position.y+=(b.userData.y+dy-b.position.y)*k;if(n==='chest')b.scale.y=1+Math.sin(t*2+c.seed)*.025});
  const shut=c.pet||S==='sleep'?.12:(t+c.seed)%4.3<.12?.1:1;
  for(const e of c.eyes){e.scale.y=.015*(c.kit?1.32:1)*shut;e.userData.p.scale.z=night?.75:.22}}

 // interaction
 const dom=renderer.domElement,tip=document.createElement('div');tip.style.cssText='position:fixed;display:none;pointer-events:none;background:rgba(0,0,0,.6);color:#fff;font:400 11px Inter,sans-serif;padding:4px 8px;border-radius:6px;z-index:20';document.body.append(tip);
 let held=null,was=true,audio,purr,sound=true,glide=null,next=0,frame=0,last=0;
 const under=e=>{const r=dom.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},camera);return ray.intersectObjects(cats.filter(c=>c.o.visible&&catsGroup.visible).flatMap(c=>[c.scruff,c.hit]),false)[0]};
 const svg=d=>`<svg width="${CURSOR_SIZE}" height="${CURSOR_SIZE}" viewBox="0 0 48 48" fill="#fff" stroke="#222" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 1px 2px #0008)">${d}</svg>`;
 const pinch=g=>svg(`<path fill="#d8b48a" d="M8 16Q16 ${g?2:8} 26 15Q18 19 8 16Z"/><path d="M44 30L22 ${14-g}Q17 ${12-g} 18 ${17-g}L30 29Z"/><path d="M40 44L13 ${24-3*g}Q8 ${24-3*g} 11 ${29-3*g}L26 44Z"/>`);
 const comb=svg('<path d="M8 10h26q6 0 6 6v4H8z"/><path fill="none" d="M11 20v12M17 20v12M23 20v12M29 20v12M35 20v12M6 38q8 6 18 0M30 40l4 4M36 36l6 2"/>');
 const cur=document.createElement('div');cur.style.cssText='position:fixed;left:0;top:0;display:none;pointer-events:none;z-index:9999';document.body.append(cur);
 const reticle=new T.Mesh(new T.RingGeometry(.28,.36,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#bff5dc',transparent:true,opacity:.9,depthTest:false}));reticle.visible=false;reticle.layers.set(1);scene.add(reticle);
 let mode='groom',carry=null,press=null,target=null,icon='',lastXY=null,buttons0=null;
 const show$=(kind,e)=>{if(kind!==icon){icon=kind;cur.innerHTML=kind==='comb'?comb:kind?pinch(kind==='held'?1:0):''}cur.style.display=kind?'block':'none';dom.style.cursor=kind?'none':'';
  if(e){const k=CURSOR_SIZE/48;cur.style.transform=`translate(${e.clientX-18*k}px,${e.clientY-20*k}px) rotate(${kind==='comb'&&press?Math.sin(e.clientX*.08)*18:0}deg)`}};
 const say=(text,e)=>{tip.style.display=text?'block':'none';if(text){tip.textContent=text;tip.style.left=e.clientX+22+'px';tip.style.top=e.clientY+22+'px'}};
 function drag(e){under(e);const hit=ray.intersectObjects(solid,false)[0];if(!hit)return;const d=ray.ray.direction,P=hit.point.clone();
  if(d.y<-.1)P.copy(ray.ray.origin).addScaledVector(d,(hit.point.y+1-ray.ray.origin.y)/d.y);else P.y+=1;
  const h=probe(P.x,P.z,P.y,true);target=h?.ok?h.p:null;reticle.visible=!!h;if(h){reticle.position.copy(h.p).y+=.04;reticle.material.color.set(h.ok?'#bff5dc':'#ff8a4c')}
  const s=carry.o.scale.x,a=carry.o.rotation.y;carry.o.position.set(P.x+.17*s*Math.cos(a),P.y-.32*s,P.z-.17*s*Math.sin(a));
  if(lastXY)carry.sw=T.MathUtils.clamp(carry.sw*.8+(e.clientX-lastXY[0])*.012,-.6,.6);lastXY=[e.clientX,e.clientY]}
 function pickup(c,e){clearTimeout(press?.timer);level(0);c.pet=0;carry=c;c.safe=c.o.position.clone();c.state='carried';c.goal=null;target=null;lastXY=null;
  buttons0={...controls.mouseButtons};controls.mouseButtons.LEFT=null;controls.enabled=true;glide=null;show$('held',e);drag(e)}
 function release(pos){const c=carry;carry=null;press=null;Object.assign(controls.mouseButtons,buttons0);controls.enabled=true;reticle.visible=false;
  c.o.position.copy(pos);c.state='sit';c.left=4;c.land=.6;c.sw=0;show$('');say('')}
 function startAudio(){if(audio)return;audio=new AudioContext;const n=audio.createBuffer(1,audio.sampleRate,audio.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(.5+.5*Math.sin(i/audio.sampleRate*25*Math.PI*2));
  const src=audio.createBufferSource(),lp=audio.createBiquadFilter();src.buffer=n;src.loop=true;lp.frequency.value=180;purr=audio.createGain();purr.gain.value=0;src.connect(lp).connect(purr).connect(audio.destination);src.start()}
 const level=v=>purr?.gain.setTargetAtTime(sound?v:0,audio.currentTime,.15);
 function ring(p){const m=new T.Mesh(new T.RingGeometry(.07,.085,24),new T.MeshBasicMaterial({color:'#f3ddb0',transparent:true,depthWrite:false}));m.position.copy(p);m.layers.set(1);scene.add(m);const t0=performance.now();
  const step=()=>{const k=(performance.now()-t0)/900;if(k>=1){scene.remove(m);m.geometry.dispose();m.material.dispose();return}m.quaternion.copy(camera.quaternion);m.position.y+=.004;m.scale.setScalar(1+k);m.material.opacity=1-k;requestAnimationFrame(step)};step()}
 const down=e=>{if(e.button!==0)return;if(carry){press={x:e.clientX,y:e.clientY};return}const h=under(e);if(!h)return;const c=h.object.userData.cat;
  was=controls.enabled;controls.enabled=false;startAudio();audio.resume();press={c,x:e.clientX,y:e.clientY,fresh:true};
  if(mode==='grab'||h.object===c.scruff){pickup(c,e);return}press.timer=setTimeout(()=>pickup(c,e),HOLD_TO_GRAB_MS)};
 const move=e=>{if(carry){show$('held',e);drag(e);say(target?'':'Place on ground or deck',e);return}
  if(!press&&!carry){if(e.timeStamp-(dom.__hov??0)<50)return;dom.__hov=e.timeStamp}
  const h=under(e),c=h?.object.userData.cat;
  if(press?.c&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>5){clearTimeout(press.timer);held=press.c;held.pet=1;level(.5);if(c===held&&performance.now()-last>280){last=performance.now();ring(h.point)}}
  show$(c||held?(mode==='grab'&&!held?'open':'comb'):'',e);
  say(c?c.name+' · '+({sleep:'Sleeping',lie:'Resting',sit:'Sitting',groom:'Grooming',walk:'Walking',trot:'Trotting',prowl:'Prowling'}[c.state]||'Playing'):'',e)};
 const up=e=>{clearTimeout(press?.timer);
  if(carry){if(!press||e.target!==dom||e.type==='pointercancel'){press=null;return}
   const moved=Math.hypot(e.clientX-press.x,e.clientY-press.y)>8,keep=press.fresh&&!moved;press=null;
   if(!keep&&target){const c=carry;c.home=target.clone();release(target)}return}
  if(press?.c){controls.enabled=was;press=null}if(held){held.pet=0;held=null;level(0)}};
 const esc=e=>{if(e.key==='Escape'&&carry)release(carry.safe)},leave=()=>{if(!press)show$('')};
 controls.addEventListener('start',()=>{glide=null});
 const visit=c=>{controls.dispatchEvent({type:'start'});const p=c.o.position,d=V().set(1,0,0).applyQuaternion(c.o.quaternion);glide={t:0,p:p.clone().addScaledVector(d,2.2).add(V().set(0,1.1,0)),at:p.clone().add(V().set(0,.35,0))}};
 const dbl=e=>{const h=under(e);if(h)visit(h.object.userData.cat)};
 dom.addEventListener('pointerdown',down,true);dom.addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);addEventListener('keydown',esc);dom.addEventListener('pointerleave',leave);dom.addEventListener('dblclick',dbl);
 const ui=document.createElement('details');ui.innerHTML='<summary>Cats</summary><button aria-pressed="true">Show Cats</button><button aria-pressed="true">Purr Audio</button><button>Visit Cat</button><button>Mode: Groom</button><label>Population <b>24</b><input type="range" min="0" max="36" value="24"></label><small>Hold neck/cat to grab and move · Drag across to groom</small>';getUiContainer().append(ui);
 const[show,mute,go,md]=ui.querySelectorAll('button'),pop=ui.querySelector('input');
 md.onclick=()=>{mode=mode==='groom'?'grab':'groom';md.textContent='Mode: '+(mode==='grab'?'Grab':'Groom')};
 show.onclick=()=>{on=!on;show.setAttribute('aria-pressed',on)};mute.onclick=()=>{sound=!sound;mute.setAttribute('aria-pressed',sound);level(0)};
 go.onclick=()=>{const list=cats.filter(c=>c.o.visible);if(list.length)visit(list[next++%list.length])};pop.oninput=()=>{shown=+pop.value;ui.querySelector('b').textContent=shown};
 rebuildNavigation();

 return{rebuildNavigation,
  update(dt,t,rainLevel,h){frame++;hour=h;night=h<6.5||h>19.5;if(!!rainLevel!==!!rain)cats.forEach(c=>c.left=Math.random()*2);rain=rainLevel;catsGroup.visible=on;
   // first 12 are adults, the rest kittens
   cats.forEach((c,i)=>{c.o.visible=i<shown&&nav.length>0;if(!on||!c.o.visible)return;const p=c.o.position,far=camera.position.distanceTo(p)>45;if(far&&(frame+i)%2)return;const d=far?dt*2:dt;
    if(!c.pet&&c!==carry){if((c.left-=d)<0)choose(c);if(c.goal){const dx=c.goal.x-p.x,dz=c.goal.z-p.z,L=Math.hypot(dx,dz),v=(c.state==='trot'?1.3:c.state==='prowl'?.18:.45)*CAT_SCALE*d;
      if(L<=v){c.goal=null;c.left=0}else{p.x+=dx/L*v;p.z+=dz/L*v;p.y+=(c.goal.y-p.y)*Math.min(1,v/L);const a=Math.atan2(-dz,dx)-c.o.rotation.y;c.o.rotation.y+=Math.atan2(Math.sin(a),Math.cos(a))*Math.min(1,d*5)}}}
    pose(c,d,t)});
   if(glide){glide.t+=dt;const k=1-Math.exp(-dt*4);camera.position.lerp(glide.p,k);controls.target.lerp(glide.at,k);controls.update();if(glide.t>1.6)glide=null}},
  dispose(){dom.removeEventListener('pointerdown',down,true);dom.removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);dom.removeEventListener('dblclick',dbl);
   if(carry)release(carry.safe);removeEventListener('keydown',esc);dom.removeEventListener('pointerleave',leave);cur.remove();scene.remove(reticle);ui.remove();tip.remove();audio?.close();scene.remove(catsGroup);cats.forEach(c=>c.o.children[0].geometry.dispose());mats.forEach(m=>{m.map.dispose();m.dispose()})}}}
