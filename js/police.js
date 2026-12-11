/* ==========================================================================
   Police pursuit.

   An offence raises the wanted level (1–3). The nearest patrol car, or a new
   one, gives chase. Its top speed grows with wanted level and time. Open up a
   gap of `escapeGap` metres and hold it to get away.
   ========================================================================== */
'use strict';

const PURSUIT = {
  maxWanted: 3,
  spawnBehind: 32,
  escapeGap: 80,          // metres
  escapeHold: 3,          // seconds
  escapeBonus: 250,
  ramPause: 3,            // seconds between rams
};

class PoliceChase {
  constructor() {
    this.car = null;
    this.wanted = 0;
    this.time = 0;
    this.escape = 0;
    this.cooldown = 0;
    this.mirrorAt = 0;
  }

  get active() { return this.car !== null; }
  get gap() { return this.car ? Math.max(0, -this.car.z) : 0; }

  /** Top speed in km/h: below your 220 at first, faster than it later. */
  get topSpeed() {
    return 195 + (this.wanted - 1) * 12 + Math.min(22, this.time * 0.8);
  }

  /** Register an offence. Returns true if it started a new pursuit. */
  alert(traffic, player) {
    this.wanted = Math.min(PURSUIT.maxWanted, this.wanted + 1);
    this.escape = 0;
    if (this.car) return false;
    this.time = 0;
    this.cooldown = 1.5;
    this.car = this.recruit(traffic, player);
    return true;
  }

  /** Use the closest patrol car going your way, otherwise call one in. */
  recruit(traffic, player) {
    const nearby = traffic.cars
      .filter((c) => c.type === 'police' && c.dir > 0 && c.z > -45 && c.z < 60)
      .sort((a, b) => Math.abs(a.z) - Math.abs(b.z))[0];
    let car = nearby;
    if (car) {
      traffic.cars.splice(traffic.cars.indexOf(car), 1);
    } else {
      car = new Vehicle('police', 2, 1, -PURSUIT.spawnBehind, 1);
      car.x = player.x;
      car.speed = player.speed;
      car.wasAhead = false;
    }
    car.pursuing = true;
    car.targetLane = car.lane;
    return car;
  }

  clear() {
    this.car = null;
    this.wanted = 0;
    this.escape = 0;
  }

  /** Call the police car off the bike after it has made contact. */
  backOff(player) {
    this.cooldown = PURSUIT.ramPause;
    this.car.speed = player.speed * 0.8;
  }

  /** Returns 'escaped' on the frame you get away. */
  update(dt, player, traffic) {
    const car = this.car;
    if (!car) return null;
    this.time += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);

    const behind = -car.z;
    const beside = behind < 6;
    // While re-grouping, or if still in front of you, hang back and move aside.
    const holdBack = this.cooldown > 0 && behind < 10;
    let closing = behind > 25 ? 14 : 3 + this.wanted + Math.min(5, this.time * 0.2);
    if (holdBack) closing = -5;
    if (car.z > -4) closing = -Math.max(6, player.speed * 0.2);
    let target = clamp(player.speed + closing, 0, this.topSpeed / 3.6);

    // Steer after the bike, swerving around traffic.
    let aim = car.z > -4 ? player.x + (player.x > 0 ? -3.5 : 3.5) : player.x;
    const inWay = (x) => traffic.cars.find((o) => o.dir > 0 && Math.abs(o.x - x) < (o.w + car.w) / 2 &&
      o.z - car.z > 0 && o.z - car.z < 16);
    const blocker = inWay(aim);
    if (blocker) {
      const side = [blocker.x - 3.5, blocker.x + 3.5].find((x) => Math.abs(x) < 6 && !inWay(x));
      if (side !== undefined) aim = side;
      else target = Math.min(target, blocker.speed);
    }
    car.x = approach(car.x, aim, (2.6 + this.wanted * 0.6 + (beside ? 0 : 1)) * dt);
    car.braking = target < car.speed - 1;
    car.speed = approach(car.speed, target, (car.braking ? 22 : 13) * dt);
    car.z = Math.max(-160, car.z + (car.speed - player.speed) * dt);

    this.escape = behind > PURSUIT.escapeGap ? this.escape + dt : Math.max(0, this.escape - dt * 2);
    if (this.escape < PURSUIT.escapeHold) return null;
    this.clear();
    return 'escaped';
  }

  /** Rear-view mirror shown inside the chase indicator. */
  drawMirror(canvas, player, clock) {
    // 15 updates a second is plenty for a mirror and saves frame time.
    if (clock >= this.mirrorAt - 0.07 && clock < this.mirrorAt) return;
    this.mirrorAt = clock + 0.066;
    const g = canvas.getContext('2d');
    const { width: W, height: H } = canvas;
    g.fillStyle = '#0a1020';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.25)';
    g.beginPath();
    for (const x of [-0.5, -0.17, 0.17, 0.5]) {
      g.moveTo(W / 2 + x * W * 0.12, H * 0.2);
      g.lineTo(W / 2 + x * W * 1.5, H);
    }
    g.stroke();
    if (!this.car) return;

    const near = clamp(16 / (this.gap + 10), 0.15, 1);
    const w = W * 0.42 * near + 14, h = w * 0.5;
    const cx = W / 2 - clamp((this.car.x - player.x) * 18 * near, -W / 3, W / 3);
    const base = H * 0.25 + H * 0.7 * near;
    g.fillStyle = '#e9eef5';
    g.fillRect(cx - w / 2, base - h * 0.6, w, h * 0.55);
    g.fillStyle = '#1c2433';
    g.fillRect(cx - w * 0.36, base - h, w * 0.72, h * 0.42);
    const red = Math.floor(clock * 7) % 2 === 0;
    g.fillStyle = red ? '#ff2b3d' : '#2f6bff';
    g.fillRect(cx + (red ? -w * 0.32 : w * 0.06), base - h * 1.16, w * 0.26, h * 0.18);
    g.globalAlpha = 0.3;                          // halo around the lit lamp
    g.fillRect(cx + (red ? -w * 0.44 : -w * 0.06), base - h * 1.35, w * 0.5, h * 0.56);
    g.globalAlpha = 1;
  }
}
