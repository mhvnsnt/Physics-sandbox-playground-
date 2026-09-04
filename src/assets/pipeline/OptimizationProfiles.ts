export type OptimizationProfile = 'master' | 'web' | 'mobile' | 'physics';

export interface OptimizationSettings {
  simplify: boolean;
  simplifyRatio: number;
  simplifyError: number;
  weld: boolean;
  compressTextures: boolean;
  maxTextureSize?: number;
}

export const Profiles: Record<OptimizationProfile, OptimizationSettings> = {
  master: {
    simplify: false,
    simplifyRatio: 1.0,
    simplifyError: 0.001,
    weld: false,
    compressTextures: false,
    maxTextureSize: 4096,
  },
  web: {
    simplify: true,
    simplifyRatio: 0.5,
    simplifyError: 0.01,
    weld: true,
    compressTextures: true,
    maxTextureSize: 2048,
  },
  mobile: {
    simplify: true,
    simplifyRatio: 0.25,
    simplifyError: 0.05,
    weld: true,
    compressTextures: true,
    maxTextureSize: 1024,
  },
  physics: {
    simplify: true,
    simplifyRatio: 0.1,
    simplifyError: 0.1,
    weld: true,
    compressTextures: false,
    maxTextureSize: 512,
  }
};
