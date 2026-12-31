import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ANALYSIS_SECTIONS,
  areDependenciesReady,
  deriveSectionStatus,
  FUTURE_ANALYSIS_SECTIONS,
  getDownstreamStages,
  getSectionByRoute,
  WORKFLOW_STAGES,
} from '../constants/analysisSections.js';

describe('analysisSections registry', () => {
  it('registers all 5 active sections and keeps future sections unimplemented', () => {
    assert.deepEqual(
      ANALYSIS_SECTIONS.map((s) => s.id),
      ['requirements', 'ambiguities', 'scope', 'questions', 'technology']
    );
    assert.equal(
      ANALYSIS_SECTIONS.every((s) => s.implemented === true),
      true
    );
    assert.equal(
      FUTURE_ANALYSIS_SECTIONS.every((s) => s.implemented === false),
      true
    );
    assert.deepEqual(
      FUTURE_ANALYSIS_SECTIONS.map((s) => s.phase),
      [8, 9, 10, 11, 13]
    );
  });

  it('resolves routes accurately including trailing slashes', () => {
    assert.equal(getSectionByRoute('/workspace/scope')?.id, 'scope');
    assert.equal(getSectionByRoute('/workspace/questions/')?.id, 'questions');
    assert.equal(getSectionByRoute('/workspace/questions')?.stageKey, 'scope');
    assert.equal(getSectionByRoute('/workspace/unknown'), null);
  });

  it('computes transitive downstream stages in sequential order', () => {
    assert.deepEqual(WORKFLOW_STAGES, [
      'classification',
      'requirements',
      'ambiguities',
      'scope',
      'technology',
    ]);
    assert.deepEqual(getDownstreamStages('requirements'), ['ambiguities', 'scope', 'technology']);
    assert.deepEqual(getDownstreamStages('ambiguities'), ['scope', 'technology']);
    assert.deepEqual(getDownstreamStages('scope'), ['technology']);
    assert.deepEqual(getDownstreamStages('technology'), []);
  });

  it('derives section statuses and checks dependency readiness', () => {
    const reqSection = ANALYSIS_SECTIONS[0];
    const futureSection = FUTURE_ANALYSIS_SECTIONS[0];

    assert.equal(deriveSectionStatus(futureSection, {}, false), 'not_implemented');
    assert.equal(deriveSectionStatus(reqSection, {}, false), 'pending');
    assert.equal(deriveSectionStatus(reqSection, {}, true), 'completed');
    assert.equal(
      deriveSectionStatus(reqSection, { requirements: { status: 'in_progress' } }, true),
      'in_progress'
    );
    assert.equal(
      deriveSectionStatus(reqSection, { requirements: { status: 'failed' } }, false),
      'failed'
    );
    assert.equal(
      deriveSectionStatus(reqSection, { requirements: { status: 'stale' } }, true),
      'stale'
    );

    assert.equal(areDependenciesReady('scope', { requirements: true, ambiguities: false }), false);
    assert.equal(areDependenciesReady('scope', { requirements: true, ambiguities: true }), true);
    assert.equal(areDependenciesReady('technology', { requirements: true, scope: true }), true);
  });
});
