import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ANALYSIS_SECTIONS,
  areDependenciesReady,
  deriveSectionStatus,
  FUTURE_ANALYSIS_SECTIONS,
  getDownstreamStages,
  getNextSection,
  getSectionByRoute,
  WORKFLOW_STAGES,
} from '../constants/analysisSections.js';

describe('analysisSections registry', () => {
  it('registers all 7 active sections in order and keeps future sections unimplemented', () => {
    assert.deepEqual(
      ANALYSIS_SECTIONS.map((s) => s.id),
      [
        'classification',
        'requirements',
        'ambiguities',
        'scope',
        'questions',
        'technology',
        'timeline',
      ]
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
      [9, 10, 11, 13]
    );
  });

  it('resolves routes accurately including classification, timeline, and trailing slashes', () => {
    assert.equal(getSectionByRoute('/workspace/classification')?.id, 'classification');
    assert.equal(getSectionByRoute('/workspace/scope')?.id, 'scope');
    assert.equal(getSectionByRoute('/workspace/questions/')?.id, 'questions');
    assert.equal(getSectionByRoute('/workspace/questions')?.stageKey, 'scope');
    assert.equal(getSectionByRoute('/workspace/timeline')?.id, 'timeline');
    assert.equal(getSectionByRoute('/workspace/unknown'), null);
  });

  it('resolves sequential next sections for Next Step buttons', () => {
    assert.equal(getNextSection('classification')?.id, 'requirements');
    assert.equal(getNextSection('requirements')?.id, 'ambiguities');
    assert.equal(getNextSection('ambiguities')?.id, 'scope');
    assert.equal(getNextSection('scope')?.id, 'questions');
    assert.equal(getNextSection('questions')?.id, 'technology');
    assert.equal(getNextSection('technology')?.id, 'timeline');
    assert.equal(getNextSection('timeline'), null);
    assert.equal(getNextSection('nonexistent'), null);
  });

  it('computes transitive downstream stages in sequential order', () => {
    assert.deepEqual(WORKFLOW_STAGES, [
      'classification',
      'requirements',
      'ambiguities',
      'scope',
      'technology',
      'timeline',
    ]);
    assert.deepEqual(getDownstreamStages('requirements'), [
      'ambiguities',
      'scope',
      'technology',
      'timeline',
    ]);
    assert.deepEqual(getDownstreamStages('ambiguities'), ['scope', 'technology', 'timeline']);
    assert.deepEqual(getDownstreamStages('scope'), ['technology', 'timeline']);
    assert.deepEqual(getDownstreamStages('technology'), ['timeline']);
    assert.deepEqual(getDownstreamStages('timeline'), []);
  });

  it('derives section statuses and checks dependency readiness', () => {
    const reqSection = ANALYSIS_SECTIONS.find((s) => s.id === 'requirements');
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
