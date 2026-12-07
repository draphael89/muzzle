// Everything that lives on the GPU and dies with the context: programs, targets, instance buffers, and one draw function per pass.
import { program, texture, target, instances, fullscreen } from './gl.js';
import { rampTable, noiseTable } from './pack.js';
import { FULL_VS } from './shaders/common.js';
import * as G from './shaders/gbuffer.js';
import { LIGHT_VS, LIGHT_FS, KEY_FS, MAX_CASTERS } from './shaders/light.js';
import * as PO from './shaders/post.js';
import { MF } from './moods.js';

export const MAX = { sprites: 2048, ghost: 128, blobs: 512, particles: 4096, lights: 96, casters: MAX_CASTERS };

/** CPU arrays shared by every context (instance data survives a context loss) */
export const cpuArrays = () => ({ spr: new Float32Array(MAX.sprites * 16), ghost: new Float32Array(MAX.ghost * 16), blob: new Float32Array(MAX.blobs * 4), part: new Float32Array(MAX.particles * 8), light: new Float32Array(MAX.lights * 12), c0: new Float32Array(MAX_CASTERS * 4), c1: new Float32Array(MAX_CASTERS * 4), c2: new Float32Array(MAX_CASTERS * 4) });

export function buildGpu(gl, A) {
  const quad = fullscreen(gl), P = {
    floor: program(gl, 'floor', FULL_VS, G.FLOOR_FS), ground: program(gl, 'ground', FULL_VS, G.GROUND_FS),
    sprite: program(gl, 'sprite', G.SPRITE_VS, G.SPRITE_FS), ghost: program(gl, 'ghost', G.SPRITE_VS, G.GHOST_FS), blob: program(gl, 'blob', G.BLOB_VS, G.BLOB_FS), part: program(gl, 'particle', G.PARTICLE_VS, G.PARTICLE_FS),
    light: program(gl, 'light', LIGHT_VS, LIGHT_FS), key: program(gl, 'key', FULL_VS, KEY_FS),
    extract: program(gl, 'bloom.extract', FULL_VS, PO.EXTRACT_FS), down: program(gl, 'bloom.down', FULL_VS, PO.DOWN_FS), up: program(gl, 'bloom.up', FULL_VS, PO.UP_FS),
    resolve: program(gl, 'resolve', FULL_VS, PO.RESOLVE_FS), present: program(gl, 'present', FULL_VS, PO.PRESENT_FS), atlas: program(gl, 'atlas', FULL_VS, PO.ATLAS_FS),
  };
  const I = { spr: instances(gl, 4, MAX.sprites, A.spr), ghost: instances(gl, 4, MAX.ghost, A.ghost), blob: instances(gl, 1, MAX.blobs, A.blob), part: instances(gl, 2, MAX.particles, A.part), light: instances(gl, 3, MAX.lights, A.light) };
  const ramp = texture(gl, 'RGBA8', 8, 64, rampTable()), noise = texture(gl, 'R8', 128, 128, noiseTable(), 'LINEAR', 'REPEAT');
  const blank = texture(gl, 'RGBA8', 1, 1, new Uint8Array(4)); let T = null, vw = 0, vh = 0;

  /** (re)make the size-dependent targets */
  function resize(w, h) {
    if (T && w === vw && h === vh) return; if (T) for (const t of T.all) t.free(); vw = w; vh = h; const all = [], tex = (f, W = w, H = h, fl) => { const t = texture(gl, f, W, H, null, fl); all.push(t); return t; }, fb = (...a) => { const t = target(gl, ...a); all.push(t); return t; };
    const g0 = tex('RGBA8'), g1 = tex('RGBA8'), light = tex('RGBA16F'), sun = tex('RGBA8'), fin = tex('RGBA8'), ghost = tex('RGBA8');
    const mips = [2, 4, 8].map((k) => { const t = tex('RGBA16F', Math.ceil((w + 8) / 8) * (8 / k), Math.ceil((h + 8) / 8) * (8 / k), 'LINEAR'); return { t, fbo: fb([t]), px: 1 / t.w, py: 1 / t.h, pxy: new Float32Array([1 / t.w, 1 / t.h]) }; });
    T = { all, g0, g1, light, sun, fin, ghost, mips, gbuf: fb([g0, g1]), only1: fb([g0, g1], [false, true]), only0: fb([g0, g1], [true, false]), fLight: fb([light]), fSun: fb([sun]), fFin: fb([fin]), fGhost: fb([ghost]), read: null };
  }
  const clear = () => { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
  const lit = (p, room, F, at, A, casters, L) => p.tex('uG0', T.g0).tex('uG1', T.g1).tex('uOccFine', room.fine).tex('uOccCoarse', room.coarse).tex('uA0', at.tex0).i2('uCam', F.ox, F.oy).v4s('uCast0', A.c0).v4s('uCast1', A.c1).v4s('uCast2', A.c2).i1('uCasters', casters).m1('uRim', L.v, L.i.rim).m1('uSoft', L.v, L.i.soft);
  const spriteUniforms = (p, at, F) => p.tex('uA0', at.tex0).tex('uA1', at.tex1).tex('uNoise', noise).f2('uView', vw, vh).i2('uCam', F.ox, F.oy).f1('uWT', F.wt).f1('uWind', F.wind);

  return {
    P, I, ramp, noise, blank, quad, resize, get T() { return T; }, get vw() { return vw; }, get vh() { return vh; },
    floor(room, F, grid) {
      const a = room.alt; T.gbuf.bind();
      P.floor.use().tex('uF0', room.f0).tex('uF1', room.f1).tex('uC0', a.cut[0]).tex('uC1', a.cut[1]).tex('uX0', a.ash[0]).tex('uX1', a.ash[1]).tex('uB0', a.bloom[0]).tex('uB1', a.bloom[1]).tex('uState', grid || blank).tex('uNoise', noise)
        .i1('uGridOn', grid ? 1 : 0).i1('uFire', F.fire).f4('uRing', F.ringX, F.ringY, F.ringR, F.ringOn).i2('uCam', F.ox, F.oy).i2('uSize', room.w, room.h).i2('uBleed', room.w >= F.iw ? F.bleed : 0, room.h >= F.ih ? F.bleed : 0).f1('uT', F.t).f1('uWT', F.wt).f1('uWind', F.wind); quad(); F.draws++;
    },
    ground(ov, room, F) { T.only0.bind(); P.ground.use().tex('uR', ov.r).tex('uS', ov.s).tex('uE', ov.e).tex('uF1', room.f1).i2('uOff', ov.ox, ov.oy).i2('uCam', F.ox, F.oy).i2('uSize', room.w, room.h); quad(); F.draws++; },
    sprites(room, F, at, nBlob, nSpr, nPart) {
      if (nBlob) { T.only1.bind(); gl.colorMask(false, false, false, true); P.blob.use().f2('uView', vw, vh); I.blob.upload(nBlob); I.blob.draw(nBlob); gl.colorMask(true, true, true, true); F.draws++; }
      T.gbuf.bind(); spriteUniforms(P.sprite.use(), at, F);
      if (nSpr) { I.spr.upload(nSpr); I.spr.draw(nSpr); F.draws++; }
      if (nPart) { P.part.use().f2('uView', vw, vh); I.part.upload(nPart); I.part.draw(nPart); F.draws++; }
    },
    ghost(F, at, n) { T.fGhost.bind(); clear(); if (!n) return; spriteUniforms(P.ghost.use(), at, F).tex('uG0', T.g0); I.ghost.upload(n); I.ghost.draw(n); F.draws++; },
    sun(room, F, at, A, casters, L, M, D) {
      T.fSun.bind(); lit(P.key.use(), room, F, at, A, casters, L).v3('uDir', M, MF.shadowDir).mm('uKeyShadow', M, MF.keyShadow, L.v, L.i.shadows).i1('uKeyBits', casters ? 0xffffff : 0)
        .tex('uDMask', room.dmask).tex('uDCov', room.dcov).i1('uDappleOn', room.hasDapple && L.dapple > 0 ? 1 : 0).mm('uDapple', M, MF.dapple, L.v, L.i.dapple).f1('uDMean', room.dappleMean).i4('uDOff', D[0], D[1], D[2], D[3]); quad(); F.draws++;
    },
    lights(room, F, at, A, n, casters, L) {
      T.fLight.bind(); clear(); if (!n) return; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      lit(P.light.use(), room, F, at, A, casters, L).f2('uView', vw, vh).m1('uWrap', L.v, L.i.wrap).m1('uWallWrap', L.v, L.i.wallWrap).m1('uFall', L.v, L.i.fall).m1('uFlat', L.v, L.i.flat).m1('uCore', L.v, L.i.core); I.light.upload(n); I.light.draw(n); F.draws++;
      gl.disable(gl.BLEND);
    },
    bloom(F, fx) {
      const m = T.mips; m[0].fbo.bind(); P.extract.use().tex('uG0', T.g0).tex('uG1', T.g1).tex('uRamp', ramp).i2('uPar', F.par, F.parY).i1('uFxOn', fx ? 1 : 0);
      P.extract.tex('uFxR', fx ? fx.r : blank).tex('uFxS', fx ? fx.s : blank).tex('uFxE', fx ? fx.e : blank).i2('uFxOff', fx ? fx.ox : 0, fx ? fx.oy : 0); quad();
      P.down.use(); for (let i = 1; i < 3; i++) { m[i].fbo.bind(); P.down.tex('uSrc', m[i - 1].t).fv('uPx', m[i].pxy, 0, 2); quad(); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); P.up.use().f1('uK', 1.1);
      for (let i = 1; i >= 0; i--) { m[i].fbo.bind(); P.up.tex('uSrc', m[i + 1].t).fv('uPx', m[i].pxy, 0, 2).fv('uTexel', m[i + 1].pxy, 0, 2); quad(); }
      gl.disable(gl.BLEND); F.draws += 5;
    },
    resolve(room, F, fx, L, M, post, debug) {
      const p = P.resolve.use(); T.fFin.bind();
      p.tex('uG0', T.g0).tex('uG1', T.g1).tex('uRamp', ramp).tex('uLight', T.light).tex('uSun', T.sun).tex('uBloom', T.mips[0].t).tex('uNoise', noise).tex('uGhost', T.ghost).tex('uOcc', room.fine)
        .tex('uFxR', fx ? fx.r : blank).tex('uFxS', fx ? fx.s : blank).tex('uFxE', fx ? fx.e : blank).i1('uFxOn', fx ? 1 : 0).i2('uFxOff', fx ? fx.ox : 0, fx ? fx.oy : 0)
        .i1('uDebug', debug).i2('uCam', F.ox, F.oy).i2('uPar', F.par, F.parY).f2('uView', vw, vh).f1('uT', F.t)
        .v3('uAmbUp', M, MF.ambientUp).v3('uAmbSide', M, MF.ambientSide).v3('uDir', M, MF.keyDir).v3('uKeyCol', M, MF.key).v3('uHaze', M, MF.haze).v3('uLift', M, MF.lift).v3('uGain', M, MF.gain).v3('uVoid', M, MF.void)
        .m1('uHazeAmt', M, MF.hazeAmount).mm('uBloomK', M, MF.bloom, L.v, L.i.bloom).m1('uVignette', M, MF.vignette).m1('uSat', M, MF.saturation)
        .m1('uWash', L.v, L.i.wash).m1('uAdapt', L.v, L.i.adapt).m1('uHeroFill', L.v, L.i.heroFill).m1('uActorFill', L.v, L.i.actorFill).m1('uExposure', L.v, L.i.exposure).m1('uKnee', L.v, L.i.knee).m1('uSkirt', L.v, L.i.skirt).m1('uCream', L.v, L.i.cream).m1('uAmber', L.v, L.i.amber)
        .m1('uKey', L.v, L.i.key).m1('uKeyFoe', L.v, L.i.keyFoe).m1('uSunWrap', L.v, L.i.sunWrap).m1('uFaceSun', L.v, L.i.faceSun).fv('uPost0', post, 0, 4); quad(); F.draws++;
    },
    /** to the canvas, or to a 1x target when grabbing */
    present(F, ui, M, dev, grab) {
      if (grab) { if (!T.read || T.read.w !== F.iw || T.read.h !== F.ih) { const t = texture(gl, 'RGBA8', F.iw, F.ih); T.read = { w: F.iw, h: F.ih, fbo: target(gl, [t]) }; T.all.push(t, T.read.fbo); } T.read.fbo.bind(); }
      else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, dev.w, dev.h); }
      P.present.use().tex('uSrc', T.fin).tex('uRamp', ramp).tex('uUiR', ui ? ui.r : blank).tex('uUiS', ui ? ui.s : blank).i1('uUiOn', ui ? 1 : 0).i2('uUiOff', ui ? ui.ox - 2 : 0, ui ? ui.oy - 2 : 0)
        .i1('uScale', grab ? 1 : dev.scale).i2('uOrg', grab ? 0 : dev.x, grab ? 0 : dev.y).i2('uShift', grab ? 0 : F.sx, grab ? 0 : F.sy).i2('uInner', F.iw, F.ih).i2('uDev', grab ? F.iw : dev.w, grab ? F.ih : dev.h).i1('uFlip', grab ? 0 : 1).v3('uBars', M, MF.void); quad(); F.draws++;
    },
    atlasView(at, page) { T.fFin.bind(); P.atlas.use().tex('uA0', at.tex0).tex('uRamp', ramp).i1('uPage', page); quad(); },
  };
}
