import * as T from 'three';

// A separate articulated opponent, with a quilted hood, half mask and cyan track piping.
export function rival() {
  const group = new T.Group();
  const m = (color:number, roughness=.58, metalness=.08) =>
    new T.MeshStandardMaterial({color, roughness, metalness});
  const cloth=m(0x18233c), black=m(0x090b15), jacket=m(0x17515f,.42),
    sole=m(0x707981), gold=m(0xf69e32,.3,.55), skin=m(0xbd724d),
    aqua=new T.MeshBasicMaterial({color:0x72fff9});
  const sphere = new T.SphereGeometry(1,16,12);
  function ball(parent:T.Object3D, mat:T.Material, x:number,y:number,z:number, w:number,h:number,d:number) {
    const mesh=new T.Mesh(sphere,mat);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    parent.add(mesh);
    return mesh;
  }
  function limb(parent:T.Object3D, mat:T.Material, points:number[][], x=0,y=0,z=0) {
    const mesh=new T.Mesh(new T.LatheGeometry(points.map(([py,r])=>new T.Vector2(r,py)),16),mat);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  function joint(parent:T.Object3D,x:number,y:number,z:number) {
    const j=new T.Group();
    parent.add(j);
    j.position.set(x,y,z);
    return j;
  }
  const torso=joint(group,0,.86,0);
  const coat=limb(torso,jacket,[[-.06,0],[-.05,.175],[.04,.17],[.07,.2],[.1,.175],[.28,.226],[.41,.247],[.47,.215],[.53,.12],[.53,0]]);
  coat.scale.z=.73;
  limb(torso,black,[[-.05,.176],[.032,.18]],0,0,0).scale.z=.76;
  ball(torso,gold,0,.16,.153,.008,.27,.012).rotation.x=.09;
  ball(torso,black,0,.48,-.06,.23,.11,.135);
  const head=joint(torso,0,.5,.02);
  ball(head,cloth,0,.12,-.03,.159,.193,.175);
  ball(head,black,0,.118,.066,.135,.164,.115);
  ball(head,skin,0,.116,.137,.115,.092,.079);
  ball(head,black,0,.065,.165,.12,.092,.069);
  for (const s of [-1,1]){
    ball(head,black,.055*s,.145,.206,.047,.025,.016).rotation.z=.14*s;
    ball(head,aqua,.053*s,.142,.222,.026,.006,.005).rotation.z=.14*s;
    ball(head,jacket,.126*s,.127,.118,.022,.115,.026).rotation.z=.19*s;
    ball(torso,gold,.05*s,.407,.17,.009,.087,.009).rotation.z=.15*s;
    ball(torso,cloth,.105*s,.127,.112,.06,.017,.024).rotation.z=-.7*s;
  }
  function pipe(parent:T.Object3D,material:T.Material,path:number[][],r:number) {
    const curve=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x,y,z)));
    parent.add(new T.Mesh(new T.TubeGeometry(curve,12,r,5,false),material));
  }
  for(const s of [-1,1]) {
    pipe(head,jacket,[[0,.301,.06],[.112*s,.255,.10],[.14*s,.14,.125],[.112*s,.03,.123],[0,-.01,.12]],.016);
    pipe(head,black,[[.1*s,.245,.095],[.123*s,.13,.125],[.108*s,.072,.113]],.008);
    pipe(head,black,[[s*.159,.11,0],[s*.123,.21,-.107],[0,.252,-.14]],.006);
    pipe(torso,cloth,[[.18*s,.426,.085],[.134*s,.3,.12],[.18*s,.2,.085],[.14*s,.066,.094]],.017);
    pipe(torso,black,[[s*.1,.44,.14],[s*.133,.26,.125],[s*.18,.06,.11]],.026);
    pipe(torso,aqua,[[.19*s,.29,.084],[.15*s,.32,.113],[s*.118,.33,.14]],.006);
    ball(torso,black,.165*s,.02,0,.062,.072,.13);
    for (let j=0;j<3;j++) ball(head,cloth,.072*s,.09-j*.017,.216,.025,.004,.011).rotation.z=s*.25;
  }
  const limbs=[-1,1].map(s=>{
    const a=joint(torso,s*.226,.405,0);
    ball(a,jacket,0,0,0,.101,.095,.107);
    limb(a,jacket,[[-.293,.079],[-.235,.095],[-.206,.086],[-.12,.097],[0,.104]]);
    limb(a,aqua,[[-.122,.099],[-.103,.1]]);
    const fore=joint(a,0,-.284,0);
    ball(fore,cloth,0,0,0,.086,.084,.085);
    limb(fore,cloth,[[-.26,.062],[-.21,.065],[-.19,.081],[-.12,.071],[-.085,.09],[0,.085]]);
    limb(fore,gold,[[-.25,.067],[-.222,.07]]);
    ball(fore,black,0,-.312,.018,.075,.094,.083);
    ball(fore,cloth,-s*.05,-.29,.041,.036,.062,.05);
    const thigh=joint(group,s*.107,.86,0);
    ball(thigh,cloth,0,-.04,0,.115,.143,.123);
    limb(thigh,cloth,[[-.41,.079],[-.33,.085],[-.3,.095],[-.24,.094],[-.08,.114],[0,.109]]);
    ball(thigh,black,s*.085,-.214,0,.041,.093,.087);
    const shin=joint(thigh,0,-.398,0);
    ball(shin,black,0,0,0,.084,.092,.095);
    limb(shin,cloth,[[-.39,.064],[-.31,.071],[-.24,.082],[-.212,.075],[-.11,.092],[0,.078]]);
    limb(shin,jacket,[[-.322,.077],[-.28,.079]]);
    const foot=joint(shin,0,-.378,0);
    ball(foot,black,0,.013,.046,.083,.086,.152);
    ball(foot,sole,0,-.039,.046,.087,.033,.161);
    ball(foot,aqua,s*.076,-.024,.038,.01,.011,.076);
    pipe(a,cloth,[[s*.09,-.04,.04],[s*.1,-.06,.017],[s*.084,-.24,-.008]],.017);
    for (const y of [-.14,-.164,-.188]) limb(fore,black,[[y,.082],[y+.012,.084]]);
    for(const y of [-.23,-.20,-.17]) ball(thigh,jacket,s*.125,y,0,.01,.006,.064);
    ball(thigh,cloth,s*.097,-.29,0,.023,.028,.07);
    pipe(shin,jacket,[[s*.07,-.07,-.02],[s*.084,-.18,-.015],[s*.069,-.28,-.018]],.012);
    return {a,fore,thigh,shin,foot,s};
  });
  function pose(time:number, run:number, attack:number, recoil:number, fall:number) {
    const bounce=Math.sin(time*12);
    group.rotation.y=-1.11+.32*attack-.45*recoil;
    torso.rotation.x=.14+.19*run+.21*attack-.59*recoil+.46*fall;
    torso.rotation.y=.24*attack;
    head.rotation.x=-.08-.22*recoil;
    for (const {s,a,fore,thigh,shin,foot} of limbs) {
      const phase=s*Math.sin(time*12);
      const swing=s===1 ? attack : 0;
      a.rotation.z=s*(.18+.19*recoil);
      a.rotation.x=-.49-.085*s-.92*swing+run*.78*phase + .7*recoil;
      fore.rotation.x=-1.83+1.62*swing+.68*run+.8*recoil;
      const lift=run*Math.max(0,-s*Math.cos(time*12));
      thigh.rotation.x=-.36-.3*s + run*.57*phase - .57*lift - .48*fall;
      thigh.rotation.z=s*.12;
      shin.rotation.x=.64+lift*.84+.86*fall;
      foot.rotation.x=-thigh.rotation.x-shin.rotation.x+.28*lift;
    }
    group.position.y=0;
    const v = new T.Vector3();
    const ground=Math.min(...limbs.map(l=>l.foot.getWorldPosition(v).y));
    group.position.y=.07-ground+.015*bounce*run;
  }
  return {group, pose};
}
