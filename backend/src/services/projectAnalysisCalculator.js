import {
  COMPLEXITY_FACTOR_KEYS,
  COMPLEXITY_WEIGHTS,
  CORE_FEASIBILITY_DIMENSION_KEYS,
  FEASIBILITY_WEIGHTS,
} from '../validators/projectAnalysisSchema.js';

const COMPLEXITY_LABELS = Object.freeze({
  functional: 'Functional complexity',
  nonFunctional: 'Non-functional requirements',
  architecture: 'Architecture complexity',
  technology: 'Technology complexity',
  integration: 'Integration complexity',
  dataAndDatabase: 'Data & database complexity',
  security: 'Security requirements',
  userAndRole: 'User & role complexity',
  infrastructure: 'Infrastructure complexity',
  developmentAndTesting: 'Development & testing effort',
});

const FEASIBILITY_LABELS = Object.freeze({
  technical: 'Technical feasibility',
  schedule: 'Schedule feasibility',
  resource: 'Resource feasibility',
  operational: 'Operational feasibility',
});

export function getComplexityCategory(score) {
  if (score <= 20) return 'Very Low';
  if (score <= 40) return 'Low';
  if (score <= 60) return 'Moderate';
  if (score <= 80) return 'High';
  return 'Very High';
}

export function getFeasibilityCategory(score) {
  if (score <= 20) return 'Very Poor';
  if (score <= 40) return 'Poor';
  if (score <= 60) return 'Moderate';
  if (score <= 80) return 'Good';
  return 'Very Good';
}

/**
 * Computes Phase 10 complexity, feasibility (excluding unassessed economic feasibility),
 * and grounded feasibility considerations deterministically.
 */
export function calculateProjectAnalysis(validated, { timelineAnalysis = null } = {}) {
  // 1. Complexity (weighted 0-100)
  let complexitySum = 0;
  const factorBreakdown = COMPLEXITY_FACTOR_KEYS.map((key) => {
    const f = validated.complexity.factors[key];
    const weight = COMPLEXITY_WEIGHTS[key];
    const contribution = Math.round(f.score * weight * 10) / 10;
    complexitySum += f.score * weight;
    return {
      key,
      label: COMPLEXITY_LABELS[key],
      score: f.score,
      weight,
      weightPercent: Math.round(weight * 100),
      weightedContribution: contribution,
      category: getComplexityCategory(f.score),
      explanation: f.explanation,
    };
  });
  const overallComplexityScore = Math.round(complexitySum);
  const complexityComponents = validated.complexity.components.map((c) => ({
    ...c,
    category: getComplexityCategory(c.score),
  }));

  // 2. Feasibility (4 core weighted dimensions totaling 100%)
  let feasibilitySum = 0;
  const dimensionBreakdown = CORE_FEASIBILITY_DIMENSION_KEYS.map((key) => {
    const d = validated.feasibility.dimensions[key];
    const weight = FEASIBILITY_WEIGHTS[key];
    const contribution = Math.round(d.score * weight * 10) / 10;
    feasibilitySum += d.score * weight;
    return {
      key,
      label: FEASIBILITY_LABELS[key],
      score: d.score,
      weight,
      weightPercent: Math.round(weight * 100),
      weightedContribution: contribution,
      category: getFeasibilityCategory(d.score),
      explanation: d.explanation,
      evidence: d.evidence,
      limitations: d.limitations,
      recommendations: d.recommendations,
    };
  });
  const overallFeasibilityScore = Math.round(feasibilitySum);
  const overallFeasibilityCategory = getFeasibilityCategory(overallFeasibilityScore);

  // Economic feasibility is only scored if backed by project cost information.
  const econ = validated.feasibility.economic;
  const economic =
    econ.status === 'assessed' && typeof econ.score === 'number'
      ? {
          ...econ,
          label: 'Economic feasibility',
          category: getFeasibilityCategory(econ.score),
        }
      : {
          ...econ,
          status: 'requires_further_information',
          score: null,
          label: 'Economic feasibility',
          category: 'Requires further information',
        };

  const p8EffortHours = Number(timelineAnalysis?.effortSummary?.totalPersonHours || 0);
  const p8Expected = timelineAnalysis?.overallEstimate?.expected || null;

  return {
    complexity: {
      overallScore: overallComplexityScore,
      category: getComplexityCategory(overallComplexityScore),
      factors: factorBreakdown,
      components: complexityComponents,
      mainDrivers: validated.complexity.mainDrivers,
      couldIncreaseComplexity: validated.complexity.couldIncreaseComplexity,
      couldReduceComplexity: validated.complexity.couldReduceComplexity,
    },
    feasibility: {
      overallScore: overallFeasibilityScore,
      category: overallFeasibilityCategory,
      classification: validated.feasibility.classification,
      classificationReason: validated.feasibility.classificationReason,
      dimensions: dimensionBreakdown,
      economic,
    },
    considerations: validated.considerations,
    baseline: {
      expectedDuration: p8Expected ? p8Expected.duration : null,
      durationUnit: p8Expected ? p8Expected.unit : 'weeks',
      totalPersonHours: p8EffortHours,
      preservedFromPhase8: Boolean(timelineAnalysis),
    },
    summary: {
      complexityScore: overallComplexityScore,
      complexityCategory: getComplexityCategory(overallComplexityScore),
      feasibilityScore: overallFeasibilityScore,
      feasibilityCategory: overallFeasibilityCategory,
      feasibilityClassification: validated.feasibility.classification,
      economicFeasibilityStatus: economic.status,
      considerationCount: validated.considerations.length,
    },
  };
}
