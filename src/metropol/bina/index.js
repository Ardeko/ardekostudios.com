// Apartman sahnesi. Sayfa yalnız bu arayüzü bilir.
import { motorKur } from './motor.js';

const bos = () => {};

export function createBina(canvas, secenek = {}) {
  const { setProgress = bos, setPointer = bos, ring = bos, setActive = bos, resize = bos, dispose = bos } = motorKur(canvas, secenek) || {};
  return { setProgress, setPointer, ring, setActive, resize, dispose };
}
