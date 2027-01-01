import {
  COMPLEXITY_FACTOR_KEYS,
  COMPLEXITY_WEIGHTS,
  FEASIBILITY_DIMENSION_KEYS,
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
  economic: 'Economic feasibility',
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

export function getRiskSeverity(riskScore) {
  if (riskScore <= 4) return 'Low';
  if (riskScore <= 9) return 'Medium';
  if (riskScore <= 16) return 'High';
  return 'Critical';
}

/**
 * Computes all Phase 10 scores, risk matrix coordinates, and INR/currency budgets deterministically.
 */
export function calculateProjectAnalysis(
  validated,
  { timelineAnalysis = null, currencyOverride = null } = {}
) {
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

  // 2. Feasibility (weighted 0-100)
  let feasibilitySum = 0;
  const dimensionBreakdown = FEASIBILITY_DIMENSION_KEYS.map((key) => {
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

  // 3. Risks & 5x5 Matrix
  const scoredRisks = validated.risks
    .map((r) => {
      const riskScore = r.likelihood * r.impact;
      return {
        ...r,
        riskScore,
        severity: getRiskSeverity(riskScore),
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore || b.impact - a.impact);

  const severityCounts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const r of scoredRisks) {
    severityCounts[r.severity] += 1;
  }

  // Build 5x5 risk matrix indexed by likelihood (5 down to 1) and impact (1 to 5).
  const matrix = [];
  for (let likelihood = 5; likelihood >= 1; likelihood -= 1) {
    const row = [];
    for (let impact = 1; impact <= 5; impact += 1) {
      const score = likelihood * impact;
      const riskIds = scoredRisks
        .filter((r) => r.likelihood === likelihood && r.impact === impact)
        .map((r) => r.id);
      row.push({
        likelihood,
        impact,
        score,
        severity: getRiskSeverity(score),
        riskIds,
      });
    }
    matrix.push(row);
  }

  // 4. Budget (INR default, strictly deterministic arithmetic preserving Phase 8 hours)
  const currency = currencyOverride || validated.budget.currency || 'INR';
  const p8EffortHours = Number(timelineAnalysis?.effortSummary?.totalPersonHours || 0);
  const p8MinHours = Number(timelineAnalysis?.effortSummary?.totalMinimumHours || p8EffortHours);
  const p8MaxHours = Number(timelineAnalysis?.effortSummary?.totalMaximumHours || p8EffortHours);

  const roleRows = validated.budget.roleAllocations.map((r) => ({
    ...r,
    cost: Math.round(r.hours * r.hourlyRate),
  }));
  const allocatedHours = Math.round(roleRows.reduce((s, r) => s + r.hours, 0) * 10) / 10;
  const expectedDevCost = roleRows.reduce((s, r) => s + r.cost, 0);

  // Derive min/max dev cost proportionally from Phase 8 effort range if available.
  const minRatio =
    p8EffortHours > 0 && p8MinHours > 0 ? Math.min(1, p8MinHours / p8EffortHours) : 0.8;
  const maxRatio =
    p8EffortHours > 0 && p8MaxHours > 0 ? Math.max(1, p8MaxHours / p8EffortHours) : 1.25;
  const minimumDevCost = Math.round(expectedDevCost * minRatio);
  const conservativeDevCost = Math.round(expectedDevCost * maxRatio);

  const oneTimeInfra = validated.budget.infrastructureCosts.filter(
    (i) => i.costType === 'One-time'
  );
  const recurringInfra = validated.budget.infrastructureCosts.filter(
    (i) => i.costType === 'Recurring'
  );

  const oneTimeMin = oneTimeInfra.reduce((s, i) => s + i.minAmount, 0);
  const oneTimeExpected = oneTimeInfra.reduce((s, i) => s + i.expectedAmount, 0);
  const oneTimeMax = oneTimeInfra.reduce((s, i) => s + i.maxAmount, 0);

  const monthlyRecurringExpected = recurringInfra
    .filter((i) => i.billingPeriod === 'Monthly')
    .reduce((s, i) => s + i.expectedAmount, 0);
  const annualRecurringExpected = recurringInfra
    .filter((i) => i.billingPeriod === 'Annual')
    .reduce((s, i) => s + i.expectedAmount, 0);

  const contingencyPct = validated.budget.contingencyPercent;
  const contingencyBaseExpected = expectedDevCost + oneTimeExpected;
  const contingencyAmount = Math.round(contingencyBaseExpected * (contingencyPct / 100));

  const minimumTotal = Math.round((minimumDevCost + oneTimeMin) * (1 + contingencyPct / 200));
  const expectedTotal = contingencyBaseExpected + contingencyAmount;
  const conservativeTotal = Math.round(
    (conservativeDevCost + oneTimeMax) * (1 + contingencyPct / 100)
  );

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
      category: getFeasibilityCategory(overallFeasibilityScore),
      classification: validated.feasibility.classification,
      classificationReason: validated.feasibility.classificationReason,
      dimensions: dimensionBreakdown,
    },
    risks: {
      register: scoredRisks,
      severityCounts,
      totalRisks: scoredRisks.length,
      matrix,
    },
    budget: {
      currency,
      rateBasis: validated.budget.rateBasis,
      roleAllocations: roleRows,
      allocatedHours,
      phase8BaselineHours: p8EffortHours,
      hoursMatchPhase8: p8EffortHours === 0 || Math.abs(allocatedHours - p8EffortHours) <= 2,
      developmentCost: {
        minimum: minimumDevCost,
        expected: expectedDevCost,
        conservative: conservativeDevCost,
      },
      oneTimeInfrastructure: {
        items: oneTimeInfra,
        minimum: oneTimeMin,
        expected: oneTimeExpected,
        conservative: oneTimeMax,
      },
      recurringInfrastructure: {
        items: recurringInfra,
        monthlyExpected: monthlyRecurringExpected,
        annualExpected: annualRecurringExpected,
      },
      contingency: {
        percent: contingencyPct,
        amount: contingencyAmount,
        rationale: validated.budget.contingencyRationale,
      },
      totals: {
        minimum: minimumTotal,
        expected: expectedTotal,
        conservative: conservativeTotal,
      },
      confidence: validated.budget.confidence,
      confidenceExplanation: validated.budget.confidenceExplanation,
      assumptions: validated.budget.assumptions,
      costDrivers: validated.budget.costDrivers,
    },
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
      feasibilityClassification: validated.feasibility.classification,
      totalRisks: scoredRisks.length,
      criticalAndHighRisks: severityCounts.Critical + severityCounts.High,
      expectedBudget: expectedTotal,
      currency,
      budgetConfidence: validated.budget.confidence,
    },
  };
}
