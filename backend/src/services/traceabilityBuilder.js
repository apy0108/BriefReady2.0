function normalizeForMatch(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Builds requirement traceability deterministically from the original project description
 * and Phase 4 extracted requirements — eliminating hallucinated quotations and saving tokens.
 */
export function buildTraceabilityMatrix(
  projectDescription,
  flatRequirements,
  incompleteRequirements = []
) {
  const normalizedDoc = normalizeForMatch(projectDescription);
  const incompleteIds = new Set(
    Array.isArray(incompleteRequirements)
      ? incompleteRequirements
          .map((item) => (typeof item?.requirementId === 'string' ? item.requirementId.trim() : ''))
          .filter(Boolean)
      : []
  );

  return flatRequirements.map((req) => {
    const quote = req.sourceText || '';
    const normalizedQuote = normalizeForMatch(quote);
    const quoteVerified = Boolean(normalizedQuote && normalizedDoc.includes(normalizedQuote));

    let traceabilityStatus;
    if (quoteVerified && req.evidenceLevel === 'explicit') {
      traceabilityStatus = 'Fully supported';
    } else if (quoteVerified && req.evidenceLevel === 'directly_implied') {
      traceabilityStatus = 'Directly implied';
    } else {
      traceabilityStatus = 'Partially supported';
    }

    return {
      requirementId: req.id,
      title: req.title,
      category: req.category,
      sourceQuotation: quoteVerified ? quote : '',
      evidenceLevel: req.evidenceLevel,
      status: traceabilityStatus,
      // Keep source traceability strictly separate from requirement completeness.
      completenessStatus: incompleteIds.has(req.id) ? 'Incomplete' : 'Complete',
    };
  });
}

/**
 * Computes deterministic summary counts from validated findings and traceability entries.
 */
export function buildAmbiguitySummary({
  ambiguities,
  missingInformation,
  incompleteRequirements,
  traceability,
}) {
  let criticalCount = 0;
  let importantCount = 0;
  let optionalCount = 0;

  for (const item of missingInformation) {
    if (item.importance === 'Critical') criticalCount += 1;
    else if (item.importance === 'Important') importantCount += 1;
    else if (item.importance === 'Optional') optionalCount += 1;
  }

  const traceableRequirementCount = traceability.filter(
    (item) => item.status === 'Fully supported' || item.status === 'Directly implied'
  ).length;

  return {
    ambiguityCount: ambiguities.length,
    missingInformationCount: missingInformation.length,
    incompleteRequirementCount: incompleteRequirements.length,
    traceableRequirementCount,
    totalRequirementCount: traceability.length,
    criticalCount,
    importantCount,
    optionalCount,
  };
}
