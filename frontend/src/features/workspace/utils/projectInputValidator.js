export const PROJECT_INPUT_LIMITS = Object.freeze({
  maxNameChars: 100,
  maxDomainChars: 80,
  minDescriptionChars: 10,
  maxDescriptionChars: 12000,
  maxPdfBytes: 10 * 1024 * 1024, // 10 MiB
});

export function validateProjectName(value) {
  if (typeof value !== 'string') return null;
  if (value.trim().length > PROJECT_INPUT_LIMITS.maxNameChars) {
    return `Project name must be ${PROJECT_INPUT_LIMITS.maxNameChars} characters or fewer.`;
  }
  return null;
}

export function validateProjectDomain(value) {
  if (typeof value !== 'string') return null;
  if (value.trim().length > PROJECT_INPUT_LIMITS.maxDomainChars) {
    return `Project domain must be ${PROJECT_INPUT_LIMITS.maxDomainChars} characters or fewer.`;
  }
  return null;
}

export function validateProjectDescription(value, { hasPdf = false } = {}) {
  const trimmed = typeof value === 'string' ? value.trim() : '';

  if (trimmed.length > PROJECT_INPUT_LIMITS.maxDescriptionChars) {
    return `Project description exceeds the ${PROJECT_INPUT_LIMITS.maxDescriptionChars.toLocaleString()}-character limit.`;
  }

  if (!trimmed && !hasPdf) {
    return 'Provide a project description or select a PDF document.';
  }

  if (trimmed && trimmed.length < PROJECT_INPUT_LIMITS.minDescriptionChars) {
    return `Enter at least ${PROJECT_INPUT_LIMITS.minDescriptionChars} characters so requirements can be analysed clearly.`;
  }

  return null;
}

export function validatePdfFile(file) {
  if (!file) return null;

  const name = typeof file.name === 'string' ? file.name.trim() : '';
  const type = typeof file.type === 'string' ? file.type.trim().toLowerCase() : '';
  const hasPdfExt = name.toLowerCase().endsWith('.pdf');
  const hasPdfMime = type === 'application/pdf';

  if (!hasPdfExt || (type && !hasPdfMime)) {
    return 'Only PDF documents (.pdf) are accepted.';
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return 'Selected PDF file appears to be empty.';
  }

  if (file.size > PROJECT_INPUT_LIMITS.maxPdfBytes) {
    const maxMb = Math.round(PROJECT_INPUT_LIMITS.maxPdfBytes / (1024 * 1024));
    return `PDF file exceeds the ${maxMb} MB size limit.`;
  }

  return null;
}

export function validateProjectInput({ projectName, projectDomain, description, pdfFile }) {
  const errors = {};

  const nameError = validateProjectName(projectName);
  if (nameError) errors.projectName = nameError;

  const domainError = validateProjectDomain(projectDomain);
  if (domainError) errors.projectDomain = domainError;

  const descriptionError = validateProjectDescription(description, {
    hasPdf: Boolean(pdfFile),
  });
  if (descriptionError) errors.description = descriptionError;

  const pdfError = validatePdfFile(pdfFile);
  if (pdfError) errors.pdfFile = pdfError;

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
