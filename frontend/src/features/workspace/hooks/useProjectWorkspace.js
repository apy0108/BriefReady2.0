import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { analyzeDocument, formatAnalysisError } from '../../../services/analysisApiBoundary.js';
import { useClassificationSession } from '../context/ClassificationContext.jsx';
import { buildProjectSourcePayload } from '../utils/documentProvenance.js';
import {
  validatePdfFile,
  validateProjectDescription,
  validateProjectDomain,
  validateProjectInput,
  validateProjectName,
} from '../utils/projectInputValidator.js';

export function useProjectWorkspace() {
  const navigate = useNavigate();
  const { runSequentialWorkflow, clearClassificationResult, workflowState } =
    useClassificationSession();

  const [projectName, setProjectNameState] = useState('');
  const [projectDomain, setProjectDomainState] = useState('');
  const [description, setDescriptionState] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const [documentStatus, setDocumentStatus] = useState('idle'); // idle | uploading | ready | warning | error
  const [documentResult, setDocumentResult] = useState(null);
  const [documentError, setDocumentError] = useState(null);
  const [errors, setErrors] = useState({});

  const [analysisStatus, setAnalysisStatus] = useState('idle'); // idle | loading | error
  const [analysisError, setAnalysisError] = useState(null);

  const uploadControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (uploadControllerRef.current) {
        uploadControllerRef.current.abort();
      }
    };
  }, []);

  const setFieldError = useCallback((field, message) => {
    setErrors((prev) => {
      if (!message && !prev[field]) return prev;
      const next = { ...prev };
      if (message) {
        next[field] = message;
      } else {
        delete next[field];
      }
      return next;
    });
  }, []);

  const setProjectName = useCallback(
    (value) => {
      setProjectNameState(value);
      setFieldError('projectName', validateProjectName(value));
    },
    [setFieldError]
  );

  const setProjectDomain = useCallback(
    (value) => {
      setProjectDomainState(value);
      setFieldError('projectDomain', validateProjectDomain(value));
    },
    [setFieldError]
  );

  const hasUsablePdfText =
    Boolean(documentResult) &&
    (documentResult.extractionStatus === 'success' ||
      documentResult.extractionStatus === 'partial') &&
    Boolean(documentResult.extractedText?.trim());

  const setDescription = useCallback(
    (value) => {
      setDescriptionState(value);
      if (value.trim()) {
        setFieldError(
          'description',
          validateProjectDescription(value, { hasPdf: hasUsablePdfText })
        );
      } else {
        setFieldError('description', null);
      }
    },
    [hasUsablePdfText, setFieldError]
  );

  const handleClearDescription = useCallback(() => {
    setDescriptionState('');
    setFieldError('description', null);
  }, [setFieldError]);

  const handlePdfSelect = useCallback(
    async (file) => {
      const pdfError = validatePdfFile(file);
      if (pdfError) {
        setFieldError('pdfFile', pdfError);
        return;
      }

      if (uploadControllerRef.current) {
        uploadControllerRef.current.abort();
      }
      const controller = new AbortController();
      uploadControllerRef.current = controller;

      setPdfFile(file);
      setDocumentResult(null);
      setDocumentError(null);
      setDocumentStatus('uploading');
      setFieldError('pdfFile', null);
      setFieldError('description', null);

      try {
        const res = await analyzeDocument({ file, signal: controller.signal });
        if (controller.signal.aborted) return;
        const doc = res.data?.document || null;
        setDocumentResult(doc);
        if (doc?.extractionStatus === 'success') {
          setDocumentStatus('ready');
        } else if (
          doc?.extractionStatus === 'partial' ||
          doc?.extractionStatus === 'no_extractable_text'
        ) {
          setDocumentStatus('warning');
        } else {
          setDocumentStatus('error');
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
        const formatted = formatAnalysisError(err);
        setDocumentStatus('error');
        setDocumentError(formatted);
        setFieldError('pdfFile', formatted.message);
      } finally {
        if (uploadControllerRef.current === controller) {
          uploadControllerRef.current = null;
        }
      }
    },
    [setFieldError]
  );

  const handlePdfRemove = useCallback(() => {
    if (uploadControllerRef.current) {
      uploadControllerRef.current.abort();
      uploadControllerRef.current = null;
    }
    setPdfFile(null);
    setDocumentResult(null);
    setDocumentError(null);
    setDocumentStatus('idle');
    setFieldError('pdfFile', null);
  }, [setFieldError]);

  const handleValidateAll = useCallback(() => {
    const result = validateProjectInput({
      projectName,
      projectDomain,
      description,
      pdfFile,
    });
    setErrors(result.errors);
    return result;
  }, [description, pdfFile, projectDomain, projectName]);

  const sourcePayload = useMemo(
    () =>
      buildProjectSourcePayload({
        manualDescription: description,
        documentResult,
      }),
    [description, documentResult]
  );

  const handleAnalyseProject = useCallback(() => {
    if (analysisStatus === 'loading' || workflowState.running || documentStatus === 'uploading') {
      return;
    }

    const nameError = validateProjectName(projectName);
    const nextErrors = {};
    if (nameError) nextErrors.projectName = nameError;

    const trimmedDesc = description.trim();
    if (!hasUsablePdfText) {
      const descriptionError = validateProjectDescription(description, { hasPdf: false });
      if (descriptionError) {
        nextErrors.description =
          pdfFile && documentResult?.extractionStatus === 'no_extractable_text'
            ? 'No selectable text was extracted from this PDF (OCR required). Enter a project description to continue.'
            : descriptionError;
      }
    } else if (trimmedDesc) {
      const descriptionError = validateProjectDescription(description, { hasPdf: true });
      if (descriptionError) nextErrors.description = descriptionError;
    }

    setErrors((prev) => ({
      ...(prev.pdfFile ? { pdfFile: prev.pdfFile } : {}),
      ...nextErrors,
    }));

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setAnalysisStatus('idle');
    setAnalysisError(null);

    runSequentialWorkflow({
      projectName,
      projectDescription: sourcePayload.effectiveDescription,
      documentResult,
      sourceProvenance: sourcePayload.provenance,
      startFrom: 'classification',
      force: true,
      resetPrevious: true,
    });

    navigate('/workspace/classification');
  }, [
    analysisStatus,
    description,
    documentResult,
    documentStatus,
    hasUsablePdfText,
    navigate,
    pdfFile,
    projectName,
    runSequentialWorkflow,
    sourcePayload,
    workflowState.running,
  ]);

  const handleResetAll = useCallback(() => {
    if (uploadControllerRef.current) {
      uploadControllerRef.current.abort();
      uploadControllerRef.current = null;
    }
    clearClassificationResult();
    setProjectNameState('');
    setProjectDomainState('');
    setDescriptionState('');
    setPdfFile(null);
    setDocumentResult(null);
    setDocumentError(null);
    setDocumentStatus('idle');
    setErrors({});
    setAnalysisStatus('idle');
    setAnalysisError(null);
  }, [clearClassificationResult]);

  const hasContent = Boolean(
    projectName.trim() || projectDomain.trim() || description.trim() || pdfFile
  );

  return {
    projectName,
    projectDomain,
    description,
    pdfFile,
    documentStatus,
    documentResult,
    documentError,
    sourceProvenance: sourcePayload.provenance,
    hasUsablePdfText,
    errors,
    hasContent,
    analysisStatus,
    analysisError,
    setProjectName,
    setProjectDomain,
    setDescription,
    handleClearDescription,
    handlePdfSelect,
    handlePdfRemove,
    handleValidateAll,
    handleAnalyseProject,
    handleResetAll,
  };
}
