import { runRegressionGate } from './RegressionGate';
import { runCharacterPipelineVerification } from '../character/runtime/tests/CharacterPipelineVerification';

async function main() {
  console.log('====================================================');
  console.log('PHASE 0 REGRESSION GATE EXECUTION');
  console.log('====================================================');
  const gateResult = await runRegressionGate();
  console.log('----------------------------------------------------');
  console.log(`PHASE 0 TOTAL: ${gateResult.checks.length}`);
  console.log(`PASSED: ${gateResult.checks.filter(c => c.passed).length}`);
  console.log(`FAILED: ${gateResult.checks.filter(c => !c.passed).length}`);
  console.log('====================================================');

  if (!gateResult.passed) {
    console.error('REGRESSION GATE FAILED');
    process.exit(1);
  }

  console.log('\n====================================================');
  console.log('PHASES 1-5 CHARACTER PIPELINE VERIFICATION');
  console.log('====================================================');
  const pipelineResult = runCharacterPipelineVerification();
  console.log('----------------------------------------------------');
  console.log(`PIPELINE TOTAL: ${pipelineResult.tests.length}`);
  console.log(`PASSED: ${pipelineResult.tests.filter(t => t.passed).length}`);
  console.log(`FAILED: ${pipelineResult.tests.filter(t => !t.passed).length}`);
  console.log('====================================================');

  if (!pipelineResult.passed) {
    console.error('CHARACTER PIPELINE VERIFICATION FAILED');
    process.exit(1);
  } else {
    console.log('ALL VERIFICATIONS PASSED SUCCESSFULLY');
    process.exit(0);
  }
}

main();
