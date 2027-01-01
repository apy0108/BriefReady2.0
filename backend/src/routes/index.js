import { AppError, ErrorCodes } from '../utils/errors.js';
import { handleAnalyzeAmbiguities } from './analyzeAmbiguities.js';
import { handleAnalyzeDocument } from './analyzeDocument.js';
import { handleAnalyzeRequirements } from './analyzeRequirements.js';
import { handleAnalyzeProject } from './analyzeProjectAnalysis.js';
import { handleGenerateRoadmap } from './analyzeRoadmap.js';
import { handleAnalyzeScope } from './analyzeScope.js';
import { handleEstimateTimeline } from './analyzeTimeline.js';
import { handleClassify } from './classify.js';
import { handleRecommendTechnology } from './compareTechnologyStacks.js';
import { handleGenerateArchitecture } from './generateArchitecture.js';
import { handleHealthCheck } from './health.js';

/**
 * Explicit route table keyed by exact pathname.
 * Keeps routing deterministic, O(1), and zero-dependency.
 */
const ROUTES = new Map([
  [
    '/api/health',
    {
      GET: handleHealthCheck,
    },
  ],
  [
    '/api/classify',
    {
      POST: handleClassify,
    },
  ],
  [
    '/api/analyze-requirements',
    {
      POST: handleAnalyzeRequirements,
    },
  ],
  [
    '/api/analyze-ambiguities',
    {
      POST: handleAnalyzeAmbiguities,
    },
  ],
  [
    '/api/analyze-scope',
    {
      POST: handleAnalyzeScope,
    },
  ],
  [
    '/api/recommend-technology',
    {
      POST: handleRecommendTechnology,
    },
  ],
  [
    '/api/estimate-timeline',
    {
      POST: handleEstimateTimeline,
    },
  ],
  [
    '/api/generate-roadmap',
    {
      POST: handleGenerateRoadmap,
    },
  ],
  [
    '/api/analyze-project',
    {
      POST: handleAnalyzeProject,
    },
  ],
  [
    '/api/analyze-document',
    {
      POST: handleAnalyzeDocument,
    },
  ],
  [
    '/api/generate-architecture',
    {
      POST: handleGenerateArchitecture,
    },
  ],
]);

export function dispatchRoute(request, context, config, corsHeaders) {
  const pathHandlers = ROUTES.get(context.path);
  if (!pathHandlers) {
    throw new AppError(
      ErrorCodes.NOT_FOUND,
      `Route ${context.method} ${context.path} was not found.`,
      404
    );
  }

  const handler = pathHandlers[context.method];
  if (!handler) {
    const allowedMethods = Object.keys(pathHandlers).join(', ');
    const error = new AppError(
      ErrorCodes.METHOD_NOT_ALLOWED,
      `Method ${context.method} is not allowed for ${context.path}. Allowed: ${allowedMethods}.`,
      405
    );
    error.allowedMethods = allowedMethods;
    throw error;
  }

  return handler(request, context, config, corsHeaders);
}
