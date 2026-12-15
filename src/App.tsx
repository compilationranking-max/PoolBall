import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  createBotShot,
  createPoolWorld,
  getGoalScorer,
  isPoolWorldSettled,
  launchPlayerInDirection,
  releaseGoalPucks,
  resetBallForKickoff,
  shootPlayer,
  stepPoolWorld,
  type PoolWorld,
  type Team,
} from './game/physics';
import { PHYSICS, WORLD } from './game/physicsConfig';

type Screen = 'menu' | 'game' | 'over';
type GamePhase = 'chooser' | 'aim' | 'moving' | 'bot-thinking' | 'goal' | 'finished';
type DragState = { playerIndex: number; startX: number; startY: number; currentX: number; currentY: number };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function drawGoalNet(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.22;
  ctx.fillRect(x, y, width, height);
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.35;
  for (let gx = x + 9; gx < x + width; gx += 13) {
    ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + height); ctx.stroke();
  }
  for (let gy = y + 8; gy < y + height; gy += 11) {
    ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + width, gy); ctx.stroke();
  }
  ctx.restore();
}

function drawPitch(ctx: CanvasRenderingContext2D) {
  const { left, right, top, bottom } = WORLD.field;
  const goalLeft = WORLD.width / 2 - WORLD.goalWidth / 2;
  const goalRight = WORLD.width / 2 + WORLD.goalWidth / 2;

  ctx.clearRect(0, 0, WORLD.width, WORLD.height);
  ctx.fillStyle = '#f28e7c';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  // The net panels sit beyond the end lines, with a soft coral mesh.
  drawGoalNet(ctx, goalLeft, 0, WORLD.goalWidth, top + 2, '#f7b9ae');
  drawGoalNet(ctx, goalLeft, bottom - 2, WORLD.goalWidth, WORLD.height - bottom + 2, '#f6b2a6');

  // Bright, flat grass with the distinct horizontal bands from the reference.
  ctx.fillStyle = '#51b944';
  ctx.fillRect(left, top, right - left, bottom - top);
  const bandHeight = (bottom - top) / 10;
  for (let band = 0; band < 10; band += 1) {
    ctx.fillStyle = band % 2 === 0 ? 'rgba(24, 133, 43, 0.10)' : 'rgba(255,255,255,0.025)';
    ctx.fillRect(left, top + band * bandHeight, right - left, bandHeight);
  }

  // Pitch outline intentionally uses the bold white strokes of the original.
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 7;
  ctx.lineCap = 'square';
  ctx.beginPath();
  ctx.moveTo(left, top); ctx.lineTo(goalLeft, top);
  ctx.moveTo(goalRight, top); ctx.lineTo(right, top);
  ctx.moveTo(left, bottom); ctx.lineTo(goalLeft, bottom);
  ctx.moveTo(goalRight, bottom); ctx.lineTo(right, bottom);
  ctx.moveTo(left, top); ctx.lineTo(left, bottom);
  ctx.moveTo(right, top); ctx.lineTo(right, bottom);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(left, WORLD.height / 2);
  ctx.lineTo(right, WORLD.height / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(WORLD.width / 2, WORLD.height / 2, 91, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeRect(WORLD.width / 2 - 150, top, 300, 130);
  ctx.strokeRect(WORLD.width / 2 - 150, bottom - 130, 300, 130);
  ctx.strokeRect(WORLD.width / 2 - 76, top, 152, 57);
  ctx.strokeRect(WORLD.width / 2 - 76, bottom - 57, 152, 57);

  // Cyan upper goal frame and coral lower goal frame.
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#16c4df';
  ctx.strokeRect(goalLeft, 4, WORLD.goalWidth, top - 4);
  ctx.strokeStyle = '#f2696b';
  ctx.strokeRect(goalLeft, bottom, WORLD.goalWidth, WORLD.height - bottom - 4);

  ctx.lineCap = 'round';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(WORLD.width / 2, WORLD.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx: CanvasRenderingContext2D, x: number, y: number, team: Team, radius: number, rotation: number, impactPulse: number) {
  const main = team === 'blue' ? '#20c8e2' : '#ff626b';
  const light = team === 'blue' ? '#8af2ff' : '#ffb0a6';
  const dark = team === 'blue' ? '#087f9b' : '#a72e45';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  const impactScale = 1 + impactPulse * 0.11;
  ctx.scale(impactScale, impactScale);
  ctx.beginPath();
  ctx.ellipse(1, 5, radius + 2, radius * 0.88, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(22, 42, 31, 0.27)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#17251f';
  ctx.fill();
  const face = ctx.createRadialGradient(-radius * 0.34, -radius * 0.42, 2, 0, 0, radius * 0.95);
  face.addColorStop(0, light);
  face.addColorStop(0.43, main);
  face.addColorStop(1, dark);
  ctx.beginPath();
  ctx.arc(0, 0, radius - 4, 0, Math.PI * 2);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, radius - 5.5, 0, Math.PI * 2);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-radius * 0.18, -radius * 0.42, radius * 0.42, radius * 0.16, -0.28, Math.PI, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.46)';
  ctx.fill();
  ctx.fillStyle = '#fffdf1';
  ctx.font = 'bold 22px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = 2;
  ctx.fillText('★', 0, 1);
  ctx.restore();
}

function drawBall(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, rotation: number, impactPulse: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  const impactScale = 1 + impactPulse * 0.16;
  ctx.scale(impactScale, impactScale);
  ctx.beginPath();
  ctx.ellipse(1, 3, radius + 1.8, radius * 0.9, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(22,42,31,0.28)';
  ctx.fill();
  const ballFace = ctx.createRadialGradient(-radius * 0.35, -radius * 0.45, 1, 0, 0, radius * 1.2);
  ballFace.addColorStop(0, '#ffffff');
  ballFace.addColorStop(1, '#d9e1dc');
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = ballFace;
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#17251f';
  ctx.stroke();
  const pentagon = (px: number, py: number, size: number, rotation: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const angle = rotation + (i * Math.PI * 2) / 5 - Math.PI / 2;
      const vx = px + Math.cos(angle) * size;
      const vy = py + Math.sin(angle) * size;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fillStyle = '#1c2420';
    ctx.fill();
  };
  pentagon(0, 0, radius * 0.34, 0);
  pentagon(-radius * 0.58, -radius * 0.2, radius * 0.2, 0.28);
  pentagon(radius * 0.58, -radius * 0.2, radius * 0.2, -0.28);
  pentagon(-radius * 0.36, radius * 0.59, radius * 0.19, 0.22);
  pentagon(radius * 0.36, radius * 0.59, radius * 0.19, -0.22);
  ctx.restore();
}

function drawAim(ctx: CanvasRenderingContext2D, world: PoolWorld, drag: DragState) {
  const player = world.players[drag.playerIndex];
  if (!player) return;
  const pullX = drag.startX - drag.currentX;
  const pullY = drag.startY - drag.currentY;
  const length = Math.hypot(pullX, pullY);
  if (length < 2) return;
  const dx = pullX / length;
  const dy = pullY / length;
  const power = clamp(length / PHYSICS.maximumDrag, 0, 1);
  const x = player.body.position.x;
  const y = player.body.position.y;
  const guideLength = 94 + power * 118;
  const tipX = x + dx * guideLength;
  const tipY = y + dy * guideLength;

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, PHYSICS.playerRadius + 8, 0, Math.PI * 2);
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#fff9d8';
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + dx * 27, y + dy * 27);
  ctx.lineTo(tipX - dx * 13, tipY - dy * 13);
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#17251f';
  ctx.stroke();

  const shaft = ctx.createLinearGradient(x, y, tipX, tipY);
  shaft.addColorStop(0, '#fff8e8');
  shaft.addColorStop(0.55, '#fff06d');
  shaft.addColorStop(1, '#ffb34e');
  ctx.beginPath();
  ctx.moveTo(x + dx * 27, y + dy * 27);
  ctx.lineTo(tipX - dx * 13, tipY - dy * 13);
  ctx.lineWidth = 5;
  ctx.strokeStyle = shaft;
  ctx.stroke();

  for (let dot = 1; dot <= 5; dot += 1) {
    const distance = guideLength + dot * 13;
    ctx.beginPath();
    ctx.arc(x + dx * distance, y + dy * distance, Math.max(1.6, 3.4 - dot * 0.35), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,249,216,' + (0.9 - dot * 0.12) + ')';
    ctx.fill();
  }

  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-10, -13);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-10, 13);
  ctx.closePath();
  ctx.fillStyle = '#17251f';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fillStyle = '#fff06d';
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(tipX + dx * 20, tipY + dy * 20, 7, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fff8e8';
  ctx.stroke();

  const labelY = y - PHYSICS.playerRadius - 20;
  ctx.fillStyle = '#17251f';
  ctx.beginPath();
  ctx.moveTo(x - 23, labelY - 10);
  ctx.arcTo(x + 31, labelY - 10, x + 31, labelY + 10, 8);
  ctx.arcTo(x + 31, labelY + 10, x - 31, labelY + 10, 8);
  ctx.arcTo(x - 31, labelY + 10, x - 31, labelY - 10, 8);
  ctx.arcTo(x - 31, labelY - 10, x + 31, labelY - 10, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff8e8';
  ctx.font = '900 10px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(Math.round(power * 100) + '% POWER', x, labelY);
  ctx.restore();
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const matchRef = useRef<HTMLElement | null>(null);
  const worldRef = useRef<PoolWorld | null>(null);
  const animationRef = useRef(0);
  const dragRef = useRef<DragState | null>(null);
  const phaseRef = useRef<GamePhase>('aim');
  const turnRef = useRef<Team>('blue');
  const scoreRef = useRef({ blue: 0, red: 0 });
  const botDelayRef = useRef(0);
  const goalWaitRef = useRef(0);
  const kickoffFramesRef = useRef(0);
  const kickoffRevealRef = useRef(false);
  const nextStarterRef = useRef<Team>('blue');

  const [screen, setScreen] = useState<Screen>('menu');
  const [turn, setTurn] = useState<Team>('blue');
  const [phase, setPhase] = useState<GamePhase>('aim');
  const [score, setScore] = useState({ blue: 0, red: 0 });
  const [winner, setWinner] = useState<Team | null>(null);
  const [power, setPower] = useState(0);
  const [goalMessage, setGoalMessage] = useState('');
  const [kickoffRevealed, setKickoffRevealed] = useState(false);
  const [scoreAnimation, setScoreAnimation] = useState(0);
  const [paused, setPaused] = useState(false);
  const [difficulty, setDifficulty] = useState<'easy' | 'normal' | 'hard'>('normal');
  const [rotated, setRotated] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(Boolean(document.fullscreenElement && document.fullscreenElement === matchRef.current));
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  const toggleFullscreen = async () => {
    const element = matchRef.current;
    if (!element) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (element.requestFullscreen) await element.requestFullscreen();
    } catch (error) {
      console.error('PoolBall could not change fullscreen mode:', error);
    }
  };

  const changePhase = (next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const startMatch = () => {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    worldRef.current = createPoolWorld();
    dragRef.current = null;

    // Random pre-match starter selector, matching the reference game's reveal.
    const starter: Team = Math.random() < 0.5 ? 'blue' : 'red';
    turnRef.current = starter;
    nextStarterRef.current = starter;
    scoreRef.current = { blue: 0, red: 0 };
    botDelayRef.current = 0;
    goalWaitRef.current = 0;
    kickoffFramesRef.current = 156;
    kickoffRevealRef.current = false;
    phaseRef.current = 'chooser';

    setTurn(starter);
    setPhase('chooser');
    setKickoffRevealed(false);
    setScore({ blue: 0, red: 0 });
    setWinner(null);
    setPower(0);
    setGoalMessage('');
    setPaused(false);
    setScreen('game');
  };

  useEffect(() => {
    if (screen !== 'game' || paused) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    const world = worldRef.current;
    if (!canvas || !context || !world) return;

    let previousTime = performance.now();
    let accumulator = 0;

    const render = () => {
      const interpolation = clamp(accumulator / PHYSICS.fixedStepMs, 0, 1);
      const interpolateBody = (body: { position: { x: number; y: number }; velocity: { x: number; y: number }; positionPrev?: { x: number; y: number } }) => {
        const previous = body.positionPrev ?? {
          x: body.position.x - body.velocity.x,
          y: body.position.y - body.velocity.y,
        };
        return {
          x: previous.x + (body.position.x - previous.x) * interpolation,
          y: previous.y + (body.position.y - previous.y) * interpolation,
        };
      };
      drawPitch(context);
      for (let i = 0; i < world.players.length; i += 1) {
        const player = world.players[i];
        if (dragRef.current?.playerIndex === i) {
          const { x, y } = player.body.position;
          context.beginPath();
          context.arc(x, y, PHYSICS.playerRadius + 9, 0, Math.PI * 2);
          context.strokeStyle = 'rgba(255,255,255,0.75)';
          context.lineWidth = 2;
          context.stroke();
        }
        const playerPosition = interpolateBody(player.body);
        const playerSpin = player.previousVisualAngle + (player.visualAngle - player.previousVisualAngle) * interpolation;
        drawPlayer(context, playerPosition.x, playerPosition.y, player.team, PHYSICS.playerRadius, playerSpin, player.impactPulse);
      }
      const ballPosition = interpolateBody(world.ball);
      const ballSpin = world.previousBallVisualAngle + (world.ballVisualAngle - world.previousBallVisualAngle) * interpolation;
      drawBall(context, ballPosition.x, ballPosition.y, PHYSICS.ballRadius, ballSpin, world.ballImpactPulse);
      if (dragRef.current) drawAim(context, world, dragRef.current);
    };

    const frame = (now: number) => {
      accumulator += Math.min(100, now - previousTime);
      previousTime = now;
      let steps = 0;

      while (accumulator >= PHYSICS.fixedStepMs && steps < 8) {
        const currentPhase = phaseRef.current;

        if (currentPhase === 'chooser') {
          kickoffFramesRef.current -= 1;
          if (kickoffFramesRef.current <= 48 && !kickoffRevealRef.current) {
            kickoffRevealRef.current = true;
            setKickoffRevealed(true);
          }
          if (kickoffFramesRef.current <= 0) {
            if (turnRef.current === 'blue') {
              changePhase('aim');
            } else {
              botDelayRef.current = 26;
              changePhase('bot-thinking');
            }
          }
        } else if (currentPhase === 'moving') {
          stepPoolWorld(world, PHYSICS.fixedStepMs);
          const scorer = getGoalScorer(world);

          if (scorer) {
            const nextScore = { ...scoreRef.current, [scorer]: scoreRef.current[scorer] + 1 };
            scoreRef.current = nextScore;
            setScore(nextScore);
            setScoreAnimation((key) => key + 1);
            dragRef.current = null;
            setPower(0);

            if (nextScore[scorer] >= 3) {
              setGoalMessage((scorer === 'blue' ? 'BLUE' : 'RED') + ' SCORES!');
              setWinner(scorer);
              changePhase('finished');
              setScreen('over');
            } else {
              const nextStarter: Team = scorer === 'blue' ? 'red' : 'blue';
              nextStarterRef.current = nextStarter;
              setGoalMessage(
                (scorer === 'blue' ? 'BLUE' : 'RED') + ' SCORES! ' +
                (nextStarter === 'blue' ? 'BLUE' : 'RED') + ' STARTS NEXT!'
              );
              goalWaitRef.current = 92;
              changePhase('goal');
            }
          } else if (isPoolWorldSettled(world)) {
            if (turnRef.current === 'blue') {
              releaseGoalPucks(world);
              turnRef.current = 'red';
              setTurn('red');
              botDelayRef.current = 28;
              changePhase('bot-thinking');
            } else {
              releaseGoalPucks(world);
              turnRef.current = 'blue';
              setTurn('blue');
              changePhase('aim');
            }
          }
        } else if (currentPhase === 'bot-thinking') {
          botDelayRef.current -= 1;
          if (botDelayRef.current <= 0) {
            const shot = createBotShot(world);
            const difficultyScale = difficulty === 'easy' ? 0.72 : difficulty === 'hard' ? 1.12 : 1;
            launchPlayerInDirection(shot.player.body, shot.dx, shot.dy, shot.speed * difficultyScale);
            world.quietFrames = 0;
            changePhase('moving');
          }
        } else if (currentPhase === 'goal') {
          goalWaitRef.current -= 1;
          if (goalWaitRef.current <= 0) {
            resetBallForKickoff(world);
            releaseGoalPucks(world);
            setGoalMessage('');
            const starter = nextStarterRef.current;
            turnRef.current = starter;
            setTurn(starter);
            if (starter === 'blue') {
              changePhase('aim');
            } else {
              botDelayRef.current = 26;
              changePhase('bot-thinking');
            }
          }
        }

        accumulator -= PHYSICS.fixedStepMs;
        steps += 1;
      }

      render();
      animationRef.current = requestAnimationFrame(frame);
    };

    animationRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animationRef.current);
  }, [screen, paused, difficulty]);

  const getPoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rotated) {
      return {
        x: ((event.clientY - rect.top) / rect.height) * WORLD.width,
        y: (1 - (event.clientX - rect.left) / rect.width) * WORLD.height,
      };
    }
    return {
      x: ((event.clientX - rect.left) / rect.width) * WORLD.width,
      y: ((event.clientY - rect.top) / rect.height) * WORLD.height,
    };
  };

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'aim' || turnRef.current !== 'blue') return;
    const world = worldRef.current;
    if (!world) return;
    const point = getPoint(event);
    const playerIndex = world.players.findIndex((player) => {
      if (player.team !== 'blue') return false;
      const distance = Math.hypot(player.body.position.x - point.x, player.body.position.y - point.y);
      return distance <= PHYSICS.playerRadius + 12;
    });
    if (playerIndex === -1) return;

    dragRef.current = {
      playerIndex,
      startX: point.x,
      startY: point.y,
      currentX: point.x,
      currentY: point.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const point = getPoint(event);
    dragRef.current.currentX = point.x;
    dragRef.current.currentY = point.y;
    const pullLength = Math.hypot(point.x - dragRef.current.startX, point.y - dragRef.current.startY);
    setPower(Math.round(clamp(pullLength / PHYSICS.maximumDrag, 0, 1) * 100));
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    const world = worldRef.current;
    if (!drag || !world || phaseRef.current !== 'aim') {
      dragRef.current = null;
      setPower(0);
      return;
    }

    const pullX = drag.startX - drag.currentX;
    const pullY = drag.startY - drag.currentY;
    const strength = shootPlayer(world.players[drag.playerIndex].body, pullX, pullY);
    dragRef.current = null;
    setPower(0);

    if (strength > 0) {
      world.quietFrames = 0;
      changePhase('moving');
    }
  };

  const returnToMenu = () => {
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    worldRef.current = null;
    dragRef.current = null;
    setRotated(false);
    if (document.fullscreenElement) void document.exitFullscreen();
    setPaused(false);
    setScreen('menu');
  };

  const phaseLabel =
    phase === 'chooser' ? 'THE STARTER IS BEING CHOSEN' :
    phase === 'aim' ? 'YOUR TURN · DRAG BACK TO SHOOT' :
    phase === 'moving' ? (turn === 'blue' ? 'YOUR SHOT' : 'BOT SHOT') :
    phase === 'bot-thinking' ? 'OPPONENT IS AIMING' :
    phase === 'goal' ? 'GOAL!' : 'FULL TIME';

  return (
    <main className="app-shell">
      {screen === 'menu' && (
        <section className="home-layout">
          <div className="home-hero">
            <div className="hero-sunburst" />
            <div className="hero-topline">
              <span className="arcade-pill"><span className="arcade-dot" /> ARCADE SPORTS</span>
              <span className="hero-ball-stamp">⚽</span>
            </div>
            <p className="hero-kicker">THE LITTLE GAME WITH BIG GOALS</p>
            <h1>POOL<span>BALL</span></h1>
            <p className="hero-copy">Flick your team. Find the angle. Score big!</p>
            <div className="hero-tokens" aria-hidden="true">
              <div className="hero-token hero-token-blue">★</div>
              <div className="hero-football">⚽</div>
              <div className="hero-token hero-token-red">★</div>
            </div>
          </div>

          <div className="home-card">
            <div className="card-heading-row">
              <div>
                <span className="mini-kicker">READY, PLAYER?</span>
                <h2>Pick your challenge</h2>
              </div>
              <div className="whistle-sticker">GO!</div>
            </div>

            <div className="difficulty-grid" aria-label="Bot difficulty">
              <button
                className={`difficulty-option easy ${difficulty === 'easy' ? 'selected' : ''}`}
                onClick={() => setDifficulty('easy')}
                aria-pressed={difficulty === 'easy'}
              >
                <span className="difficulty-face">🙂</span>
                <strong>Easy</strong>
                <small>Warm up</small>
              </button>
              <button
                className={`difficulty-option normal ${difficulty === 'normal' ? 'selected' : ''}`}
                onClick={() => setDifficulty('normal')}
                aria-pressed={difficulty === 'normal'}
              >
                <span className="difficulty-face">😎</span>
                <strong>Medium</strong>
                <small>Good match</small>
              </button>
              <button
                className={`difficulty-option hard ${difficulty === 'hard' ? 'selected' : ''}`}
                onClick={() => setDifficulty('hard')}
                aria-pressed={difficulty === 'hard'}
              >
                <span className="difficulty-face">😈</span>
                <strong>Hard</strong>
                <small>Bring it on</small>
              </button>
            </div>

            <button className="play-button" onClick={startMatch}>
              <span className="play-icon">▶</span>
              <span>PLAY VS BOT</span>
              <span className="play-arrow">→</span>
            </button>

            <div className="online-teaser">
              <span className="online-lock">✦</span>
              <span><strong>ONLINE MULTIPLAYER</strong><small>Coming soon</small></span>
              <span className="soon-tag">SOON</span>
            </div>
          </div>
          <p className="home-footnote">PULL BACK <b>•</b> LET GO <b>•</b> HAVE FUN</p>
        </section>
      )}

      {(screen === 'game' || screen === 'over') && (
        <section ref={matchRef} className={'match-layout ' + (rotated ? 'match-layout-rotated' : '')}>
          <header className="match-topbar">
            <button className="round-button back-button" onClick={returnToMenu} aria-label="Back to menu">←</button>
            <div className="match-title">
              <span>POOLBALL ARENA</span>
              <strong>QUICK MATCH</strong>
            </div>
            <div className="match-actions">
              <button
                className={'round-button rotate-button ' + (rotated ? 'is-active' : '')}
                onClick={() => setRotated((value) => !value)}
                aria-label={rotated ? 'Return field to portrait' : 'Rotate field to landscape'}
                title={rotated ? 'Portrait field' : 'Rotate field'}
              ><span className="rotate-glyph">⟳</span><span className="rotate-word">ROTATE</span></button>
              <button
                className="round-button fullscreen-button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              >{isFullscreen ? '×' : '⛶'}</button>
              <button className="round-button pause-button" onClick={() => setPaused(true)} aria-label="Pause game">Ⅱ</button>
            </div>
          </header>

          <div className="score-card" key={scoreAnimation}>
            <div className="score-team blue-team">
              <span className="team-badge">★</span>
              <span className="team-name">YOU</span>
              <strong>{score.blue}</strong>
            </div>
            <div className="versus-badge">VS</div>
            <div className="score-team red-team">
              <strong>{score.red}</strong>
              <span className="team-name">BOT</span>
              <span className="team-badge">★</span>
            </div>
          </div>

          <div className={`turn-banner ${turn === 'blue' ? 'turn-blue' : 'turn-red'}`}>
            <span className="turn-pulse" />
            <strong>{phaseLabel}</strong>
            {power > 0 && <span className="power-chip">{power}% POWER</span>}
          </div>

          <div className="pitch-frame">
            <div className="pitch-inner">
              <canvas
                ref={canvasRef}
                width={WORLD.width}
                height={WORLD.height}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              />
            </div>
          </div>

          <div className="game-hint">
            <span className="hint-hand">☝</span>
            <span>{phase === 'aim' ? 'PULL A BLUE PLAYER BACK TO SHOOT' : 'WATCH THE ACTION!'}</span>
            <span className="hint-ball">⚽</span>
          </div>

          {goalMessage && phase === 'goal' && <div className="goal-toast">{goalMessage} 🎉</div>}
        </section>
      )}

      {phase === 'chooser' && (
        <div className="kickoff-overlay">
          <div className="kickoff-card">
            <span className="kickoff-kicker">NEW MATCH</span>
            <h2>{kickoffRevealed ? (turn === 'blue' ? 'BLUE STARTS!' : 'RED STARTS!') : 'WHO STARTS?'}</h2>
            <div className={'kickoff-orbs ' + (kickoffRevealed ? 'revealed' : '')}>
              <div className={'kickoff-orb kickoff-blue ' + (kickoffRevealed && turn === 'blue' ? 'chosen' : '')}>
                <span>★</span><small>BLUE</small>
              </div>
              <div className="kickoff-vs">VS</div>
              <div className={'kickoff-orb kickoff-red ' + (kickoffRevealed && turn === 'red' ? 'chosen' : '')}>
                <span>★</span><small>RED</small>
              </div>
            </div>
            <p>{kickoffRevealed ? 'FIRST SHOT WINS THE MOMENTUM!' : 'RANDOM STARTER SELECTOR'}</p>
          </div>
        </div>
      )}

      {paused && (
        <div className="modal-backdrop">
          <div className="game-modal">
            <div className="modal-sticker">⏸</div>
            <span className="mini-kicker">TAKE A BREATHER</span>
            <h2>Game paused!</h2>
            <button className="play-button modal-play" onClick={() => setPaused(false)}>▶ &nbsp; RESUME</button>
            <button className="modal-secondary" onClick={startMatch}>↻ &nbsp; RESTART MATCH</button>
            <button className="modal-link" onClick={returnToMenu}>BACK TO HOME</button>
          </div>
        </div>
      )}

      {screen === 'over' && winner && (
        <div className="modal-backdrop">
          <div className="game-modal">
            <div className="modal-sticker trophy-sticker">🏆</div>
            <span className="mini-kicker">FULL TIME</span>
            <h2>{winner === 'blue' ? 'You smashed it!' : 'Bot takes the win!'}</h2>
            <div className="final-score-card">
              <span>YOU</span><strong>{score.blue} - {score.red}</strong><span>BOT</span>
            </div>
            <button className="play-button modal-play" onClick={startMatch}>↻ &nbsp; PLAY AGAIN</button>
            <button className="modal-link" onClick={returnToMenu}>BACK TO HOME</button>
          </div>
        </div>
      )}
    </main>
  );

}
