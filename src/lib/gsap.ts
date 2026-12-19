import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
gsap.config({ force3D: false });

export const EASE_EDITORIAL = 'power3.out';
export const EASE_EXPO = 'expo.out';
export const EASE_SMOOTH = 'power2.inOut';

let manualReducedMotion = false;

export function setReducedMotionPreference(reduced: boolean) {
  manualReducedMotion = reduced;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem('mark3_reduced_motion', reduced ? '1' : '0');
  }
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  const stored = window.localStorage.getItem('mark3_reduced_motion');
  if (stored === '1') return true;
  if (stored === '0') return false;
  return manualReducedMotion;
}

export { gsap, ScrollTrigger };
