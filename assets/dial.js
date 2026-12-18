// A lathed timer, finished in dark steel. Geometry is static, the clock face is a live texture.
(() => {
  const canvas = document.getElementById('dial');
  const hit = document.querySelector('.timer-hit');
  const output = document.getElementById('time');
  const toggle = document.getElementById('toggle-timer');
  const hint = document.getElementById('hint');
  const dragHint = hint.innerHTML;
  const length = 25 * 60;
  let left = length, deadline = 0, interval = 0;
  let display = '25:00', renderFace = () => {}, requestFrame = () => {};
  const timeStr = s => [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':');
  function refresh() {
    display = timeStr(left);
    const action = deadline ? 'Pause' : left === length ? 'Start' : left ? 'Resume' : 'Restart';
    hit.setAttribute('aria-label',action+' focus timer, '+display);
    toggle.textContent=action+' timer';
    document.querySelector('.timer-tools').hidden=!deadline && left===length;
    output.textContent=display;
    document.querySelector('.fallback span').textContent=display;
    document.querySelector('.fallback strong').textContent=deadline?'Ⅱ':'▶';
    document.querySelector('.fallback small').textContent=left?'FOCUS':'COMPLETE';
    if (canvas.classList.contains('ready') && document.documentElement.dataset.motion==='on') {
      hint.innerHTML=dragHint.replace('Click to start',(matchMedia('(pointer:coarse)').matches?'Tap':'Click')+' to '+action.toLowerCase());
    } else hint.textContent='Tap to '+action.toLowerCase()+' timer';
    renderFace(); requestFrame();
  }
  function tick() {
    if (!deadline) return;
    const value = Math.max(0, Math.ceil((deadline-Date.now())/1000));
    if (left===value) return;
    left=value;
    if (!left) {
      deadline=0; clearInterval(interval);
      window.playFocoSound?.('FocusFinished');
    }
    refresh();
  }
  function toggleTime() {
    if (deadline) { tick(); deadline=0; clearInterval(interval); }
    else {
      if (!left) left=length;
      deadline=Date.now()+left*1000;
      interval=setInterval(tick,250);
    }
    refresh();
  }
  hit.onclick=toggleTime;
  toggle.onclick=toggleTime;
  document.getElementById('reset').onclick=()=>{
    clearInterval(interval); deadline=0; left=length; refresh(); hit.focus({preventScroll:true});
  };
  document.addEventListener('visibilitychange',tick);
  refresh();

  // Positive Z points out of the dial. Units are multiples of the outer radius.
  const vertex=`
    attribute vec3 pos;
    attribute vec3 norm;
    attribute float material;
    uniform vec2 angle;
    uniform float lift;
    varying vec3 normal;
    varying vec3 point;
    varying vec3 local;
    varying float kind;
    void main() {
      float a=angle.x, b=angle.y;
      mat3 rx=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));
      mat3 ry=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));
      mat3 rotate=ry*rx;
      normal=rotate*norm;
      local=pos;
      point=rotate*pos;
      point.y+=lift;
      gl_Position=vec4(point.xy*0.815, -point.z*0.6, 1.-point.z/5.);
      kind=material;
    }`;
  const fragment=`
    precision highp float;
    varying vec3 normal;
    varying vec3 point;
    varying vec3 local;
    varying float kind;
    uniform sampler2D face;
    float band(float a, float center, float width) {
      float q=(a-center)/width;
      return exp(-q*q);
    }
    float grain(vec2 p) {
      return fract(52.982 * fract(dot(p,vec2(.06711056,.00583715))))-.5;
    }
    void main() {
      vec3 n=normalize(normal);
      vec3 eye=normalize(vec3(0.,0.,5.)-point);
      vec3 r=reflect(-eye,n);
      float rim=1.-abs(dot(n,eye));
      float side=dot(r,vec3(-.72,.69,.1));
      float key=band(side,.66,.29)+.85*band(side,-.75,.22);
      float shine=band(side,.86,.065)+.75*band(side,-.85,.042)+.55*band(side,.41,.026);
      float soft=dot(n,normalize(vec3(-.6,.89,.45)))*.5+.5;
      float fleck=grain(local.xy*830.+local.zz*310.);
      vec3 steel=vec3(.97,.982,1.);
      vec3 color;
      if(kind<.5) {
        vec3 tex=texture2D(face,local.xy/1.716+.5).rgb;
        float g=dot(r,vec3(-.65,.72,.24));
        float glare=.075*band(g,.84,.30)+.036*band(g,.67,.085)+.026*band(g,.90,.05);
        color=tex+steel*(glare+fleck*.010);
      } else {
        float light=.06+.14*soft+.5*key+.52*shine+.075*rim;
        if(kind<1.5) color=steel*light;
        else if(kind<2.5) color=steel*(.067+.055*soft+.38*key+.29*shine);
        else if(kind<3.5) color=steel*(.04+.013*soft+.07*key+.05*shine);
        else if(kind<4.5) color=steel*(.18+.28*soft+.39*key+.46*shine);
        else if(kind<5.5) color=vec3(1.,.34,.10)*(.48+.62*soft);
        else {
          float line=sin(length(local.xy)*2200.);
          float edge=dot(normalize(local.xy),vec2(-.66,.75));
          color=steel*(.115+.08*edge+.09*abs(edge)+.011*line+.09*key);
        }
        color+=fleck*.026;
      }
      gl_FragColor=vec4(color,1.);
    }`;

  function geometry() {
    const data=[];
    const tau=2*Math.PI;
    // Each row joins two points in the radial profile, with a separate finish.
    const profile=[
      [.854,.156,.858,.172,3],[.858,.172,.861,.179,1],[.861,.179,.87,.19,2],
      [.87,.19,.873,.191,4],[.873,.191,.883,.19,3],[.883,.19,.901,.19,6],
      [.901,.19,.903,.192,4],[.903,.192,.933,.192,6],[.933,.192,.946,.188,2],
      [.946,.188,.952,.184,4],[.952,.184,.959,.171,1],[.959,.171,.96,.157,2],
      [.96,.157,.949,.153,3],[.949,.153,.949,.133,3],[.949,.133,.984,.127,2],
      [.984,.127,.994,.115,1],[.994,.115,.994,.099,2],
      [.995,-.124,.995,-.136,1],[.995,-.136,.986,-.148,2],[.986,-.148,.954,-.153,3],
      [.954,-.153,.954,-.177,3],[.954,-.177,.954,-.183,5],[.954,-.183,.96,-.186,2],
      [.96,-.186,.96,-.215,2],[.96,-.215,.953,-.228,1],[.953,-.228,.93,-.24,2],
      [.93,-.24,.879,-.246,3],[.879,-.246,.872,-.254,2]
    ];
    function quad(a,b,c,d,material,normal) {
      for(const p of [a,b,c,a,c,d]) data.push(...p,...normal,material);
    }
    const at=(radius,z,a)=>[radius*Math.cos(a),radius*Math.sin(a),z];
    for(let i=0;i<320;i++) {
      const a=i*tau/320, b=(i+1)*tau/320, m=(a+b)/2;
      for(const p of [at(0,.156,0),at(.854,.156,a),at(.854,.156,b)]) data.push(...p,0,0,1,0);
      for(const [x,z,y,w,k] of profile) {
        const normal=at(z-w,y-x,m);
        quad(at(x,z,a),at(y,w,a),at(y,w,b),at(x,z,b),k,normal);
      }
    }
    // Real grooves around the grip, with bevels that catch moving reflections.
    const teeth=176;
    for(let i=0;i<teeth;i++) {
      for(const [f,r,g,s,k] of [[0,.985,.18,1,2],[.18,1,.62,1,2],[.62,1,.83,.985,2],[.83,.985,1,.985,3]]) {
        const a=tau*(i+f)/teeth, b=tau*(i+g)/teeth;
        const l=at(r,-.125,a), u=at(s,-.125,b);
        quad(l,u,at(s,.1,b),at(r,.1,a),k,[u[1]-l[1],l[0]-u[0],0]);
      }
    }
    return new Float32Array(data);
  }

  function clockTexture() {
    const face=document.createElement('canvas');
    const size=face.width=face.height=1024, ctx=face.getContext('2d');
    ctx.translate(512,512);
    const tau=2*Math.PI;
    function ring(r,color,width,a=0,b=tau) {
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc(0,0,r,a,b);ctx.stroke();
    }
    function text(str,y,font,color) {
      ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(str,0,y);
    }
    const bg=ctx.createRadialGradient(-180,-260,0,0,0,530);
    bg.addColorStop(0,'#26282b');bg.addColorStop(.68,'#131416');bg.addColorStop(.97,'#0c0d0e');bg.addColorStop(1,'#020202');
    ctx.fillStyle=bg;ctx.fillRect(-512,-512,size,size);
    for(let i=2;i<505;i+=3) ring(i,'#ffffff04',1);
    ring(491,'#81838840',2);
    const amount=left/length;
    for(let i=0;i<120;i++) {
      ctx.save();ctx.rotate(i*tau/120);
      ctx.strokeStyle=i%10===0?'#ebebeb':i%2===0?'#87888a':'#5d5f60';
      ctx.lineWidth=i%10===0?5:2.5;
      ctx.beginPath();ctx.moveTo(0,-467);ctx.lineTo(0,i%10===0?-421:i%2===0?-437:-449);ctx.stroke();
      ctx.restore();
    }
    const span=tau*5/6;
    const zero=Math.PI*2/3;
    ctx.lineCap='round';
    ring(392,'#3b3c3e',11,zero,zero+span);
    if(amount>0) {
      ctx.shadowColor='#ff6729a6';ctx.shadowBlur=22;
      ring(392,'#ff702e',12,zero,zero+span*amount);
      ctx.shadowBlur=0;
      ring(392,'#ff965a',3,zero,zero+span*amount);
    }
    ctx.lineCap='butt';
    for (let i=0;i<4;i++) {
      ctx.fillStyle=i<1?'#ff7b37':'#55575a';
      ctx.beginPath();ctx.arc((i-1.5)*39,386,8,0,tau);ctx.fill();
    }
    ctx.letterSpacing='8px';
    text(!left?'DONE':!deadline&&left<length?'PAUSED':'FOCUS',-176,'600 34px -apple-system,BlinkMacSystemFont,Arial','#ff8848');
    ctx.letterSpacing='-6px';
    text(display,-13,'500 225px -apple-system,BlinkMacSystemFont,Arial','#f9f9f9');
    ctx.letterSpacing='0px';
    ctx.save();ctx.translate(0,205);
    const button=ctx.createLinearGradient(0,-79,0,79);
    button.addColorStop(0,'#393b3e');button.addColorStop(1,'#1c1d1f');
    ctx.fillStyle=button;ctx.shadowColor='#000';ctx.shadowBlur=18;ctx.shadowOffsetY=9;
    ctx.beginPath();ctx.arc(0,0,75,0,tau);ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ring(75,'#525357',2.4);
    ctx.fillStyle='#fff';
    if(deadline) {
      ctx.fillRect(-22,-25,15,50);ctx.fillRect(7,-25,15,50);
    } else {
      ctx.lineJoin='round';ctx.lineWidth=8;ctx.strokeStyle='#fff';ctx.beginPath();
      ctx.moveTo(-14,-24);ctx.lineTo(24,0);ctx.lineTo(-14,24);ctx.closePath();ctx.fill();ctx.stroke();
    }
    ctx.restore();
    return face;
  }

  function build() {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
    if(!gl) return null;
    const program=gl.createProgram();
    function attach(type,src) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,vertex);attach(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const data=geometry();
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    for(const [name,n,offset] of [['pos',3,0],['norm',3,12],['material',1,24]]) {
      const attr=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,n,gl.FLOAT,false,28,offset);
    }
    const angle=gl.getUniformLocation(program,'angle'), lift=gl.getUniformLocation(program,'lift');
    gl.enable(gl.DEPTH_TEST);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    renderFace=()=>{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,clockTexture());
      gl.generateMipmap(gl.TEXTURE_2D);
    };
    return (x,y,z)=>{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(angle,x,y);gl.uniform1f(lift,z);
      gl.drawArrays(gl.TRIANGLES,0,data.length/7);
    };
  }

  let draw, frame=0, visible=true, last=0, time=0;
  let x=-.48,y=-.32,targetX=x,targetY=y,drag=null,blockClick=false;
  const motion=()=>document.documentElement.dataset.motion==='on';
  const clamp=(n,m)=>Math.max(-m,Math.min(m,n));
  function loop(now) {
    frame=0;
    if(!draw || !visible || document.hidden) {last=0;return;}
    const moving=motion();
    const dt=Math.min(.05,(now-last)/1000);
    if(moving && dt<.028 && last) { requestFrame();return; }
    last=now;
    if(!moving) { x=-.45;y=-.28;draw(x,y,0);return; }
    time+=dt;
    x+=(targetX-x)*(drag?.moved ? .28 : .12);
    y+=(targetY-y)*(drag?.moved ? .28 : .12);
    const eased=Math.pow(Math.max(0,1-time/1.35),3);
    draw(x+.104*Math.sin(time*.78)-eased*.34,y+.066*Math.sin(time*.94)+eased*.14,.028*Math.sin(time*1.14));
    requestFrame();
  }
  function init() {
    try { draw=build(); } catch(error) {console.warn('Using flat clock',error);draw=null;}
    if(!draw) return;
    requestFrame=()=>{if(!frame && visible && !document.hidden)frame=requestAnimationFrame(loop);};
    canvas.classList.add('ready');
    canvas.parentElement.classList.add('webgl');
    refresh();
  }
  function resize() {
    const size=Math.min(1550,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2)));
    if(canvas.width!==size) canvas.width=canvas.height=size;
    requestFrame();
  }
  resize(); init();
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();draw=null;renderFace=()=>{};
    canvas.classList.remove('ready');canvas.parentElement.classList.remove('webgl');refresh();
  });
  canvas.addEventListener('webglcontextrestored',init);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)requestFrame();}).observe(canvas);
  document.addEventListener('visibilitychange',()=>{last=0;requestFrame();});
  document.addEventListener('foco-motion',()=>{last=0;refresh();});
  hit.addEventListener('pointerdown',event=>{
    if(!draw || !motion() || !event.isPrimary || event.button!==0) return;
    blockClick=false;
    drag={x:event.clientX,y:event.clientY,a:x,b:y,id:event.pointerId,moved:false};
    hit.setPointerCapture(event.pointerId);
  });
  hit.addEventListener('pointermove',event=>{
    if(!motion() || !draw) return;
    if(drag && event.pointerId===drag.id) {
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
      if(Math.hypot(dx,dy)>6) drag.moved=true;
      if(drag.moved) {targetX=clamp(drag.a+dx*.008,1.30);targetY=clamp(drag.b+dy*.006,.92);}
    } else if(!drag && event.pointerType==='mouse') {
      const box=hit.getBoundingClientRect();
      targetX=-.48+((event.clientX-box.left)/box.width-.5)*.49;
      targetY=-.32+((event.clientY-box.top)/box.height-.5)*.36;
    }
  });
  function settle() {
    blockClick=!!drag?.moved;
    drag=null;targetX=-.48;targetY=-.32;
  }
  hit.addEventListener('pointerup',settle);
  hit.addEventListener('pointercancel',settle);
  hit.addEventListener('pointerleave',()=>{if(!drag){targetX=-.48;targetY=-.32;}});
  hit.onclick=event=>{if(!blockClick || !event.detail)toggleTime();blockClick=false;};
})();
