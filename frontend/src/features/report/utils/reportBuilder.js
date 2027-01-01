/**
 * Builds the 14-section Phase 13 Project Planning & Analysis Report strictly
 * from existing Phases 3–11 results without fabricating missing information
 * or reintroducing removed budget / risk-register sections.
 */

export const REPORT_SECTIONS = Object.freeze([
  {
    id: 'executiveSummary',
    number: 1,
    title: 'Executive Summary',
    shortTitle: 'Executive Summary',
  },
  {
    id: 'classification',
    number: 2,
    title: 'Project Classification',
    shortTitle: 'Classification',
  },
  { id: 'requirements', number: 3, title: 'Requirements Analysis', shortTitle: 'Requirements' },
  {
    id: 'ambiguities',
    number: 4,
    title: 'Ambiguities and Missing Information',
    shortTitle: 'Ambiguities',
  },
  { id: 'scope', number: 5, title: 'Project Scope', shortTitle: 'Project Scope' },
  {
    id: 'deliverables',
    number: 6,
    title: 'Deliverables and Acceptance Criteria',
    shortTitle: 'Deliverables',
  },
  {
    id: 'clarificationQuestions',
    number: 7,
    title: 'Client Clarification Questions',
    shortTitle: 'Questions',
  },
  {
    id: 'dependencies',
    number: 8,
    title: 'Dependencies and Pending Decisions',
    shortTitle: 'Dependencies',
  },
  {
    id: 'technology',
    number: 9,
    title: 'Technology Recommendations',
    shortTitle: 'Technology Stack',
  },
  { id: 'timeline', number: 10, title: 'Timeline and Effort Estimation', shortTitle: 'Timeline' },
  { id: 'roadmap', number: 11, title: 'Development Roadmap', shortTitle: 'Roadmap' },
  {
    id: 'feasibility',
    number: 12,
    title: 'Complexity and Feasibility Analysis',
    shortTitle: 'Feasibility',
  },
  { id: 'architecture', number: 13, title: 'System Architecture', shortTitle: 'Architecture' },
  { id: 'finalSummary', number: 14, title: 'Final Project Summary', shortTitle: 'Final Summary' },
]);

function flattenReqCategories(reqObj) {
  if (!reqObj || typeof reqObj !== 'object') return [];
  const defs = [
    ['functional', 'Functional'],
    ['nonFunctional', 'Non-Functional'],
    ['userRoles', 'User Role'],
    ['businessObjectives', 'Business Objective'],
    ['platformRequirements', 'Platform'],
    ['dataRequirements', 'Data'],
    ['integrationRequirements', 'Integration'],
  ];
  const out = [];
  for (const [key, label] of defs) {
    const arr = Array.isArray(reqObj[key]) ? reqObj[key] : [];
    for (const item of arr) {
      out.push({ ...item, group: label });
    }
  }
  return out;
}

export function computeReportKey(sessionResult) {
  const name = String(sessionResult?.projectName || '')
    .trim()
    .toLowerCase();
  const desc = String(sessionResult?.projectDescription || '')
    .trim()
    .slice(0, 180);
  if (!name && !desc) return 'default';
  // Simple deterministic non-cryptographic key for browser localStorage scoping.
  let hash = 5381;
  const raw = `${name}|${desc}`;
  for (let i = 0; i < raw.length; i += 1) {
    hash = ((hash << 5) + hash + raw.charCodeAt(i)) >>> 0;
  }
  return `proj-${hash.toString(16)}`;
}

/**
 * Generates the read-only baseline `generatedReport` object from workspace session state.
 */
