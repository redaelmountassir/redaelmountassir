export const W = 800, H = 460;
export const colors = ['#023788', '#650d89', '#920075', '#f6019d', '#f9c80e'];
const stars = (() => {
  let seed = 0x5eed1234;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  return Array.from({length: 200}, () => {
    return {
      x: Math.floor(random() * (W / 2)) * 2,
      y: 48 + Math.floor(random() * ((H - 112) / 2)) * 2,
      alpha: 0.65 + random() * 0.35,
      phase: random() * Math.PI * 2,
    };
  });
})();
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function drawPixelCircle(ctx, x, y, radius) {
  const pixel = 2;
  const left = Math.floor((x - radius) / pixel) * pixel;
  const top = Math.floor((y - radius) / pixel) * pixel;
  const right = Math.ceil((x + radius) / pixel) * pixel;
  const bottom = Math.ceil((y + radius) / pixel) * pixel;
  for (let py = top; py < bottom; py += pixel) {
    for (let px = left; px < right; px += pixel) {
      const dx = px + pixel / 2 - x;
      const dy = py + pixel / 2 - y;
      if (dx * dx + dy * dy <= (radius + pixel / 2) ** 2)
        ctx.fillRect(px, py, pixel, pixel);
    }
  }
}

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
  ctx.fillStyle='#000000';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ffffff';
  for(const star of stars){ctx.globalAlpha=star.alpha*(.15+.85*(.5+.5*Math.sin(now/450+star.phase)));ctx.fillRect(star.x,star.y,2,2);}ctx.globalAlpha=1;
  ctx.fillStyle='#f6019d';ctx.font='15px "RedaOS", monospace';ctx.textAlign='left';ctx.fillText('REDAOS / BREAKOUT',20,28);
  ctx.fillStyle='#6e83a1';ctx.font='12px "RedaOS", monospace';ctx.textAlign='right';ctx.fillText('WAVE '+String(game.level).padStart(2,'0')+'  /  [-] [#] [X]',W-20,28);
  ctx.strokeStyle='#353c45';ctx.beginPath();ctx.moveTo(0,42);ctx.lineTo(W,42);ctx.stroke();
  for(const brick of game.bricks)if(brick.alive){const corner=3;ctx.fillStyle=colors[brick.row];ctx.fillRect(brick.x+corner,brick.y,brick.w-corner*2,brick.h);ctx.fillRect(brick.x,brick.y+corner,corner,brick.h-corner*2);ctx.fillRect(brick.x+brick.w-corner,brick.y+corner,corner,brick.h-corner*2);}
  for(let i=game.trail.length-1;i>=0;i--){const t=game.trail[i];ctx.globalAlpha=(1-i/8)*.22;ctx.fillStyle='#f6019d';drawPixelCircle(ctx,t.x,t.y,Math.max(2,game.ball.r-i*.45));}ctx.globalAlpha=1;
  ctx.shadowBlur=12;ctx.shadowColor='#f9c80e';ctx.fillStyle='#f9c80e';ctx.fillRect(game.paddle.x,game.paddle.y,game.paddle.w,game.paddle.h);ctx.shadowBlur=0;
  ctx.fillStyle='#f5f9ff';drawPixelCircle(ctx,game.ball.x,game.ball.y,game.ball.r);
  ctx.fillStyle='#6e83a1';ctx.font='11px "RedaOS", monospace';ctx.textAlign='left';ctx.fillText('MOVE: A/D · ARROWS · DRAG',20,H-16);ctx.textAlign='right';ctx.fillText('SPACE: LAUNCH / PAUSE',W-20,H-16);
  if(game.status!=='running') {
    const title={ready:'READY TO PLAY',paused:'PAUSED',won:'WAVE CLEARED',gameover:'GAME OVER'}[game.status];
    const sub={ready:'Press space or tap',paused:'SPACE OR TAP RESUME',won:'LAUNCH THE NEXT WAVE',gameover:'TAP LAUNCH TO TRY AGAIN'}[game.status];
    ctx.fillStyle='#1f0728ed';ctx.fillRect(205,227,390,101);ctx.strokeStyle='#920075';ctx.lineWidth=3;ctx.strokeRect(205,227,390,101);
    ctx.textAlign='center';ctx.fillStyle='#f6019d';ctx.font='25px "RedaOS", monospace';ctx.fillText(title,400,272);ctx.fillStyle='#f5f9ff';ctx.font='12px "RedaOS", monospace';ctx.fillText(sub,400,301);
  }
  ctx.restore();
}
