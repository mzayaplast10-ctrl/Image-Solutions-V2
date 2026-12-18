import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_DECISION_GROUPS,
  ALL_PROPOSED_AI_TOOLS,
  verifyAiGovernanceCompliance,
} from '../src/registry/aiDecisions.ts';

describe('Stage I-9 AI Image Technical & Commercial Governance', () => {
  it('documents all 12 proposed AI tools cleanly across decision groups with 8 mandatory criteria', () => {
    assert.equal(ALL_PROPOSED_AI_TOOLS.length, 12);
    const audit = verifyAiGovernanceCompliance();
    assert.equal(audit.ok, true, `Governance issues found: ${audit.issues.join('; ')}`);
    assert.equal(audit.totalProposedTools, 12);
    assert.equal(audit.totalGroups, 5);
  });

  it('rejects non-commercial trap models explicitly and never markets paid APIs as free unlimited', () => {
    for (const group of AI_DECISION_GROUPS) {
      assert.equal(group.isFreeUnlimited, false);
      assert.equal(group.licenseApprovedForCommercialUse, true);
    }

    const rejectedModelNames = AI_DECISION_GROUPS.flatMap((g) => g.rejectedNonCommercialModels.map((r) => r.model));
    assert.ok(rejectedModelNames.some((m) => m.includes('CodeFormer')), 'Should document CodeFormer NC rejection');
    assert.ok(rejectedModelNames.some((m) => m.includes('RMBG-1.4')), 'Should document RMBG-1.4 CC-BY-NC rejection');
  });
});
