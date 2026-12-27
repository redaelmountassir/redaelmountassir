export const W = 800, H = 460;
export const colors = ['#ffd7aa', '#ff9acb', '#d69cff', '#a5b5ff', '#77eff2'];
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export class BreakoutEngine {
  constructor() { this.best = 0; this.reset(); }
  reset() {
    this.score = 0; this.lives = 3; this.level = 1;
    this.paddle = {x: W/2-54, y: 413, w: 108, h: 10};
    this.direction = 0; this.target = null; this.makeBoard(); this.serve();
  }
  makeBoard() {
    this.bricks = [];
    for (let row=0;row<5;row++) for (let col=0;col<10;col++)
      this.bricks.push({x: 31+col*74, y: 75+row*27, w: 67, h: 18, row, alive: true});
  }
  serve() {
    this.status = 'ready';
    this.ball = {x: this.paddle.x+this.paddle.w/2, y: this.paddle.y-9, vx: 0, vy: 0, r: 6};
    this.trail = [];
  }
  launch() {
    if (this.status === 'gameover') this.reset();
    if (this.status === 'won') {this.level++; this.makeBoard(); this.serve();}
    if (this.status === 'paused') {this.status='running'; return;}
    if (this.status === 'ready') {
      const speed = 335+Math.min(this.level-1, 8)*24;
      this.ball.vx = speed*0.43; this.ball.vy = -speed*Math.sqrt(1-0.43**2);
      this.status='running';
    }
  }
  pause() {if (this.status==='running') this.status='paused'; else if(this.status==='paused') this.status='running';}
  tick(dt) {
    dt = clamp(dt, 0, 0.05);
    if (!['ready','running'].includes(this.status)) return;
    if (this.target !== null) this.paddle.x = clamp(this.target-this.paddle.w/2, 10, W-this.paddle.w-10);
    else this.paddle.x = clamp(this.paddle.x+this.direction*510*dt, 10, W-this.paddle.w-10);
    if (this.status==='ready') {this.ball.x=this.paddle.x+this.paddle.w/2;return;}
    const steps = Math.max(1, Math.ceil(Math.hypot(this.ball.vx,this.ball.vy)*dt/4));
    for(let i=0;i<steps && this.status==='running';i++) this.advance(dt/steps);
    this.trail.unshift({x:this.ball.x,y:this.ball.y}); this.trail.length=Math.min(this.trail.length,7);
  }
  advance(dt) {
    const b=this.ball,p=this.paddle,oldX=b.x,oldY=b.y;
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.x<b.r+8){b.x=b.r+8;b.vx=Math.abs(b.vx);}
    if(b.x>W-b.r-8){b.x=W-b.r-8;b.vx=-Math.abs(b.vx);}
    if(b.y<b.r+44){b.y=b.r+44;b.vy=Math.abs(b.vy);}
    if(b.vy>0 && oldY+b.r<=p.y+2 && b.y+b.r>=p.y && b.x+b.r>=p.x && b.x-b.r<=p.x+p.w) {
      const hit=clamp((b.x-(p.x+p.w/2))/(p.w/2),-1,1), speed=Math.min(620,Math.hypot(b.vx,b.vy)*1.02);
      const angle=hit*Math.PI*0.36;
      b.vx=speed*Math.sin(angle);b.vy=-Math.max(155,speed*Math.cos(angle));b.y=p.y-b.r-0.1;
    }
    for(const brick of this.bricks) {
      if(!brick.alive || b.x+b.r<brick.x || b.x-b.r>brick.x+brick.w || b.y+b.r<brick.y || b.y-b.r>brick.y+brick.h) continue;
      brick.alive=false;this.score+=10;this.best=Math.max(this.best,this.score);
      if(oldX+b.r<=brick.x || oldX-b.r>=brick.x+brick.w) b.vx*=-1;else b.vy*=-1;
      if(this.bricks.every(x=>!x.alive))this.status='won';
      break;
    }
    if(b.y>H+b.r){this.lives--;if(this.lives<=0)this.status='gameover';else this.serve();}
  }
}

