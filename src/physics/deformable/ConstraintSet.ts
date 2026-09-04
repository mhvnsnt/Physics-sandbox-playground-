export interface XPBDConstraint {
  compliance: number; // inverse stiffness (alpha)
  lambda: number;     // constraint multiplier accumulator
  
  solve(dt: number): void;
}

export class ConstraintSet {
  public constraints: XPBDConstraint[] = [];

  addConstraint(constraint: XPBDConstraint) {
    this.constraints.push(constraint);
  }

  solveAll(dt: number) {
    for (const constraint of this.constraints) {
      constraint.solve(dt);
    }
  }

  resetLambdas() {
    for (const constraint of this.constraints) {
      constraint.lambda = 0;
    }
  }
}
