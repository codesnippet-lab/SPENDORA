import '../styles/main.css';
import { loadState } from './storage.js';
import { createFinancialOrb } from './orb3d.js';
import {
  initAmbientParallax,
  initBackgroundParticles,
  initMagneticButtons,
  initTiltCards,
} from './effects.js';
import { createUIController, hydrateIcons } from './ui.js';

function bootstrapSpendora() {
  const state = loadState();

  // Initialize Three.js 3D Financial Orb Centerpiece
  const orbContainer = document.getElementById('orb-canvas-container');
  const orbController = createFinancialOrb(orbContainer);

  // Initialize Ambient Background Depth & Micro-Interactions
  initBackgroundParticles();
  initAmbientParallax();
  initTiltCards();
  initMagneticButtons();

  // Initialize Full Interactive UI Controller
  createUIController(state, orbController);
  hydrateIcons(document);

  // Dismiss Initial Futuristic Loader smoothly
  const loader = document.getElementById('app-loader');
  if (loader) {
    requestAnimationFrame(() => {
      setTimeout(() => {
        loader.classList.add('is-done');
        setTimeout(() => loader.remove(), 460);
      }, 360);
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapSpendora);
} else {
  bootstrapSpendora();
}