export function drawGame(ctx, game, now=0) {
  ctx.save();
  const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#120f24');bg.addColorStop(1,'#221032');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#9a85c7';
  for(let i=0;i<46;i++){const x=(i*163+41)%W,y=(i*73+19)%270;ctx.globalAlpha=.25+(i%4)*.12;ctx.fillRect(x,y,1.2,1.2);}ctx.globalAlpha=1;
  ctx.save();ctx.beginPath();ctx.arc(400,260,111,0,Math.PI*2);ctx.clip();
  const sun=ctx.createLinearGradient(0,145,0,374);sun.addColorStop(0,'#ffbfa3');sun.addColorStop(.5,'#fb69c6');sun.addColorStop(1,'#60376b');ctx.globalAlpha=.17;ctx.fillStyle=sun;ctx.fillRect(285,145,230,230);
  ctx.fillStyle='#1b102d';for(let y=200;y<374;y+=15)ctx.fillRect(285,y,230,6);ctx.restore();
  ctx.strokeStyle='#51c7d6';ctx.globalAlpha=.15;ctx.lineWidth=1;
  for(let x=-800;x<1600;x+=130){ctx.beginPath();ctx.moveTo(400,275);ctx.lineTo(x,H);ctx.stroke();}
  for(let y=290;y<H;y+=Math.max(12,(y-250)*.18)){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}ctx.globalAlpha=1;
  ctx.strokeStyle='#705286';ctx.strokeRect(.5,.5,W-1,H-1);
  ctx.fillStyle='#ff80cf';ctx.font='15px DejaVu Sans Mono, monospace';ctx.textAlign='left';ctx.fillText('REDAOS / BREAKOUT',20,28);
  ctx.fillStyle='#b8a2ed';ctx.font='12px DejaVu Sans Mono, monospace';ctx.textAlign='right';ctx.fillText('WAVE '+String(game.level).padStart(2,'0')+'  /  [-] [#] [X]',W-20,28);
  ctx.strokeStyle='#43334f';ctx.beginPath();ctx.moveTo(0,42);ctx.lineTo(W,42);ctx.stroke();
  for(const brick of game.bricks)if(brick.alive){ctx.globalAlpha=.88;ctx.fillStyle=colors[brick.row];ctx.fillRect(brick.x,brick.y,brick.w,brick.h);ctx.globalAlpha=1;ctx.fillStyle='#ffffff55';ctx.fillRect(brick.x,brick.y,brick.w,2);ctx.fillStyle='#17102799';ctx.fillRect(brick.x+4,brick.y+5,2,7);}
  for(let i=game.trail.length-1;i>=0;i--){const t=game.trail[i];ctx.globalAlpha=(1-i/8)*.22;ctx.fillStyle='#ff80cf';ctx.beginPath();ctx.arc(t.x,t.y,Math.max(2,game.ball.r-i*.45),0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
  ctx.shadowBlur=12;ctx.shadowColor='#77eff2';ctx.fillStyle='#77eff2';ctx.fillRect(game.paddle.x,game.paddle.y,game.paddle.w,game.paddle.h);ctx.shadowBlur=0;
  ctx.fillStyle='#fff5e8';ctx.beginPath();ctx.arc(game.ball.x,game.ball.y,game.ball.r,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#a899bd';ctx.font='11px DejaVu Sans Mono, monospace';ctx.textAlign='left';ctx.fillText('MOVE: A/D · ARROWS · DRAG',20,H-16);ctx.textAlign='right';ctx.fillText('SPACE: LAUNCH / PAUSE',W-20,H-16);
  if(game.status!=='running') {
    const title={ready:'READY TO PLAY',paused:'PAUSED',won:'WAVE CLEARED',gameover:'GAME OVER'}[game.status];
    const sub={ready:'SPACE OR TAP LAUNCH',paused:'SPACE OR TAP RESUME',won:'LAUNCH THE NEXT WAVE',gameover:'TAP LAUNCH TO TRY AGAIN'}[game.status];
    ctx.fillStyle='#130e25ed';ctx.fillRect(205,227,390,101);ctx.strokeStyle='#b8a2ed';ctx.strokeRect(205,227,390,101);
    ctx.textAlign='center';ctx.fillStyle='#ff80cf';ctx.font='bold 25px DejaVu Sans Mono, monospace';ctx.fillText(title,400,267);ctx.fillStyle='#e3d8ee';ctx.font='12px DejaVu Sans Mono, monospace';ctx.fillText(sub,400,296);
  }
  ctx.restore();
}