export function buildGeneratedReport({
  sessionResult = null,
  requirementsResult = null,
  ambiguityResult = null,
  scopeResult = null,
  technologyResult = null,
  timelineResult = null,
  roadmapResult = null,
  projectAnalysisResult = null,
  architectureResult = null,
}) {
  const classification = sessionResult?.classification || null;
  const reqObj = requirementsResult?.requirements || null;
  const allRequirements = flattenReqCategories(reqObj);
  const ambiguityAnalysis = ambiguityResult?.ambiguityAnalysis || null;
  const scopeAnalysis = scopeResult?.scopeAnalysis || null;
  const technologyAnalysis = technologyResult?.technologyAnalysis || null;
  const timelineAnalysis = timelineResult?.timelineAnalysis || null;
  const roadmapAnalysis = roadmapResult?.roadmapAnalysis || null;
  const projectAnalysis = projectAnalysisResult?.projectAnalysis || null;
  const documentResult = sessionResult?.documentResult || null;
  const sourceProvenance = sessionResult?.sourceProvenance || null;

  const projectName =
    sessionResult?.projectName ||
    requirementsResult?.projectOverview?.projectName ||
    'Untitled Project';

  const recStackId = technologyAnalysis?.recommendedStack?.stackId || null;
  const recStack =
    (technologyAnalysis?.stackOptions || []).find((s) => s.stackId === recStackId) || null;
  const altStacks = (technologyAnalysis?.stackOptions || []).filter(
    (s) => s.stackId !== recStackId
  );

  const objectives = (scopeAnalysis?.projectObjectives || [])
    .map((o) => o.title || o.description || '')
    .filter(Boolean);

  const analysisStatuses = [
    Boolean(classification),
    Boolean(reqObj),
    Boolean(ambiguityAnalysis),
    Boolean(scopeAnalysis),
    Boolean(technologyAnalysis),
    Boolean(timelineAnalysis),
    Boolean(roadmapAnalysis),
    Boolean(projectAnalysis),
  ];
  const completedModules = analysisStatuses.filter(Boolean).length;
  const reportStatus =
    completedModules === analysisStatuses.length
      ? 'Complete'
      : completedModules > 0
        ? `Partial (${completedModules}/${analysisStatuses.length} modules)`
        : 'Draft';

  const unresolvedDecisions = roadmapAnalysis?.unresolvedDecisions || [];
  const externalDependencies = roadmapAnalysis?.externalDependencies || [];
  const scopeDependencies = scopeAnalysis?.dependencies || [];

  // Deduplicate pending decisions cleanly when Phase 9 canonical records exist.
  const canonicalDecisions = unresolvedDecisions.length > 0 ? unresolvedDecisions : [];
  const pendingSummary =
    canonicalDecisions.length > 0
      ? canonicalDecisions.map((d) => `${d.id}: ${d.description}`)
      : scopeDependencies
          .filter((d) => d.status === 'Pending decision')
          .map((d) => `${d.id}: ${d.prerequisiteItem}`);

  const nextSteps = [];
  if (scopeAnalysis?.clarificationQuestions?.length) {
    nextSteps.push(
      `Confirm ${scopeAnalysis.clarificationQuestions.length} client clarification question(s) before locking final build scope.`
    );
  }
  if (canonicalDecisions.length) {
    nextSteps.push(
      `Resolve ${canonicalDecisions.length} pending client decision(s) linked to roadmap milestones.`
    );
  }
  if (recStack) {
    nextSteps.push(`Approve the recommended stack (${recStack.stackName}) and repository setup.`);
  }
  if (roadmapAnalysis?.milestones?.length) {
    nextSteps.push(
      `Begin Milestone 1 (${roadmapAnalysis.milestones[0].name}) once prerequisites are satisfied.`
    );
  }

  return {
    reportKey: computeReportKey(sessionResult),
    metadata: {
      title: 'Project Planning & Analysis Report',
      projectName,
      category: classification?.primaryCategory || null,
      projectType: classification?.projectType || null,
      platform: classification?.platform || [],
      generatedAt: new Date().toISOString(),
      status: reportStatus,
      completedModules,
      totalModules: analysisStatuses.length,
      sourceMode:
        sourceProvenance?.mode || (sessionResult?.projectDescription ? 'text_only' : null),
      sourceDocument: documentResult
        ? {
            fileName: documentResult.fileName,
            pageCount: documentResult.pageCount,
            extractionStatus: documentResult.extractionStatus,
            warnings: documentResult.warnings || [],
          }
        : null,
      sourceConflicts: sourceProvenance?.conflicts || [],
    },
    sections: {
      executiveSummary: {
        available: Boolean(classification || sessionResult?.projectDescription),
        overview:
          classification?.summary ||
          requirementsResult?.projectOverview?.summary ||
          sessionResult?.projectDescription ||
          '',
        problemStatement: classification?.mainPurpose || '',
        proposedSolution:
          classification?.summary ||
          (recStack
            ? `Deliver a ${classification?.projectType || 'software solution'} using ${recStack.stackName}.`
            : ''),
        objectives,
        summaryNote:
          completedModules === analysisStatuses.length
            ? `Consolidated from ${completedModules} completed analysis modules${documentResult ? ` and uploaded document (${documentResult.fileName})` : ''}.`
            : `Includes ${completedModules} of ${analysisStatuses.length} analysis modules. Unavailable sections are marked honestly below.`,
      },
      classification: {
        available: Boolean(classification),
        primaryCategory: classification?.primaryCategory || '',
        secondaryCategory: classification?.secondaryCategory || '',
        projectType: classification?.projectType || '',
        platform: classification?.platform || [],
        confidence: classification?.confidence ?? null,
        complexityCategory: projectAnalysis?.complexity?.category || null,
        evidence: classification?.evidence || [],
        uncertainties: classification?.uncertainties || [],
      },
      requirements: {
        available: Boolean(reqObj),
        items: allRequirements.map((r) => ({
          id: r.id || '',
          group: r.group || 'Functional',
          title: r.title || '',
          description: r.description || '',
          priority: r.priority || 'Not specified',
          evidenceLevel: r.evidenceLevel || 'explicit',
          sourceText: r.sourceText || '',
        })),
      },
      ambiguities: {
        available: Boolean(ambiguityAnalysis),
        ambiguities: ambiguityAnalysis?.ambiguities || [],
        missingInformation: ambiguityAnalysis?.missingInformation || [],
        incompleteRequirements: ambiguityAnalysis?.incompleteRequirements || [],
        traceability: ambiguityAnalysis?.traceability || [],
        summary: ambiguityAnalysis?.summary || null,
      },
      scope: {
        available: Boolean(scopeAnalysis),
        inScope: (scopeAnalysis?.inScope || []).map((s) => ({
          id: s.id || '',
          featureName: s.featureName || '',
          description: s.description || '',
          status: s.status || 'Proposed',
          evidenceLevel: s.evidenceLevel || 'proposed',
          relatedRequirementIds: s.relatedRequirementIds || [],
        })),
        outOfScope: (scopeAnalysis?.outOfScope || []).map((o) => ({
          id: o.id || '',
          featureName: o.featureName || '',
          description: o.description || '',
          exclusionType: o.exclusionType || 'proposed_exclusion',
        })),
        boundaries: (scopeAnalysis?.scopeBoundaries || []).map((b) => ({
          area: b.area || '',
          description: b.description || '',
        })),
        assumptions: (timelineAnalysis?.assumptions || []).map((a) => ({
          id: a.id || '',
          description: a.description || '',
          confirmed: Boolean(a.confirmed),
        })),
      },
      deliverables: {
        available: Boolean(scopeAnalysis),
        items: (scopeAnalysis?.deliverables || []).map((d) => ({
          id: d.id || '',
          title: d.title || '',
          category: d.category || '',
          description: d.description || '',
          status: d.status || 'Proposed',
          completionDescription: d.completionDescription || '',
          relatedRequirementIds: d.relatedRequirementIds || [],
        })),
        acceptanceCriteria: (scopeAnalysis?.acceptanceCriteria || []).map((ac) => ({
          id: ac.id || '',
          criterion: ac.criterion || '',
          relatedDeliverableId: ac.relatedDeliverableId || null,
          status: ac.status || 'Proposed',
        })),
      },
      clarificationQuestions: {
        available: Boolean(scopeAnalysis),
        items: (scopeAnalysis?.clarificationQuestions || []).map((q) => ({
          id: q.id || '',
          question: q.question || '',
          whyItMatters: q.whyItMatters || '',
          priority: q.priority || 'Important',
          answerType: q.answerType || 'Short text',
          relatedRequirementIds: q.relatedRequirementIds || [],
          relatedFindingIds: q.relatedFindingIds || [],
        })),
      },
      dependencies: {
        available: Boolean(roadmapAnalysis || scopeAnalysis),
        unresolvedDecisions: canonicalDecisions,
        externalDependencies,
        scopeDependencies: canonicalDecisions.length === 0 ? scopeDependencies : [],
        notes: roadmapAnalysis?.scheduleNotes || [],
      },
      technology: {
        available: Boolean(technologyAnalysis),
        recommendedStackName: recStack?.stackName || '',
        recommendedComponents: recStack?.components || null,
        recommendationReason: technologyAnalysis?.recommendedStack?.reason || '',
        whyOverAlternatives: technologyAnalysis?.recommendedStack?.whyOverAlternatives || '',
        alternativeStacks: altStacks.map((s) => ({
          stackId: s.stackId,
          stackName: s.stackName,
          complexityScore: s.complexityScore,
          feasibilityScore: s.feasibilityScore,
          technicalSuitabilityScore: s.technicalSuitabilityScore,
        })),
        standardComparison: technologyAnalysis?.standardComparison || [],
        advancedComparison: technologyAnalysis?.advancedComparison || [],
        optionalTechnologies: technologyAnalysis?.optionalTechnologies || [],
        decisionsRequiringApproval:
          technologyAnalysis?.recommendedStack?.decisionsRequiringApproval || [],
        stackOptions: technologyAnalysis?.stackOptions || [],
      },
      timeline: {
        available: Boolean(timelineAnalysis),
        bestCase: timelineAnalysis?.overallEstimate?.bestCase || null,
        expected: timelineAnalysis?.overallEstimate?.expected || null,
        conservative: timelineAnalysis?.overallEstimate?.conservative || null,
        totalPersonHours: timelineAnalysis?.effortSummary?.totalPersonHours ?? null,
        totalPersonDays: timelineAnalysis?.effortSummary?.totalPersonDays ?? null,
        workingHoursPerDay: timelineAnalysis?.effortSummary?.workingHoursPerDay ?? 8,
        workingDaysPerWeek: timelineAnalysis?.effortSummary?.workingDaysPerWeek ?? 5,
        estimationBasis: timelineAnalysis?.projectSummary?.estimationBasis || '',
        calendarTimeNote: timelineAnalysis?.projectSummary?.calendarTimeNote || '',
        reconciliationExplanation:
          timelineAnalysis?.effortSummary?.reconciliation?.explanation || '',
        tasks: (timelineAnalysis?.taskEstimates || []).map((t) => ({
          id: t.id || '',
          name: t.name || '',
          category: t.category || '',
          estimatedHours: t.estimatedHours ?? 0,
          minimumHours: t.minimumHours ?? 0,
          maximumHours: t.maximumHours ?? 0,
          scopeClassification: t.scopeClassification || 'Confirmed',
        })),
        teamScenarios: timelineAnalysis?.teamScenarios || [],
        confidence: timelineAnalysis?.confidence || null,
      },
      roadmap: {
        available: Boolean(roadmapAnalysis),
        overview: roadmapAnalysis?.projectSummary?.overview || '',
        sequencingRationale: roadmapAnalysis?.projectSummary?.sequencingRationale || '',
        milestones: (roadmapAnalysis?.milestones || []).map((m) => ({
          milestoneId: m.milestoneId || '',
          sequence: m.sequence ?? 1,
          name: m.name || '',
          objective: m.objective || '',
          startPeriod: m.startPeriod || '',
          endPeriod: m.endPeriod || '',
          durationLabel: `${m.duration} ${m.durationUnit}`,
          dependencies: m.dependencies || [],
          deliverableIds: m.deliverableIds || [],
          completionDefinition: m.completionDefinition || '',
        })),
        tasks: (roadmapAnalysis?.tasks || []).map((t) => ({
          taskId: t.taskId || '',
          milestoneId: t.milestoneId || '',
          name: t.name || '',
          priority: t.priority || 'Medium',
          dependencyIds: t.dependencyIds || [],
          expectedOutput: t.expectedOutput || '',
        })),
      },
      feasibility: {
        available: Boolean(projectAnalysis),
        complexityScore: projectAnalysis?.complexity?.overallScore ?? null,
        complexityCategory: projectAnalysis?.complexity?.category || '',
        complexityFactors: projectAnalysis?.complexity?.factors || [],
        feasibilityScore: projectAnalysis?.feasibility?.overallScore ?? null,
        feasibilityCategory: projectAnalysis?.feasibility?.category || '',
        classification: projectAnalysis?.feasibility?.classification || '',
        classificationReason: projectAnalysis?.feasibility?.classificationReason || '',
        dimensions: projectAnalysis?.feasibility?.dimensions || [],
        economic: projectAnalysis?.feasibility?.economic || null,
        considerations: projectAnalysis?.considerations || [],
      },
      architecture: {
        available: Boolean(architectureResult?.mermaidSource),
        status: architectureResult?.status || 'not_generated',
        title: architectureResult?.title || 'System Architecture Diagram',
        summary: architectureResult?.summary || '',
        mermaidSource: architectureResult?.mermaidSource || '',
        components: architectureResult?.components || [],
        notes: architectureResult?.notes || [],
        isManuallyEdited: Boolean(architectureResult?.isManuallyEdited),
      },
      finalSummary: {
        available: Boolean(classification),
        overallAssessment:
          projectAnalysis?.feasibility?.classificationReason ||
          classification?.summary ||
          'Review completed sections and confirm pending decisions prior to development.',
        unresolvedDecisions: pendingSummary,
        keyConsiderations: (projectAnalysis?.considerations || []).map(
          (c) => `${c.topic}: ${c.recommendation}`
        ),
        recommendedNextSteps: nextSteps,
      },
    },
  };
}

/**
 * Merges read-only `generatedReport` with user-saved `userOverrides` without mutating either.
 */
export function mergeReportWithOverrides(generatedReport, userOverrides = {}) {
  if (!generatedReport) return null;
  const mergedSections = { ...generatedReport.sections };
  for (const [sectionId, override] of Object.entries(userOverrides || {})) {
    if (override && typeof override === 'object' && mergedSections[sectionId]) {
      mergedSections[sectionId] = {
        ...mergedSections[sectionId],
        ...override,
        available: true,
        isEdited: true,
      };
    }
  }
  return {
    ...generatedReport,
    sections: mergedSections,
  };
}
