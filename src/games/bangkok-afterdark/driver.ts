import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Action } from './performer';

import { rival } from './rival';
import { cue, smooth, bell } from './choreography';
import { effects } from './fightFx';
import { strike } from './sound';
import { cycleLength, walkPose, walkYaw } from './walk';
const mix = T.MathUtils.lerp;
// Rest-space facial landmarks for the Bangkok GLB, in metres. The supplied
// skeleton ends at the head. Apply eyelids before lighting and jaw before skinning.
function facialMotion(model: T.Object3D) {
  const blink = { value: 0 },
    laugh = { value: 0 },
    wink = { value: 0 };
  model.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    const mat = o.material as T.MeshStandardMaterial;
    mat.onBeforeCompile = (program) => {
      Object.assign(program.uniforms, { uBlink: blink, uLaugh: laugh, uWink: wink });
      program.vertexShader =
        'varying vec3 restPos; uniform float uLaugh;\n' +
        program.vertexShader.replace(
          '#include <begin_vertex>',
          `
    #include <begin_vertex>
    restPos=position;
    float jaw=smoothstep(.067,.095,position.z)*(1.-smoothstep(.019,.046,abs(position.x)))*
        smoothstep(1.417,1.45,position.y)*(1.-smoothstep(1.456,1.481,position.y));
    transformed.y-=.010*jaw*uLaugh;
    transformed.x+=position.x*.08*jaw*uLaugh;
    `,
        );
      program.fragmentShader =
        'varying vec3 restPos; uniform float uBlink;uniform float uWink;\n' +
        program.fragmentShader.replace(
          '#include <map_fragment>',
          `
    #include <map_fragment>
    float blink=max(uBlink,restPos.x<0.?uWink:0.);
    if(blink>.001&&restPos.z>.071){
      vec2 q=vec2((abs(restPos.x)-.034)/.021,(restPos.y-1.526)/.010);
      float bound=1.-smoothstep(.89,1.12,length(q));
      float curve=mix(.86-.56*q.x*q.x,-.28+.38*q.x*q.x,blink);
      float lid=smoothstep(curve-.24,curve+.05,q.y);
      vec3 skin=mix(vec3(.89,.425,.27),vec3(.46,.15,.094),smoothstep(.12,1.,q.y));
      float lash=1.-smoothstep(.075,.24,abs(q.y-curve));
      vec3 shade=mix(diffuseColor.rgb,skin,lid);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(shade,vec3(.021,.004,.004),lash),bound*smoothstep(.08,.58,blink));
    }
    `,
        );
    };
  });
  return (t: number, a: Action, p: number, cheer: number) => {
    const phase = (t + 1.25) % 3.25;
    const smile = a === 'afterdark' ? Math.max(0, Math.sin(p * 5 * Math.PI)) ** 4 : 0;
    blink.value = Math.max(Math.max(0, 1 - Math.abs(phase - 0.11) / 0.11) * 1.35, smile * cheer);
    wink.value = a === 'mega' ? smooth((p - 0.38) * 17) * (1 - smooth((p - 0.57) * 14)) : 0;
    laugh.value = cheer * (0.54 + 0.43 * Math.sin(26 * p));
  };
}
export async function createDriver() {
  const gltf = await new GLTFLoader().loadAsync('./driver.glb');
  const model = gltf.scene;
  const face = facialMotion(model);
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.setClearColor(0, 0);
  const canvas = renderer.domElement;
  canvas.id = 'driver3d';
  canvas.ariaHidden = 'true';
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.01, 8);
  const root = new T.Group();
  scene.add(root);
  root.add(model);
  model.updateMatrixWorld(true);
  const bone = (key: string) => model.getObjectByName(key) as T.Bone;
  const skull = bone('Head'),
    chest = bone('Spine'),
    waist = bone('Spine02');
  const rests = new Map<T.Object3D, T.Quaternion>();
  model.traverse((o) => {
    if (o instanceof T.Bone) rests.set(o, o.quaternion.clone());
  });
  const reset = (o: T.Object3D) => o.quaternion.copy(rests.get(o)!);
  const quat = new T.Quaternion();
  function localTurn(o: T.Object3D, pitch: number, yaw: number, roll: number) {
    reset(o);
    const rot = quat.setFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ'));
    const parent = o.parent!.getWorldQuaternion(new T.Quaternion());
    o.quaternion.premultiply(parent.clone().invert().multiply(rot).multiply(parent));
    o.updateWorldMatrix(true, false);
  }
  const dir = new T.Vector3(),
    origin = new T.Vector3(),
    end = new T.Vector3(),
    target = new T.Vector3();
  const inverse = new T.Quaternion(),
    parentQ = new T.Quaternion(),
    adjust = new T.Quaternion();
  function aim(b: T.Bone, child: T.Bone, x: number, y: number, z: number) {
    reset(b);
    b.getWorldPosition(origin);
    child.getWorldPosition(end);
    dir.subVectors(end, origin).normalize();
    target.set(x, y, z).normalize();
    adjust.setFromUnitVectors(dir, target);
    b.parent!.getWorldQuaternion(parentQ);
    inverse.copy(parentQ).invert();
    b.quaternion.premultiply(inverse.multiply(adjust).multiply(parentQ));
    b.updateWorldMatrix(true, false);
  }
  const parts=(['Right','Left'] as const).map((name,i)=>({
    s:i===0?-1:1, arm:bone(name+'Arm'), fore:bone(name+'ForeArm'), hand:bone(name+'Hand'),
    thigh:bone(name+'UpLeg'), shin:bone(name+'Leg'), foot:bone(name+'Foot'), toe:bone(name+'ToeBase'),
  }));
  const legLengths = parts.map(({ thigh, shin, foot }) => ({
    thigh: thigh.getWorldPosition(origin).distanceTo(shin.getWorldPosition(end)),
    shin: shin.getWorldPosition(origin).distanceTo(foot.getWorldPosition(end)),
  }));
  // The auto-rig ends at the wrists. Fit padded gloves over the enclosed hand silhouette.
  const leather=new T.MeshStandardMaterial({color:0xbe1124,roughness:.35});
  const trim=new T.MeshStandardMaterial({color:0xffbe57,metalness:.56,roughness:.27});
  const padding=new T.SphereGeometry(1,16,12);
  const gloves=parts.map(({fore,hand,s})=>{
    const glove=new T.Group();
    fore.add(glove);
    glove.position.copy(hand.position);
    const pad=new T.Mesh(padding,leather);
    pad.scale.set(6.6,8.4,7.4);
    pad.position.y=5.6;
    glove.add(pad);
    const thumb=new T.Mesh(padding,leather);
    thumb.scale.set(3.4,5,3.8);
    thumb.position.set(s*4.6,3.6,2.8);
    glove.add(thumb);
    const cuff=new T.Mesh(new T.CylinderGeometry(5.6,5.1,6,18),leather);
    cuff.position.y=-1;
    glove.add(cuff);
    for(const y of [-3.2,1.1]){
      const band=new T.Mesh(new T.CylinderGeometry(5.65,5.65,.98,18),trim);
      band.position.y=y;
      glove.add(band);
    }
    return glove;
  });
  const foe=rival();
  scene.add(foe.group, new T.HemisphereLight(0xffe4ef,0xffaa95,1.61));
  function sun(hex:number, power:number, x:number,y:number,z:number) {
    const l=new T.DirectionalLight(hex,power);
    l.position.set(x,y,z);
    scene.add(l);
  }
  sun(0xffede5,2.1,1,3,4);
  sun(0x30dfff,4.8,3,1,-2);
  sun(0xff1740,4,-3,2,-1);
  const flash=new T.PointLight(0xffaa32,0,2.4);
  scene.add(flash);
  function shadow() {
    const disc=new T.Mesh(new T.PlaneGeometry(1.06,.156),new T.ShaderMaterial({
      transparent:true, depthWrite:false, vertexShader:`
        varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;void main(){
        float r=length((v-.5)*2.);
        gl_FragColor=vec4(.012,.005,.055,.88*(1.-smoothstep(.2,1.,r)));}`
    }));
    scene.add(disc);
    return disc;
  }
  const shade=shadow(), otherShade=shadow();
  const box=document.querySelector<HTMLElement>('#fight')!;
  const street=document.querySelector<HTMLElement>('#street')!;
  const title=document.querySelector<HTMLElement>('#technique')!;
  const rush=document.querySelector<HTMLElement>('#rush')!;
  const trail=effects(document.querySelector<HTMLCanvasElement>('#traces')!);
  let w=1,h=1;
  function layout(){
    if(box.hidden) return;
    const wide=matchMedia('(min-aspect-ratio:6/5)').matches;
    const rect=rush.getBoundingClientRect();
    const topRow=Math.max(...['#lobby','#tools'].map(id=>document.querySelector(id)!.getBoundingClientRect().bottom));
    const margin=Math.max(7,innerWidth*.017);
    const top=topRow+Math.max(9,innerHeight*.012);
    w=Math.max(1,Math.round(wide?rect.x-2*margin-rect.width*.018:rect.width));
    h=Math.max(1, Math.floor(wide?Math.min(innerHeight-top-10,w*.725):rect.y-top-5));
    box.style.left=(wide?margin:rect.x)+'px';
    box.style.top=(wide?Math.max(top,(innerHeight-h)/2):top)+'px';
    box.style.width=w+'px';
    box.style.height=h+'px';
    renderer.setSize(w,h);
    trail.resize(w,h);
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const v=new T.Vector3();
  const point=(x:number,y:number,z=0)=>{
    v.set(x,y,z).project(camera);
    return [(v.x+1)*w*.5,(1-v.y)*h*.5] as const;
  };
  let t=0, elapsed=0, travel=0, guard=0, heroX=-.41, foeX=4, zoom=0;
  let last:Action='idle', prev=-1, retreat=0;
  let hitClock=10, force=0;
  function update(dt:number, action:Action, progress:number, enabled:boolean) {
    if (canvas.hidden || box.hidden) return;
    elapsed+=dt;
    if (elapsed<1000/50 && action===last && progress<1) return;
    dt=elapsed;
    elapsed=0;
    const fx=enabled&&!reduced;
    const advance=reduced?0:dt*.001;
    t+=advance;
    const p=reduced ? (cue(action,0).seq?.hits.at(-1)?.[0] ?? .4) : progress;
    const c=cue(action,p);
    const {seq,level,move,kick,knee,arc,amount,prep,phase,recoil}=c;
    const idle=action==='idle', enter=action==='spin', escape=action==='escape';
    const changed=action!==last||p<prev;
    if(changed){
      prev=-1;
      if(idle) {retreat=1; trail.clear();hitClock=10;}
      if(enter) {foeX=3.25;retreat=0;}
      title.hidden=!seq;
      title.textContent=seq?.label??'';
    }
    const impact=seq && seq.hits.some(([at])=>prev<at&&p>=at);
    if(impact && !reduced && p<1) {
      hitClock=0;
      force=level+1;
      strike(level, kick||knee||move==='elbow');
    }
    last=action;prev=p;
    const flinch=Math.max(0,1-hitClock/.19);
    const spring=reduced?1:1-Math.exp(-dt*.014);
    guard=mix(guard,idle?0:enter?smooth((p-.1)*2.2):1,spring);
    retreat=Math.max(0,retreat-advance*2.8);
    const walk=1-guard;
    travel+=advance*.99*walk;
    const sway=Math.cos(2*Math.PI*(travel/cycleLength-.035)), bounce=Math.sin(t*9);
    const duck=enter?bell(p,.53,.74,.8,1):escape?bell(p,0,.19,.31,.77):0;
    const incoming=enter?bell(p,.49,.72,.76,1):0;
    const finish=c.end?smooth(phase*1.72):0;
    const fade=c.end?smooth(phase*1.7-.25):0;
    const reach=kick ? .90 : knee ? .48 : move==='elbow' ? .45 : move==='jab' ? .55 : .65;
    const baseHeight=Math.max(2.37,3.14*h/w);
    box.classList.toggle('in-action',!!seq||enter||escape);
    const levelZoom=fx ? .042*amount+.012*level*amount+.012*force*flinch:0;
    zoom=mix(zoom,levelZoom,spring);
    const height=baseHeight*(1-zoom), width=height*w/h;
    const approach=enter?smooth((p-.045)/.655):1;
    heroX=mix(heroX,idle?-.41:escape?-.51-.12*Math.sin(p*Math.PI):-.54-.13*duck+.165*amount-.064*prep,spring);
    const enemyTarget=enter?mix(width*.54+.42,.35,approach):escape?.31+p*p*width*.66:
      -.54+.92+amount*(reach-.72)+.15*recoil+finish*(width*.41+.3);
    if(idle)foeX+=advance*5.2;
    else foeX=enter||escape?enemyTarget:mix(foeX,enemyTarget,reduced?1:1-Math.exp(-dt*.027));
    foe.group.visible=!idle || (retreat>0 && foeX<width*.55);
    otherShade.visible=foe.group.visible;
    foe.pose(t,enter?1-approach:escape?1:0,incoming,recoil,fade);
    foe.group.position.x=foeX;
    foe.group.position.z=-.09;
    foe.group.rotation.z=-.11*recoil-.37*fade;
    shade.position.set(heroX,.02,-.31);
    shade.scale.x=.9-.39*arc;
    otherShade.position.set(foeX,.02,-.33);
    const spin=move==='spin'?smooth((phase+1)/.96)*2*Math.PI:0;
    const yaw=mix(walkYaw,1.12,guard)+.22*amount-.28*prep+spin;
    const hop=arc*(move==='fly'?.365:.255);
    const lift=hop+.085*amount*(move==='knee'?1:0);
    root.position.set(heroX, lift-.032*guard-.12*duck-.073*prep+.013*guard*bounce,0);
    root.rotation.y=yaw;
    const lean=.055*walk+.45*duck+.16*prep+(kick?-.48:knee?-.14:.19)*amount;
    localTurn(waist,lean*.39,-.18*prep+.08*amount,0);
    localTurn(chest,lean*.6,.08*walk*sway+.12*prep+(move==='jab'?-.19:.21)*amount,-.05*amount);
    localTurn(skull,-lean*.72-.03, .05+.08*guard,.03*bounce);
    face(t,action,p,0);
    // Pose both limbs relative to the character's heading, retaining the GLB's bind transforms.
    const cy=Math.cos(yaw),sy=Math.sin(yaw);
    function swing(b:T.Bone, end:T.Bone, angle:number, out:number) {
      const z=Math.sin(angle);
      aim(b,end,cy*out+sy*z,-Math.cos(angle),cy*z-sy*out);
    }
    const gloveScale=smooth(guard*3);
    for(const glove of gloves) glove.scale.setScalar(gloveScale);
    for(const {s,arm,fore,hand,thigh,shin,foot,toe} of parts) {
      hand.scale.setScalar(1-.58*gloveScale);
      const drive=s<0;
      const sizes=legLengths[drive ? 0 : 1];
      const gait=walkPose(travel,s,sizes.thigh,sizes.shin);
      const stride=gait.arm;
      const lead=drive?1:-1;
      let upper=mix(-stride*.36,.5+lead*.13+.06*bounce,guard);
      let lower=mix(.33-stride*.34,2.99-lead*.21,guard);
      const punch=(move==='jab'?!drive:drive) && !kick&&!knee;
      if (punch) {
        upper=mix(upper,move==='elbow'?1.61:1.63,amount);
        lower=mix(lower,move==='elbow'?3.66:1.7,amount);
      } else if(kick||knee) {
        upper=mix(upper,drive?-.95:1.16,amount);
        lower=mix(lower,drive?-.38:2.54,amount);
      }
      swing(arm,fore,upper,s*(.14+.12*guard+.12*prep));
      swing(fore,hand,lower,-s*.16*guard);
      localTurn(hand,0,0,0);
      const crouch=.56*duck+.39*prep;
      let top=mix(gait.upper,.32+.31*lead,guard)+crouch;
      let bottom=mix(gait.lower,-.31+.31*lead,guard)-crouch;
      if (drive && (kick || knee)) {
        top=mix(top,1.57+.19*prep,prep);
        bottom=mix(bottom,.06,prep);
        top=mix(top,kick?2.1:1.98,amount);
        bottom=mix(bottom,kick?1.91:.06,amount);
      } else if(!drive) {
        top=mix(top,-.02,amount);
        bottom=mix(bottom,-.2,amount)-arc*.86;
      }
      swing(thigh,shin,top,mix(gait.out,s*.137,guard));
      swing(shin,foot,bottom,mix(gait.out,s*.045,guard));
      swing(foot,toe,mix(gait.toe,.74+Math.max(0,bottom)*.69,guard),s*.11);
    }
    let ground=Infinity;
    for(const {toe,foot} of parts) {
      ground=Math.min(ground,toe.getWorldPosition(origin).y-.045,foot.getWorldPosition(origin).y-.12);
    }
    root.position.y += (1-arc)*(-ground + hop) - duck*.02;
    const jig=fx?flinch*force*.009:0;
    const cx=idle?0:Math.sin(hitClock*134)*jig;
    const floor=height*.155-hop*.62+Math.cos(hitClock*111)*jig;
    camera.position.set(cx,0,4);
    camera.left=-width/2;camera.right=width/2;
    camera.bottom=-floor;camera.top=height-floor;
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const scale=h/height;
    street.style.backgroundPositionX=(-travel*h/baseHeight+Math.sin(hitClock*134)*jig*scale)+'px';
    street.style.transform='scale('+(1+zoom*.43)+')';
    flash.intensity=fx?flinch*force*.64:0;
    flash.position.set(foeX-.22,1.23,.51);
    flash.color.set(level===2?0x32faff:0xffad44);
    const limb=parts[move==='jab'?1:0];
    const contact=knee?limb.shin:kick?limb.toe:move==='elbow'?limb.fore:limb.hand;
    contact.getWorldPosition(origin);
    const tip=point(origin.x+(kick ? .025 : .078),origin.y,origin.z);
    if (impact && fx)trail.hit(tip[0],tip[1],level);
    trail.draw(advance,fx,scale,tip,seq&&amount>.24?level:-1);
    renderer.render(scene,camera);
    hitClock+=advance;
  }
  function destroy() {
    canvas.remove();
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose();
        for (const m of [o.material].flat()) {
          for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
          m.dispose();
        }
      }
    });
    renderer.dispose();
  }
  layout();
  return { update, layout, destroy, canvas };
}
