import { ContactManifold } from './ContactManifold';

export class ContinuousContactState {
  public activeManifolds: Map<string, ContactManifold> = new Map();

  updateManifold(manifold: ContactManifold) {
    const key = `${manifold.bodyAId}-${manifold.bodyBId}`;
    if (manifold.points.length > 0) {
      this.activeManifolds.set(key, manifold);
    } else {
      this.activeManifolds.delete(key);
    }
  }

  addManifold(manifold: ContactManifold) {
    this.updateManifold(manifold);
  }

  removeManifold(bodyAId: string, bodyBId: string) {
    const key = `${bodyAId}-${bodyBId}`;
    this.activeManifolds.delete(key);
  }

  clear() {
    this.activeManifolds.clear();
  }
}
