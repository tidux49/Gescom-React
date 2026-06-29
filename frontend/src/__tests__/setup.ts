import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock fetch globalement
global.fetch = vi.fn();
